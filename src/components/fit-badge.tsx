import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { GapSeverity } from "@/lib/fit/gaps";

export function FitScore({ score }: { score: number | null }) {
  if (score === null) {
    return <span className="text-sm text-muted-foreground">Not computed</span>;
  }
  const tone =
    score >= 75
      ? "text-emerald-600"
      : score >= 50
        ? "text-amber-600"
        : "text-red-600";
  return (
    <span className={cn("text-2xl font-semibold tabular-nums", tone)}>
      {score}
      <span className="text-sm font-normal text-muted-foreground">/100</span>
    </span>
  );
}

const SEVERITY_STYLE: Record<GapSeverity, string> = {
  blocker: "border-red-500/50 text-red-700 dark:text-red-400",
  weakness: "border-amber-500/50 text-amber-700 dark:text-amber-400",
  nice: "border-input text-muted-foreground",
};

export function SeverityBadge({ severity }: { severity: GapSeverity }) {
  return (
    <Badge variant="outline" className={cn("capitalize", SEVERITY_STYLE[severity])}>
      {severity}
    </Badge>
  );
}
