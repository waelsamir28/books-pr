import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { inboxFiles, pdfFiles } from "@/db/schema";
import { ensureStorage, MAX_PDF_BYTES, storePdfBuffer } from "@/lib/pdf-store";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    await ensureStorage();
    const form = await request.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return Response.json({ ok: false, message: "لم يتم إرسال أي ملف." }, { status: 400 });
    }

    const results: {
      id: string;
      originalName: string;
      pages: number;
      sizeBytes: number;
      duplicate: boolean;
      checksum: string;
    }[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        errors.push(`${file.name}: الملف ليس بصيغة PDF.`);
        continue;
      }
      if (file.size > MAX_PDF_BYTES) {
        errors.push(`${file.name}: حجم الملف أكبر من 30 ميجابايت.`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`${file.name}: الملف فارغ.`);
        continue;
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const checksum = createHash("sha256").update(bytes).digest("hex");
      const [existing] = await db
        .select()
        .from(pdfFiles)
        .where(eq(pdfFiles.checksum, checksum))
        .limit(1);

      if (existing) {
        if (form.get("inbox") === "true") {
          const [dupInbox] = await db
            .select()
            .from(inboxFiles)
            .where(eq(inboxFiles.pdfFileId, existing.id))
            .limit(1);
          if (!dupInbox) {
            await db.insert(inboxFiles).values({
              pdfFileId: existing.id,
              originalName: existing.originalName,
              pages: existing.pages,
              sizeBytes: existing.sizeBytes,
            });
          }
        }
        results.push({
          id: existing.id,
          originalName: existing.originalName,
          pages: existing.pages,
          sizeBytes: existing.sizeBytes,
          duplicate: true,
          checksum,
        });
        continue;
      }

      const { record, meta } = await storePdfBuffer({
        bytes,
        originalName: file.name,
        kind: "inbox",
      });
      await db.insert(inboxFiles).values({
        pdfFileId: record.id,
        originalName: file.name,
        pages: meta.pages,
        sizeBytes: record.sizeBytes,
      });
      results.push({
        id: record.id,
        originalName: file.name,
        pages: meta.pages,
        sizeBytes: record.sizeBytes,
        duplicate: false,
        checksum,
      });
    }

    if (results.length === 0) {
      return Response.json({ ok: false, message: errors.join(" | ") || "فشل التحقق من الملفات." }, { status: 400 });
    }

    return Response.json({
      ok: true,
      files: results,
      warnings: errors,
      message: `تم رفع ${results.length} ملف PDF${errors.length ? ` مع ${errors.length} تحذير` : ""}.`,
    });
  } catch {
    return Response.json(
      { ok: false, message: "تعذر رفع الملف. تأكد أنه ملف PDF صالح وغير محمي بكلمة مرور." },
      { status: 500 },
    );
  }
}
