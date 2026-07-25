import { describe, expect, it } from "vitest";
import { MockProvider } from "@/lib/llm/mock";
import type { UsageRecord } from "@/lib/llm/usage";
import type { SpeakingPrompt, WritingPrompt } from "./content";
import { countWords, evaluateSpeaking, evaluateWriting, type RubricInput } from "./evaluate";
import { SEED_RUBRICS } from "./seed-content";

const nullLogger = async (record: UsageRecord) => {
  void record;
};

function rubricsFor(section: string): RubricInput[] {
  return SEED_RUBRICS.filter((r) => r.section === section).map((r) => ({
    criterionName: r.criterionName,
    bandDescriptors: r.bandDescriptors,
  }));
}

const task2Prompt: WritingPrompt = {
  skill: "writing",
  task: 2,
  title: "Remote work and cities",
  instruction: "Discuss both views and give your opinion.",
  minWords: 250,
  minutes: 40,
};

const speakingPrompt: SpeakingPrompt = {
  skill: "speaking",
  part: 1,
  title: "Daily routine",
  speakSeconds: 240,
  questions: ["What part of your day do you enjoy most?"],
};

describe("evaluateWriting", () => {
  it("returns four criterion scores and a rounded-down section band", async () => {
    const result = await evaluateWriting({
      prompt: task2Prompt,
      essay: "City centres will adapt rather than fade. ".repeat(60),
      rubrics: rubricsFor("writing_task_2"),
      provider: new MockProvider(),
      logger: nullLogger,
    });
    expect(result.scores).toHaveLength(4);
    expect(result.scores.map((s) => s.criterion)).toContain("Task Response");
    // Mock bands 6.5/6/6.5/6 → avg 6.25 → rounds down to 6
    expect(result.band).toBe(6);
    expect(result.overallComment).toMatch(/Mock overall/);
  });

  it("uses Task Achievement for task 1 rubrics", async () => {
    const result = await evaluateWriting({
      prompt: { ...task2Prompt, task: 1, minWords: 150, data: "table" },
      essay: "The table shows visits fell for younger groups. ".repeat(30),
      rubrics: rubricsFor("writing_task_1"),
      provider: new MockProvider(),
      logger: nullLogger,
    });
    expect(result.scores.map((s) => s.criterion)).toContain("Task Achievement");
  });

  it("rejects a model response whose criteria do not match the rubric", async () => {
    const wrongRubrics: RubricInput[] = [
      { criterionName: "Invented Criterion", bandDescriptors: { "6": "x" } },
      ...rubricsFor("writing_task_2").slice(1),
    ];
    await expect(
      evaluateWriting({
        prompt: task2Prompt,
        essay: "text",
        rubrics: wrongRubrics,
        provider: new MockProvider(),
        logger: nullLogger,
      }),
    ).rejects.toThrow(/criteria mismatch/);
  });
});

describe("evaluateSpeaking", () => {
  it("scores exactly the three transcript-visible criteria", async () => {
    const speakingRubrics = rubricsFor("speaking").filter(
      (r) => r.criterionName !== "Pronunciation",
    );
    const result = await evaluateSpeaking({
      prompt: speakingPrompt,
      transcript: "Well, the part of the day I enjoy most is early morning.",
      rubrics: speakingRubrics,
      provider: new MockProvider(),
      logger: nullLogger,
    });
    expect(result.scores).toHaveLength(3);
    expect(result.scores.map((s) => s.criterion)).not.toContain("Pronunciation");
    // 6.5/6/6 → avg 6.1667 → floor to 6
    expect(result.band).toBe(6);
  });
});

describe("countWords", () => {
  it("counts words robustly", () => {
    expect(countWords("one two  three\nfour")).toBe(4);
    expect(countWords("   ")).toBe(0);
  });
});
