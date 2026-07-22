import type { AnswerKey, ObjectiveItem } from "./content";

/**
 * Deterministic marker for objective IELTS items (reading/listening).
 * LLMs are never involved in marking objective sections.
 */

export interface ItemResult {
  itemId: string;
  correct: boolean;
  /** Canonical accepted answer(s), for the review screen. */
  expected: string[];
  given: string;
}

export interface MarkResult {
  perItem: ItemResult[];
  raw: number;
  total: number;
}

/**
 * Normalise a free-text answer for comparison: case, whitespace, punctuation
 * and a leading article are ignored. "The Beekeepers'  Assn." ≈ "beekeepers assn".
 */
export function normaliseAnswer(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,;:!?'"()\-–—/]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(a|an|the) /, "");
}

/**
 * Mark a set of objective items. Unanswered items are wrong, never skipped —
 * IELTS has no negative marking, so blank and wrong are equivalent.
 */
export function markObjective(
  items: ObjectiveItem[],
  answerKey: AnswerKey,
  answers: Record<string, string | undefined>,
): MarkResult {
  const perItem: ItemResult[] = items.map((item) => {
    const accepted = answerKey[item.id];
    if (!accepted || accepted.length === 0) {
      // A seed/content bug, not a user error — fail loudly.
      throw new Error(`no answer key for item ${item.id}`);
    }
    const given = answers[item.id] ?? "";
    const correct =
      item.type === "mcq" || item.type === "tfng"
        ? accepted.includes(given.trim().toLowerCase())
        : accepted.some((a) => normaliseAnswer(a) === normaliseAnswer(given));
    return { itemId: item.id, correct, expected: accepted, given };
  });

  return {
    perItem,
    raw: perItem.filter((r) => r.correct).length,
    total: items.length,
  };
}
