import { describe, expect, it } from "vitest";
import { parseBand, parseGpa, parseGreScore, parseMonths } from "./parse";

describe("parseGpa", () => {
  it("parses an explicit x/y scale", () => {
    expect(parseGpa("3.42/4.0")).toEqual({ value: 3.42, scale: 4, fraction: 3.42 / 4 });
  });
  it("tolerates spaces around the slash", () => {
    expect(parseGpa("3.0 / 4")?.fraction).toBeCloseTo(0.75);
  });
  it("parses percentages to a /100 scale", () => {
    expect(parseGpa("85%")).toEqual({ value: 85, scale: 100, fraction: 0.85 });
  });
  it("infers a 4.0 scale for a bare small number", () => {
    expect(parseGpa("3.5")).toEqual({ value: 3.5, scale: 4, fraction: 3.5 / 4 });
  });
  it("infers a 10 scale for a bare mid number", () => {
    expect(parseGpa("8.5")?.scale).toBe(10);
  });
  it("parses prose scales as extraction phrases them", () => {
    expect(parseGpa("3.0 on a 4.0 scale")).toEqual({
      value: 3,
      scale: 4,
      fraction: 0.75,
    });
    expect(parseGpa("3.0 out of 4")?.fraction).toBeCloseTo(0.75);
  });
  it("rejects a value above its scale", () => {
    expect(parseGpa("4.5/4.0")).toBeNull();
  });
  it("rejects non-numeric grades", () => {
    expect(parseGpa("First Class")).toBeNull();
    expect(parseGpa("")).toBeNull();
  });
});

describe("parseBand", () => {
  it("parses whole and half bands", () => {
    expect(parseBand("7.0")).toBe(7);
    expect(parseBand("6.5")).toBe(6.5);
    expect(parseBand("8")).toBe(8);
  });
  it("rejects out-of-range and malformed", () => {
    expect(parseBand("9.5")).toBeNull();
    expect(parseBand("10")).toBeNull();
    expect(parseBand("seven")).toBeNull();
  });
});

describe("parseGreScore", () => {
  it("parses valid scaled scores", () => {
    expect(parseGreScore("320")).toBe(320);
    expect(parseGreScore("160")).toBe(160);
  });
  it("rejects out-of-range", () => {
    expect(parseGreScore("120")).toBeNull();
    expect(parseGreScore("400")).toBeNull();
    expect(parseGreScore("32")).toBeNull();
  });
});

describe("parseMonths", () => {
  it("parses bare months", () => {
    expect(parseMonths("24")).toBe(24);
  });
  it("parses labelled months and years", () => {
    expect(parseMonths("18 months")).toBe(18);
    expect(parseMonths("2 years")).toBe(24);
    expect(parseMonths("1.5 yrs")).toBe(18);
    expect(parseMonths("6 mo")).toBe(6);
  });
  it("rejects nonsense", () => {
    expect(parseMonths("a while")).toBeNull();
    expect(parseMonths("")).toBeNull();
  });
});
