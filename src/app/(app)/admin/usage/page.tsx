import { desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { db } from "@/db";
import { llmUsage } from "@/db/schema";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function UsagePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Personal-first app: a user sees their own LLM usage. When roles arrive this
  // page gates on admin; for now it scopes to the signed-in user.
  const userId = session.user.id;

  const [totals] = await db
    .select({
      calls: sql<number>`count(*)::int`,
      inputTokens: sql<number>`coalesce(sum(${llmUsage.inputTokens}), 0)::int`,
      outputTokens: sql<number>`coalesce(sum(${llmUsage.outputTokens}), 0)::int`,
      costUsd: sql<number>`coalesce(sum(${llmUsage.costUsd}), 0)`,
      errors: sql<number>`count(*) filter (where ${llmUsage.status} <> 'ok')::int`,
    })
    .from(llmUsage)
    .where(eq(llmUsage.userId, userId));

  const rows = await db
    .select()
    .from(llmUsage)
    .where(eq(llmUsage.userId, userId))
    .orderBy(desc(llmUsage.createdAt))
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">LLM usage</h1>
        <p className="text-sm text-muted-foreground">
          Every model call is logged with tokens, latency, and cost. Free-tier
          calls cost $0 but are still recorded so the total is auditable.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Calls" value={totals?.calls ?? 0} />
        <Stat label="Input tokens" value={(totals?.inputTokens ?? 0).toLocaleString()} />
        <Stat label="Output tokens" value={(totals?.outputTokens ?? 0).toLocaleString()} />
        <Stat label="Total cost" value={`$${(totals?.costUsd ?? 0).toFixed(4)}`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent calls</CardTitle>
          <CardDescription>
            Last 100 calls · {totals?.errors ?? 0} non-OK
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Operation</TableHead>
                <TableHead>Provider / model</TableHead>
                <TableHead>Prompt</TableHead>
                <TableHead className="text-right">In</TableHead>
                <TableHead className="text-right">Out</TableHead>
                <TableHead className="text-right">ms</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">
                    No LLM calls yet.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {r.createdAt.toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.operation}</TableCell>
                    <TableCell className="text-xs">
                      {r.provider} / {r.model}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.promptVersion}</TableCell>
                    <TableCell className="text-right text-xs">{r.inputTokens ?? "—"}</TableCell>
                    <TableCell className="text-right text-xs">{r.outputTokens ?? "—"}</TableCell>
                    <TableCell className="text-right text-xs">{r.latencyMs}</TableCell>
                    <TableCell>
                      <span
                        className={
                          r.status === "ok"
                            ? "text-xs text-emerald-600"
                            : "text-xs text-destructive"
                        }
                        title={r.errorMessage ?? undefined}
                      >
                        {r.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}
