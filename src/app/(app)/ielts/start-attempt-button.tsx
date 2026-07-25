"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { startAttempt } from "./actions";

export function StartAttemptButton({ questionId }: { questionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            try {
              const { id } = await startAttempt(questionId);
              router.push(`/ielts/attempt/${id}`);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Could not start");
            }
          });
        }}
      >
        {pending ? "Starting…" : "Practice"}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
