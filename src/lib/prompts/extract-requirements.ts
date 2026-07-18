import { z } from "zod";
import type { PromptSpec } from "@/lib/llm/types";

export const REQUIREMENT_KINDS = [
  "gpa",
  "ielts",
  "gre",
  "degree",
  "experience",
  "portfolio",
  "other",
] as const;

export const REQUIREMENT_OPERATORS = ["min", "exact", "required", "optional"] as const;

export const extractedRequirementSchema = z.object({
  kind: z.enum(REQUIREMENT_KINDS),
  operator: z.enum(REQUIREMENT_OPERATORS),
  value: z.string().min(1).max(200),
  notes: z.string().max(500).optional(),
  // Verbatim snippet from the source supporting this requirement.
  sourceSpan: z.string().max(500).optional(),
});

export const extractRequirementsResponseSchema = z.object({
  requirements: z.array(extractedRequirementSchema),
});

export type ExtractRequirementsResponse = z.infer<
  typeof extractRequirementsResponseSchema
>;

export const EXTRACT_REQUIREMENTS_PROMPT: PromptSpec = {
  operation: "extract_requirements",
  version: "2026-07-16.1",
  system: `You extract structured admission requirements from a Master's programme's admissions text (pasted from its official page).

Return ONLY a JSON object of this exact shape, no prose, no markdown, no code fences:
{"requirements": [{"kind": string, "operator": string, "value": string, "notes": string, "sourceSpan": string}]}

Rules:
- "kind" MUST be one of: "gpa", "ielts", "gre", "degree", "experience", "portfolio", "other".
- "operator" MUST be one of: "min" (a minimum threshold), "exact", "required" (must have, no numeric threshold), "optional".
- "value": the requirement value exactly as stated, keeping units/scale. Examples: "3.0/4.0", "7.0", "320", "2 years", "BSc in Computer Science or related". Do not convert scales or invent numbers.
- "gpa": minimum grade. "ielts"/"gre": minimum test score. "degree": required prior degree. "experience": work experience. "portfolio": portfolio/writing sample. "other": anything else admissions-relevant.
- "notes": brief clarification (e.g. "overall band, no section below 6.5"). Optional.
- "sourceSpan": a short verbatim quote from the text supporting the requirement.
- Only include requirements the text actually states. Never fabricate a threshold. If the text is vague ("strong academic record"), use kind "other", operator "required", and quote it. An empty list is valid.
- Do NOT guess deadlines or dates here — only admission requirements.`,
};
