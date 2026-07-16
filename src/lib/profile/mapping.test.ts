import { describe, expect, it } from "vitest";
import { factToProfilePatch, parseIntStrict } from "./mapping";

describe("parseIntStrict", () => {
  it("parses whole integers", () => {
    expect(parseIntStrict("2021")).toBe(2021);
    expect(parseIntStrict("0")).toBe(0);
  });
  it("rejects decimals and mixed strings", () => {
    expect(parseIntStrict("3.42")).toBeNull();
    expect(parseIntStrict("12a")).toBeNull();
    expect(parseIntStrict("")).toBeNull();
  });
});

describe("factToProfilePatch", () => {
  it("maps free-text keys straight across", () => {
    expect(factToProfilePatch("degree", " BSc CS ")).toEqual({
      degree: "BSc CS",
    });
    expect(factToProfilePatch("institution", "NUST")).toEqual({
      institution: "NUST",
    });
    expect(factToProfilePatch("cgpa", "3.42/4.0")).toEqual({
      cgpa: "3.42/4.0",
    });
  });

  it("coerces a valid graduation year", () => {
    expect(factToProfilePatch("grad_year", "2021")).toEqual({ gradYear: 2021 });
  });

  it("rejects an implausible graduation year", () => {
    expect(factToProfilePatch("grad_year", "1200")).toHaveProperty("error");
    expect(factToProfilePatch("grad_year", "3.5")).toHaveProperty("error");
  });

  it("coerces work months and publications", () => {
    expect(factToProfilePatch("work_months", "18")).toEqual({ workMonths: 18 });
    expect(factToProfilePatch("publications", "0")).toEqual({ publications: 0 });
  });

  it("rejects out-of-range numeric values", () => {
    expect(factToProfilePatch("work_months", "9999")).toHaveProperty("error");
    expect(factToProfilePatch("publications", "-1")).toHaveProperty("error");
  });

  it("rejects an empty value", () => {
    expect(factToProfilePatch("degree", "   ")).toHaveProperty("error");
  });
});
