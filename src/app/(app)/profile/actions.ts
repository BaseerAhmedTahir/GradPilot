"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { applyProfilePatch } from "@/lib/profile/data";

const CURRENT_YEAR = new Date().getFullYear();

// Empty string → undefined (leave unchanged / clear-to-null handled by form).
const optionalText = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v.length === 0 ? undefined : v));

const optionalInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v.length === 0 ? undefined : v))
    .refine((v) => v === undefined || /^\d+$/.test(v), `${label} must be a whole number`)
    .transform((v) => (v === undefined ? undefined : Number(v)))
    .refine(
      (v) => v === undefined || (v >= min && v <= max),
      `${label} is out of range`,
    );

const profileFormSchema = z.object({
  degree: optionalText,
  institution: optionalText,
  cgpa: optionalText,
  gradYear: optionalInt(1950, CURRENT_YEAR + 10, "Graduation year"),
  workMonths: optionalInt(0, 720, "Work months"),
  publications: optionalInt(0, 1000, "Publications"),
});

export type ProfileFormState = { error?: string; ok?: boolean };

export async function saveProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Not authenticated" };

  const parsed = profileFormSchema.safeParse({
    degree: formData.get("degree") ?? "",
    institution: formData.get("institution") ?? "",
    cgpa: formData.get("cgpa") ?? "",
    gradYear: formData.get("gradYear") ?? "",
    workMonths: formData.get("workMonths") ?? "",
    publications: formData.get("publications") ?? "",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  await applyProfilePatch(session.user.id, parsed.data);
  revalidatePath("/profile");
  return { ok: true };
}
