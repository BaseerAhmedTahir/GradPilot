import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, extractedFacts } from "@/db/schema";
import { generateStructured } from "@/lib/llm/client";
import {
  EXTRACT_FACTS_PROMPT,
  extractFactsResponseSchema,
} from "@/lib/prompts/extract-facts";
import { redactPII } from "@/lib/redaction";
import { getStorage } from "@/lib/storage";
import { parseDocument } from "./parse";

/**
 * Full ingestion for one already-stored document row: read bytes → parse text →
 * redact PII locally → extract facts via the LLM → persist unconfirmed facts.
 *
 * Facts land with `confirmedAt = null`: nothing reaches the Profile until the
 * user reviews and confirms. Failures set parseStatus='failed' with a message —
 * never a silent drop.
 */
export async function ingestDocument(documentId: string): Promise<void> {
  const doc = await db.query.documents.findFirst({
    where: eq(documents.id, documentId),
  });
  if (!doc) throw new Error(`Document ${documentId} not found`);

  await db
    .update(documents)
    .set({ parseStatus: "processing", parseError: null })
    .where(eq(documents.id, documentId));

  try {
    const bytes = await getStorage().get(doc.storageKey);
    const parsed = await parseDocument({
      bytes,
      mimeType: doc.mimeType,
      fileName: doc.fileName,
    });

    if (parsed.looksScanned || parsed.text.trim().length === 0) {
      await db
        .update(documents)
        .set({
          parseStatus: "failed",
          parseError:
            "No extractable text found. If this is a scanned PDF, upload the pages as images instead.",
        })
        .where(eq(documents.id, documentId));
      return;
    }

    // Redact locally BEFORE the text is sent to a remote model.
    const { redactedText, summary, totalRedactions } = redactPII(parsed.text);

    const result = await generateStructured({
      req: {
        prompt: EXTRACT_FACTS_PROMPT,
        input: redactedText,
        userId: doc.userId,
      },
      schema: extractFactsResponseSchema,
    });

    // Replace any prior unconfirmed facts for this document (idempotent re-run),
    // but never touch facts the user already confirmed.
    await db
      .delete(extractedFacts)
      .where(eq(extractedFacts.documentId, documentId));

    if (result.facts.length > 0) {
      await db.insert(extractedFacts).values(
        result.facts.map((f) => ({
          documentId,
          key: f.key,
          value: f.value,
          confidence: f.confidence,
          sourceSpan: f.sourceSpan ?? null,
        })),
      );
    }

    await db
      .update(documents)
      .set({
        parseStatus: "parsed",
        parsedJson: {
          textSource: parsed.source,
          textLength: parsed.text.length,
          redaction: { summary, totalRedactions },
          factCount: result.facts.length,
        },
      })
      .where(eq(documents.id, documentId));
  } catch (error) {
    await db
      .update(documents)
      .set({
        parseStatus: "failed",
        parseError: error instanceof Error ? error.message : String(error),
      })
      .where(eq(documents.id, documentId));
    throw error;
  }
}
