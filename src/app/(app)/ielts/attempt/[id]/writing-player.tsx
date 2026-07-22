"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { WritingPrompt } from "@/lib/ielts/content";
import { countWords } from "@/lib/ielts/evaluate";
import { submitWriting, type SubmitState } from "../../actions";
import { Countdown } from "./countdown";

export function WritingPlayer({
  attemptId,
  prompt,
  startedAtMs,
}: {
  attemptId: string;
  prompt: WritingPrompt;
  startedAtMs: number;
}) {
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(
    submitWriting.bind(null, attemptId),
    {},
  );
  const [essay, setEssay] = useState("");
  const words = countWords(essay);

  return (
    <form action={formAction} className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Writing Task {prompt.task}: {prompt.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            At least {prompt.minWords} words · about {prompt.minutes} minutes
          </p>
        </div>
        <Countdown startedAtMs={startedAtMs} minutes={prompt.minutes} />
      </div>

      <Card>
        <CardContent className="space-y-3 pt-6 text-sm leading-6">
          <p>{prompt.instruction}</p>
          {prompt.data && (
            <pre className="rounded-md bg-muted p-3 font-mono text-xs">
              {prompt.data}
            </pre>
          )}
        </CardContent>
      </Card>

      <div className="space-y-1">
        <Textarea
          name="essay"
          value={essay}
          onChange={(e) => setEssay(e.target.value)}
          rows={16}
          placeholder="Write your response here…"
          aria-label="Your response"
        />
        <p
          className={`text-right text-xs tabular-nums ${
            words < prompt.minWords ? "text-muted-foreground" : "text-emerald-600"
          }`}
        >
          {words} / {prompt.minWords} words
        </p>
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Scoring…" : "Submit for feedback"}
      </Button>
      {pending && (
        <p className="text-xs text-muted-foreground">
          Sending to the examiner model — this can take a few seconds.
        </p>
      )}
    </form>
  );
}
