/** A versioned prompt. Prompts live in src/lib/prompts, never inlined at call sites. */
export interface PromptSpec {
  /** Stable id, e.g. "extract_facts". */
  operation: string;
  /** Bump when the prompt text changes so usage logs stay attributable. */
  version: string;
  system: string;
}

export interface GenerateRequest {
  prompt: PromptSpec;
  /** User-turn content (already redacted before reaching a remote provider). */
  input: string;
  /** Optional images (base64) for vision models. */
  images?: Array<{ mimeType: string; dataBase64: string }>;
  /** Owner of the call, for usage attribution. May be null for system calls. */
  userId?: string | null;
}

export interface GenerateResult {
  /** Raw model text output (expected to be JSON for structured calls). */
  text: string;
  usage: {
    provider: string;
    model: string;
    inputTokens?: number;
    outputTokens?: number;
    /** USD. 0 on free tiers, still recorded. */
    costUsd: number;
  };
}

/**
 * A raw text-generation provider. Adapters wrap a single vendor SDK and do no
 * validation — the structured/retry/logging layer lives in `client.ts` so it is
 * shared across providers and testable against a mock.
 */
export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  generate(req: GenerateRequest): Promise<GenerateResult>;
}
