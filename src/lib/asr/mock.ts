import type { AsrProvider, TranscribeRaw, TranscribeRequest } from "./types";

/**
 * Deterministic ASR for tests/CI (ASR_PROVIDER=mock). Returns a fixed
 * transcript so the speaking flow runs without audio hardware or a network
 * call. Never asserts transcription quality.
 */
export class MockAsrProvider implements AsrProvider {
  readonly name = "mock";
  readonly model = "mock-whisper";

  async transcribe(req: TranscribeRequest): Promise<TranscribeRaw> {
    void req;
    return {
      text:
        "Well, the part of the day I enjoy most is early morning, because the " +
        "house is quiet and I can plan my work before anyone needs me. My " +
        "routine has changed quite a lot since I started studying for my " +
        "master's applications — I used to decide things as I went, but now I " +
        "plan the whole day in advance, otherwise nothing gets finished.",
    };
  }
}
