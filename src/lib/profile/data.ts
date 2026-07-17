import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import type { ProfilePatch } from "./mapping";

export type Profile = typeof profiles.$inferSelect;

export async function getProfile(userId: string): Promise<Profile | undefined> {
  return db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
}

/**
 * Upsert a partial patch onto the user's profile. Undefined fields are left
 * unchanged, so confirming one fact never clears others. Creates the row on
 * first write.
 */
export async function applyProfilePatch(
  userId: string,
  patch: ProfilePatch,
): Promise<void> {
  const clean = stripUndefined(patch);
  await db
    .insert(profiles)
    .values({ userId, ...clean, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: { ...clean, updatedAt: new Date() },
    });
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined),
  ) as Partial<T>;
}
