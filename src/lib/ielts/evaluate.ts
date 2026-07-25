import { generateStructured } from "@/lib/llm/client";
import type { LLMProvider } from "@/lib/llm/types";
import type { UsageLogger } from "@/lib/llm/usage";
import {
  EVALUATE_SPEAKING_PROMPT,
  evaluateSpeakingResponseSchema,
} from "@/lib/prompts/evaluate-speaking";
import {
  EVALUATE_WRITING_PROMPT,
  evaluateWritingResponseSchema,
  type CriterionScore,
} from "@/lib/prompts/evaluate-writing";
import { redactPII } from "@/lib/redaction";
import { criterionAverageBand } from "./bands";
import type { SpeakingPrompt, WritingPrompt } from "./content";
import { countWords } from "./text";

// Re-exported so server-side callers (actions.ts) keep a single import site.
export { countWords };

/** Band descriptors for one criterion, as stored in the rubrics table. */
export interface RubricInput {
  criterionName: string;
  bandDescriptors: Record<string, string>;
}

export interface EvaluationResult {
  scores: CriterionScore[];
  overallComment: string;
  /** Section band: equally weighted criteria, rounded down to a half band. */
  band: number;
}

interface CommonArgs {
  userId?: string | null;
  /** Overridable for tests. */
  provider?: LLMProvider;
  logger?: UsageLogger;
}

/**
 * The criteria the model returns must be exactly the rubric's criteria —
 * anything else means the judgement is not grounded in the descriptors, which
 * is a retryable parse failure, not data.
 */
function assertCriteriaMatch(scores: CriterionScore[], rubrics: RubricInput[]): void {
  const got = scores.map((s) => s.criterion).sort();
  const want = rubrics.map((r) => r.criterionName).sort();
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    throw new Error(
      `criteria mismatch: model scored [${got.join(", ")}], rubric defines [${want.join(", ")}]`,
    );
  }
}

export async function evaluateWriting({
  prompt,
  essay,
  rubrics,
  userId,
  provider,
  logger,
}: CommonArgs & {
  prompt: WritingPrompt;
  essay: string;
  rubrics: RubricInput[];
}): Promise<EvaluationResult> {
  const { redactedText } = redactPII(essay);
  const wordCount = countWords(essay);

  const input = JSON.stringify({
    task: prompt.task,
    instruction: prompt.instruction,
    data: prompt.data,
    minWords: prompt.minWords,
    wordCount,
    criteria: rubrics.map((r) => r.criterionName),
    bandDescriptors: Object.fromEntries(
      rubrics.map((r) => [r.criterionName, r.bandDescriptors]),
    ),
    candidateResponse: redactedText,
  });

  const result = await generateStructured({
    req: { prompt: EVALUATE_WRITING_PROMPT, input, userId },
    schema: evaluateWritingResponseSchema,
    provider,
    logger,
  });

  assertCriteriaMatch(result.scores, rubrics);
  return {
    ...result,
    band: criterionAverageBand(result.scores.map((s) => s.band)),
  };
}

export async function evaluateSpeaking({
  prompt,
  transcript,
  rubrics,
  userId,
  provider,
  logger,
}: CommonArgs & {
  prompt: SpeakingPrompt;
  transcript: string;
  rubrics: RubricInput[];
}): Promise<EvaluationResult> {
  const { redactedText } = redactPII(transcript);

  const input = JSON.stringify({
    part: prompt.part,
    title: prompt.title,
    questions: prompt.questions,
    criteria: rubrics.map((r) => r.criterionName),
    bandDescriptors: Object.fromEntries(
      rubrics.map((r) => [r.criterionName, r.bandDescriptors]),
    ),
    transcript: redactedText,
  });

  const result = await generateStructured({
    req: { prompt: EVALUATE_SPEAKING_PROMPT, input, userId },
    schema: evaluateSpeakingResponseSchema,
    provider,
    logger,
  });

  assertCriteriaMatch(result.scores, rubrics);
  return {
    ...result,
    band: criterionAverageBand(result.scores.map((s) => s.band)),
  };
}

