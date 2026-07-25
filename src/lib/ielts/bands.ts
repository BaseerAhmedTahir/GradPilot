/**
 * IELTS band arithmetic. Everything here is deterministic and pure — the LLM
 * never computes bands, it only supplies per-criterion judgements that this
 * module aggregates.
 *
 * Raw→band tables are the commonly published Academic conversions. Real tests
 * are equated per sitting, so results are labelled estimates in the UI.
 */

/** Listening, 40 items. Index = minimum raw score for that band. */
const LISTENING_TABLE: Array<[minRaw: number, band: number]> = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [32, 7.5],
  [30, 7],
  [26, 6.5],
  [23, 6],
  [18, 5.5],
  [16, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
];

/** Academic Reading, 40 items. */
const READING_TABLE: Array<[minRaw: number, band: number]> = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [33, 7.5],
  [30, 7],
  [27, 6.5],
  [23, 6],
  [19, 5.5],
  [15, 5],
  [13, 4.5],
  [10, 4],
  [8, 3.5],
  [6, 3],
  [4, 2.5],
];

function lookupBand(table: Array<[number, number]>, raw: number): number {
  for (const [minRaw, band] of table) {
    if (raw >= minRaw) return band;
  }
  return 2; // floor for any answered attempt
}

export type ObjectiveSection = "listening" | "reading";

/**
 * Band for a full 40-item section, or a proportional estimate for shorter
 * drills (raw is scaled to /40 before lookup).
 *
 * Throws on impossible input rather than clamping — a raw score above the
 * item count is a marking bug upstream, not user data.
 */
export function objectiveBand(
  section: ObjectiveSection,
  raw: number,
  totalItems: number,
): number {
  if (totalItems <= 0) throw new Error("totalItems must be positive");
  if (raw < 0 || raw > totalItems) {
    throw new Error(`raw score ${raw} out of range 0..${totalItems}`);
  }
  const scaled = Math.round((raw / totalItems) * 40);
  const table = section === "listening" ? LISTENING_TABLE : READING_TABLE;
  return lookupBand(table, scaled);
}

/**
 * Writing/Speaking section band: equally weighted criteria, rounded DOWN to
 * the nearest half band (the conservative examiner convention).
 */
export function criterionAverageBand(criterionBands: number[]): number {
  if (criterionBands.length === 0) {
    throw new Error("criterionBands must not be empty");
  }
  for (const b of criterionBands) assertValidBand(b);
  const avg = criterionBands.reduce((s, b) => s + b, 0) / criterionBands.length;
  return Math.floor(avg * 2) / 2;
}

/**
 * Overall band from the four skill bands: mean, then IELTS quarter rounding —
 * .25 rounds up to .5, .75 rounds up to the next whole band.
 */
export function overallBand(skillBands: number[]): number {
  if (skillBands.length === 0) throw new Error("skillBands must not be empty");
  for (const b of skillBands) assertValidBand(b);
  const avg = skillBands.reduce((s, b) => s + b, 0) / skillBands.length;
  // Work in eighths of a band (exact for four half-band inputs, and kills
  // float noise generally). A residue of ≥ .25 within the half-band rounds up
  // (the .25/.75-round-up rule); anything smaller rounds down.
  const eighths = Math.round(avg * 8);
  const residue = eighths % 4;
  return (eighths - residue + (residue >= 2 ? 4 : 0)) / 8;
}

function assertValidBand(band: number): void {
  if (band < 0 || band > 9 || (band * 2) % 1 !== 0) {
    throw new Error(`invalid band value: ${band}`);
  }
}
