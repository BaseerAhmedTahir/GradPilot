import { CircleCheck, CircleHelp, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type VerificationStatus = "unverified" | "human_verified" | "stale";

/**
 * Non-negotiable UX rule: anything not human_verified renders visually
 * distinct — a badge, not a footnote — and is never used for notifications.
 */
export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === "human_verified") {
    return (
      <Badge className="gap-1 bg-emerald-600 hover:bg-emerald-600">
        <CircleCheck className="size-3" /> Verified
      </Badge>
    );
  }
  if (status === "stale") {
    return (
      <Badge variant="destructive" className="gap-1">
        <TriangleAlert className="size-3" /> Stale — recheck
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 border-amber-500/50 text-amber-700 dark:text-amber-400",
      )}
    >
      <CircleHelp className="size-3" /> Unverified
    </Badge>
  );
}
