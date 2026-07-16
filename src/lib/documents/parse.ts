/**
 * Extract plain text from an uploaded document. Text PDFs and DOCX are parsed
 * directly; images are OCR'd locally with Tesseract.js.
 *
 * Tesseract.js is a pure-JS/WASM OCR engine — no native binaries, no remote
 * model call. Using it means scanned images never leave the machine: we OCR
 * locally, then redact, then send only redacted text to Gemini. This is the
 * one "pure-JS lightweight" dependency the build constraints allow when flagged.
 */

export type TextSource = "pdf" | "docx" | "ocr";

export interface ParsedDocument {
  text: string;
  source: TextSource;
  /** True when a PDF yielded no meaningful text (likely a scanned PDF). */
  looksScanned?: boolean;
}

const MIN_MEANINGFUL_CHARS = 20;

export function isImage(mimeType: string): boolean {
  return mimeType.startsWith("image/");
}

export function isPdf(mimeType: string, fileName: string): boolean {
  return mimeType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf");
}

export function isDocx(mimeType: string, fileName: string): boolean {
  return (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    fileName.toLowerCase().endsWith(".docx")
  );
}

export async function parseDocument(params: {
  bytes: Buffer;
  mimeType: string;
  fileName: string;
}): Promise<ParsedDocument> {
  const { bytes, mimeType, fileName } = params;

  if (isPdf(mimeType, fileName)) {
    const text = await extractPdfText(bytes);
    if (text.trim().length < MIN_MEANINGFUL_CHARS) {
      return { text: text.trim(), source: "pdf", looksScanned: true };
    }
    return { text, source: "pdf" };
  }

  if (isDocx(mimeType, fileName)) {
    return { text: await extractDocxText(bytes), source: "docx" };
  }

  if (isImage(mimeType)) {
    return { text: await ocrImage(bytes), source: "ocr" };
  }

  throw new Error(
    `Unsupported file type "${mimeType || fileName}". Upload a PDF, DOCX, or image.`,
  );
}

async function extractPdfText(bytes: Buffer): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

async function extractDocxText(bytes: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: bytes });
  return value;
}

async function ocrImage(bytes: Buffer): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const {
      data: { text },
    } = await worker.recognize(bytes);
    return text;
  } finally {
    await worker.terminate();
  }
}
