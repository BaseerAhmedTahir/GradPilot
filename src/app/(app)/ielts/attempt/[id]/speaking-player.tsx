"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SpeakingPrompt } from "@/lib/ielts/content";
import { submitSpeaking } from "../../actions";

type RecState = "idle" | "recording" | "recorded" | "denied";

export function SpeakingPlayer({
  attemptId,
  prompt,
}: {
  attemptId: string;
  prompt: SpeakingPrompt;
}) {
  const [recState, setRecState] = useState<RecState>("idle");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stream.getTracks().forEach((t) => t.stop());
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  useEffect(() => {
    if (recState !== "recording") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recState]);

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const recorded = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setBlob(recorded);
        setBlobUrl(URL.createObjectURL(recorded));
        setRecState("recorded");
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecState("recording");
    } catch {
      setRecState("denied");
    }
  }

  function submit(audio: Blob, fileName: string) {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.append("audio", new File([audio], fileName, { type: audio.type }));
      const result = await submitSpeaking(attemptId, {}, formData);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Speaking Part {prompt.part}: {prompt.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {prompt.part === 2
            ? `${(prompt.prepSeconds ?? 60) / 60} min to prepare, speak for up to ${Math.round(prompt.speakSeconds / 60)} min`
            : `Answer each question in a few sentences — aim for ${Math.round(prompt.speakSeconds / 60)} min total`}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {prompt.part === 2 ? "Cue card" : "Questions"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {prompt.part === 2 ? (
            <div className="text-sm leading-6">
              <p className="font-medium">{prompt.title}</p>
              <p className="mt-1 text-muted-foreground">You should say:</p>
              <ul className="list-disc pl-5">
                {prompt.questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          ) : (
            <ol className="list-decimal space-y-1 pl-5 text-sm leading-6">
              {prompt.questions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center gap-3">
            {recState !== "recording" ? (
              <Button type="button" onClick={startRecording} disabled={pending}>
                {recState === "recorded" ? "Re-record" : "Start recording"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={() => recorderRef.current?.stop()}
              >
                Stop recording
              </Button>
            )}
            {recState === "recording" && (
              <span className="font-mono text-sm tabular-nums text-destructive">
                ● {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
              </span>
            )}
            {recState === "recorded" && blobUrl && (
              <audio controls src={blobUrl} className="h-9" />
            )}
          </div>

          {recState === "denied" && (
            <p className="text-sm text-muted-foreground">
              Microphone unavailable. You can upload a recording instead.
            </p>
          )}

          <label className="block text-sm text-muted-foreground">
            …or upload a recording:{" "}
            <input
              type="file"
              accept="audio/*,.webm,.m4a,.mp3,.wav,.ogg"
              aria-label="Upload a recording"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) submit(file, file.name);
              }}
            />
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {recState === "recorded" && blob && (
            <Button
              type="button"
              disabled={pending}
              onClick={() => submit(blob, "speaking.webm")}
            >
              {pending ? "Transcribing & scoring…" : "Submit recording"}
            </Button>
          )}
          {pending && (
            <p className="text-xs text-muted-foreground">
              Transcribing your answer and scoring it — this can take a little
              while.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
