import { describe, expect, it } from "vitest";
import type { AnswerKey, ObjectiveItem } from "./content";
import { markObjective, normaliseAnswer } from "./marking";

describe("normaliseAnswer", () => {
  it("ignores case, punctuation, extra spaces and a leading article", () => {
    expect(normaliseAnswer("The  Beekeepers'  Assn.")).toBe("beekeepers assn");
    expect(normaliseAnswer("a rooftop")).toBe("rooftop");
    expect(normaliseAnswer("ROOFTOP")).toBe("rooftop");
    expect(normaliseAnswer("  15%  ")).toBe("15%");
  });

  it("does not strip articles mid-phrase", () => {
    expect(normaliseAnswer("state of the art")).toBe("state of the art");
  });
});

const items: ObjectiveItem[] = [
  { type: "tfng", id: "q1", text: "Statement one." },
  { type: "mcq", id: "q2", text: "Pick one.", options: ["A", "B", "C"] },
  { type: "gap", id: "q3", text: "It began on a ___.", wordLimit: "ONE WORD" },
];

const key: AnswerKey = {
  q1: ["not given"],
  q2: ["1"],
  q3: ["rooftop", "roof"],
};

describe("markObjective", () => {
  it("marks tfng/mcq exactly and gaps with normalisation", () => {
    const result = markObjective(items, key, {
      q1: "not given",
      q2: "1",
      q3: "The Rooftop",
    });
    expect(result.raw).toBe(3);
    expect(result.total).toBe(3);
    expect(result.perItem.every((r) => r.correct)).toBe(true);
  });

  it("accepts any listed gap variant", () => {
    const result = markObjective(items, key, { q3: "roof" });
    expect(result.perItem.find((r) => r.itemId === "q3")?.correct).toBe(true);
  });

  it("treats blank answers as wrong, not skipped", () => {
    const result = markObjective(items, key, {});
    expect(result.raw).toBe(0);
    expect(result.total).toBe(3);
    expect(result.perItem).toHaveLength(3);
  });

  it("does not fuzzy-match mcq/tfng", () => {
    const result = markObjective(items, key, { q1: "true", q2: "2" });
    expect(result.raw).toBe(0);
  });

  it("throws on a missing answer key — content bug, not user error", () => {
    expect(() => markObjective(items, { q1: ["true"] }, {})).toThrow(
      /no answer key for item q2/,
    );
  });
});
