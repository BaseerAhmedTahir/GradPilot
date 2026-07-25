"use client";

import { useEffect, useState } from "react";

/**
 * Counts down from a server-authoritative start time — refresh-safe because
 * the deadline derives from the attempt row, not client state.
 */
export function Countdown({
  startedAtMs,
  minutes,
}: {
  startedAtMs: number;
  minutes: number;
}) {
  const deadline = startedAtMs + minutes * 60_000;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const remainingMs = deadline - now;
  const overtime = remainingMs < 0;
  const absMs = Math.abs(remainingMs);
  const mm = Math.floor(absMs / 60_000);
  const ss = Math.floor((absMs % 60_000) / 1000)
    .toString()
    .padStart(2, "0");

  return (
    <span
      className={`font-mono text-sm tabular-nums ${
        overtime ? "text-destructive" : remainingMs < 120_000 ? "text-amber-600" : ""
      }`}
      aria-label="time remaining"
    >
      {overtime ? "+" : ""}
      {mm}:{ss}
      {overtime && " over"}
    </span>
  );
}
