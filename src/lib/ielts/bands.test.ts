import { describe, expect, it } from "vitest";
import { criterionAverageBand, objectiveBand, overallBand } from "./bands";

describe("objectiveBand", () => {
  it("maps full-length listening raw scores to published bands", () => {
    expect(objectiveBand("listening", 40, 40)).toBe(9);
    expect(objectiveBand("listening", 39, 40)).toBe(9);
    expect(objectiveBand("listening", 37, 40)).toBe(8.5);
    expect(objectiveBand("listening", 30, 40)).toBe(7);
    expect(objectiveBand("listening", 23, 40)).toBe(6);
    expect(objectiveBand("listening", 16, 40)).toBe(5);
    expect(objectiveBand("listening", 0, 40)).toBe(2);
  });

  it("maps full-length academic reading raw scores to published bands", () => {
    expect(objectiveBand("reading", 40, 40)).toBe(9);
    expect(objectiveBand("reading", 35, 40)).toBe(8);
    expect(objectiveBand("reading", 30, 40)).toBe(7);
    expect(objectiveBand("reading", 23, 40)).toBe(6);
    expect(objectiveBand("reading", 15, 40)).toBe(5);
  });

  it("reading is stricter than listening in the mid range", () => {
    expect(objectiveBand("reading", 26, 40)).toBe(6);
    expect(objectiveBand("listening", 26, 40)).toBe(6.5);
  });

  it("scales short drills proportionally", () => {
    // 8/8 → 40/40 → band 9
    expect(objectiveBand("reading", 8, 8)).toBe(9);
    // 6/8 → 30/40 → band 7
    expect(objectiveBand("reading", 6, 8)).toBe(7);
    // 4/8 → 20/40 → band 5.5
    expect(objectiveBand("reading", 4, 8)).toBe(5.5);
  });

  it("rejects impossible input instead of clamping", () => {
    expect(() => objectiveBand("reading", 9, 8)).toThrow(/out of range/);
    expect(() => objectiveBand("reading", -1, 8)).toThrow(/out of range/);
    expect(() => objectiveBand("reading", 0, 0)).toThrow(/positive/);
  });
});

describe("criterionAverageBand", () => {
  it("averages equally weighted criteria and rounds down to half bands", () => {
    expect(criterionAverageBand([7, 7, 7, 7])).toBe(7);
    expect(criterionAverageBand([7, 7, 6, 6])).toBe(6.5);
    // 6.75 → floor to 6.5
    expect(criterionAverageBand([7, 7, 7, 6])).toBe(6.5);
    // 6.25 → floor to 6
    expect(criterionAverageBand([7, 6, 6, 6])).toBe(6);
  });

  it("rejects invalid criterion bands", () => {
    expect(() => criterionAverageBand([7, 6.3])).toThrow(/invalid band/);
    expect(() => criterionAverageBand([])).toThrow(/empty/);
  });
});

describe("overallBand", () => {
  it("applies IELTS quarter rounding", () => {
    // 6.5, 6.5, 6.5, 6.5 → 6.5
    expect(overallBand([6.5, 6.5, 6.5, 6.5])).toBe(6.5);
    // avg 6.25 → rounds up to 6.5
    expect(overallBand([6.5, 6.5, 6, 6])).toBe(6.5);
    // avg 6.75 → rounds up to 7
    expect(overallBand([7, 7, 6.5, 6.5])).toBe(7);
    // avg 6.125 → nearest half band is 6.0 (only .25/.75 round up)
    expect(overallBand([6.5, 6, 6, 6])).toBe(6);
    // avg 6.375 → 6.5
    expect(overallBand([6.5, 6.5, 6.5, 6])).toBe(6.5);
    // clean mean stays put
    expect(overallBand([8, 7, 7, 6])).toBe(7);
  });

  it("rejects invalid skill bands", () => {
    expect(() => overallBand([7, 6.1])).toThrow(/invalid band/);
    expect(() => overallBand([])).toThrow(/empty/);
  });
});
