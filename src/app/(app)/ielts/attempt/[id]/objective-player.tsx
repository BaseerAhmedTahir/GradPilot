"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  ListeningPrompt,
  ObjectiveItem,
  ReadingPrompt,
} from "@/lib/ielts/content";
import { submitObjective, type SubmitState } from "../../actions";
import { Countdown } from "./countdown";

export function ObjectivePlayer({
  attemptId,
  prompt,
  startedAtMs,
}: {
  attemptId: string;
  prompt: ReadingPrompt | ListeningPrompt;
  startedAtMs: number;
}) {
  const [state, formAction, pending] = useActionState<SubmitState, FormData>(
    submitObjective.bind(null, attemptId),
    {},
  );

  return (
    <form action={formAction} className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{prompt.title}</h1>
          <p className="text-sm text-muted-foreground">
            {prompt.items.length} questions · suggested time {prompt.minutes} min
          </p>
        </div>
        <Countdown startedAtMs={startedAtMs} minutes={prompt.minutes} />
      </div>

      {prompt.skill === "reading" ? (
        <Card>
          <CardContent className="pt-6">
            <div className="whitespace-pre-wrap text-sm leading-6">
              {prompt.passage}
            </div>
          </CardContent>
        </Card>
      ) : (
        <TtsAudio transcript={prompt.transcript} />
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Questions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {prompt.items.map((item, i) => (
            <ItemInput key={item.id} item={item} index={i} />
          ))}
        </CardContent>
      </Card>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Marking…" : "Submit answers"}
      </Button>
    </form>
  );
}

function ItemInput({ item, index }: { item: ObjectiveItem; index: number }) {
  const name = `ans_${item.id}`;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">
        {index + 1}. {item.text}
        {item.type === "gap" && (
          <span className="ml-2 text-xs font-normal uppercase text-muted-foreground">
            {item.wordLimit}
          </span>
        )}
      </legend>
      {item.type === "tfng" && (
        <div className="flex gap-4">
          {(["true", "false", "not given"] as const).map((v) => (
            <label key={v} className="flex items-center gap-1.5 text-sm capitalize">
              <input type="radio" name={name} value={v} /> {v}
            </label>
          ))}
        </div>
      )}
      {item.type === "mcq" && (
        <div className="space-y-1.5">
          {item.options.map((opt, oi) => (
            <label key={oi} className="flex items-center gap-1.5 text-sm">
              <input type="radio" name={name} value={String(oi)} /> {opt}
            </label>
          ))}
        </div>
      )}
      {item.type === "gap" && (
        <Input name={name} className="max-w-xs" autoComplete="off" />
      )}
    </fieldset>
  );
}

/**
 * Plays the scripted dialogue via the browser's speech synthesis — the free
 * substitute for recorded audio on seed content. The transcript itself stays
 * hidden until the attempt is submitted.
 */
function TtsAudio({ transcript }: { transcript: string }) {
  const [status, setStatus] = useState<"idle" | "playing" | "done" | "unsupported">(
    "idle",
  );
  const linesRef = useRef<string[]>(
    transcript
      .split("\n")
      // Strip speaker labels — they are stage directions, not speech.
      .map((l) => l.replace(/^[A-Z]+:\s*/, "").trim())
      .filter(Boolean),
  );

  useEffect(() => {
    if (typeof window !== "undefined" && !("speechSynthesis" in window)) {
      setStatus("unsupported");
    }
    return () => window.speechSynthesis?.cancel();
  }, []);

  function play() {
    const synth = window.speechSynthesis;
    synth.cancel();
    setStatus("playing");
    const lines = linesRef.current;
    lines.forEach((line, i) => {
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.rate = 0.95;
      if (i === lines.length - 1) {
        utterance.onend = () => setStatus("done");
      }
      synth.speak(utterance);
    });
  }

  function stop() {
    window.speechSynthesis.cancel();
    setStatus("done");
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 pt-6">
        <p className="text-sm text-muted-foreground">
          {status === "unsupported"
            ? "Your browser does not support speech playback."
            : "Listen to the recording, then answer. In a real test you hear it once."}
        </p>
        {status !== "unsupported" && (
          <Button
            type="button"
            variant="outline"
            onClick={status === "playing" ? stop : play}
          >
            {status === "playing" ? "Stop" : status === "done" ? "Play again" : "Play audio"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
