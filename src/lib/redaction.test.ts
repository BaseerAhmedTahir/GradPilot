import { describe, expect, it } from "vitest";
import { redactPII } from "./redaction";

describe("redactPII", () => {
  it("redacts email addresses", () => {
    const { redactedText, summary } = redactPII(
      "Contact me at baseer.tahir@example.com for details.",
    );
    expect(redactedText).not.toContain("baseer.tahir@example.com");
    expect(redactedText).toContain("[REDACTED_EMAIL]");
    expect(summary.email).toBe(1);
  });

  it("redacts phone numbers with a country code", () => {
    const { redactedText, summary } = redactPII("Phone: +92 300 1234567");
    expect(redactedText).not.toContain("1234567");
    expect(summary.phone).toBeGreaterThanOrEqual(1);
  });

  it("does not treat a 4-digit graduation year as a phone number", () => {
    const { redactedText } = redactPII("Graduated in 2021 from NUST");
    expect(redactedText).toContain("2021");
    expect(redactedText).toContain("NUST");
  });

  it("redacts labelled government / student IDs", () => {
    const { redactedText, summary } = redactPII(
      "National ID: 35201-1234567-8 and Student No: CS-2019-041",
    );
    expect(redactedText).not.toContain("35201-1234567-8");
    expect(redactedText).not.toContain("CS-2019-041");
    expect(summary.govid).toBeGreaterThanOrEqual(2);
  });

  it("redacts long free-standing digit runs (account/ID numbers)", () => {
    const { redactedText } = redactPII("Account 1234567890123 balance");
    expect(redactedText).not.toContain("1234567890123");
    expect(redactedText).toContain("[REDACTED_ID]");
  });

  it("redacts date of birth", () => {
    const { redactedText, summary } = redactPII("Date of Birth: 12/03/1998");
    expect(redactedText).not.toContain("12/03/1998");
    expect(summary.dob).toBe(1);
  });

  it("redacts URLs", () => {
    const { redactedText, summary } = redactPII(
      "Portfolio: https://baseer.dev/cv and www.linkedin.com/in/baseer",
    );
    expect(redactedText).not.toContain("baseer.dev");
    expect(summary.url).toBe(2);
  });

  it("preserves the academic facts we need to extract", () => {
    const cv = [
      "Baseer Ahmed Tahir",
      "Email: baseer@example.com | Phone: +92 300 1234567",
      "BSc Computer Science, NUST, 2021",
      "CGPA: 3.42/4.0",
    ].join("\n");
    const { redactedText } = redactPII(cv);
    // Contact info gone…
    expect(redactedText).not.toContain("baseer@example.com");
    // …academic facts intact.
    expect(redactedText).toContain("BSc Computer Science");
    expect(redactedText).toContain("NUST");
    expect(redactedText).toContain("2021");
    expect(redactedText).toContain("3.42/4.0");
  });

  it("reports an accurate total and leaves clean text untouched", () => {
    const clean = "MSc Data Science, Technical University of Munich, 2023.";
    const result = redactPII(clean);
    expect(result.totalRedactions).toBe(0);
    expect(result.redactedText).toBe(clean);
  });
});
