import { describe, expect, it } from "vitest";
import type { Evidence } from "./compare";
import { computeFit, effectiveWeight, rankProgrammes, type RequirementRow } from "./engine";

let idCounter = 0;
const r = (
  kind: RequirementRow["kind"],
  operator: RequirementRow["operator"],
  value: string,
): RequirementRow => ({ id: `r${idCounter++}`, kind, operator, value });

const strongProfile: Evidence = {
  cgpa: "3.8/4.0",
  degree: "BSc Computer Science",
  workMonths: 36,
  bestIelts: 7.5,
  bestGre: 328,
};

describe("computeFit", () => {
  it("scores 100 when there are no requirements", () => {
    expect(computeFit([], {}).score).toBe(100);
  });

  it("scores 100 when every requirement is met", () => {
    const reqs = [
      r("gpa", "min", "3.0/4.0"),
      r("ielts", "min", "7.0"),
      r("gre", "min", "320"),
    ];
    const fit = computeFit(reqs, strongProfile);
    expect(fit.score).toBe(100);
    expect(fit.counts.met).toBe(3);
  });

  it("scores 0 when every requirement is unmet", () => {
    const reqs = [r("gpa", "min", "3.9/4.0"), r("ielts", "min", "8.0")];
    const fit = computeFit(reqs, { cgpa: "2.5/4.0", bestIelts: 6.0 });
    expect(fit.score).toBe(0);
    expect(fit.counts.unmet).toBe(2);
  });

  it("gives unknown requirements partial credit", () => {
    // One met (ielts), one unknown (gre, no attempt) — equal weight (3 each).
    const reqs = [r("ielts", "min", "7.0"), r("gre", "min", "320")];
    const fit = computeFit(reqs, { bestIelts: 7.5 });
    // (3*1 + 3*0.5) / 6 = 0.75
    expect(fit.score).toBe(75);
    expect(fit.counts.unknown).toBe(1);
  });

  it("weights gating requirements above soft ones", () => {
    // Meeting GPA (weight 3) should score higher than meeting only experience (1).
    const gpaMet = computeFit(
      [r("gpa", "min", "3.0/4.0"), r("experience", "min", "60")],
      { cgpa: "3.5/4.0", workMonths: 12 },
    );
    const expMet = computeFit(
      [r("gpa", "min", "3.9/4.0"), r("experience", "min", "6")],
      { cgpa: "2.0/4.0", workMonths: 12 },
    );
    expect(gpaMet.score).toBeGreaterThan(expMet.score);
  });

  it("down-weights optional requirements", () => {
    expect(effectiveWeight("gpa", "optional")).toBe(1.5);
    expect(effectiveWeight("gpa", "min")).toBe(3);
  });
});

describe("rankProgrammes", () => {
  it("orders by score, then fewer unmet, then name", () => {
    const mk = (name: string, evidence: Evidence) => ({
      name,
      fit: computeFit(
        [r("gpa", "min", "3.0/4.0"), r("ielts", "min", "7.0")],
        evidence,
      ),
    });
    const ranked = rankProgrammes([
      mk("Low", { cgpa: "2.0/4.0", bestIelts: 6.0 }),
      mk("High", { cgpa: "3.5/4.0", bestIelts: 7.5 }),
      mk("Mid", { cgpa: "3.5/4.0", bestIelts: 6.0 }),
    ]);
    expect(ranked.map((x) => x.name)).toEqual(["High", "Mid", "Low"]);
  });
});
