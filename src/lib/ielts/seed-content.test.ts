import { describe, expect, it } from "vitest";
import { ieltsPromptSchema, type ObjectiveItem } from "./content";
import { SEED_QUESTIONS, SEED_RUBRICS } from "./seed-content";

/**
 * Content-integrity tests: the seed is data, and data rots. Every prompt must
 * validate against the schema the players consume, and every objective item
 * must be markable.
 */

describe("seed questions", () => {
  it("all prompts validate against the IELTS prompt schema", () => {
    for (const q of SEED_QUESTIONS) {
      const result = ieltsPromptSchema.safeParse(q.prompt);
      expect(result.success, `${q.id}: ${JSON.stringify(result.error?.issues)}`).toBe(
        true,
      );
    }
  });

  it("section matches the prompt skill", () => {
    for (const q of SEED_QUESTIONS) {
      expect(q.prompt.skill).toBe(q.section);
    }
  });

  it("every objective item has an answer key entry, and vice versa", () => {
    for (const q of SEED_QUESTIONS) {
      if (q.prompt.skill !== "reading" && q.prompt.skill !== "listening") continue;
      const itemIds = q.prompt.items.map((i) => i.id);
      const keyIds = Object.keys(q.answerKey ?? {});
      expect(keyIds.sort()).toEqual([...itemIds].sort());
    }
  });

  it("mcq answers are valid option indices; tfng answers are canonical", () => {
    for (const q of SEED_QUESTIONS) {
      if (q.prompt.skill !== "reading" && q.prompt.skill !== "listening") continue;
      for (const item of q.prompt.items as ObjectiveItem[]) {
        const accepted = q.answerKey?.[item.id] ?? [];
        if (item.type === "mcq") {
          for (const a of accepted) {
            const idx = Number(a);
            expect(Number.isInteger(idx) && idx >= 0 && idx < item.options.length,
              `${q.id}/${item.id}: bad mcq index ${a}`).toBe(true);
          }
        }
        if (item.type === "tfng") {
          for (const a of accepted) {
            expect(["true", "false", "not given"]).toContain(a);
          }
        }
      }
    }
  });

  it("subjective items have no answer key", () => {
    for (const q of SEED_QUESTIONS) {
      if (q.prompt.skill === "writing" || q.prompt.skill === "speaking") {
        expect(q.answerKey).toBeNull();
      }
    }
  });

  it("uses fixed, unique UUIDs", () => {
    const ids = SEED_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    }
  });
});

describe("seed rubrics", () => {
  it("covers both writing tasks and speaking with four criteria each", () => {
    const bySection = new Map<string, string[]>();
    for (const r of SEED_RUBRICS) {
      bySection.set(r.section, [...(bySection.get(r.section) ?? []), r.criterionName]);
    }
    expect(bySection.get("writing_task_1")).toHaveLength(4);
    expect(bySection.get("writing_task_2")).toHaveLength(4);
    expect(bySection.get("speaking")).toHaveLength(4);
    expect(bySection.get("writing_task_1")).toContain("Task Achievement");
    expect(bySection.get("writing_task_2")).toContain("Task Response");
    expect(bySection.get("speaking")).toContain("Pronunciation");
  });

  it("every criterion describes at least bands 4 through 9", () => {
    for (const r of SEED_RUBRICS) {
      for (const band of ["4", "5", "6", "7", "8", "9"]) {
        expect(
          r.bandDescriptors[band],
          `${r.section}/${r.criterionName} missing band ${band}`,
        ).toBeTruthy();
      }
    }
  });
});
