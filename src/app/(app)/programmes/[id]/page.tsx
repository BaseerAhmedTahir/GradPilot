import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import {
  gaps as gapsTable,
  fitAssessments,
  intakes,
  programmes,
  requirements,
  universities,
} from "@/db/schema";
import { FitScore, SeverityBadge } from "@/components/fit-badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import type { GapSeverity } from "@/lib/fit/gaps";
import { DeleteProgramme } from "./delete-programme";
import { IntakeRow } from "./intake-row";
import { AddIntakeForm, AddRequirementForm, ExtractForm } from "./requirement-forms";
import { RequirementRow, type RequirementView } from "./requirement-row";

export default async function ProgrammeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;
  const { id } = await params;

  const row = await db
    .select({ programme: programmes, university: universities })
    .from(programmes)
    .innerJoin(universities, eq(programmes.universityId, universities.id))
    .where(and(eq(programmes.id, id), eq(programmes.userId, userId)))
    .limit(1);
  const item = row[0];
  if (!item) notFound();

  const [reqRows, intakeRows, fitRow, gapRows] = await Promise.all([
    db.select().from(requirements).where(eq(requirements.programmeId, id)),
    db.select().from(intakes).where(eq(intakes.programmeId, id)),
    db
      .select()
      .from(fitAssessments)
      .where(
        and(eq(fitAssessments.programmeId, id), eq(fitAssessments.userId, userId)),
      )
      .limit(1),
    db
      .select()
      .from(gapsTable)
      .where(and(eq(gapsTable.programmeId, id), eq(gapsTable.userId, userId))),
  ]);

  const reqViews: RequirementView[] = reqRows.map((r) => ({
    id: r.id,
    kind: r.kind,
    operator: r.operator,
    value: r.value,
    notes: r.notes,
    sourceUrl: r.sourceUrl,
    verificationStatus: r.verificationStatus,
  }));

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/programmes" className="underline underline-offset-4">
              Programmes
            </Link>{" "}
            / {item.university.name}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {item.programme.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {item.university.name} · {item.university.country}
            {item.programme.degree ? ` · ${item.programme.degree}` : ""}
            {item.programme.durationMonths
              ? ` · ${item.programme.durationMonths} months`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <FitScore score={fitRow[0]?.score ?? null} />
          <DeleteProgramme programmeId={item.programme.id} />
        </div>
      </div>

      {gapRows.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Gaps to close</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {gapRows.map((g) => (
                <li key={g.id} className="rounded-md border p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <SeverityBadge severity={g.severity as GapSeverity} />
                    <span>
                      {g.currentValue ? `${g.currentValue} → ` : ""}need{" "}
                      {g.targetValue}
                    </span>
                    {g.estimatedEffortWeeks ? (
                      <span className="text-xs text-muted-foreground">
                        ~{g.estimatedEffortWeeks} weeks
                      </span>
                    ) : null}
                  </div>
                  {g.suggestedAction ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {g.suggestedAction}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <ExtractForm programmeId={item.programme.id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Requirements ({reqViews.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reqViews.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No requirements yet — use assisted entry above or add manually
              below.
            </p>
          ) : (
            <ul className="space-y-2">
              {reqViews.map((r) => (
                <RequirementRow key={r.id} req={r} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <AddRequirementForm programmeId={item.programme.id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Intakes ({intakeRows.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {intakeRows.length > 0 ? (
            <ul className="space-y-2">
              {intakeRows.map((i) => (
                <IntakeRow
                  key={i.id}
                  intake={{
                    id: i.id,
                    term: i.term,
                    deadlineAt: i.deadlineAt?.toISOString() ?? null,
                    sourceUrl: i.sourceUrl,
                    verificationStatus: i.verificationStatus,
                  }}
                />
              ))}
            </ul>
          ) : null}
          <AddIntakeForm programmeId={item.programme.id} />
        </CardContent>
      </Card>
    </div>
  );
}
