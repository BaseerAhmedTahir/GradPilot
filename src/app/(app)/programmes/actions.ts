"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  intakes,
  programmes,
  requirementKindEnum,
  requirementOperatorEnum,
  requirements,
  universities,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateStructured } from "@/lib/llm/client";
import {
  EXTRACT_REQUIREMENTS_PROMPT,
  extractRequirementsResponseSchema,
} from "@/lib/prompts/extract-requirements";
import {
  findOrCreateUniversity,
  getOwnedProgramme,
  recomputeFit,
} from "@/lib/programmes/data";
import {
  parseProgrammesCsv,
  serializeProgrammesCsv,
} from "@/lib/programmes/csv";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

/* ------------------------------ programmes ------------------------------ */

// Empty form fields arrive as "" — normalise to undefined BEFORE numeric
// coercion, otherwise z.coerce.number() turns "" into 0 and .positive() fails.
const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const optionalPositiveInt = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int(`${label} must be a whole number`)
      .positive(`${label} must be positive`)
      .optional(),
  );

const optionalTrimmed = z.preprocess(
  emptyToUndefined,
  z.string().trim().optional(),
);

const createProgrammeSchema = z.object({
  universityName: z.string().trim().min(1, "University name is required"),
  country: z.string().trim().min(1, "Country is required"),
  city: optionalTrimmed,
  ranking: optionalPositiveInt("Ranking"),
  programmeName: z.string().trim().min(1, "Programme name is required"),
  degree: optionalTrimmed,
  department: optionalTrimmed,
  tuition: optionalTrimmed,
  durationMonths: optionalPositiveInt("Duration"),
  sourceUrl: z.preprocess(
    emptyToUndefined,
    z.string().trim().url("Enter a valid URL").optional(),
  ),
});

export type ProgrammeFormState = { error?: string; ok?: boolean };

export async function createProgramme(
  _prev: ProgrammeFormState,
  formData: FormData,
): Promise<ProgrammeFormState> {
  const userId = await requireUserId();
  const parsed = createProgrammeSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const d = parsed.data;
  const universityId = await findOrCreateUniversity(userId, {
    name: d.universityName,
    country: d.country,
    city: d.city,
    ranking: d.ranking,
  });
  await db.insert(programmes).values({
    userId,
    universityId,
    name: d.programmeName,
    degree: d.degree ?? null,
    department: d.department ?? null,
    tuition: d.tuition ?? null,
    durationMonths: d.durationMonths ?? null,
    sourceUrl: d.sourceUrl || null,
  });
  await recomputeFit(userId);
  revalidatePath("/programmes");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteProgramme(programmeId: string): Promise<void> {
  const userId = await requireUserId();
  const owned = await getOwnedProgramme(userId, programmeId);
  if (!owned) throw new Error("Programme not found");
  await db.delete(programmes).where(eq(programmes.id, programmeId));
  await recomputeFit(userId);
  revalidatePath("/programmes");
  revalidatePath("/dashboard");
}

/* ----------------------------- requirements ----------------------------- */

const requirementSchema = z.object({
  programmeId: z.string().uuid(),
  kind: z.enum(requirementKindEnum.enumValues),
  operator: z.enum(requirementOperatorEnum.enumValues),
  value: z.string().trim().min(1, "Value is required"),
  notes: z.string().trim().optional(),
  sourceUrl: z.string().trim().url("A valid source URL is required"),
});

export async function addRequirement(
  _prev: ProgrammeFormState,
  formData: FormData,
): Promise<ProgrammeFormState> {
  const userId = await requireUserId();
  const parsed = requirementSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const owned = await getOwnedProgramme(userId, parsed.data.programmeId);
  if (!owned) return { error: "Programme not found" };

  await db.insert(requirements).values({
    programmeId: parsed.data.programmeId,
    kind: parsed.data.kind,
    operator: parsed.data.operator,
    value: parsed.data.value,
    notes: parsed.data.notes ?? null,
    sourceUrl: parsed.data.sourceUrl,
    sourceFetchedAt: new Date(),
    verificationStatus: "unverified",
  });
  await recomputeFit(userId);
  revalidatePath("/programmes");
  return { ok: true };
}

export async function deleteRequirement(requirementId: string): Promise<void> {
  const userId = await requireUserId();
  await assertOwnsRequirement(userId, requirementId);
  await db.delete(requirements).where(eq(requirements.id, requirementId));
  await recomputeFit(userId);
  revalidatePath("/programmes");
}

/** Toggle a requirement's human-verified state ("I checked this on the page"). */
export async function setRequirementVerified(
  requirementId: string,
  verified: boolean,
): Promise<void> {
  const userId = await requireUserId();
  await assertOwnsRequirement(userId, requirementId);
  await db
    .update(requirements)
    .set({ verificationStatus: verified ? "human_verified" : "unverified" })
    .where(eq(requirements.id, requirementId));
  revalidatePath("/programmes");
}

/* --------------------- assisted requirement extraction ------------------- */

const extractSchema = z.object({
  programmeId: z.string().uuid(),
  sourceUrl: z.string().trim().url("Enter the admissions page URL"),
  text: z.string().trim().min(20, "Paste the admissions text (at least a few lines)"),
});

export async function extractRequirements(
  _prev: ProgrammeFormState,
  formData: FormData,
): Promise<ProgrammeFormState> {
  const userId = await requireUserId();
  const parsed = extractSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const owned = await getOwnedProgramme(userId, parsed.data.programmeId);
  if (!owned) return { error: "Programme not found" };

  let result;
  try {
    result = await generateStructured({
      req: {
        prompt: EXTRACT_REQUIREMENTS_PROMPT,
        input: parsed.data.text,
        userId,
      },
      schema: extractRequirementsResponseSchema,
    });
  } catch {
    return { error: "Extraction failed. Try again or add requirements manually." };
  }

  if (result.requirements.length === 0) {
    return { error: "No requirements found in that text." };
  }

  // Saved as UNVERIFIED — the user must tick "I checked this myself" per row.
  await db.insert(requirements).values(
    result.requirements.map((r) => ({
      programmeId: parsed.data.programmeId,
      kind: r.kind,
      operator: r.operator,
      value: r.value,
      notes: r.notes ?? null,
      sourceUrl: parsed.data.sourceUrl,
      sourceFetchedAt: new Date(),
      verificationStatus: "unverified" as const,
    })),
  );
  await recomputeFit(userId);
  revalidatePath("/programmes");
  return { ok: true };
}

/* -------------------------------- intakes -------------------------------- */

const intakeSchema = z.object({
  programmeId: z.string().uuid(),
  term: z.string().trim().min(1, "Term is required"),
  deadlineAt: z.string().trim().optional(),
  sourceUrl: z.string().trim().url("A valid source URL is required"),
});

export async function addIntake(
  _prev: ProgrammeFormState,
  formData: FormData,
): Promise<ProgrammeFormState> {
  const userId = await requireUserId();
  const parsed = intakeSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const owned = await getOwnedProgramme(userId, parsed.data.programmeId);
  if (!owned) return { error: "Programme not found" };

  await db.insert(intakes).values({
    programmeId: parsed.data.programmeId,
    term: parsed.data.term,
    deadlineAt: parsed.data.deadlineAt ? new Date(parsed.data.deadlineAt) : null,
    sourceUrl: parsed.data.sourceUrl,
    sourceFetchedAt: new Date(),
    verificationStatus: "unverified",
  });
  revalidatePath("/programmes");
  return { ok: true };
}

export async function setIntakeVerified(
  intakeId: string,
  verified: boolean,
): Promise<void> {
  const userId = await requireUserId();
  await assertOwnsIntake(userId, intakeId);
  await db
    .update(intakes)
    .set({ verificationStatus: verified ? "human_verified" : "unverified" })
    .where(eq(intakes.id, intakeId));
  revalidatePath("/programmes");
  revalidatePath("/deadlines");
}

/* ------------------------------ CSV + recompute -------------------------- */

export async function importProgrammesCsv(
  _prev: ProgrammeFormState & { imported?: number },
  formData: FormData,
): Promise<ProgrammeFormState & { imported?: number }> {
  const userId = await requireUserId();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file." };
  }
  const text = await file.text();
  const { rows, errors } = parseProgrammesCsv(text);
  if (errors.length > 0) {
    return { error: `CSV problems: ${errors.slice(0, 3).join(" | ")}` };
  }
  for (const row of rows) {
    const universityId = await findOrCreateUniversity(userId, {
      name: row.universityName,
      country: row.country,
      city: row.city,
      ranking: row.ranking,
    });
    await db.insert(programmes).values({
      userId,
      universityId,
      name: row.programmeName,
      degree: row.degree ?? null,
      department: row.department ?? null,
      tuition: row.tuition ?? null,
      durationMonths: row.durationMonths ?? null,
      sourceUrl: row.sourceUrl ?? null,
    });
  }
  await recomputeFit(userId);
  revalidatePath("/programmes");
  revalidatePath("/dashboard");
  return { ok: true, imported: rows.length };
}

export async function exportProgrammesCsv(): Promise<string> {
  const userId = await requireUserId();
  const rows = await db
    .select({ programme: programmes, university: universities })
    .from(programmes)
    .innerJoin(universities, eq(programmes.universityId, universities.id))
    .where(eq(programmes.userId, userId));
  return serializeProgrammesCsv(
    rows.map(({ programme: p, university: u }) => ({
      universityName: u.name,
      country: u.country,
      city: u.city ?? "",
      ranking: u.ranking ?? "",
      programmeName: p.name,
      degree: p.degree ?? "",
      department: p.department ?? "",
      tuition: p.tuition ?? "",
      durationMonths: p.durationMonths ?? "",
      sourceUrl: p.sourceUrl ?? "",
    })),
  );
}

export async function recompute(): Promise<void> {
  const userId = await requireUserId();
  await recomputeFit(userId);
  revalidatePath("/programmes");
  revalidatePath("/dashboard");
}

/* ------------------------------ ownership guards ------------------------- */

async function assertOwnsRequirement(userId: string, requirementId: string) {
  const [row] = await db
    .select({ ownerId: programmes.userId })
    .from(requirements)
    .innerJoin(programmes, eq(requirements.programmeId, programmes.id))
    .where(eq(requirements.id, requirementId))
    .limit(1);
  if (!row || row.ownerId !== userId) throw new Error("Requirement not found");
}

async function assertOwnsIntake(userId: string, intakeId: string) {
  const [row] = await db
    .select({ ownerId: programmes.userId })
    .from(intakes)
    .innerJoin(programmes, eq(intakes.programmeId, programmes.id))
    .where(eq(intakes.id, intakeId))
    .limit(1);
  if (!row || row.ownerId !== userId) throw new Error("Intake not found");
}
