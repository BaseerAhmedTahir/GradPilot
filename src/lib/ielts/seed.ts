import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { questions, rubrics } from "@/db/schema";
import { SEED_QUESTIONS, SEED_RUBRICS } from "./seed-content";

/**
 * Idempotent seeding of the original IELTS practice content. Called from the
 * IELTS hub page on load; fixed UUIDs + ON CONFLICT DO NOTHING make concurrent
 * calls safe, and a count short-circuit keeps the steady-state cost to one
 * SELECT.
 */
export async function ensureIeltsSeeded(): Promise<void> {
  const [row] = await db
    .select({ n: count() })
    .from(questions)
    .where(and(eq(questions.exam, "ielts"), isNull(questions.sourceLibraryId)));

  if ((row?.n ?? 0) >= SEED_QUESTIONS.length) return;

  await db
    .insert(questions)
    .values(
      SEED_QUESTIONS.map((q) => ({
        id: q.id,
        exam: "ielts" as const,
        section: q.section,
        type: q.type,
        prompt: q.prompt,
        answerKey: q.answerKey,
        difficulty: q.difficulty,
        sourceLibraryId: null,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(rubrics)
    .values(
      SEED_RUBRICS.map((r) => ({
        exam: "ielts" as const,
        section: r.section,
        criterionName: r.criterionName,
        bandDescriptors: r.bandDescriptors,
        version: 1,
      })),
    )
    .onConflictDoNothing();
}
