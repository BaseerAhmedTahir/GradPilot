/**
 * Speech-to-text abstraction. Mirrors the LLM provider split: adapters wrap
 * one vendor API and do no validation/logging; the shared wrapper in index.ts
 * owns timing, usage logging and error semantics. Swappable so the free-tier
 * Groq Whisper backend can be replaced without touching call sites.
 */

export interface TranscribeRequest {
  audio: Uint8Array;
  mimeType: string;
  fileName: string;
  /** Owner of the call, for usage attribution. */
  userId?: string | null;
}

export interface TranscribeRaw {
  text: string;
}

export interface AsrProvider {
  readonly name: string;
  readonly model: string;
  transcribe(req: TranscribeRequest): Promise<TranscribeRaw>;
}
