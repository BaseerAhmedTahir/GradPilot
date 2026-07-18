/**
 * Manual smoke test for the live Gemini requirement-extraction path.
 * Run: pnpm exec tsx scripts/try-gemini-extraction.ts
 * Needs GEMINI_API_KEY in .env. Does not touch the database.
 */
import "dotenv/config";
import { generateStructured } from "@/lib/llm/client";
import { GeminiProvider } from "@/lib/llm/gemini";
import {
  EXTRACT_REQUIREMENTS_PROMPT,
  extractRequirementsResponseSchema,
} from "@/lib/prompts/extract-requirements";

const SAMPLE = `
Admission requirements for the MSc Informatics:
Applicants must hold a bachelor's degree in Computer Science or a closely related field.
A minimum GPA of 3.0 on a 4.0 scale is required.
English proficiency: IELTS 7.0 overall, with no section below 6.5.
GRE is optional but a quantitative score of 160+ strengthens the application.
At least one year of relevant work experience is recommended.
`;

async function main() {
  const provider = new GeminiProvider();
  const started = Date.now();
  const result = await generateStructured({
    req: {
      prompt: EXTRACT_REQUIREMENTS_PROMPT,
      input: SAMPLE,
      userId: null,
    },
    schema: extractRequirementsResponseSchema,
    provider,
    // Console logger: no DB dependency for this smoke test.
    logger: async (r) => {
      console.log(
        `[usage] ${r.provider}/${r.model} ${r.operation} v${r.promptVersion} ` +
          `in=${r.inputTokens} out=${r.outputTokens} ${r.latencyMs}ms status=${r.status}` +
          (r.errorMessage ? ` error=${r.errorMessage}` : ""),
      );
    },
  });
  console.log(`\nExtracted in ${Date.now() - started}ms:`);
  for (const req of result.requirements) {
    console.log(
      ` - [${req.kind}/${req.operator}] ${req.value}` +
        (req.notes ? ` — ${req.notes}` : ""),
    );
  }
}

main().catch((e) => {
  console.error("FAILED:", e instanceof Error ? e.message : e);
  process.exit(1);
});
