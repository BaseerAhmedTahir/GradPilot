import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Every LLM-derived value shows its confidence. Low-confidence values are
 * visually distinct (a badge, not a footnote) per the UX rules.
 */
export function ConfidenceBadge({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  const level = confidence >= 0.85 ? "high" : confidence >= 0.6 ? "medium" : "low";
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-mono text-xs",
        level === "high" && "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
        level === "medium" && "border-amber-500/40 text-amber-700 dark:text-amber-400",
        level === "low" && "border-red-500/40 text-red-700 dark:text-red-400",
      )}
      title={`Model confidence: ${pct}%`}
    >
      {pct}% confident
    </Badge>
  );
}
