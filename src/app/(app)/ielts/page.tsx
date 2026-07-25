import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { overallBand } from "@/lib/ielts/bands";
import {
  IELTS_SKILLS,
  latestBands,
  listAttempts,
  listQuestions,
  type IeltsSkill,
} from "@/lib/ielts/data";
import { ensureIeltsSeeded } from "@/lib/ielts/seed";
import { StartAttemptButton } from "./start-attempt-button";

export const dynamic = "force-dynamic";

const SKILL_LABELS: Record<IeltsSkill, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

const SKILL_BLURBS: Record<IeltsSkill, string> = {
  listening: "Scripted audio with form-completion questions, auto-marked.",
  reading: "Academic passages with T/F/NG, multiple choice and gap-fill.",
  writing: "Task 1 and Task 2 with examiner-style feedback per criterion.",
  speaking: "Record your answer; transcription plus criterion feedback.",
};

export default async function IeltsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  await ensureIeltsSeeded();

  const [bands, attempts, ...questionLists] = await Promise.all([
    latestBands(userId),
    listAttempts(userId, 10),
    ...IELTS_SKILLS.map((s) => listQuestions(s)),
  ]);
  const questionsBySkill = Object.fromEntries(
    IELTS_SKILLS.map((s, i) => [s, questionLists[i]!]),
  );

  const haveAllFour = IELTS_SKILLS.every((s) => bands[s] !== undefined);
  const overall = haveAllFour
    ? overallBand(IELTS_SKILLS.map((s) => bands[s]!))
    : null;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">IELTS</h1>
        <p className="text-sm text-muted-foreground">
          Skill drills with band estimates. Objective sections are marked
          deterministically; writing and speaking feedback is model-assisted
          and labelled as an estimate.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Latest band estimates</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-6">
          {IELTS_SKILLS.map((skill) => (
            <div key={skill}>
              <div className="text-xs text-muted-foreground">
                {SKILL_LABELS[skill]}
              </div>
              <div className="text-2xl font-semibold tabular-nums">
                {bands[skill] !== undefined ? bands[skill]!.toFixed(1) : "–"}
              </div>
            </div>
          ))}
          <div className="border-l pl-6">
            <div className="text-xs text-muted-foreground">Overall estimate</div>
            <div className="text-2xl font-semibold tabular-nums">
              {overall !== null ? overall.toFixed(1) : "–"}
            </div>
            {overall === null && (
              <div className="text-xs text-muted-foreground">
                Complete all four skills
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {IELTS_SKILLS.map((skill) => (
          <Card key={skill}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{SKILL_LABELS[skill]}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {SKILL_BLURBS[skill]}
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {questionsBySkill[skill]!.length === 0 ? (
                <p className="text-sm text-muted-foreground">No items yet.</p>
              ) : (
                questionsBySkill[skill]!.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-md border p-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {"title" in q.prompt ? q.prompt.title : q.type}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {q.prompt.skill === "writing" &&
                          `Task ${q.prompt.task} · ${q.prompt.minutes} min · ${q.prompt.minWords}+ words`}
                        {q.prompt.skill === "speaking" && `Part ${q.prompt.part}`}
                        {(q.prompt.skill === "reading" ||
                          q.prompt.skill === "listening") &&
                          `${q.prompt.items.length} questions · ${q.prompt.minutes} min`}
                      </div>
                    </div>
                    <StartAttemptButton questionId={q.id} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Recent attempts</CardTitle>
        </CardHeader>
        <CardContent>
          {attempts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing yet — start a drill above.
            </p>
          ) : (
            <ul className="divide-y">
              {attempts.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2">
                  <a
                    href={`/ielts/attempt/${a.id}`}
                    className="text-sm underline-offset-4 hover:underline"
                  >
                    {a.section ? SKILL_LABELS[a.section as IeltsSkill] : "Attempt"}{" "}
                    · {a.startedAt.toLocaleDateString()}
                  </a>
                  {a.submittedAt === null ? (
                    <Badge variant="outline">In progress</Badge>
                  ) : (
                    <span className="text-sm font-medium tabular-nums">
                      Band {a.band?.toFixed(1) ?? "–"}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
