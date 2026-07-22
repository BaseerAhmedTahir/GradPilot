import { getEnv } from "@/lib/env";
import type { AsrProvider, TranscribeRaw, TranscribeRequest } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

/**
 * Groq-hosted Whisper (free tier). Called via plain fetch + multipart rather
 * than the groq-sdk — the endpoint is OpenAI-compatible and one call wide.
 */
export class GroqWhisperProvider implements AsrProvider {
  readonly name = "groq";
  readonly model = "whisper-large-v3-turbo";

  async transcribe(req: TranscribeRequest): Promise<TranscribeRaw> {
    const key = getEnv().GROQ_API_KEY;
    if (!key) {
      throw new Error("GROQ_API_KEY is not set — cannot transcribe audio");
    }

    const form = new FormData();
    form.append(
      "file",
      new Blob([Uint8Array.from(req.audio)], { type: req.mimeType }),
      req.fileName,
    );
    form.append("model", this.model);
    form.append("response_format", "json");
    // Speaking practice is English-only; pinning the language improves accuracy.
    form.append("language", "en");

    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Groq transcription failed (${res.status}): ${body.slice(0, 300)}`);
    }

    const json = (await res.json()) as { text?: unknown };
    if (typeof json.text !== "string") {
      throw new Error("Groq transcription returned no text field");
    }
    return { text: json.text };
  }
}
