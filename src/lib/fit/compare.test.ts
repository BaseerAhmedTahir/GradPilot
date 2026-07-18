import { describe, expect, it } from "vitest";
import { compareRequirement, type Evidence, type RequirementInput } from "./compare";

const req = (
  kind: RequirementInput["kind"],
  operator: RequirementInput["operator"],
  value: string,
): RequirementInput => ({ kind, operator, value });

describe("compareRequirement — gpa", () => {
  it("meets a min GPA when the fraction is higher", () => {
    const r = compareRequirement(req("gpa", "min", "3.0/4.0"), { cgpa: "3.42/4.0" });
    expect(r.status).toBe("met");
    expect(r.meetsBy).toBeGreaterThan(0);
  });
  it("fails a min GPA when short", () => {
    const r = compareRequirement(req("gpa", "min", "3.6/4.0"), { cgpa: "3.42/4.0" });
    expect(r.status).toBe("unmet");
    expect(r.meetsBy).toBeLessThan(0);
  });
  it("compares across scales (percentage vs 4.0)", () => {
    const r = compareRequirement(req("gpa", "min", "70%"), { cgpa: "3.0/4.0" });
    expect(r.status).toBe("met"); // 0.75 >= 0.70
  });
  it("is unknown when the profile has no CGPA", () => {
    const r = compareRequirement(req("gpa", "min", "3.0/4.0"), { cgpa: null });
    expect(r.status).toBe("unknown");
    expect(r.currentValue).toBeNull();
  });
  it("is unknown when the grade is non-numeric", () => {
    expect(
      compareRequirement(req("gpa", "min", "3.0/4.0"), { cgpa: "First Class" }).status,
    ).toBe("unknown");
  });
});

describe("compareRequirement — ielts", () => {
  it("meets when best band clears the bar", () => {
    const r = compareRequirement(req("ielts", "min", "7.0"), { bestIelts: 7.5 });
    expect(r.status).toBe("met");
  });
  it("fails and reports the exact shortfall", () => {
    const r = compareRequirement(req("ielts", "min", "7.0"), { bestIelts: 6.5 });
    expect(r.status).toBe("unmet");
    expect(r.currentValue).toBe("6.5");
    expect(r.targetValue).toBe("7.0");
    expect(r.meetsBy).toBeCloseTo(-0.5);
  });
  it("is unknown with no test attempt yet", () => {
    expect(compareRequirement(req("ielts", "min", "7.0"), {}).status).toBe("unknown");
  });
});

describe("compareRequirement — gre & experience", () => {
  it("meets a GRE minimum", () => {
    expect(
      compareRequirement(req("gre", "min", "320"), { bestGre: 325 }).status,
    ).toBe("met");
  });
  it("fails an experience minimum expressed in years", () => {
    const r = compareRequirement(req("experience", "min", "2 years"), {
      workMonths: 18,
    });
    expect(r.status).toBe("unmet");
    expect(r.meetsBy).toBe(-6);
  });
});

describe("compareRequirement — degree (presence-based)", () => {
  it("is met when a degree is present", () => {
    expect(
      compareRequirement(req("degree", "required", "BSc CS or related"), {
        degree: "BSc Computer Science",
      }).status,
    ).toBe("met");
  });
  it("is unmet when no degree is recorded", () => {
    expect(
      compareRequirement(req("degree", "required", "BSc CS"), { degree: null }).status,
    ).toBe("unmet");
  });
});

describe("compareRequirement — portfolio/other are always unknown", () => {
  it("portfolio", () => {
    expect(
      compareRequirement(req("portfolio", "optional", "yes"), {} as Evidence).status,
    ).toBe("unknown");
  });
  it("other", () => {
    expect(compareRequirement(req("other", "required", "x"), {}).status).toBe(
      "unknown",
    );
  });
});

describe("compareRequirement — exact operator", () => {
  it("requires an exact match", () => {
    expect(
      compareRequirement(req("ielts", "exact", "7.0"), { bestIelts: 7.0 }).status,
    ).toBe("met");
    expect(
      compareRequirement(req("ielts", "exact", "7.0"), { bestIelts: 7.5 }).status,
    ).toBe("unmet");
  });
});
