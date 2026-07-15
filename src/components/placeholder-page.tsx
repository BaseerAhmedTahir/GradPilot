import { Badge } from "@/components/ui/badge";

export function PlaceholderPage({
  title,
  description,
  milestone,
}: {
  title: string;
  description: string;
  milestone: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <Badge variant="secondary">Coming in {milestone}</Badge>
      </div>
      <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
