import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const validEnv = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  AUTH_SECRET: "secret",
};

describe("parseEnv", () => {
  it("parses a valid environment", () => {
    const env = parseEnv(validEnv);
    expect(env.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(env.REDIS_URL).toBe("redis://localhost:6379"); // default
  });

  it("throws with a readable message when DATABASE_URL is missing", () => {
    expect(() => parseEnv({ AUTH_SECRET: "secret" })).toThrow(/DATABASE_URL/);
  });

  it("throws when AUTH_SECRET is missing", () => {
    expect(() =>
      parseEnv({ DATABASE_URL: validEnv.DATABASE_URL }),
    ).toThrow(/AUTH_SECRET/);
  });

  it("keeps LLM API keys optional and defaults the provider", () => {
    const env = parseEnv(validEnv);
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.GROQ_API_KEY).toBeUndefined();
    expect(env.LLM_PROVIDER).toBe("gemini");
  });
});
