"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { questions, responses, scoredResponses, testAttempts } from "@/db/schema";
import { transcribe } from "@/lib/asr";
import { auth } from "@/lib/auth";
import { objectiveBand, type ObjectiveSection } from "@/lib/ielts/bands";
import { parseAnswerKey, parseIeltsPrompt } from "@/lib/ielts/content";
import { getOwnedAttempt, getRubrics } from "@/lib/ielts/data";
import { evaluateSpeaking, evaluateWriting, countWords } from "@/lib/ielts/evaluate";
import { markObjective } from "@/lib/ielts/marking";
import { getStorage } from "@/lib/storage";

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

/** Max speaking clip: Groq's free-tier transcription cap is ~25 MB. */
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

/* ------------------------------ start ------------------------------ */

// Returns the new attempt id; the client navigates. redirect() is avoided
// here on purpose — this action is called imperatively from a transition, not
// through a form, so a thrown NEXT_REDIRECT would be swallowed by the caller's
// error handling instead of driving navigation.
export async function startAttempt(questionId: string): Promise<{ id: string }> {
  const userId = await requireUserId();
  const [question] = await db
    .select()
    .from(questions)
    .where(and(eq(questions.id, questionId), eq(questions.exam, "ielts")))
    .limit(1);
  if (!question) throw new Error("Question not found");

  const [attempt] = await db
    .insert(testAttempts)
    .values({
      userId,
      exam: "ielts",
      mode: "drill",
      section: question.section,
      // The question being attempted lives in detail — attempts have no
      // question FK because full mocks will span many questions.
      detail: { questionId },
    })
    .returning({ id: testAttempts.id });

  return { id: attempt!.id };
}

/* --------------------------- shared guards -------------------------- */

async function loadOpenAttempt(attemptId: string, userId: string) {
  const attempt = await getOwnedAttempt(attemptId, userId);
  if (!attempt) throw new Error("Attempt not found");
  if (attempt.submittedAt) throw new Error("Attempt already submitted");
  const detail = (attempt.detail ?? {}) as { questionId?: string };
  if (!detail.questionId) throw new Error("Attempt has no question");
  const [question] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, detail.questionId))
    .limit(1);
  if (!question) throw new Error("Question not found");
  return { attempt, question };
}

/** Practice is lenient about time: late submissions are accepted but flagged. */
function isOvertime(startedAt: Date, minutes: number): boolean {
  const graceMs = 30_000;
  return Date.now() - startedAt.getTime() > minutes * 60_000 + graceMs;
}

export type SubmitState = { error?: string };

/* ----------------------- objective (R/L) submit ---------------------- */

export async function submitObjective(
  attemptId: string,
  _prev: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const userId = await requireUserId();
  try {
    const { attempt, question } = await loadOpenAttempt(attemptId, userId);
    const prompt = parseIeltsPrompt(question.prompt);
    if (prompt.skill !== "reading" && prompt.skill !== "listening") {
      throw new Error("Not an objective section");
    }

    const answers: Record<string, string> = {};
    for (const item of prompt.items) {
      const value = formData.get(`ans_${item.id}`);
      if (typeof value === "string") answers[item.id] = value;
    }

    const key = parseAnswerKey(question.answerKey);
    const result = markObjective(prompt.items, key, answers);
    const band = objectiveBand(
      prompt.skill as ObjectiveSection,
      result.raw,
      result.total,
    );

    await db.insert(responses).values({
      attemptId,
      questionId: question.id,
      answer: answers,
      isCorrect: null,
    });
    await db
      .update(testAttempts)
      .set({
        submittedAt: new Date(),
        rawScore: result.raw,
        bandOrScaled: band,
        detail: {
          questionId: question.id,
          perItem: result.perItem,
          total: result.total,
          overtime: isOvertime(attempt.startedAt, prompt.minutes),
        },
      })
      .where(eq(testAttempts.id, attemptId));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Submission failed" };
  }
  revalidatePath(`/ielts/attempt/${attemptId}`);
  revalidatePath("/ielts");
  return {};
}

/* ---------------------------- writing submit ------------------------- */

export async function submitWriting(
  attemptId: string,
  _prev: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const userId = await requireUserId();
  try {
    const { attempt, question } = await loadOpenAttempt(attemptId, userId);
    const prompt = parseIeltsPrompt(question.prompt);
    if (prompt.skill !== "writing") throw new Error("Not a writing task");

    const essay = formData.get("essay");
    if (typeof essay !== "string" || countWords(essay) < 20) {
      throw new Error("Write your response first (at least 20 words)");
    }

    const rubricSection = prompt.task === 1 ? "writing_task_1" : "writing_task_2";
    const rubrics = await getRubrics(rubricSection);
    if (rubrics.length === 0) throw new Error("Rubrics not seeded");

    const evaluation = await evaluateWriting({ prompt, essay, rubrics, userId });

    const [response] = await db
      .insert(responses)
      .values({
        attemptId,
        questionId: question.id,
        answer: { essay },
        isCorrect: null,
      })
      .returning({ id: responses.id });
    await db.insert(scoredResponses).values(
      evaluation.scores.map((s) => ({
        responseId: response!.id,
        criterion: s.criterion,
        band: s.band,
        justification: s.justification,
        suggestedFix: s.suggestedFix ?? null,
        lowConfidence: false,
      })),
    );
    await db
      .update(testAttempts)
      .set({
        submittedAt: new Date(),
        bandOrScaled: evaluation.band,
        detail: {
          questionId: question.id,
          overallComment: evaluation.overallComment,
          wordCount: countWords(essay),
          overtime: isOvertime(attempt.startedAt, prompt.minutes),
        },
      })
      .where(eq(testAttempts.id, attemptId));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Submission failed" };
  }
  revalidatePath(`/ielts/attempt/${attemptId}`);
  revalidatePath("/ielts");
  return {};
}

/* ---------------------------- speaking submit ------------------------ */

export async function submitSpeaking(
  attemptId: string,
  _prev: SubmitState,
  formData: FormData,
): Promise<SubmitState> {
  const userId = await requireUserId();
  try {
    const { question } = await loadOpenAttempt(attemptId, userId);
    const prompt = parseIeltsPrompt(question.prompt);
    if (prompt.skill !== "speaking") throw new Error("Not a speaking task");

    const audio = formData.get("audio");
    if (!(audio instanceof File) || audio.size === 0) {
      throw new Error("Record your answer first");
    }
    if (audio.size > MAX_AUDIO_BYTES) {
      throw new Error("Recording too large (25 MB max)");
    }
    if (!audio.type.startsWith("audio/") && !audio.type.startsWith("video/webm")) {
      throw new Error(`Unsupported recording type: ${audio.type || "unknown"}`);
    }

    const bytes = Buffer.from(await audio.arrayBuffer());
    const { key: audioKey } = await getStorage().put({
      userId,
      fileName: audio.name || "speaking.webm",
      contentType: audio.type || "audio/webm",
      bytes,
    });

    const transcript = await transcribe({
      req: {
        audio: new Uint8Array(bytes),
        mimeType: audio.type || "audio/webm",
        fileName: audio.name || "speaking.webm",
        userId,
      },
    });

    // Pronunciation is excluded: it cannot be judged from a transcript, and a
    // fabricated band would poison the tracking data.
    const rubrics = (await getRubrics("speaking")).filter(
      (r) => r.criterionName !== "Pronunciation",
    );
    if (rubrics.length === 0) throw new Error("Rubrics not seeded");

    const evaluation = await evaluateSpeaking({ prompt, transcript, rubrics, userId });

    const [response] = await db
      .insert(responses)
      .values({
        attemptId,
        questionId: question.id,
        answer: { audioKey, transcript },
        isCorrect: null,
      })
      .returning({ id: responses.id });
    await db.insert(scoredResponses).values(
      evaluation.scores.map((s) => ({
        responseId: response!.id,
        criterion: s.criterion,
        band: s.band,
        justification: s.justification,
        suggestedFix: s.suggestedFix ?? null,
        // Bands from an ASR transcript are inherently secondhand evidence.
        lowConfidence: true,
      })),
    );
    await db
      .update(testAttempts)
      .set({
        submittedAt: new Date(),
        bandOrScaled: evaluation.band,
        detail: {
          questionId: question.id,
          overallComment: evaluation.overallComment,
          transcriptWordCount: countWords(transcript),
          pronunciationAssessed: false,
        },
      })
      .where(eq(testAttempts.id, attemptId));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Submission failed" };
  }
  revalidatePath(`/ielts/attempt/${attemptId}`);
  revalidatePath("/ielts");
  return {};
}
