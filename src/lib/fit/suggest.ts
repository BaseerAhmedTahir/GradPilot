import { generateStructured } from "@/lib/llm/client";
import {
  renderGapsForPrompt,
  suggestGapActionsResponseSchema,
  SUGGEST_GAP_ACTIONS_PROMPT,
} from "@/lib/prompts/suggest-gap-actions";
import type { Gap } from "./gaps";

/**
 * Best-effort LLM prose for how to close each gap, aligned by index to the
 * input. Returns an array the same length as `gaps` (missing entries null).
 * Never throws — gap classification is deterministic and must not depend on
 * the model being reachable.
 */
export async function suggestGapActions(
  gaps: Gap[],
  userId: string | null,
): Promise<Array<string | null>> {
  if (gaps.length === 0) return [];
  try {
    const result = await generateStructured({
      req: {
        prompt: SUGGEST_GAP_ACTIONS_PROMPT,
        input: renderGapsForPrompt(gaps),
        userId,
      },
      schema: suggestGapActionsResponseSchema,
    });
    return gaps.map((_, i) => result.suggestions[i] ?? null);
  } catch {
    return gaps.map(() => null);
  }
}
