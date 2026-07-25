/**
 * Client-safe text helpers. Kept separate from evaluate.ts so client
 * components (the writing editor's live word count) can import them without
 * pulling the LLM client and DB into the browser bundle.
 */

export function countWords(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}
