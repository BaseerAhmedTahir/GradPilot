import Link from "next/link";
import { redirect } from "next/navigation";
import { FitScore } from "@/components/fit-badge";
import { VerificationBadge } from "@/components/verification-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { listProgrammesWithFit } from "@/lib/programmes/data";
import { CsvControls } from "./csv-controls";
import { ProgrammeForm } from "./programme-form";

export default async function ProgrammesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const items = await listProgrammesWithFit(session.user.id);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Programmes</h1>
          <p className="text-sm text-muted-foreground">
            Your target programmes, ranked by fit. Requirements start
            unverified until you confirm them against the source page.
          </p>
        </div>
        <CsvControls />
      </div>

      <ProgrammeForm />

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          No programmes yet. Add one above or import a CSV.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map(({ programme, university, requirements, fit, gaps }) => {
            const unverified = requirements.filter(
              (r) => r.verificationStatus !== "human_verified",
            ).length;
            return (
              <Card key={programme.id}>
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        <Link
                          href={`/programmes/${programme.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {programme.name}
                        </Link>
                      </CardTitle>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {university.name} · {university.country}
                        {programme.degree ? ` · ${programme.degree}` : ""}
                      </p>
                    </div>
                    <FitScore score={fit?.score ?? null} />
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>
                    {requirements.length} requirement
                    {requirements.length === 1 ? "" : "s"}
                  </span>
                  {unverified > 0 ? (
                    <VerificationBadge status="unverified" />
                  ) : requirements.length > 0 ? (
                    <VerificationBadge status="human_verified" />
                  ) : null}
                  {gaps.length > 0 ? (
                    <Badge variant="outline" className="border-red-500/40 text-red-700 dark:text-red-400">
                      {gaps.length} gap{gaps.length === 1 ? "" : "s"}
                    </Badge>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
