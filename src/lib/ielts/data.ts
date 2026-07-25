import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { questions, responses, rubrics, scoredResponses, testAttempts } from "@/db/schema";
import { parseIeltsPrompt, type IeltsPrompt } from "./content";
import type { RubricInput } from "./evaluate";

/** IELTS skills, in report order. */
export const IELTS_SKILLS = ["listening", "reading", "writing", "speaking"] as const;
export type IeltsSkill = (typeof IELTS_SKILLS)[number];

export interface QuestionView {
  id: string;
  section: string;
  type: string;
  prompt: IeltsPrompt;
  difficulty: number | null;
}

/** Seed + user-library questions for one skill. */
export async function listQuestions(section: IeltsSkill): Promise<QuestionView[]> {
  const rows = await db
    .select()
    .from(questions)
    .where(and(eq(questions.exam, "ielts"), eq(questions.section, section)))
    .orderBy(questions.createdAt);
  return rows.map((row) => ({
    id: row.id,
    section: row.section,
    type: row.type,
    prompt: parseIeltsPrompt(row.prompt),
    difficulty: row.difficulty,
  }));
}

export async function getQuestion(id: string): Promise<QuestionView | null> {
  const [row] = await db
    .select()
    .from(questions)
    .where(and(eq(questions.id, id), eq(questions.exam, "ielts")))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    section: row.section,
    type: row.type,
    prompt: parseIeltsPrompt(row.prompt),
    difficulty: row.difficulty,
  };
}

/** Current-version rubric criteria for a scored section, from the DB. */
export async function getRubrics(section: string): Promise<RubricInput[]> {
  const rows = await db
    .select()
    .from(rubrics)
    .where(and(eq(rubrics.exam, "ielts"), eq(rubrics.section, section)))
    .orderBy(rubrics.criterionName);
  return rows.map((r) => ({
    criterionName: r.criterionName,
    bandDescriptors: r.bandDescriptors as Record<string, string>,
  }));
}

/** An attempt owned by the user, or null — never someone else's. */
export async function getOwnedAttempt(attemptId: string, userId: string) {
  const [row] = await db
    .select()
    .from(testAttempts)
    .where(and(eq(testAttempts.id, attemptId), eq(testAttempts.userId, userId)))
    .limit(1);
  return row ?? null;
}

export interface AttemptListItem {
  id: string;
  section: string | null;
  startedAt: Date;
  submittedAt: Date | null;
  band: number | null;
}

export async function listAttempts(userId: string, limit = 20): Promise<AttemptListItem[]> {
  const rows = await db
    .select()
    .from(testAttempts)
    .where(and(eq(testAttempts.userId, userId), eq(testAttempts.exam, "ielts")))
    .orderBy(desc(testAttempts.startedAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    section: r.section,
    startedAt: r.startedAt,
    submittedAt: r.submittedAt,
    band: r.bandOrScaled,
  }));
}

/** Latest submitted band per skill, for the hub header and overall estimate. */
export async function latestBands(
  userId: string,
): Promise<Partial<Record<IeltsSkill, number>>> {
  const rows = await db
    .select()
    .from(testAttempts)
    .where(and(eq(testAttempts.userId, userId), eq(testAttempts.exam, "ielts")))
    .orderBy(desc(testAttempts.submittedAt));
  const result: Partial<Record<IeltsSkill, number>> = {};
  for (const row of rows) {
    if (row.submittedAt === null || row.bandOrScaled === null) continue;
    const skill = row.section as IeltsSkill | null;
    if (skill && IELTS_SKILLS.includes(skill) && result[skill] === undefined) {
      result[skill] = row.bandOrScaled;
    }
  }
  return result;
}

/** Response + per-criterion scores for a submitted attempt's results page. */
export async function getAttemptResults(attemptId: string) {
  const rows = await db
    .select()
    .from(responses)
    .where(eq(responses.attemptId, attemptId));
  const withScores = await Promise.all(
    rows.map(async (response) => ({
      response,
      scores: await db
        .select()
        .from(scoredResponses)
        .where(eq(scoredResponses.responseId, response.id))
        .orderBy(scoredResponses.criterion),
    })),
  );
  return withScores;
}

/** Attempts that were started but never submitted (for hub cleanup display). */
export async function hasSeedContent(): Promise<boolean> {
  const [row] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(and(eq(questions.exam, "ielts"), isNull(questions.sourceLibraryId)))
    .limit(1);
  return row !== undefined;
}
