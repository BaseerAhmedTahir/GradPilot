import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET is required"),
  // LLM providers are free-tier (Gemini for text+vision, Groq for audio).
  // Keys are optional so the app boots without them; a call fails loudly if its
  // key is missing. `mock` selects a deterministic provider for tests/CI.
  LLM_PROVIDER: z.enum(["gemini", "mock"]).default("gemini"),
  GEMINI_API_KEY: z.string().optional(),
  // 2.0-flash has no free-tier quota anymore; 2.5-flash does.
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  GROQ_API_KEY: z.string().optional(),
  // Speech-to-text for IELTS Speaking. `mock` is deterministic for tests/CI.
  ASR_PROVIDER: z.enum(["groq", "mock"]).default("groq"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${issues}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Lazily parsed so importing this module (e.g. in tests) has no side effects. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
