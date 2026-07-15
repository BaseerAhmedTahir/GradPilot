"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";
import type { AuthFormState } from "@/lib/validation/auth";

export async function login(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    });
    return {};
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password" };
    }
    // Let Next.js redirects (NEXT_REDIRECT) propagate.
    throw error;
  }
}
