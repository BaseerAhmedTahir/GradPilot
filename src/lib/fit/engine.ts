import {
  compareRequirement,
  type ComparisonResult,
  type Evidence,
  type RequirementInput,
  type RequirementKind,
  type RequirementOperator,
  type RequirementStatus,
} from "./compare";

export interface RequirementRow extends RequirementInput {
  id: string;
}

export interface RequirementAssessment extends ComparisonResult {
  requirementId: string;
  kind: RequirementKind;
  operator: RequirementOperator;
  weight: number;
}

export interface FitResult {
  /** 0..100 weighted fit score. */
  score: number;
  breakdown: RequirementAssessment[];
  counts: Record<RequirementStatus, number>;
}

/**
 * Base weight per requirement kind — gating academic requirements matter more
 * than soft ones. Optional requirements are down-weighted (see effectiveWeight).
 */
const KIND_WEIGHT: Record<RequirementKind, number> = {
  gpa: 3,
  ielts: 3,
  gre: 3,
  degree: 2,
  experience: 1,
  portfolio: 1,
  other: 1,
};

/** Partial credit an `unknown` earns toward the score (reflects uncertainty). */
const UNKNOWN_CREDIT = 0.5;

export function effectiveWeight(
  kind: RequirementKind,
  operator: RequirementOperator,
): number {
  const base = KIND_WEIGHT[kind];
  return operator === "optional" ? base / 2 : base;
}

/**
 * Deterministically score a programme's fit from its requirements and the
 * user's evidence. Score = 100 × Σ(weight × credit) / Σweight, where a met
 * requirement earns full credit, unmet earns none, and unknown earns partial
 * credit for the uncertainty. Returns 100 for a programme with no requirements
 * (nothing disqualifies the user).
 */
export function computeFit(
  requirements: RequirementRow[],
  evidence: Evidence,
): FitResult {
  const breakdown: RequirementAssessment[] = [];
  const counts: Record<RequirementStatus, number> = {
    met: 0,
    unmet: 0,
    unknown: 0,
  };

  let weightedCredit = 0;
  let totalWeight = 0;

  for (const req of requirements) {
    const comparison = compareRequirement(req, evidence);
    const weight = effectiveWeight(req.kind, req.operator);
    counts[comparison.status] += 1;
    weightedCredit += weight * creditFor(comparison.status);
    totalWeight += weight;
    breakdown.push({
      ...comparison,
      requirementId: req.id,
      kind: req.kind,
      operator: req.operator,
      weight,
    });
  }

  const score = totalWeight === 0 ? 100 : round1((100 * weightedCredit) / totalWeight);
  return { score, breakdown, counts };
}

function creditFor(status: RequirementStatus): number {
  if (status === "met") return 1;
  if (status === "unknown") return UNKNOWN_CREDIT;
  return 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Rank programmes by descending fit score, tie-broken by fewer unmet then name. */
export function rankProgrammes<T extends { fit: FitResult; name: string }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    if (b.fit.score !== a.fit.score) return b.fit.score - a.fit.score;
    if (a.fit.counts.unmet !== b.fit.counts.unmet) {
      return a.fit.counts.unmet - b.fit.counts.unmet;
    }
    return a.name.localeCompare(b.name);
  });
}
