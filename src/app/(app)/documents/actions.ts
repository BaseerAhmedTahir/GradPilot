"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { documents, documentTypeEnum, extractedFacts } from "@/db/schema";
import { auth } from "@/lib/auth";
import { ingestDocument } from "@/lib/documents/extract";
import { factToProfilePatch } from "@/lib/profile/mapping";
import { applyProfilePatch } from "@/lib/profile/data";
import type { FactKey } from "@/lib/prompts/extract-facts";
import { getStorage } from "@/lib/storage";

const DOC_TYPES = documentTypeEnum.enumValues;
const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

async function requireUserId(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Not authenticated");
  return session.user.id;
}

export type UploadState = { error?: string; ok?: boolean };

export async function uploadDocument(
  _prev: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const userId = await requireUserId();

  const file = formData.get("file");
  const type = String(formData.get("type") ?? "");

  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload." };
  }
  if (file.size > MAX_BYTES) {
    return { error: "File is too large (max 15 MB)." };
  }
  if (!DOC_TYPES.includes(type as (typeof DOC_TYPES)[number])) {
    return { error: "Choose a document type." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const { key } = await getStorage().put({
    userId,
    fileName: file.name,
    contentType: file.type || "application/octet-stream",
    bytes,
  });

  const [doc] = await db
    .insert(documents)
    .values({
      userId,
      type: type as (typeof DOC_TYPES)[number],
      fileName: file.name,
      storageKey: key,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      parseStatus: "pending",
    })
    .returning({ id: documents.id });

  try {
    await ingestDocument(doc!.id);
  } catch {
    // ingestDocument already recorded the failure on the row; surface a message
    // but keep the document so the user can retry.
    revalidatePath("/documents");
    return { error: "We couldn't extract facts from that file. See the document below." };
  }

  revalidatePath("/documents");
  return { ok: true };
}

export async function reprocessDocument(documentId: string): Promise<void> {
  const userId = await requireUserId();
  await assertOwnsDocument(userId, documentId);
  try {
    await ingestDocument(documentId);
  } finally {
    revalidatePath("/documents");
  }
}

export async function deleteDocument(documentId: string): Promise<void> {
  const userId = await requireUserId();
  const doc = await assertOwnsDocument(userId, documentId);
  await getStorage().delete(doc.storageKey);
  await db.delete(documents).where(eq(documents.id, documentId));
  revalidatePath("/documents");
}

export async function confirmFact(factId: string): Promise<void> {
  const userId = await requireUserId();
  const fact = await getOwnedFact(userId, factId);

  const patch = factToProfilePatch(fact.key as FactKey, fact.value);
  if ("error" in patch) {
    throw new Error(patch.error);
  }
  await applyProfilePatch(userId, patch);
  await db
    .update(extractedFacts)
    .set({ confirmedAt: new Date(), dismissedAt: null })
    .where(eq(extractedFacts.id, factId));
  revalidatePath("/documents");
  revalidatePath("/profile");
}

export async function editFact(factId: string, value: string): Promise<void> {
  const userId = await requireUserId();
  await getOwnedFact(userId, factId);
  const trimmed = value.trim();
  if (trimmed.length === 0) throw new Error("Value can't be empty");
  // Editing a fact un-confirms it: the new value must be reviewed again before
  // it can reach the profile.
  await db
    .update(extractedFacts)
    .set({ value: trimmed, confirmedAt: null })
    .where(eq(extractedFacts.id, factId));
  revalidatePath("/documents");
}

export async function dismissFact(factId: string): Promise<void> {
  const userId = await requireUserId();
  await getOwnedFact(userId, factId);
  await db
    .update(extractedFacts)
    .set({ dismissedAt: new Date(), confirmedAt: null })
    .where(eq(extractedFacts.id, factId));
  revalidatePath("/documents");
}

/* ---- ownership guards: never operate on another user's rows ---- */

async function assertOwnsDocument(userId: string, documentId: string) {
  const doc = await db.query.documents.findFirst({
    where: and(eq(documents.id, documentId), eq(documents.userId, userId)),
  });
  if (!doc) throw new Error("Document not found");
  return doc;
}

async function getOwnedFact(userId: string, factId: string) {
  const [row] = await db
    .select({ fact: extractedFacts, ownerId: documents.userId })
    .from(extractedFacts)
    .innerJoin(documents, eq(extractedFacts.documentId, documents.id))
    .where(eq(extractedFacts.id, factId))
    .limit(1);
  if (!row || row.ownerId !== userId) {
    throw new Error("Fact not found");
  }
  return row.fact;
}
