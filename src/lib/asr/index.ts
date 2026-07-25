import { getEnv } from "@/lib/env";
import { logLlmUsage, type UsageLogger } from "@/lib/llm/usage";
import { GroqWhisperProvider } from "./groq";
import { MockAsrProvider } from "./mock";
import type { AsrProvider, TranscribeRequest } from "./types";

let cached: AsrProvider | undefined;

/** The configured ASR provider (singleton). `mock` is deterministic for CI. */
export function getAsr(): AsrProvider {
  if (cached) return cached;
  cached =
    getEnv().ASR_PROVIDER === "mock"
      ? new MockAsrProvider()
      : new GroqWhisperProvider();
  return cached;
}

export class AsrError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "AsrError";
  }
}

interface TranscribeArgs {
  req: TranscribeRequest;
  /** Overridable for tests. */
  provider?: AsrProvider;
  logger?: UsageLogger;
}

/**
 * Transcribe audio with timing + usage logging. Transcription calls share the
 * llm_usage table (provider column distinguishes them) so /admin/usage stays
 * the single cost ledger.
 */
export async function transcribe({
  req,
  provider = getAsr(),
  logger = logLlmUsage,
}: TranscribeArgs): Promise<string> {
  const started = Date.now();
  try {
    const result = await provider.transcribe(req);
    await logger({
      userId: req.userId,
      provider: provider.name,
      model: provider.model,
      operation: "transcribe_speaking",
      promptVersion: "n/a",
      costUsd: 0,
      latencyMs: Date.now() - started,
      status: "ok",
    });
    return result.text;
  } catch (error) {
    await logger({
      userId: req.userId,
      provider: provider.name,
      model: provider.model,
      operation: "transcribe_speaking",
      promptVersion: "n/a",
      costUsd: 0,
      latencyMs: Date.now() - started,
      status: "error",
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw new AsrError("Audio transcription failed", error);
  }
}
