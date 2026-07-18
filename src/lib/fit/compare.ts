import { parseBand, parseGpa, parseGreScore, parseMonths } from "./parse";

export type RequirementKind =
  | "gpa"
  | "ielts"
  | "gre"
  | "degree"
  | "experience"
  | "portfolio"
  | "other";

export type RequirementOperator = "min" | "exact" | "required" | "optional";

export type RequirementStatus = "met" | "unmet" | "unknown";

export interface RequirementInput {
  kind: RequirementKind;
  operator: RequirementOperator;
  value: string;
}

/** The user-side facts a requirement is checked against. */
export interface Evidence {
  cgpa?: string | null;
  degree?: string | null;
  workMonths?: number | null;
  /** Best overall IELTS band from TestAttempt history, if any. */
  bestIelts?: number | null;
  /** Best GRE scaled score from TestAttempt history, if any. */
  bestGre?: number | null;
}

export interface ComparisonResult {
  status: RequirementStatus;
  /** Human-readable current value, or null when we have no evidence. */
  currentValue: string | null;
  /** The requirement's target value, verbatim. */
  targetValue: string;
  /**
   * Signed margin for numeric comparisons: positive means the user exceeds the
   * requirement, negative means short by that much. Undefined for non-numeric
   * or unknown comparisons.
   */
  meetsBy?: number;
}

const EPSILON = 1e-9;

/**
 * Deterministically compare one requirement against the user's evidence.
 * No LLM — this is the trustworthy core of fit scoring. Returns `unknown`
 * whenever the data is missing or unparseable rather than guessing.
 */
export function compareRequirement(
  req: RequirementInput,
  evidence: Evidence,
): ComparisonResult {
  switch (req.kind) {
    case "gpa":
      return compareGpa(req, evidence);
    case "ielts":
      return compareNumeric(req, evidence.bestIelts ?? null, parseBand);
    case "gre":
      return compareNumeric(req, evidence.bestGre ?? null, parseGreScore);
    case "experience":
      return compareNumeric(req, evidence.workMonths ?? null, parseMonths);
    case "degree":
      return comparePresence(req, evidence.degree ?? null);
    case "portfolio":
    case "other":
      // Not tracked in the profile; can't verify deterministically.
      return { status: "unknown", currentValue: null, targetValue: req.value };
  }
}

function compareGpa(req: RequirementInput, evidence: Evidence): ComparisonResult {
  const current = evidence.cgpa ?? null;
  const target = req.value;
  const userGpa = current ? parseGpa(current) : null;
  const reqGpa = parseGpa(target);
  if (!userGpa || !reqGpa) {
    return { status: "unknown", currentValue: current, targetValue: target };
  }
  const meetsBy = userGpa.fraction - reqGpa.fraction;
  const status = statusFromMargin(req.operator, meetsBy);
  return { status, currentValue: current, targetValue: target, meetsBy };
}

function compareNumeric(
  req: RequirementInput,
  userValue: number | null,
  parse: (s: string) => number | null,
): ComparisonResult {
  const target = req.value;
  const reqValue = parse(target);
  if (userValue === null || reqValue === null) {
    return {
      status: "unknown",
      currentValue: userValue === null ? null : String(userValue),
      targetValue: target,
    };
  }
  const meetsBy = userValue - reqValue;
  return {
    status: statusFromMargin(req.operator, meetsBy),
    currentValue: String(userValue),
    targetValue: target,
    meetsBy,
  };
}

/** Presence-based check for kinds we can't verify semantically (e.g. degree). */
function comparePresence(
  req: RequirementInput,
  current: string | null,
): ComparisonResult {
  const has = !!current && current.trim().length > 0;
  return {
    status: has ? "met" : "unmet",
    currentValue: current,
    targetValue: req.value,
  };
}

function statusFromMargin(
  operator: RequirementOperator,
  meetsBy: number,
): RequirementStatus {
  if (operator === "exact") {
    return Math.abs(meetsBy) <= EPSILON ? "met" : "unmet";
  }
  // min / required / optional all use a "at least" threshold for numeric kinds.
  return meetsBy >= -EPSILON ? "met" : "unmet";
}
