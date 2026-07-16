/**
 * Local PII redaction, run before any document text is sent to Gemini.
 *
 * The user chose "redact PII first" because Google's free Gemini tier may use
 * uploaded content to improve its models, and documents contain personal data.
 *
 * Design note: the Profile we extract needs only *academic* facts (degree,
 * institution, CGPA, grad year, work months, publications) — never a name,
 * email, phone, address, DOB, or ID. So we strip strongly-identifying,
 * pattern-matchable PII and leave the academic content intact; redaction and
 * extraction do not conflict.
 *
 * Honest limitation: person names and free-form addresses are not reliably
 * detectable with regex, and doing so with an NER model would mean either a
 * remote call (defeats the purpose) or local inference (banned by the project
 * constraints). We therefore redact structured identifiers robustly and report
 * exactly what was removed, rather than pretending to catch everything.
 */

export type RedactionCategory =
  | "email"
  | "phone"
  | "url"
  | "govid"
  | "dob"
  | "postal";

export interface RedactionResult {
  redactedText: string;
  /** Count of replacements per category, for transparency in the UI. */
  summary: Record<RedactionCategory, number>;
  /** Total replacements across all categories. */
  totalRedactions: number;
}

const PLACEHOLDER: Record<RedactionCategory, string> = {
  email: "[REDACTED_EMAIL]",
  phone: "[REDACTED_PHONE]",
  url: "[REDACTED_URL]",
  govid: "[REDACTED_ID]",
  dob: "[REDACTED_DOB]",
  postal: "[REDACTED_POSTAL]",
};

// Order matters: emails and URLs are matched before phone/id so their digits
// are not partially consumed by the looser numeric patterns.
const PATTERNS: Array<{ category: RedactionCategory; regex: RegExp }> = [
  {
    category: "email",
    regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  },
  {
    category: "url",
    regex: /\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/gi,
  },
  {
    // "Date of birth: 12/03/1998", "D.O.B 1998-03-12", "born 12 March 1998"
    category: "dob",
    regex:
      /\b(?:date\s+of\s+birth|d\.?o\.?b\.?|born)\b[:\s]*[A-Za-z0-9,./\- ]{6,20}/gi,
  },
  {
    // Labelled government / student identifiers followed by an alphanumeric run.
    category: "govid",
    regex:
      /\b(?:passport|national\s*id|nid|cnic|ssn|aadhaar|student\s*(?:id|no\.?|number)|roll\s*(?:no\.?|number)|registration\s*(?:no\.?|number))\b[:#\s]*[A-Za-z0-9-]{5,20}/gi,
  },
  {
    // Contiguous 10+ digit runs — account/ID numbers, not phones (which carry
    // separators or a country prefix) and not years (4 digits). Runs before the
    // phone rule so a 13-digit account number is not mis-labelled a phone.
    category: "govid",
    regex: /\b\d{10,}\b/g,
  },
  {
    // Phone numbers: optional +country, separated digit groups, 7+ digits total.
    category: "phone",
    regex: /(?:(?:\+|00)\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{2,4})?/g,
  },
  {
    // UK-style and generic alphanumeric postal codes when labelled.
    category: "postal",
    regex: /\b(?:zip|postal\s*code|post\s*code|pin\s*code)\b[:\s]*[A-Za-z0-9 -]{3,10}/gi,
  },
];

const MIN_PHONE_DIGITS = 7;

export function redactPII(input: string): RedactionResult {
  const summary: Record<RedactionCategory, number> = {
    email: 0,
    phone: 0,
    url: 0,
    govid: 0,
    dob: 0,
    postal: 0,
  };

  let text = input;
  for (const { category, regex } of PATTERNS) {
    text = text.replace(regex, (match) => {
      // Guard the loose phone pattern against short/year-like numbers.
      if (category === "phone") {
        const digits = match.replace(/\D/g, "");
        if (digits.length < MIN_PHONE_DIGITS) return match;
      }
      summary[category] += 1;
      return PLACEHOLDER[category];
    });
  }

  const totalRedactions = Object.values(summary).reduce((a, b) => a + b, 0);
  return { redactedText: text, summary, totalRedactions };
}
