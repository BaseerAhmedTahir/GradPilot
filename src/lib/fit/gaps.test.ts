import { describe, expect, it } from "vitest";
import { compareRequirement } from "./compare";
import { computeFit, type RequirementRow } from "./engine";
import { buildGaps, classifySeverity, estimateEffortWeeks } from "./gaps";

let id = 0;
const r = (
  kind: RequirementRow["kind"],
  operator: RequirementRow["operator"],
  value: string,
): RequirementRow => ({ id: `r${id++}`, kind, operator, value });

describe("classifySeverity", () => {
  it("marks gating academic requirements as blockers", () => {
    expect(classifySeverity("ielts", false)).toBe("blocker");
    expect(classifySeverity("gpa", false)).toBe("blocker");
    expect(classifySeverity("degree", false)).toBe("blocker");
  });
  it("marks experience as a weakness", () => {
    expect(classifySeverity("experience", false)).toBe("weakness");
  });
  it("marks optional requirements as nice-to-have", () => {
    expect(classifySeverity("ielts", true)).toBe("nice");
  });
});

describe("buildGaps", () => {
  it("produces a specific IELTS gap, not a generic one", () => {
    const fit = computeFit([r("ielts", "min", "7.0")], { bestIelts: 6.5 });
    const gaps = buildGaps(fit.breakdown);
    expect(gaps).toHaveLength(1);
    const gap = gaps[0]!;
    expect(gap.severity).toBe("blocker");
    expect(gap.currentValue).toBe("6.5");
    expect(gap.targetValue).toBe("7.0");
    expect(gap.deltaLabel).toBe("+0.5");
    expect(gap.summary).toContain("IELTS 6.5 → need 7.0");
    expect(gap.summary).toContain("+0.5");
    expect(gap.estimatedEffortWeeks).toBe(6);
  });

  it("does not create gaps for met or unknown requirements", () => {
    const fit = computeFit(
      [r("ielts", "min", "7.0"), r("gre", "min", "320")],
      { bestIelts: 7.5 }, // ielts met, gre unknown (no attempt)
    );
    expect(buildGaps(fit.breakdown)).toHaveLength(0);
  });

  it("orders blockers before weaknesses, quicker fixes first", () => {
    const fit = computeFit(
      [
        r("experience", "min", "24"), // weakness
        r("ielts", "min", "8.0"), // blocker, larger gap
        r("gre", "min", "330"), // blocker, smaller gap
      ],
      { workMonths: 12, bestIelts: 6.5, bestGre: 325 },
    );
    const gaps = buildGaps(fit.breakdown);
    expect(gaps.map((g) => g.kind)).toEqual(["gre", "ielts", "experience"]);
  });

  it("treats GPA gaps as structural (no effort estimate)", () => {
    const fit = computeFit([r("gpa", "min", "3.8/4.0")], { cgpa: "3.0/4.0" });
    const gap = buildGaps(fit.breakdown)[0]!;
    expect(gap.severity).toBe("blocker");
    expect(gap.estimatedEffortWeeks).toBeNull();
  });
});

describe("estimateEffortWeeks", () => {
  it("scales IELTS effort with the shortfall", () => {
    expect(estimateEffortWeeks("ielts", -0.5)).toBe(6);
    expect(estimateEffortWeeks("ielts", -1.0)).toBe(12);
  });
  it("returns null for structural kinds", () => {
    expect(estimateEffortWeeks("gpa", -0.2)).toBeNull();
    expect(estimateEffortWeeks("degree", undefined)).toBeNull();
  });
});

describe("compareRequirement round-trips into a gap", () => {
  it("keeps the comparison delta consistent with the gap", () => {
    const cmp = compareRequirement(
      { kind: "gre", operator: "min", value: "325" },
      { bestGre: 315 },
    );
    expect(cmp.meetsBy).toBe(-10);
  });
});
