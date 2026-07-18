import type { RequirementAssessment } from "./engine";
import type { RequirementKind } from "./compare";

export type GapSeverity = "blocker" | "weakness" | "nice";

export interface Gap {
  requirementId: string;
  kind: RequirementKind;
  severity: GapSeverity;
  currentValue: string | null;
  targetValue: string;
  /** Signed/plain shortfall label, e.g. "+0.5", "+6 months". Null if structural. */
  deltaLabel: string | null;
  /** Deterministic, specific one-liner. LLM prose is added separately. */
  summary: string;
  /** Weeks of effort to close, or null when the gap is structural/immovable. */
  estimatedEffortWeeks: number | null;
}

const KIND_LABEL: Record<RequirementKind, string> = {
  gpa: "GPA",
  ielts: "IELTS",
  gre: "GRE",
  degree: "Degree",
  experience: "Experience",
  portfolio: "Portfolio",
  other: "Requirement",
};

// Academic gating requirements are blockers; everything else is a weakness.
const GATING: ReadonlySet<RequirementKind> = new Set([
  "gpa",
  "ielts",
  "gre",
  "degree",
]);

/**
 * Turn the unmet requirements of a fit breakdown into Gaps. Classification and
 * effort estimates are fully deterministic; the LLM only fills `suggestedAction`
 * prose in a later step (not here). `unknown` requirements are not gaps — they
 * mean "we lack the data", surfaced separately in the UI.
 */
export function buildGaps(breakdown: RequirementAssessment[]): Gap[] {
  const gaps: Gap[] = [];
  for (const a of breakdown) {
    if (a.status !== "unmet") continue;
    const severity = classifySeverity(a.kind, a.operator === "optional");
    const deltaLabel = deltaLabelFor(a.kind, a.meetsBy);
    gaps.push({
      requirementId: a.requirementId,
      kind: a.kind,
      severity,
      currentValue: a.currentValue,
      targetValue: a.targetValue,
      deltaLabel,
      summary: summarise(a.kind, a.currentValue, a.targetValue, deltaLabel),
      estimatedEffortWeeks: estimateEffortWeeks(a.kind, a.meetsBy),
    });
  }
  return sortGaps(gaps);
}

export function classifySeverity(
  kind: RequirementKind,
  optional: boolean,
): GapSeverity {
  if (optional) return "nice";
  return GATING.has(kind) ? "blocker" : "weakness";
}

function deltaLabelFor(kind: RequirementKind, meetsBy?: number): string | null {
  if (meetsBy === undefined) return null;
  const short = Math.abs(meetsBy);
  if (short === 0) return null;
  switch (kind) {
    case "ielts":
      return `+${round(short, 1)}`;
    case "gre":
      return `+${Math.round(short)}`;
    case "experience":
      return `+${Math.round(short)} month${Math.round(short) === 1 ? "" : "s"}`;
    case "gpa":
      return `+${round(short, 2)} (normalised)`;
    default:
      return null;
  }
}

function summarise(
  kind: RequirementKind,
  current: string | null,
  target: string,
  deltaLabel: string | null,
): string {
  const label = KIND_LABEL[kind];
  const currentPart = current ? `${current} → ` : "";
  const deltaPart = deltaLabel ? ` (${deltaLabel})` : "";
  return `${label} ${currentPart}need ${target}${deltaPart}`;
}

/**
 * Rough, deterministic effort estimate. GPA and degree are structural (a past
 * grade or missing degree can't be "studied up" in weeks) → null; the LLM's
 * suggestedAction explains mitigation instead.
 */
export function estimateEffortWeeks(
  kind: RequirementKind,
  meetsBy?: number,
): number | null {
  if (meetsBy === undefined) return null;
  const short = Math.abs(meetsBy);
  switch (kind) {
    case "ielts":
      return Math.max(1, Math.ceil(short / 0.5) * 6); // ~6 weeks per half-band
    case "gre":
      return Math.max(1, Math.ceil(short / 5) * 3); // ~3 weeks per 5 points
    case "experience":
      return Math.max(1, Math.round(short) * 4); // calendar months → weeks
    case "gpa":
    case "degree":
    case "portfolio":
    case "other":
      return null;
  }
}

const SEVERITY_ORDER: Record<GapSeverity, number> = {
  blocker: 0,
  weakness: 1,
  nice: 2,
};

/** Most severe first; within a severity, smaller (quicker) efforts first. */
export function sortGaps(gaps: Gap[]): Gap[] {
  return [...gaps].sort((a, b) => {
    if (SEVERITY_ORDER[a.severity] !== SEVERITY_ORDER[b.severity]) {
      return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    }
    const ae = a.estimatedEffortWeeks ?? Number.POSITIVE_INFINITY;
    const be = b.estimatedEffortWeeks ?? Number.POSITIVE_INFINITY;
    return ae - be;
  });
}

function round(n: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}
