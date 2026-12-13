import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pdfFiles } from "@/db/schema";

export const STORAGE_DIR = path.join(process.cwd(), ".data", "pdfs");
export const MAX_PDF_BYTES = 30 * 1024 * 1024; // 30 MB

export async function ensureStorage() {
  await mkdir(STORAGE_DIR, { recursive: true });
}

export function safeStoredName(originalName: string) {
  const ext = path.extname(originalName).toLowerCase() === ".pdf" ? ".pdf" : ".pdf";
  return `${randomUUID()}${ext}`;
}

export async function readPdfMeta(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return {
    pages: doc.getPageCount(),
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
  };
}

export async function storePdfBuffer(input: {
  bytes: Uint8Array;
  originalName: string;
  kind?: string;
}) {
  await ensureStorage();
  const meta = await readPdfMeta(input.bytes);
  const id = randomUUID();
  const storedName = safeStoredName(input.originalName);
  await writeFile(path.join(STORAGE_DIR, storedName), input.bytes);
  const checksum = createHash("sha256").update(input.bytes).digest("hex");

  const [record] = await db
    .insert(pdfFiles)
    .values({
      id,
      originalName: input.originalName,
      storedName,
      pages: meta.pages,
      sizeBytes: input.bytes.byteLength,
      checksum,
      kind: input.kind ?? "inbox",
    })
    .returning();

  return { record, meta };
}

export async function readStoredPdf(id: string) {
  const [record] = await db.select().from(pdfFiles).where(eq(pdfFiles.id, id)).limit(1);
  if (!record) return null;
  const filePath = path.join(STORAGE_DIR, record.storedName);
  try {
    const bytes = await readFile(filePath);
    return { record, bytes };
  } catch {
    return null;
  }
}

export async function storedPdfExists(id: string) {
  const [record] = await db.select().from(pdfFiles).where(eq(pdfFiles.id, id)).limit(1);
  if (!record) return false;
  try {
    await stat(path.join(STORAGE_DIR, record.storedName));
    return true;
  } catch {
    return false;
  }
}

export interface SplitRange {
  name: string;
  startPage: number;
  endPage: number;
}

export function validateRanges(ranges: SplitRange[], totalPages: number) {
  const errors: string[] = [];
  const clean = ranges
    .filter((r) => r.name.trim() !== "" || r.startPage || r.endPage)
    .map((r) => ({
      name: r.name.trim() || `جزء ${r.startPage}-${r.endPage}`,
      startPage: Math.round(Number(r.startPage)),
      endPage: Math.round(Number(r.endPage)),
    }));

  if (totalPages <= 0) errors.push("ملف PDF غير صالح أو لا يحتوي على صفحات.");
  if (clean.length === 0) errors.push("أضف نطاقًا واحدًا على الأقل قبل التقسيم.");

  clean.forEach((r, i) => {
    const label = r.name || `النطاق ${i + 1}`;
    if (!Number.isFinite(r.startPage) || !Number.isFinite(r.endPage)) {
      errors.push(`${label}: أرقام الصفحات غير صحيحة.`);
      return;
    }
    if (r.startPage < 1) errors.push(`${label}: صفحة البداية يجب أن تكون 1 على الأقل.`);
    if (r.endPage < r.startPage) errors.push(`${label}: صفحة النهاية أصغر من صفحة البداية.`);
    if (r.endPage > totalPages) errors.push(`${label}: صفحة النهاية تتجاوز عدد صفحات الملف (${totalPages}).`);
  });

  const sorted = [...clean].sort((a, b) => a.startPage - b.startPage);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].startPage <= sorted[i - 1].endPage) {
      errors.push(`تداخل بين "${sorted[i - 1].name}" و "${sorted[i].name}".`);
    }
  }

  return { errors, ranges: clean };
}

/** Extract each range into its own independent PDF document. */
export async function splitPdfBytes(bytes: Uint8Array, ranges: SplitRange[]) {
  const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outputs: { name: string; bytes: Uint8Array; pages: number }[] = [];

  for (const range of ranges) {
    const out = await PDFDocument.create();
    out.setTitle(range.name);
    out.setProducer("ALG-BOOKS PDF Engine");
    out.setCreator("ALG-BOOKS — م/ وائل الجمال");
    const indices: number[] = [];
    for (let p = range.startPage; p <= range.endPage; p += 1) indices.push(p - 1);
    const copied = await out.copyPages(source, indices);
    copied.forEach((page) => out.addPage(page));
    const outBytes = await out.save();
    outputs.push({ name: range.name, bytes: outBytes, pages: indices.length });
  }

  return outputs;
}

export async function mergePdfBytes(files: Uint8Array[]) {
  const merged = await PDFDocument.create();
  for (const bytes of files) {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  return merged.save();
}
