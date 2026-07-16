import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { documents, extractedFacts } from "@/db/schema";
import { auth } from "@/lib/auth";
import { DocumentCard, type DocumentView } from "./document-card";
import { UploadForm } from "./upload-form";

export default async function DocumentsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id;

  const docs = await db
    .select()
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.uploadedAt));

  const factsByDoc = new Map<string, Array<typeof extractedFacts.$inferSelect>>();
  if (docs.length > 0) {
    const rows = await db
      .select()
      .from(extractedFacts)
      .where(inArray(extractedFacts.documentId, docs.map((d) => d.id)))
      .orderBy(desc(extractedFacts.createdAt));
    for (const row of rows) {
      const list = factsByDoc.get(row.documentId) ?? [];
      list.push(row);
      factsByDoc.set(row.documentId, list);
    }
  }

  const views: DocumentView[] = docs.map((d) => {
    const redaction =
      d.parsedJson && typeof d.parsedJson === "object"
        ? (d.parsedJson as { redaction?: { totalRedactions?: number } }).redaction
        : undefined;
    return {
      id: d.id,
      fileName: d.fileName,
      type: d.type,
      parseStatus: d.parseStatus,
      parseError: d.parseError,
      redactionTotal: redaction?.totalRedactions ?? null,
      facts: (factsByDoc.get(d.id) ?? []).map((f) => ({
        id: f.id,
        key: f.key,
        value: f.value,
        confidence: f.confidence,
        sourceSpan: f.sourceSpan,
        confirmedAt: f.confirmedAt?.toISOString() ?? null,
        dismissedAt: f.dismissedAt?.toISOString() ?? null,
      })),
    };
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
        <p className="text-sm text-muted-foreground">
          Upload your CV, transcripts, certificates, and reference letters.
          Personal identifiers are redacted locally before anything is sent for
          extraction, and no fact enters your{" "}
          <Link href="/profile" className="underline underline-offset-4">
            profile
          </Link>{" "}
          until you confirm it.
        </p>
      </div>

      <UploadForm />

      {views.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          No documents yet. Upload one above to get started.
        </p>
      ) : (
        <div className="space-y-4">
          {views.map((doc) => (
            <DocumentCard key={doc.id} doc={doc} />
          ))}
        </div>
      )}
    </div>
  );
}
