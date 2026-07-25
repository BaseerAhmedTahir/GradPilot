import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { getAttemptResults, getOwnedAttempt, getQuestion } from "@/lib/ielts/data";
import type { ItemResult } from "@/lib/ielts/marking";
import { ObjectivePlayer } from "./objective-player";
import { SpeakingPlayer } from "./speaking-player";
import { WritingPlayer } from "./writing-player";

export const dynamic = "force-dynamic";

export default async function AttemptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { id } = await params;

  const attempt = await getOwnedAttempt(id, session.user.id);
  if (!attempt) notFound();

  const detail = (attempt.detail ?? {}) as {
    questionId?: string;
    perItem?: ItemResult[];
    total?: number;
    overtime?: boolean;
    overallComment?: string;
    wordCount?: number;
    transcriptWordCount?: number;
    pronunciationAssessed?: boolean;
  };
  if (!detail.questionId) notFound();
  const question = await getQuestion(detail.questionId);
  if (!question) notFound();
  const prompt = question.prompt;

  /* ------------------------------ live player ------------------------------ */

  if (!attempt.submittedAt) {
    if (prompt.skill === "reading" || prompt.skill === "listening") {
      return (
        <ObjectivePlayer
          attemptId={attempt.id}
          prompt={prompt}
          startedAtMs={attempt.startedAt.getTime()}
        />
      );
    }
    if (prompt.skill === "writing") {
      return (
        <WritingPlayer
          attemptId={attempt.id}
          prompt={prompt}
          startedAtMs={attempt.startedAt.getTime()}
        />
      );
    }
    return <SpeakingPlayer attemptId={attempt.id} prompt={prompt} />;
  }

  /* -------------------------------- results -------------------------------- */

  const results = await getAttemptResults(attempt.id);
  const scores = results[0]?.scores ?? [];
  const answer = (results[0]?.response.answer ?? {}) as Record<string, unknown>;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {"title" in prompt ? prompt.title : "Attempt"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Submitted {attempt.submittedAt.toLocaleString()}
            {detail.overtime && " · over time"}
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Band estimate</div>
          <div className="text-3xl font-semibold tabular-nums">
            {attempt.bandOrScaled?.toFixed(1) ?? "–"}
          </div>
        </div>
      </div>

      {(prompt.skill === "reading" || prompt.skill === "listening") &&
        detail.perItem && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {attempt.rawScore}/{detail.total} correct
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {prompt.items.map((item, i) => {
                  const r = detail.perItem!.find((p) => p.itemId === item.id);
                  if (!r) return null;
                  const expected =
                    item.type === "mcq"
                      ? item.options[Number(r.expected[0])]
                      : r.expected.join(" / ");
                  const given =
                    item.type === "mcq" && r.given !== ""
                      ? item.options[Number(r.given)]
                      : r.given;
                  return (
                    <li key={item.id} className="space-y-1 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm">
                          {i + 1}. {item.text}
                        </span>
                        <Badge variant={r.correct ? "secondary" : "destructive"}>
                          {r.correct ? "Correct" : "Wrong"}
                        </Badge>
                      </div>
                      {!r.correct && (
                        <p className="text-xs text-muted-foreground">
                          Your answer: {given || "(blank)"} · Accepted: {expected}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        )}

      {prompt.skill === "listening" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Transcript</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-sm text-muted-foreground">
              {prompt.transcript}
            </pre>
          </CardContent>
        </Card>
      )}

      {(prompt.skill === "writing" || prompt.skill === "speaking") && (
        <>
          <p className="text-xs text-muted-foreground">
            Model-assisted feedback — an estimate, not an official score.
            {prompt.skill === "speaking" &&
              " Pronunciation is not assessed from a transcript, so the band covers the other three criteria only."}
          </p>
          {detail.overallComment && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Overall</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">{detail.overallComment}</CardContent>
            </Card>
          )}
          <div className="space-y-3">
            {scores.map((s) => (
              <Card key={s.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{s.criterion}</CardTitle>
                    <div className="flex items-center gap-2">
                      {s.lowConfidence && (
                        <Badge variant="outline">from transcript</Badge>
                      )}
                      <span className="text-xl font-semibold tabular-nums">
                        {s.band.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p>{s.justification}</p>
                  {s.suggestedFix && (
                    <p className="text-muted-foreground">
                      <span className="font-medium">Try:</span> {s.suggestedFix}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {prompt.skill === "writing" && typeof answer.essay === "string" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Your response{detail.wordCount ? ` · ${detail.wordCount} words` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-sm">
              {answer.essay}
            </pre>
          </CardContent>
        </Card>
      )}

      {prompt.skill === "speaking" && typeof answer.transcript === "string" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Transcript
              {detail.transcriptWordCount
                ? ` · ${detail.transcriptWordCount} words`
                : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-sm">
              {answer.transcript}
            </pre>
          </CardContent>
        </Card>
      )}

      <Link
        href="/ielts"
        className="inline-block text-sm underline-offset-4 hover:underline"
      >
        ← Back to IELTS
      </Link>
    </div>
  );
}
