import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { extractJsonBlock, generateStructured, LlmError } from "./client";
import type { GenerateRequest, GenerateResult, LLMProvider } from "./types";

const schema = z.object({ answer: z.string() });

const req: GenerateRequest = {
  prompt: { operation: "test_op", version: "1", system: "sys" },
  input: "hello",
  userId: null,
};

function providerReturning(...texts: string[]): LLMProvider {
  let call = 0;
  return {
    name: "stub",
    model: "stub-1",
    async generate(): Promise<GenerateResult> {
      const text = texts[Math.min(call, texts.length - 1)]!;
      call += 1;
      return {
        text,
        usage: { provider: "stub", model: "stub-1", costUsd: 0 },
      };
    },
  };
}

describe("extractJsonBlock", () => {
  it("strips ```json fences", () => {
    expect(extractJsonBlock('```json\n{"a":1}\n```')).toBe('{"a":1}');
  });
  it("pulls JSON out of surrounding prose", () => {
    expect(extractJsonBlock('Sure! {"a":1} done')).toBe('{"a":1}');
  });
  it("handles arrays", () => {
    expect(extractJsonBlock("[1,2,3]")).toBe("[1,2,3]");
  });
});

describe("generateStructured", () => {
  it("parses and validates a well-formed response", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    const result = await generateStructured({
      req,
      schema,
      provider: providerReturning('{"answer":"42"}'),
      logger,
    });
    expect(result).toEqual({ answer: "42" });
    expect(logger).toHaveBeenCalledTimes(1);
    expect(logger.mock.calls[0]![0].status).toBe("ok");
  });

  it("retries once when the first response is malformed, then succeeds", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    const provider = providerReturning("not json at all", '{"answer":"ok"}');
    const spy = vi.spyOn(provider, "generate");
    const result = await generateStructured({ req, schema, provider, logger });
    expect(result).toEqual({ answer: "ok" });
    expect(spy).toHaveBeenCalledTimes(2);
    // First attempt logged as parse_error, second as ok.
    expect(logger.mock.calls[0]![0].status).toBe("parse_error");
    expect(logger.mock.calls[1]![0].status).toBe("ok");
  });

  it("appends the parse error to the retry input", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    const provider = providerReturning("garbage", '{"answer":"ok"}');
    const spy = vi.spyOn(provider, "generate");
    await generateStructured({ req, schema, provider, logger });
    const secondInput = spy.mock.calls[1]![0].input;
    expect(secondInput).toContain("could not be parsed");
    expect(secondInput).toContain("ONLY valid JSON");
  });

  it("throws a typed error after two bad attempts", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    const provider = providerReturning("nope", "still nope");
    await expect(
      generateStructured({ req, schema, provider, logger }),
    ).rejects.toBeInstanceOf(LlmError);
    expect(logger).toHaveBeenCalledTimes(2);
  });

  it("rejects a schema-invalid but JSON-valid response", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    // Valid JSON, wrong shape (answer must be a string).
    const provider = providerReturning('{"answer":123}', '{"answer":123}');
    await expect(
      generateStructured({ req, schema, provider, logger }),
    ).rejects.toBeInstanceOf(LlmError);
  });

  it("wraps a provider network error as LlmError and logs it", async () => {
    const logger = vi.fn().mockResolvedValue(undefined);
    const provider: LLMProvider = {
      name: "boom",
      model: "boom-1",
      async generate(): Promise<GenerateResult> {
        throw new Error("network down");
      },
    };
    await expect(
      generateStructured({ req, schema, provider, logger }),
    ).rejects.toBeInstanceOf(LlmError);
    expect(logger.mock.calls[0]![0].status).toBe("error");
  });
});
