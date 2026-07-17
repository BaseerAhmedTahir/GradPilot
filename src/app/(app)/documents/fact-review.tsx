"use client";

import { Check, Pencil, Undo2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { ConfidenceBadge } from "@/components/confidence-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FACT_KEY_LABELS } from "@/lib/profile/mapping";
import type { FactKey } from "@/lib/prompts/extract-facts";
import { confirmFact, dismissFact, editFact } from "./actions";

export interface FactView {
  id: string;
  key: string;
  value: string;
  confidence: number;
  sourceSpan: string | null;
  confirmedAt: string | null;
  dismissedAt: string | null;
}

export function FactRow({ fact }: { fact: FactView }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fact.value);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const label = FACT_KEY_LABELS[fact.key as FactKey] ?? fact.key;
  const confirmed = !!fact.confirmedAt;
  const dismissed = !!fact.dismissedAt && !confirmed;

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
        <span className="text-sm font-medium">{label}</span>
        <ConfidenceBadge confidence={fact.confidence} />
        {confirmed ? (
          <Badge className="bg-emerald-600 hover:bg-emerald-600">Confirmed</Badge>
        ) : dismissed ? (
          <Badge variant="secondary">Dismissed</Badge>
        ) : (
          <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-400">
            Needs review
          </Badge>
        )}
      </div>

      <div className="mt-2">
        {editing ? (
          <div className="flex items-center gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-8"
              aria-label={`Edit ${label}`}
            />
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  await editFact(fact.id, draft);
                  setEditing(false);
                })
              }
            >
              Save
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => {
                setDraft(fact.value);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <p className="text-sm">{fact.value}</p>
        )}
      </div>

      {fact.sourceSpan ? (
        <blockquote className="mt-2 border-l-2 pl-3 text-xs text-muted-foreground">
          “{fact.sourceSpan}”
        </blockquote>
      ) : (
        <p className="mt-2 text-xs italic text-muted-foreground">
          No source snippet provided.
        </p>
      )}

      {!editing ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {!confirmed ? (
            <Button
              size="sm"
              disabled={pending}
              onClick={() => run(() => confirmFact(fact.id))}
            >
              <Check className="size-4" /> Confirm to profile
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" /> Edit
          </Button>
          {!dismissed ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => dismissFact(fact.id))}
            >
              <X className="size-4" /> Dismiss
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => confirmFact(fact.id))}
            >
              <Undo2 className="size-4" /> Restore
            </Button>
          )}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  );
}
