import { and, eq, inArray, isNotNull, max } from "drizzle-orm";
import { db } from "@/db";
import {
  fitAssessments,
  gaps as gapsTable,
  intakes,
  programmes,
  profiles,
  requirements,
  testAttempts,
  universities,
} from "@/db/schema";
import type { Evidence } from "@/lib/fit/compare";
import { buildGaps } from "@/lib/fit/gaps";
import { computeFit, type RequirementRow } from "@/lib/fit/engine";
import { suggestGapActions } from "@/lib/fit/suggest";

export async function getUserEvidence(userId: string): Promise<Evidence> {
  const profile = await db.query.profiles.findFirst({
    where: eq(profiles.userId, userId),
  });

  const best = await db
    .select({ exam: testAttempts.exam, best: max(testAttempts.bandOrScaled) })
    .from(testAttempts)
    .where(
      and(eq(testAttempts.userId, userId), isNotNull(testAttempts.bandOrScaled)),
    )
    .groupBy(testAttempts.exam);

  const bestByExam = new Map(best.map((b) => [b.exam, b.best]));
  return {
    cgpa: profile?.cgpa ?? null,
    degree: profile?.degree ?? null,
    workMonths: profile?.workMonths ?? null,
    bestIelts: bestByExam.get("ielts") ?? null,
    bestGre: bestByExam.get("gre") ?? null,
  };
}

export interface ProgrammeWithFit {
  programme: typeof programmes.$inferSelect;
  university: typeof universities.$inferSelect;
  requirements: Array<typeof requirements.$inferSelect>;
  intakes: Array<typeof intakes.$inferSelect>;
  fit: typeof fitAssessments.$inferSelect | null;
  gaps: Array<typeof gapsTable.$inferSelect>;
}

/** Load every programme for a user with its latest fit and gaps, fit-ranked. */
export async function listProgrammesWithFit(
  userId: string,
): Promise<ProgrammeWithFit[]> {
  const progs = await db
    .select({ programme: programmes, university: universities })
    .from(programmes)
    .innerJoin(universities, eq(programmes.universityId, universities.id))
    .where(eq(programmes.userId, userId));

  if (progs.length === 0) return [];
  const progIds = progs.map((p) => p.programme.id);

  const [reqRows, intakeRows, fitRows, gapRows] = await Promise.all([
    db.select().from(requirements).where(inArray(requirements.programmeId, progIds)),
    db.select().from(intakes).where(inArray(intakes.programmeId, progIds)),
    db
      .select()
      .from(fitAssessments)
      .where(
        and(
          eq(fitAssessments.userId, userId),
          inArray(fitAssessments.programmeId, progIds),
        ),
      ),
    db
      .select()
      .from(gapsTable)
      .where(
        and(eq(gapsTable.userId, userId), inArray(gapsTable.programmeId, progIds)),
      ),
  ]);

  const items: Array<ProgrammeWithFit & { name: string; fitScore: number }> =
    progs.map((p) => {
      const fit = fitRows.find((f) => f.programmeId === p.programme.id) ?? null;
      return {
        programme: p.programme,
        university: p.university,
        requirements: reqRows.filter((r) => r.programmeId === p.programme.id),
        intakes: intakeRows.filter((r) => r.programmeId === p.programme.id),
        fit,
        gaps: gapRows.filter((g) => g.programmeId === p.programme.id),
        name: p.programme.name,
        fitScore: fit?.score ?? -1,
      };
    });

  // Rank by persisted score; programmes without a computed fit sort last.
  items.sort((a, b) => b.fitScore - a.fitScore || a.name.localeCompare(b.name));
  return items.map((item) => ({
    programme: item.programme,
    university: item.university,
    requirements: item.requirements,
    intakes: item.intakes,
    fit: item.fit,
    gaps: item.gaps,
  }));
}

/**
 * Recompute fit and gaps for every programme the user owns, then persist. Fit
 * scoring and gap classification are deterministic; only the per-gap prose
 * suggestion uses the LLM (best-effort). Replaces the user's prior assessments
 * and gaps in one transaction.
 */
export async function recomputeFit(userId: string): Promise<void> {
  const evidence = await getUserEvidence(userId);

  const progs = await db
    .select({ id: programmes.id, name: programmes.name })
    .from(programmes)
    .where(eq(programmes.userId, userId));
  if (progs.length === 0) {
    await db.delete(gapsTable).where(eq(gapsTable.userId, userId));
    await db.delete(fitAssessments).where(eq(fitAssessments.userId, userId));
    return;
  }

  const progIds = progs.map((p) => p.id);
  const reqRows = await db
    .select()
    .from(requirements)
    .where(inArray(requirements.programmeId, progIds));

  const fitInserts: Array<typeof fitAssessments.$inferInsert> = [];
  const gapInserts: Array<typeof gapsTable.$inferInsert> = [];

  for (const prog of progs) {
    const reqs: RequirementRow[] = reqRows
      .filter((r) => r.programmeId === prog.id)
      .map((r) => ({ id: r.id, kind: r.kind, operator: r.operator, value: r.value }));

    const fit = computeFit(reqs, evidence);
    fitInserts.push({
      userId,
      programmeId: prog.id,
      score: fit.score,
      breakdown: fit.breakdown,
    });

    const built = buildGaps(fit.breakdown);
    const suggestions = await suggestGapActions(built, userId);
    built.forEach((g, i) => {
      gapInserts.push({
        userId,
        programmeId: prog.id,
        requirementId: g.requirementId,
        severity: g.severity,
        currentValue: g.currentValue,
        targetValue: g.targetValue,
        suggestedAction: suggestions[i] ?? null,
        estimatedEffortWeeks: g.estimatedEffortWeeks,
      });
    });
  }

  await db.transaction(async (tx) => {
    await tx.delete(gapsTable).where(eq(gapsTable.userId, userId));
    await tx.delete(fitAssessments).where(eq(fitAssessments.userId, userId));
    if (fitInserts.length) await tx.insert(fitAssessments).values(fitInserts);
    if (gapInserts.length) await tx.insert(gapsTable).values(gapInserts);
  });
}

/** Guard: confirm a programme belongs to the user, returning it. */
export async function getOwnedProgramme(userId: string, programmeId: string) {
  return db.query.programmes.findFirst({
    where: and(eq(programmes.id, programmeId), eq(programmes.userId, userId)),
  });
}

/** Find-or-create a university by (name, country) within the user's catalog. */
export async function findOrCreateUniversity(
  userId: string,
  input: { name: string; country: string; city?: string; ranking?: number; sourceUrl?: string },
): Promise<string> {
  const existing = await db.query.universities.findFirst({
    where: and(
      eq(universities.userId, userId),
      eq(universities.name, input.name),
      eq(universities.country, input.country),
    ),
  });
  if (existing) return existing.id;
  const [created] = await db
    .insert(universities)
    .values({
      userId,
      name: input.name,
      country: input.country,
      city: input.city ?? null,
      ranking: input.ranking ?? null,
      sourceUrl: input.sourceUrl ?? null,
    })
    .returning({ id: universities.id });
  return created!.id;
}
