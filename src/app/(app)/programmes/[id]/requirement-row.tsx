"use client";

import { Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { VerificationBadge, type VerificationStatus } from "@/components/verification-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteRequirement, setRequirementVerified } from "../actions";

export interface RequirementView {
  id: string;
  kind: string;
  operator: string;
  value: string;
  notes: string | null;
  sourceUrl: string;
  verificationStatus: VerificationStatus;
}

export function RequirementRow({ req }: { req: RequirementView }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const verified = req.verificationStatus === "human_verified";
  // Optimistic: the checkbox flips immediately; the server round-trip and
  // revalidation reconcile it (and it reverts automatically on error).
  const [optimisticVerified, setOptimisticVerified] = useOptimistic(verified);

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  return (
    <li className="rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary" className="uppercase">{req.kind}</Badge>
        <Badge variant="outline" className="capitalize">{req.operator}</Badge>
        <span className="text-sm font-medium">{req.value}</span>
        <VerificationBadge
          status={optimisticVerified ? "human_verified" : req.verificationStatus === "stale" ? "stale" : "unverified"}
        />
        <span className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            aria-label="Delete requirement"
            onClick={() => run(() => deleteRequirement(req.id))}
          >
            <Trash2 className="size-4" />
          </Button>
        </span>
      </div>
      {req.notes ? (
        <p className="mt-1 text-xs text-muted-foreground">{req.notes}</p>
      ) : null}
      <p className="mt-1 text-xs text-muted-foreground">
        Source:{" "}
        <a
          href={req.sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-4"
        >
          {req.sourceUrl}
        </a>
      </p>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={optimisticVerified}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setError(null);
            startTransition(async () => {
              setOptimisticVerified(next);
              try {
                await setRequirementVerified(req.id, next);
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Something went wrong",
                );
              }
            });
          }}
        />
        I checked this on the page myself
      </label>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  );
}
