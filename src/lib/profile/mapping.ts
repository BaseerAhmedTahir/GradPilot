import type { FactKey } from "@/lib/prompts/extract-facts";

/**
 * Deterministic mapping from a confirmed ExtractedFact to a Profile column.
 * Kept pure and separately tested — this is the boundary where reviewed facts
 * become profile data. Free-text keys map straight across; numeric keys are
 * coerced and range-checked so a bad confirmation can't corrupt the profile.
 */

export interface ProfilePatch {
  degree?: string;
  institution?: string;
  cgpa?: string;
  gradYear?: number;
  workMonths?: number;
  publications?: number;
}

export type ProfileColumn = keyof ProfilePatch;

const CURRENT_YEAR = new Date().getFullYear();

export function factToProfilePatch(
  key: FactKey,
  value: string,
): ProfilePatch | { error: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { error: "Value is empty" };

  switch (key) {
    case "degree":
      return { degree: trimmed };
    case "institution":
      return { institution: trimmed };
    case "cgpa":
      return { cgpa: trimmed };
    case "grad_year": {
      const year = parseIntStrict(trimmed);
      if (year === null || year < 1950 || year > CURRENT_YEAR + 10) {
        return { error: `"${value}" is not a plausible graduation year` };
      }
      return { gradYear: year };
    }
    case "work_months": {
      const months = parseIntStrict(trimmed);
      if (months === null || months < 0 || months > 720) {
        return { error: `"${value}" is not a valid number of months` };
      }
      return { workMonths: months };
    }
    case "publications": {
      const count = parseIntStrict(trimmed);
      if (count === null || count < 0 || count > 1000) {
        return { error: `"${value}" is not a valid publication count` };
      }
      return { publications: count };
    }
  }
}

/** Parse an integer only if the string is entirely an integer (no "3.4", "12a"). */
export function parseIntStrict(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) ? n : null;
}

export const FACT_KEY_LABELS: Record<FactKey, string> = {
  degree: "Degree",
  institution: "Institution",
  cgpa: "CGPA / Grade",
  grad_year: "Graduation year",
  work_months: "Work experience (months)",
  publications: "Publications",
};
