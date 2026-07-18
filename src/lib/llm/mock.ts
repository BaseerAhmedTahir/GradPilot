import type { GenerateRequest, GenerateResult, LLMProvider } from "./types";

/**
 * Deterministic provider for tests and CI (LLM_PROVIDER=mock). Returns canned
 * JSON per operation so the full upload → extract → review flow runs without a
 * network call or API key. This is the "mock at the SDK boundary" the testing
 * strategy calls for — it never asserts model judgement quality.
 */
export class MockProvider implements LLMProvider {
  readonly name = "mock";
  readonly model = "mock-1";

  async generate(req: GenerateRequest): Promise<GenerateResult> {
    const text = FIXTURES[req.prompt.operation] ?? "{}";
    return {
      text,
      usage: {
        provider: this.name,
        model: this.model,
        inputTokens: req.input.length,
        outputTokens: text.length,
        costUsd: 0,
      },
    };
  }
}

/** Canned responses keyed by prompt operation. */
const FIXTURES: Record<string, string> = {
  extract_requirements: JSON.stringify({
    requirements: [
      {
        kind: "gpa",
        operator: "min",
        value: "3.0/4.0",
        notes: "Minimum CGPA",
        sourceSpan: "A minimum GPA of 3.0 on a 4.0 scale",
      },
      {
        kind: "ielts",
        operator: "min",
        value: "7.0",
        notes: "Overall band, no section below 6.5",
        sourceSpan: "IELTS 7.0 overall",
      },
      {
        kind: "degree",
        operator: "required",
        value: "BSc in Computer Science or related",
        sourceSpan: "a bachelor's degree in Computer Science or a related field",
      },
    ],
  }),
  suggest_gap_actions: JSON.stringify({
    suggestions: [
      "Book an IELTS test date about 6 weeks out and drill your weakest section daily until then.",
    ],
  }),
  extract_facts: JSON.stringify({
    facts: [
      {
        key: "degree",
        value: "BSc Computer Science",
        confidence: 0.95,
        sourceSpan: "BSc Computer Science",
      },
      {
        key: "institution",
        value: "National University of Sciences and Technology",
        confidence: 0.93,
        sourceSpan: "National University of Sciences and Technology (NUST)",
      },
      {
        key: "cgpa",
        value: "3.42/4.0",
        confidence: 0.9,
        sourceSpan: "CGPA: 3.42/4.0",
      },
      {
        key: "grad_year",
        value: "2021",
        confidence: 0.88,
        sourceSpan: "Graduated 2021",
      },
    ],
  }),
};
