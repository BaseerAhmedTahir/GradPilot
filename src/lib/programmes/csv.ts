import { z } from "zod";

/**
 * Bulk CSV import/export for programmes (with their university). Pure parsing
 * and serialisation so it is fully unit-testable. Requirements and intakes are
 * NOT imported here — those carry sources and a verification status and are
 * added via assisted extraction or manual entry, never bulk-trusted.
 */

export const CSV_COLUMNS = [
  "universityName",
  "country",
  "city",
  "ranking",
  "programmeName",
  "degree",
  "department",
  "tuition",
  "durationMonths",
  "sourceUrl",
] as const;

export type CsvColumn = (typeof CSV_COLUMNS)[number];

const rowSchema = z.object({
  universityName: z.string().trim().min(1, "universityName is required"),
  country: z.string().trim().min(1, "country is required"),
  city: z.string().trim().optional().transform(emptyToUndef),
  ranking: optionalInt(),
  programmeName: z.string().trim().min(1, "programmeName is required"),
  degree: z.string().trim().optional().transform(emptyToUndef),
  department: z.string().trim().optional().transform(emptyToUndef),
  tuition: z.string().trim().optional().transform(emptyToUndef),
  durationMonths: optionalInt(),
  sourceUrl: z.string().trim().optional().transform(emptyToUndef),
});

export type ProgrammeCsvRow = z.infer<typeof rowSchema>;

export interface ParseResult {
  rows: ProgrammeCsvRow[];
  /** Human-readable, line-numbered errors for rows that failed validation. */
  errors: string[];
}

function emptyToUndef(v: string | undefined): string | undefined {
  return v && v.length > 0 ? v : undefined;
}

function optionalInt() {
  return z
    .string()
    .trim()
    .optional()
    .transform(emptyToUndef)
    .refine((v) => v === undefined || /^\d+$/.test(v), "must be a whole number")
    .transform((v) => (v === undefined ? undefined : Number(v)));
}

/** Parse programme CSV text into validated rows plus per-row errors. */
export function parseProgrammesCsv(text: string): ParseResult {
  const table = tokenizeCsv(text);
  if (table.length === 0) return { rows: [], errors: [] };

  const header = table[0]!.map((h) => h.trim());
  const missing = (["universityName", "country", "programmeName"] as const).filter(
    (c) => !header.includes(c),
  );
  if (missing.length > 0) {
    return { rows: [], errors: [`Missing required column(s): ${missing.join(", ")}`] };
  }

  const rows: ProgrammeCsvRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < table.length; i++) {
    const cells = table[i]!;
    if (cells.every((c) => c.trim() === "")) continue; // skip blank lines
    const record: Record<string, string> = {};
    header.forEach((col, idx) => {
      record[col] = cells[idx] ?? "";
    });
    const parsed = rowSchema.safeParse(record);
    if (parsed.success) {
      rows.push(parsed.data);
    } else {
      const msg = parsed.error.issues
        .map((iss) => `${iss.path.join(".")}: ${iss.message}`)
        .join("; ");
      errors.push(`Row ${i + 1}: ${msg}`);
    }
  }

  return { rows, errors };
}

/** Serialise rows back to CSV with the canonical header order. */
export function serializeProgrammesCsv(
  rows: Array<Partial<Record<CsvColumn, string | number | null | undefined>>>,
): string {
  const lines = [CSV_COLUMNS.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(
      CSV_COLUMNS.map((col) => csvEscape(row[col] ?? "")).join(","),
    );
  }
  return lines.join("\r\n");
}

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * RFC-4180-ish tokenizer: handles quoted fields, escaped quotes ("") and commas
 * or newlines inside quotes. Returns a rectangular-ish array of rows of cells.
 */
export function tokenizeCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  // Flush the last field/row unless the input ended with a newline.
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
