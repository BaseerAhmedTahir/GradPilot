import Link from "next/link";
import { redirect } from "next/navigation";
import { FitScore, SeverityBadge } from "@/components/fit-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import type { GapSeverity } from "@/lib/fit/gaps";
import { getProfile } from "@/lib/profile/data";
import { listProgrammesWithFit } from "@/lib/programmes/data";

const SEVERITY_ORDER: Record<string, number> = { blocker: 0, weakness: 1, nice: 2 };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string; minFit?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  const [items, profile, params] = await Promise.all([
    listProgrammesWithFit(userId),
    getProfile(userId),
    searchParams,
  ]);

  const countries = [...new Set(items.map((i) => i.university.country))].sort();
  const country = params.country && params.country !== "all" ? params.country : null;
  const minFit = params.minFit ? Number(params.minFit) : null;

  const filtered = items.filter((i) => {
    if (country && i.university.country !== country) return false;
    if (minFit !== null && (i.fit?.score ?? -1) < minFit) return false;
    return true;
  });

  // Unified "what to fix, in order" across all targets: blockers first, then
  // quicker fixes; duplicates (same requirement kind+target) collapse together.
  const allGaps = items.flatMap((i) =>
    i.gaps.map((g) => ({ gap: g, programme: i.programme, university: i.university })),
  );
  allGaps.sort((a, b) => {
    const sev =
      (SEVERITY_ORDER[a.gap.severity] ?? 3) - (SEVERITY_ORDER[b.gap.severity] ?? 3);
    if (sev !== 0) return sev;
    const ae = a.gap.estimatedEffortWeeks ?? Number.POSITIVE_INFINITY;
    const be = b.gap.estimatedEffortWeeks ?? Number.POSITIVE_INFINITY;
    return ae - be;
  });

  const profileIncomplete = !profile?.cgpa || !profile?.degree;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Ranked fit across your target programmes, and what to fix first.
        </p>
      </div>

      {profileIncomplete ? (
        <Card className="border-amber-500/40">
          <CardHeader>
            <CardTitle className="text-base">Complete your profile</CardTitle>
            <CardDescription>
              Fit scoring needs your CGPA and degree.{" "}
              <Link href="/documents" className="underline underline-offset-4">
                Upload documents
              </Link>{" "}
              or{" "}
              <Link href="/profile" className="underline underline-offset-4">
                fill in your profile
              </Link>
              . Missing data shows as “unknown”, not a guess.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ranked programmes</CardTitle>
            <form className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <select
                name="country"
                defaultValue={country ?? "all"}
                className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                aria-label="Filter by country"
              >
                <option value="all">All countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                name="minFit"
                defaultValue={params.minFit ?? ""}
                className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                aria-label="Minimum fit"
              >
                <option value="">Any fit</option>
                <option value="75">Fit ≥ 75</option>
                <option value="50">Fit ≥ 50</option>
              </select>
              <button
                type="submit"
                className="h-8 rounded-md border border-input px-3 text-sm hover:bg-accent"
              >
                Filter
              </button>
            </form>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {items.length === 0 ? (
                  <>
                    No programmes yet.{" "}
                    <Link href="/programmes" className="underline underline-offset-4">
                      Add your targets
                    </Link>{" "}
                    to see your fit.
                  </>
                ) : (
                  "Nothing matches the current filters."
                )}
              </p>
            ) : (
              <ol className="space-y-2">
                {filtered.map(({ programme, university, fit, requirements }, idx) => {
                  const unverified = requirements.some(
                    (r) => r.verificationStatus !== "human_verified",
                  );
                  return (
                    <li
                      key={programme.id}
                      className="flex items-center gap-3 rounded-md border p-3"
                    >
                      <span className="w-6 text-right text-sm text-muted-foreground">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/programmes/${programme.id}`}
                          className="block truncate text-sm font-medium underline-offset-4 hover:underline"
                        >
                          {programme.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {university.name} · {university.country}
                        </p>
                      </div>
                      {unverified && requirements.length > 0 ? (
                        <Badge
                          variant="outline"
                          className="border-amber-500/50 text-amber-700 dark:text-amber-400"
                        >
                          Unverified reqs
                        </Badge>
                      ) : null}
                      <FitScore score={fit?.score ?? null} />
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">What to fix, in order</CardTitle>
            <CardDescription>
              Every unmet requirement across all targets, most severe first.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {allGaps.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No gaps right now — either everything is met, or fit hasn&apos;t
                been computed yet.
              </p>
            ) : (
              <ol className="space-y-2">
                {allGaps.map(({ gap, programme }) => (
                  <li key={gap.id} className="rounded-md border p-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <SeverityBadge severity={gap.severity as GapSeverity} />
                      <span>
                        {gap.currentValue ? `${gap.currentValue} → ` : ""}need{" "}
                        {gap.targetValue}
                      </span>
                      {gap.estimatedEffortWeeks ? (
                        <span className="text-xs text-muted-foreground">
                          ~{gap.estimatedEffortWeeks} wks
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      For{" "}
                      <Link
                        href={`/programmes/${programme.id}`}
                        className="underline underline-offset-4"
                      >
                        {programme.name}
                      </Link>
                      {gap.suggestedAction ? <> — {gap.suggestedAction}</> : null}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
