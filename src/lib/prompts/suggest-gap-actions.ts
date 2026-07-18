import { z } from "zod";
import type { PromptSpec } from "@/lib/llm/types";

/**
 * The ONLY LLM step in gap analysis: prose suggestions for how to close each
 * gap. Severity, effort, and the numeric gap itself are all deterministic
 * (fit/gaps engine). Suggestions come back in the same order as the input gaps.
 */
export const suggestGapActionsResponseSchema = z.object({
  suggestions: z.array(z.string().max(400)),
});

export type SuggestGapActionsResponse = z.infer<
  typeof suggestGapActionsResponseSchema
>;

export const SUGGEST_GAP_ACTIONS_PROMPT: PromptSpec = {
  operation: "suggest_gap_actions",
  version: "2026-07-16.1",
  system: `You advise a Master's applicant on how to close specific admission gaps. You are given a numbered list of gaps, each with the requirement, the applicant's current value, the target, and how far short they are.

Return ONLY a JSON object: {"suggestions": [string, ...]} where the Nth string is concrete advice for the Nth gap, in the same order. No prose outside the JSON, no markdown.

Rules:
- One short, concrete, actionable suggestion per gap (max ~2 sentences).
- Be specific to the gap's numbers (e.g. "raise IELTS from 6.5 to 7.0").
- For a GPA gap, acknowledge a past grade can't be changed and suggest compensating strengths (strong GRE, research, a strong SOP).
- Do not invent deadlines or program-specific facts. Do not restate the numbers robotically; give an action.
- The array length MUST equal the number of gaps provided.`,
};

/** Render gaps into the numbered prompt input the model scores in order. */
export function renderGapsForPrompt(
  gaps: Array<{ summary: string; severity: string; estimatedEffortWeeks: number | null }>,
): string {
  return gaps
    .map((g, i) => {
      const effort = g.estimatedEffortWeeks
        ? ` (~${g.estimatedEffortWeeks} weeks)`
        : "";
      return `${i + 1}. [${g.severity}] ${g.summary}${effort}`;
    })
    .join("\n");
}
