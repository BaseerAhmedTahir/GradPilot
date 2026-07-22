import { z } from "zod";
import type { PromptSpec } from "@/lib/llm/types";

/** A band on the 0–9 scale in half steps. */
export const bandValueSchema = z
  .number()
  .min(0)
  .max(9)
  .refine((b) => (b * 2) % 1 === 0, "band must be in half steps");

export const criterionScoreSchema = z.object({
  criterion: z.string().min(1),
  band: bandValueSchema,
  /** Grounded in the descriptors, quoting evidence from the candidate text. */
  justification: z.string().min(1).max(1200),
  /** One concrete, actionable improvement. */
  suggestedFix: z.string().max(600).optional(),
});
export type CriterionScore = z.infer<typeof criterionScoreSchema>;

export const evaluateWritingResponseSchema = z.object({
  scores: z.array(criterionScoreSchema).length(4),
  overallComment: z.string().min(1).max(1500),
});
export type EvaluateWritingResponse = z.infer<typeof evaluateWritingResponseSchema>;

export const EVALUATE_WRITING_PROMPT: PromptSpec = {
  operation: "evaluate_writing",
  version: "2026-07-20.1",
  system: `You are an experienced IELTS writing examiner. You assess ONE candidate response against the four assessment criteria whose band descriptors are provided in the input.

Return ONLY a JSON object of this exact shape, no prose, no markdown, no code fences:
{"scores": [{"criterion": string, "band": number, "justification": string, "suggestedFix": string}], "overallComment": string}

Rules:
- Score EXACTLY the four criteria named in the input's "criteria" — use those names verbatim, one score each.
- "band": 0–9 in half steps. Judge against the provided descriptors, not your own scale. Be calibrated: a competent but flawed response is band 6–6.5, not 8. Reserve 8+ for genuinely rare quality.
- "justification": 2–4 sentences grounding the band in the descriptors and quoting short evidence from the candidate's text.
- "suggestedFix": the single most valuable concrete improvement for that criterion.
- "overallComment": 2–4 sentences: strongest aspect, weakest aspect, and the one change that would raise the band most.
- If the response is off-topic, memorised, or far under length, reflect that in Task Achievement/Task Response as the descriptors require.
- Placeholders like [EMAIL] or [PHONE] in the text are pre-redacted personal data — ignore them, do not penalise them.`,
};
