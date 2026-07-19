"use client";

import { useOptimistic, useState, useTransition } from "react";
import { VerificationBadge, type VerificationStatus } from "@/components/verification-badge";
import { setIntakeVerified } from "../actions";

export interface IntakeView {
  id: string;
  term: string;
  deadlineAt: string | null;
  sourceUrl: string;
  verificationStatus: VerificationStatus;
}

export function IntakeRow({ intake }: { intake: IntakeView }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const verified = intake.verificationStatus === "human_verified";
  // Optimistic: flips immediately, reconciled by revalidation, reverts on error.
  const [optimisticVerified, setOptimisticVerified] = useOptimistic(verified);

  return (
    <li className="rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{intake.term}</span>
        <span className="text-sm text-muted-foreground">
          {intake.deadlineAt
            ? `Deadline: ${new Date(intake.deadlineAt).toLocaleDateString()}`
            : "No deadline set"}
        </span>
        <VerificationBadge
          status={optimisticVerified ? "human_verified" : intake.verificationStatus === "stale" ? "stale" : "unverified"}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Source:{" "}
        <a
          href={intake.sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-4"
        >
          {intake.sourceUrl}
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
                await setIntakeVerified(intake.id, next);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Failed");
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
