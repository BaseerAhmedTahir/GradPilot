/**
 * Value parsers for the fit engine. Requirement values and profile/test data
 * arrive as free-form strings ("3.42/4.0", "6.5", "2 years"); these normalise
 * them so the deterministic comparison in `compare.ts` can reason numerically.
 *
 * Every parser returns `null` when the input can't be understood — the caller
 * turns that into an `unknown` requirement status rather than guessing.
 */

export interface ParsedGpa {
  /** The grade value, e.g. 3.42. */
  value: number;
  /** The maximum of the scale, e.g. 4.0. Percentages normalise to 100. */
  scale: number;
  /** value / scale, 0..1 — the scale-independent comparison basis. */
  fraction: number;
}

/**
 * Parse a CGPA/grade with its scale. Handles "3.42/4.0", "3.42 / 4", "85%",
 * "85/100". A bare number is only accepted with an explicit scale elsewhere —
 * here a scaleless value infers a conventional scale (<=4 → 4, <=5 → 5,
 * <=10 → 10, else percent) and is flagged by the caller as lower-certainty.
 */
export function parseGpa(input: string): ParsedGpa | null {
  const s = input.trim();
  if (s.length === 0) return null;

  // Percentage: "85%", "85 %"
  const pct = s.match(/^(\d+(?:\.\d+)?)\s*%$/);
  if (pct) {
    const value = Number(pct[1]);
    return makeGpa(value, 100);
  }

  // Explicit scale: "3.42/4.0", "85/100"
  const ratio = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (ratio) {
    const value = Number(ratio[1]);
    const scale = Number(ratio[2]);
    if (scale <= 0) return null;
    return makeGpa(value, scale);
  }

  // Prose scale, as extraction often phrases it: "3.0 on a 4.0 scale",
  // "3.0 out of 4", "3.0 (4.0 scale)"
  const prose = s.match(
    /^(\d+(?:\.\d+)?)\s*(?:on|out of|\(|,)?\s*(?:a\s+)?(\d+(?:\.\d+)?)(?:\s*(?:scale|point|pt)s?)?\)?$/i,
  );
  if (prose && /on|out of|scale|\(/i.test(s)) {
    const value = Number(prose[1]);
    const scale = Number(prose[2]);
    if (scale > 0) return makeGpa(value, scale);
  }

  // Bare number: infer a conventional scale.
  const bare = s.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const value = Number(bare[1]);
    const scale = inferScale(value);
    return makeGpa(value, scale);
  }

  return null;
}

function inferScale(value: number): number {
  if (value <= 4) return 4;
  if (value <= 5) return 5;
  if (value <= 10) return 10;
  return 100;
}

function makeGpa(value: number, scale: number): ParsedGpa | null {
  if (!Number.isFinite(value) || !Number.isFinite(scale) || scale <= 0) return null;
  if (value < 0 || value > scale) return null;
  return { value, scale, fraction: value / scale };
}

/** Parse an IELTS band ("7.0", "6.5", "7"). Valid bands are 0..9 in 0.5 steps. */
export function parseBand(input: string): number | null {
  const s = input.trim();
  const m = s.match(/^(\d(?:\.\d)?)$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 0 || n > 9) return null;
  return n;
}

/** Parse a GRE scaled score ("320", "160"). Section 130..170, total 260..340. */
export function parseGreScore(input: string): number | null {
  const s = input.trim();
  const m = s.match(/^(\d{3})$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 130 || n > 340) return null;
  return n;
}

/** Parse experience to whole months: "24", "24 months", "2 years", "18 mo". */
export function parseMonths(input: string): number | null {
  const s = input.trim().toLowerCase();
  if (s.length === 0) return null;

  const years = s.match(/^(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y)$/);
  if (years) return Math.round(Number(years[1]) * 12);

  const months = s.match(/^(\d+)\s*(?:months?|mos?|mo)$/);
  if (months) return Number(months[1]);

  const bare = s.match(/^(\d+)$/);
  if (bare) return Number(bare[1]);

  return null;
}
