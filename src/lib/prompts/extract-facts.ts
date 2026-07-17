import { z } from "zod";
import type { PromptSpec } from "@/lib/llm/types";

/**
 * Keys we accept from extraction. These map to Profile columns downstream; any
 * other key is dropped so the model can't invent profile fields.
 */
export const FACT_KEYS = [
  "degree",
  "institution",
  "cgpa",
  "grad_year",
  "work_months",
  "publications",
] as const;

export type FactKey = (typeof FACT_KEYS)[number];

export const extractedFactSchema = z.object({
  key: z.enum(FACT_KEYS),
  value: z.string().min(1).max(300),
  confidence: z.number().min(0).max(1),
  // Verbatim snippet from the document supporting this fact.
  sourceSpan: z.string().max(500).optional(),
});

export const extractFactsResponseSchema = z.object({
  facts: z.array(extractedFactSchema),
});

export type ExtractFactsResponse = z.infer<typeof extractFactsResponseSchema>;

export const EXTRACT_FACTS_PROMPT: PromptSpec = {
  operation: "extract_facts",
  version: "2026-07-16.1",
  system: `You extract structured academic facts from a candidate's document (CV, transcript, degree certificate, or reference letter). The text may contain [REDACTED_*] placeholders where personal identifiers were removed before you received it — ignore them.

Return ONLY a JSON object of this exact shape, with no prose, no markdown, no code fences:
{"facts": [{"key": string, "value": string, "confidence": number, "sourceSpan": string}]}

Rules:
- "key" MUST be one of: "degree", "institution", "cgpa", "grad_year", "work_months", "publications". Emit nothing else.
- "degree": the candidate's highest completed or in-progress degree, e.g. "BSc Computer Science".
- "institution": the awarding institution's full name.
- "cgpa": the grade exactly as written, keeping the scale, e.g. "3.42/4.0" or "First Class". Do not convert scales.
- "grad_year": the 4-digit graduation year as a string.
- "work_months": total professional work experience in whole months, as a string of digits.
- "publications": count of publications, as a string of digits.
- "confidence" is your 0..1 certainty that the value is correct and supported by the text.
- "sourceSpan" is a short verbatim quote from the text that supports the fact.
- Only include a fact if the text supports it. Omit anything you would have to guess. Never fabricate. An empty list is valid.
- Emit at most one fact per key (the best-supported one).`,
};
