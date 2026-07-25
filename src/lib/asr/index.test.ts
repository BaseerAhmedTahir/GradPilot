import { describe, expect, it, vi } from "vitest";
import { AsrError, transcribe } from "./index";
import { MockAsrProvider } from "./mock";
import type { UsageRecord } from "@/lib/llm/usage";

const req = {
  audio: new Uint8Array([1, 2, 3]),
  mimeType: "audio/webm",
  fileName: "answer.webm",
  userId: "user-1",
};

describe("transcribe", () => {
  it("returns text and logs an ok usage record", async () => {
    const records: UsageRecord[] = [];
    const text = await transcribe({
      req,
      provider: new MockAsrProvider(),
      logger: async (r) => {
        records.push(r);
      },
    });
    expect(text).toMatch(/early morning/);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      provider: "mock",
      operation: "transcribe_speaking",
      status: "ok",
      costUsd: 0,
      userId: "user-1",
    });
  });

  it("logs an error record and throws AsrError on provider failure", async () => {
    const records: UsageRecord[] = [];
    const failing = {
      name: "groq",
      model: "whisper-large-v3-turbo",
      transcribe: vi.fn().mockRejectedValue(new Error("429 rate limited")),
    };
    await expect(
      transcribe({
        req,
        provider: failing,
        logger: async (r) => {
          records.push(r);
        },
      }),
    ).rejects.toThrow(AsrError);
    expect(records[0]).toMatchObject({
      status: "error",
      errorMessage: "429 rate limited",
    });
  });
});
