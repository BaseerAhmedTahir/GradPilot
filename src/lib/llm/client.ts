import type { z } from "zod";
import { getEnv } from "@/lib/env";
import { GeminiProvider } from "./gemini";
import { MockProvider } from "./mock";
import type { GenerateRequest, LLMProvider } from "./types";
import { logLlmUsage, type UsageLogger } from "./usage";

let cached: LLMProvider | undefined;

/** The configured provider (singleton). `mock` is deterministic for tests/CI. */
export function getLLM(): LLMProvider {
  if (cached) return cached;
  cached = getEnv().LLM_PROVIDER === "mock" ? new MockProvider() : new GeminiProvider();
  return cached;
}

/** Thrown when structured output can't be parsed/validated after a retry. */
export class LlmError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

/**
 * Pull a JSON object/array out of model text, tolerating ```json fences or
 * surrounding prose. Returns the raw JSON substring, or the trimmed input.
 */
export function extractJsonBlock(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = text.search(/[[{]/);
  const lastBrace = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1).trim();
  }
  return text.trim();
}

interface StructuredArgs<T> {
  req: GenerateRequest;
  schema: z.ZodType<T>;
  /** Overridable for tests. */
  provider?: LLMProvider;
  logger?: UsageLogger;
}

/**
 * Generate structured output validated against a Zod schema.
 *
 * Contract from the build spec: parse failure → one retry with the error
 * appended → then a typed failure. Never a silent fallback. Every attempt is
 * logged to the usage table.
 */
export async function generateStructured<T>({
  req,
  schema,
  provider = getLLM(),
  logger = logLlmUsage,
}: StructuredArgs<T>): Promise<T> {
  const maxAttempts = 2;
  let lastError: unknown;
  let input = req.input;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const started = Date.now();
    let raw: Awaited<ReturnType<LLMProvider["generate"]>> | undefined;
    try {
      raw = await provider.generate({ ...req, input });
    } catch (error) {
      await logger({
        userId: req.userId,
        provider: provider.name,
        model: provider.model,
        operation: req.prompt.operation,
        promptVersion: req.prompt.version,
        latencyMs: Date.now() - started,
        costUsd: 0,
        status: "error",
        errorMessage: error instanceof Error ? error.message : String(error),
      });
      throw new LlmError("LLM request failed", error);
    }

    const parsed = safeParseJson(raw.text);
    const validated = parsed.ok ? schema.safeParse(parsed.value) : undefined;

    await logger({
      userId: req.userId,
      provider: raw.usage.provider,
      model: raw.usage.model,
      operation: req.prompt.operation,
      promptVersion: req.prompt.version,
      inputTokens: raw.usage.inputTokens,
      outputTokens: raw.usage.outputTokens,
      costUsd: raw.usage.costUsd,
      latencyMs: Date.now() - started,
      status: validated?.success ? "ok" : "parse_error",
      errorMessage: validated?.success
        ? undefined
        : (parsed.ok ? formatZodError(validated!.error) : parsed.error),
    });

    if (validated?.success) return validated.data;

    lastError = parsed.ok ? validated!.error : parsed.error;
    // Append the failure so the retry can correct itself.
    input = `${req.input}\n\nYour previous response could not be parsed as the required JSON. Error: ${
      parsed.ok ? formatZodError(validated!.error) : parsed.error
    }\nReturn ONLY valid JSON matching the schema.`;
  }

  throw new LlmError(
    `LLM output failed schema validation after ${maxAttempts} attempts`,
    lastError,
  );
}

function safeParseJson(
  text: string,
): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(extractJsonBlock(text)) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("; ");
}
