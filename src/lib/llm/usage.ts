export interface UsageRecord {
  userId?: string | null;
  provider: string;
  model: string;
  operation: string;
  promptVersion: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd: number;
  latencyMs: number;
  status: "ok" | "parse_error" | "error";
  errorMessage?: string;
}

export type UsageLogger = (record: UsageRecord) => Promise<void>;

/** Persist one LLM call to the usage log. Never throws into the caller. */
export const logLlmUsage: UsageLogger = async (record) => {
  try {
    // Lazy import so the DB (and env parsing) load only when actually logging —
    // keeps unit tests that inject their own logger free of DB/env setup.
    const { db } = await import("@/db");
    const { llmUsage } = await import("@/db/schema");
    await db.insert(llmUsage).values({
      userId: record.userId ?? null,
      provider: record.provider,
      model: record.model,
      operation: record.operation,
      promptVersion: record.promptVersion,
      inputTokens: record.inputTokens ?? null,
      outputTokens: record.outputTokens ?? null,
      costUsd: record.costUsd,
      latencyMs: record.latencyMs,
      status: record.status,
      errorMessage: record.errorMessage ?? null,
    });
  } catch (error) {
    // Usage logging is best-effort; a logging failure must not fail the request.
    console.error("Failed to write llm_usage record", error);
  }
};
