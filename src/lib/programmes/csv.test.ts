import { describe, expect, it } from "vitest";
import {
  parseProgrammesCsv,
  serializeProgrammesCsv,
  tokenizeCsv,
} from "./csv";

describe("tokenizeCsv", () => {
  it("splits simple rows", () => {
    expect(tokenizeCsv("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });
  it("handles quoted fields with commas and escaped quotes", () => {
    expect(tokenizeCsv('name,note\n"Doe, Jane","She said ""hi"""')).toEqual([
      ["name", "note"],
      ["Doe, Jane", 'She said "hi"'],
    ]);
  });
  it("handles newlines inside quotes", () => {
    expect(tokenizeCsv('a\n"line1\nline2"')).toEqual([["a"], ["line1\nline2"]]);
  });
});

const HEADER =
  "universityName,country,city,ranking,programmeName,degree,department,tuition,durationMonths,sourceUrl";

describe("parseProgrammesCsv", () => {
  it("parses a valid row with typed numbers", () => {
    const csv = `${HEADER}\nTU Munich,Germany,Munich,50,MSc Informatics,MSc,CS,0,24,https://x.test`;
    const { rows, errors } = parseProgrammesCsv(csv);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      universityName: "TU Munich",
      country: "Germany",
      ranking: 50,
      programmeName: "MSc Informatics",
      durationMonths: 24,
    });
  });

  it("leaves optional blanks undefined", () => {
    const csv = `${HEADER}\nNUST,Pakistan,,,MSc AI,,,,,`;
    const { rows } = parseProgrammesCsv(csv);
    expect(rows[0]!.city).toBeUndefined();
    expect(rows[0]!.ranking).toBeUndefined();
  });

  it("reports a row error for a required missing field", () => {
    const csv = `${HEADER}\n,Germany,Munich,,MSc X,,,,,`;
    const { rows, errors } = parseProgrammesCsv(csv);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toContain("universityName");
  });

  it("reports a bad numeric field", () => {
    const csv = `${HEADER}\nTUM,Germany,Munich,fifty,MSc X,,,,,`;
    const { errors } = parseProgrammesCsv(csv);
    expect(errors[0]).toContain("ranking");
  });

  it("fails fast when required columns are missing", () => {
    const { errors } = parseProgrammesCsv("country,city\nGermany,Munich");
    expect(errors[0]).toContain("Missing required column");
  });

  it("skips fully blank lines", () => {
    const csv = `${HEADER}\nNUST,Pakistan,,,MSc AI,,,,,\n\n`;
    expect(parseProgrammesCsv(csv).rows).toHaveLength(1);
  });
});

describe("serializeProgrammesCsv round-trips", () => {
  it("escapes and re-parses", () => {
    const csv = serializeProgrammesCsv([
      {
        universityName: "Uni, of Test",
        country: "Testland",
        programmeName: 'MSc "Data"',
        ranking: 12,
      },
    ]);
    const { rows, errors } = parseProgrammesCsv(csv);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      universityName: "Uni, of Test",
      programmeName: 'MSc "Data"',
      ranking: 12,
    });
  });
});
