import { z } from "zod";

/**
 * Typed shapes for the `questions` table's jsonb columns (prompt/answerKey),
 * IELTS sections. User-uploaded library content is parsed into these same
 * schemas, so everything downstream (players, marking) has one input format.
 */

/* ------------------------------------------------------------------ */
/* Objective items (reading & listening)                               */
/* ------------------------------------------------------------------ */

export const tfngItemSchema = z.object({
  type: z.literal("tfng"),
  id: z.string().min(1),
  text: z.string().min(1),
});

export const mcqItemSchema = z.object({
  type: z.literal("mcq"),
  id: z.string().min(1),
  text: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(6),
});

export const gapItemSchema = z.object({
  type: z.literal("gap"),
  id: z.string().min(1),
  /** Sentence with the blank shown as ___ */
  text: z.string().min(1),
  /** IELTS-style instruction, e.g. "ONE WORD AND/OR A NUMBER" */
  wordLimit: z.string().min(1),
});

export const objectiveItemSchema = z.discriminatedUnion("type", [
  tfngItemSchema,
  mcqItemSchema,
  gapItemSchema,
]);
export type ObjectiveItem = z.infer<typeof objectiveItemSchema>;

/**
 * Accepted answers per item id, already in canonical form:
 * - tfng: "true" | "false" | "not given"
 * - mcq: zero-based option index as a string, e.g. "2"
 * - gap: one or more accepted strings (marker normalises before comparing)
 */
export const answerKeySchema = z.record(
  z.string(),
  z.array(z.string().min(1)).min(1),
);
export type AnswerKey = z.infer<typeof answerKeySchema>;

/* ------------------------------------------------------------------ */
/* Section prompts                                                     */
/* ------------------------------------------------------------------ */

export const readingPromptSchema = z.object({
  skill: z.literal("reading"),
  title: z.string().min(1),
  passage: z.string().min(1),
  items: z.array(objectiveItemSchema).min(1),
  /** Suggested time for the drill, minutes. */
  minutes: z.number().int().positive(),
});
export type ReadingPrompt = z.infer<typeof readingPromptSchema>;

export const listeningPromptSchema = z.object({
  skill: z.literal("listening"),
  title: z.string().min(1),
  /**
   * Scripted audio. Played via browser TTS for seed content; user-supplied
   * audio (M-later) will reference `questions.assets` storage keys instead.
   */
  transcript: z.string().min(1),
  items: z.array(objectiveItemSchema).min(1),
  minutes: z.number().int().positive(),
});
export type ListeningPrompt = z.infer<typeof listeningPromptSchema>;

export const writingPromptSchema = z.object({
  skill: z.literal("writing"),
  task: z.union([z.literal(1), z.literal(2)]),
  title: z.string().min(1),
  instruction: z.string().min(1),
  /** Task 1 only: the data being described, as a text table/summary. */
  data: z.string().optional(),
  minWords: z.number().int().positive(),
  minutes: z.number().int().positive(),
});
export type WritingPrompt = z.infer<typeof writingPromptSchema>;

export const speakingPromptSchema = z.object({
  skill: z.literal("speaking"),
  part: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: z.string().min(1),
  /** Part 1/3: examiner questions. Part 2: cue-card bullet points. */
  questions: z.array(z.string().min(1)).min(1),
  /** Part 2 only: preparation time before speaking. */
  prepSeconds: z.number().int().positive().optional(),
  /** Target speaking time. */
  speakSeconds: z.number().int().positive(),
});
export type SpeakingPrompt = z.infer<typeof speakingPromptSchema>;

export const ieltsPromptSchema = z.discriminatedUnion("skill", [
  readingPromptSchema,
  listeningPromptSchema,
  writingPromptSchema,
  speakingPromptSchema,
]);
export type IeltsPrompt = z.infer<typeof ieltsPromptSchema>;

/** Parse a questions.prompt jsonb value, throwing a descriptive error. */
export function parseIeltsPrompt(value: unknown): IeltsPrompt {
  return ieltsPromptSchema.parse(value);
}

export function parseAnswerKey(value: unknown): AnswerKey {
  return answerKeySchema.parse(value);
}
