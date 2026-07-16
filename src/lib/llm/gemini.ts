import { GoogleGenAI } from "@google/genai";
import { getEnv } from "@/lib/env";
import type { GenerateRequest, GenerateResult, LLMProvider } from "./types";

/**
 * Gemini adapter (Google AI Studio, free tier). Text + vision.
 *
 * Only redacted content should be passed here — the free tier may use inputs to
 * improve Google's models. Redaction happens upstream, in the extraction flow.
 */
export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly client: GoogleGenAI;

  constructor() {
    const env = getEnv();
    if (!env.GEMINI_API_KEY) {
      throw new Error(
        "GEMINI_API_KEY is not set. Add it to .env, or set LLM_PROVIDER=mock for tests.",
      );
    }
    this.model = env.GEMINI_MODEL;
    this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }

  async generate(req: GenerateRequest): Promise<GenerateResult> {
    const parts: Array<Record<string, unknown>> = [{ text: req.input }];
    for (const img of req.images ?? []) {
      parts.push({
        inlineData: { mimeType: img.mimeType, data: img.dataBase64 },
      });
    }

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: req.prompt.system,
        // Deterministic structured extraction.
        temperature: 0,
        responseMimeType: "application/json",
      },
    });

    const text = response.text ?? "";
    const meta = response.usageMetadata;
    return {
      text,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens: meta?.promptTokenCount,
        outputTokens: meta?.candidatesTokenCount,
        costUsd: 0, // free tier
      },
    };
  }
}
