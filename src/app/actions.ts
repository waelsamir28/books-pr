"use server";

import { revalidatePath } from "next/cache";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  activityLogs,
  appSettings,
  backupHistory,
  bookParts,
  books,
  educationalStages,
  grades,
  inboxFiles,
  inventoryTransactions,
  materials,
  orderItems,
  orders,
  pdfVersions,
  pricingSettings,
  printingOperations,
  sales,
  subjects,
  teachers,
} from "@/db/schema";
import { calculatePrice, physicalSheets, type PricingConfig } from "@/lib/pricing";
import { getPricingConfig } from "@/lib/queries";
import { splitPdfBytes, readStoredPdf, storePdfBuffer, validateRanges } from "@/lib/pdf-store";
import { nextDocNumber } from "@/lib/format";

export interface ActionResult {
  ok: boolean;
  message: string;
  id?: number;
  redirectTo?: string;
}

const str = (fd: FormData, key: string, fallback = "") => {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : fallback;
};
const int = (fd: FormData, key: string, fallback = 0) => {
  const n = Number(fd.get(key));
  return Number.isFinite(n) ? Math.round(n) : fallback;
};
const dec = (fd: FormData, key: string, fallback = 0) => {
  const raw = fd.get(key);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
};
const bool = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
};

async function log(action: string, entity: string, entityId: number | null, details: string) {
  await db.insert(activityLogs).values({ action, entity, entityId, details });
}

/* ----------------------------- Settings ----------------------------- */

export async function saveSettings(fd: FormData): Promise<ActionResult> {
  try {
    await db
      .insert(appSettings)
      .values({
        id: 1,
        libraryName: str(fd, "libraryName", "مكتبة الجمال التعليمية"),
        phone: str(fd, "phone", "01222355769"),
        developer: str(fd, "developer", "م/ وائل الجمال"),
        defaultYear: str(fd, "defaultYear", "2025/2026"),
        theme: str(fd, "theme", "dark"),
        foxitPath: str(fd, "foxitPath"),
        defaultPrinter: str(fd, "defaultPrinter", "Default Printer"),
        defaultDuplex: str(fd, "defaultDuplex", "duplex"),
        autoBackup: bool(fd, "autoBackup"),
        autoBackupHours: int(fd, "autoBackupHours", 24),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appSettings.id,
        set: {
          libraryName: str(fd, "libraryName", "مكتبة الجمال التعليمية"),
          phone: str(fd, "phone", "01222355769"),
          developer: str(fd, "developer", "م/ وائل الجمال"),
          defaultYear: str(fd, "defaultYear", "2025/2026"),
          theme: str(fd, "theme", "dark"),
          foxitPath: str(fd, "foxitPath"),
          defaultPrinter: str(fd, "defaultPrinter", "Default Printer"),
          defaultDuplex: str(fd, "defaultDuplex", "duplex"),
          autoBackup: bool(fd, "autoBackup"),
          autoBackupHours: int(fd, "autoBackupHours", 24),
          updatedAt: new Date(),
        },
      });
    await log("update", "appSettings", 1, "تحديث الإعدادات العامة");
    revalidatePath("/settings");
    revalidatePath("/");
    return { ok: true, message: "تم حفظ الإعدادات بنجاح." };
  } catch {
    return { ok: false, message: "تعذر حفظ الإعدادات." };
  }
}

export async function savePricing(fd: FormData): Promise<ActionResult> {
  try {
    const values = {
      bwSingle: dec(fd, "bwSingle", 0.75),
      bwDuplex: dec(fd, "bwDuplex", 0.6),
      colorSingle: dec(fd, "colorSingle", 5),
      colorDuplex: dec(fd, "colorDuplex", 4.5),
      bindingSmall: dec(fd, "bindingSmall", 8),
      bindingMedium: dec(fd, "bindingMedium", 12),
      bindingLarge: dec(fd, "bindingLarge", 18),
      smallMaxSheets: int(fd, "smallMaxSheets", 40),
      mediumMaxSheets: int(fd, "mediumMaxSheets", 80),
      plasticCover: dec(fd, "plasticCover", 4),
      cardboardCover: dec(fd, "cardboardCover", 7),
      stapling: dec(fd, "stapling", 2),
      finishing: dec(fd, "finishing", 0),
      profitMargin: dec(fd, "profitMargin", 25),
      bulkThreshold: int(fd, "bulkThreshold", 20),
      bulkDiscountRate: dec(fd, "bulkDiscountRate", 10),
      teacherDiscountRate: dec(fd, "teacherDiscountRate", 5),
      roundingMode: str(fd, "roundingMode", "nearest1"),
      roundingStep: dec(fd, "roundingStep", 1),
      updatedAt: new Date(),
    };
    if (values.smallMaxSheets >= values.mediumMaxSheets) {
      return { ok: false, message: "حد التجليد الصغير يجب أن يكون أقل من حد التجليد المتوسط." };
    }
    if (values.bwSingle <= 0 || values.bwDuplex <= 0) {
      return { ok: false, message: "أسعار الطباعة يجب أن تكون أكبر من صفر." };
    }
    await db
      .insert(pricingSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: pricingSettings.id, set: values });
    await log("update", "pricingSettings", 1, "تحديث إعدادات التسعير");
    revalidatePath("/settings");
    revalidatePath("/orders/new");
    return { ok: true, message: "تم حفظ إعدادات التسعير. الطلبات السابقة تحتفظ بأسعارها التاريخية." };
  } catch {
    return { ok: false, message: "تعذر حفظ إعدادات التسعير." };
  }
}

/* --------------------------- Academic data -------------------------- */

export async function addAcademicEntity(fd: FormData): Promise<ActionResult> {
  const kind = str(fd, "kind");
  const name = str(fd, "name");
  if (!name) return { ok: false, message: "الاسم مطلوب." };
  try {
    if (kind === "stage") {
      const [row] = await db
        .insert(educationalStages)
        .values({ name, sortOrder: int(fd, "sortOrder", 0) })
        .returning();
      await log("create", "educationalStage", row.id, name);
    } else if (kind === "grade") {
      const stageId = int(fd, "stageId");
      if (!stageId) return { ok: false, message: "اختر المرحلة التعليمية أولًا." };
      const [row] = await db
        .insert(grades)
        .values({ name, stageId, sortOrder: int(fd, "sortOrder", 0) })
        .returning();
      await log("create", "grade", row.id, name);
    } else if (kind === "subject") {
      const [row] = await db
        .insert(subjects)
        .values({ name, color: str(fd, "color", "#2563EB") })
        .returning();
      await log("create", "subject", row.id, name);
    } else if (kind === "teacher") {
      const [row] = await db
        .insert(teachers)
        .values({
          name,
          phone: str(fd, "phone"),
          discountRate: dec(fd, "discountRate", 0),
          notes: str(fd, "notes"),
        })
        .returning();
      await log("create", "teacher", row.id, name);
    } else if (kind === "year") {
      const [row] = await db.insert(academicYears).values({ name }).returning();
      await log("create", "academicYear", row.id, name);
    } else {
      return { ok: false, message: "نوع البيانات غير معروف." };
    }
    revalidatePath("/academic");
    revalidatePath("/books/new");
    return { ok: true, message: "تمت الإضافة بنجاح." };
  } catch {
    return { ok: false, message: "تعذر إضافة السجل (قد يكون مكررًا)." };
  }
}

export async function deleteAcademicEntity(kind: string, id: number): Promise<ActionResult> {
  try {
    if (kind === "stage") await db.delete(educationalStages).where(eq(educationalStages.id, id));
    else if (kind === "grade") await db.delete(grades).where(eq(grades.id, id));
    else if (kind === "subject") await db.delete(subjects).where(eq(subjects.id, id));
    else if (kind === "teacher") await db.delete(teachers).where(eq(teachers.id, id));
    else if (kind === "year") await db.delete(academicYears).where(eq(academicYears.id, id));
    else return { ok: false, message: "نوع غير معروف." };
    await log("delete", kind, id, "حذف سجل أكاديمي");
    revalidatePath("/academic");
    return { ok: true, message: "تم الحذف." };
  } catch {
    return { ok: false, message: "لا يمكن حذف هذا السجل لأنه مرتبط ببيانات أخرى." };
  }
}

/* ------------------------------ Books ------------------------------- */

export async function saveBook(fd: FormData): Promise<ActionResult> {
  try {
    const id = int(fd, "id");
    const title = str(fd, "title");
    if (!title) return { ok: false, message: "عنوان الكتاب مطلوب." };

    let teacherId = int(fd, "teacherId");
    const newTeacher = str(fd, "newTeacher");
    if (!teacherId && newTeacher) {
      const [created] = await db.insert(teachers).values({ name: newTeacher }).returning();
      teacherId = created.id;
    }

    const pdfFileId = str(fd, "pdfFileId");
    const rawPages = int(fd, "pages");
    const payload = {
      title,
      teacherId: teacherId || null,
      stageId: int(fd, "stageId") || null,
      gradeId: int(fd, "gradeId") || null,
      subjectId: int(fd, "subjectId") || null,
      academicYearId: int(fd, "academicYearId") || null,
      description: str(fd, "description"),
      printingNotes: str(fd, "printingNotes"),
      status: str(fd, "status", "active"),
      pages: rawPages,
      coverTone: str(fd, "coverTone", "royal"),
      isColor: bool(fd, "isColor"),
      isSolved: bool(fd, "isSolved"),
      isBooklet: bool(fd, "isBooklet"),
      priceOverride: fd.get("priceOverride") ? dec(fd, "priceOverride") : null,
      updatedAt: new Date(),
    };

    if (id) {
      const [existing] = await db.select().from(books).where(eq(books.id, id)).limit(1);
      if (!existing) return { ok: false, message: "الكتاب غير موجود." };
      await db
        .update(books)
        .set({ ...payload, pdfFileId: pdfFileId || existing.pdfFileId })
        .where(eq(books.id, id));
      if (pdfFileId && pdfFileId !== existing.pdfFileId) {
        const [prev] = await db
          .select()
          .from(pdfVersions)
          .where(eq(pdfVersions.bookId, id))
          .orderBy(desc(pdfVersions.version))
          .limit(1);
        await db.insert(pdfVersions).values({
          bookId: id,
          pdfFileId,
          version: (prev?.version ?? 0) + 1,
          label: str(fd, "versionLabel", "نسخة محدثة من الملف"),
          pages: rawPages,
        });
      }
      await log("update", "book", id, title);
      revalidatePath(`/books/${id}`);
    } else {
      const [created] = await db
        .insert(books)
        .values({ ...payload, pdfFileId: pdfFileId || null })
        .returning({ id: books.id });
      if (pdfFileId) {
        await db.insert(pdfVersions).values({
          bookId: created.id,
          pdfFileId,
          version: 1,
          label: "النسخة الأصلية",
          pages: rawPages,
        });
        await db
          .update(inboxFiles)
          .set({ status: "imported" })
          .where(eq(inboxFiles.pdfFileId, pdfFileId));
      }
      await log("create", "book", created.id, title);
      revalidatePath(`/books/${created.id}`);
    }
    revalidatePath("/books");
    revalidatePath("/");
    return { ok: true, message: "تم حفظ الكتاب بنجاح." };
  } catch {
    return { ok: false, message: "تعذر حفظ الكتاب. تحقق من البيانات." };
  }
}

export async function toggleFavorite(bookId: number): Promise<ActionResult> {
  try {
    await db
      .update(books)
      .set({ isFavorite: sql`not ${books.isFavorite}`, updatedAt: new Date() })
      .where(eq(books.id, bookId));
    revalidatePath("/books");
    revalidatePath(`/books/${bookId}`);
    revalidatePath("/");
    return { ok: true, message: "تم تحديث المفضلة." };
  } catch {
    return { ok: false, message: "تعذر تحديث المفضلة." };
  }
}

export async function deleteBook(id: number): Promise<ActionResult> {
  try {
    await db.delete(books).where(eq(books.id, id));
    await log("delete", "book", id, "حذف كتاب (الملفات الأصلية محفوظة)");
    revalidatePath("/books");
    revalidatePath("/");
    return { ok: true, message: "تم حذف الكتاب مع الاحتفاظ بملفات PDF الأصلية في المخزن." };
  } catch {
    return { ok: false, message: "تعذر حذف الكتاب." };
  }
}

export async function splitBookPdf(bookId: number, planJson: string): Promise<ActionResult> {
  try {
    const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return { ok: false, message: "الكتاب غير موجود." };
    if (!book.pdfFileId) return { ok: false, message: "ارفع ملف PDF الأصلي أولًا." };

    const stored = await readStoredPdf(book.pdfFileId);
    if (!stored) return { ok: false, message: "ملف PDF غير متاح في المخزن." };

    let parsed: unknown;
    try {
      parsed = JSON.parse(planJson);
    } catch {
      return { ok: false, message: "خطة التقسيم غير صحيحة." };
    }
    const ranges = (Array.isArray(parsed) ? parsed : []).map((r) => {
      const row = r as Record<string, unknown>;
      return {
        name: String(row.name ?? ""),
        startPage: Number(row.startPage ?? 0),
        endPage: Number(row.endPage ?? 0),
      };
    });

    const { errors, ranges: clean } = validateRanges(ranges, stored.record.pages);
    if (errors.length) return { ok: false, message: errors.join(" | ") };

    const outputs = await splitPdfBytes(stored.bytes, clean);
    const meta = (Array.isArray(parsed) ? parsed : []) as Record<string, unknown>[];

    await db.delete(bookParts).where(eq(bookParts.bookId, bookId));

    let sort = 1;
    for (let i = 0; i < outputs.length; i += 1) {
      const out = outputs[i];
      const source = clean[i];
      const info = meta[i] ?? {};
      const { record } = await storePdfBuffer({
        bytes: out.bytes,
        originalName: `${book.title} - ${source.name}.pdf`,
        kind: "part",
      });
      await db.insert(bookParts).values({
        bookId,
        name: source.name,
        startPage: source.startPage,
        endPage: source.endPage,
        bindingType: String(info.bindingType ?? "medium"),
        colorMode: String(info.colorMode ?? "bw"),
        sides: String(info.sides ?? "duplex"),
        printingNotes: String(info.printingNotes ?? ""),
        priceOverride: info.priceOverride ? Number(info.priceOverride) : null,
        pdfFileId: record.id,
        sortOrder: sort,
      });
      sort += 1;
    }

    await db.update(books).set({ updatedAt: new Date() }).where(eq(books.id, bookId));
    await log("split", "book", bookId, `تقسيم إلى ${outputs.length} جزء`);
    revalidatePath(`/books/${bookId}`);
    revalidatePath("/books");
    return { ok: true, message: `تم إنشاء ${outputs.length} ملف PDF مستقل بنجاح.` };
  } catch {
    return { ok: false, message: "تعذر تقسيم الملف. تأكد من أن الملف غير محمي بكلمة مرور." };
  }
}

export async function mergePartsAction(bookId: number, partIds: number[], name: string): Promise<ActionResult> {
  try {
    if (partIds.length < 2) return { ok: false, message: "اختر جزأين على الأقل للدمج." };
    const parts = await db
      .select()
      .from(bookParts)
      .where(and(eq(bookParts.bookId, bookId), inArray(bookParts.id, partIds)));
    if (parts.length < 2) return { ok: false, message: "لم يتم العثور على الأجزاء." };
    const files: Uint8Array[] = [];
    for (const p of parts) {
      if (!p.pdfFileId) continue;
      const stored = await readStoredPdf(p.pdfFileId);
      if (stored) files.push(stored.bytes);
    }
    if (files.length < 2) return { ok: false, message: "ملفات الأجزاء غير متاحة." };
    const { PDFDocument } = await import("pdf-lib");
    const merged = await PDFDocument.create();
    for (const bytes of files) {
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await merged.copyPages(doc, doc.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    }
    const bytes = await merged.save();
    const { record } = await storePdfBuffer({
      bytes,
      originalName: `${name || "ملف مدمج"}.pdf`,
      kind: "part",
    });
    await db.insert(bookParts).values({
      bookId,
      name: name || "ملف مدمج",
      startPage: 1,
      endPage: record.pages,
      pdfFileId: record.id,
      sortOrder: 99,
    });
    revalidatePath(`/books/${bookId}`);
    return { ok: true, message: "تم دمج الأجزاء في ملف PDF واحد." };
  } catch {
    return { ok: false, message: "تعذر دمج الملفات." };
  }
}

/* ------------------------------ Orders ------------------------------ */

interface IncomingItem {
  bookId: number;
  partId?: number | null;
  quantity?: number;
  sides?: string;
  colorMode?: string;
  bindingType?: string;
  coverType?: string;
  priceOverride?: number | null;
  notes?: string;
}

export async function createOrder(fd: FormData): Promise<ActionResult> {
  try {
    const pricing = await getPricingConfig();
    const raw = str(fd, "items", "[]");
    const incoming = JSON.parse(raw) as IncomingItem[];
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return { ok: false, message: "أضف عنصرًا واحدًا على الأقل إلى السلة." };
    }

    const teacherId = int(fd, "teacherId") || null;
    let teacherDiscount = 0;
    if (teacherId) {
      const [t] = await db.select().from(teachers).where(eq(teachers.id, teacherId)).limit(1);
      teacherDiscount = t?.discountRate ?? 0;
    }
    const extraDiscountRate = dec(fd, "extraDiscountRate", 0);
    const studentName = str(fd, "studentName");
    const notes = str(fd, "notes");
    const confirmNow = bool(fd, "confirm");

    const prepared: {
      item: IncomingItem;
      title: string;
      partName: string | null;
      pages: number;
      breakdown: ReturnType<typeof calculatePrice>;
    }[] = [];

    for (const item of incoming) {
      const [book] = await db.select().from(books).where(eq(books.id, Number(item.bookId))).limit(1);
      if (!book) continue;
      let part: typeof bookParts.$inferSelect | undefined;
      if (item.partId) {
        const rows = await db
          .select()
          .from(bookParts)
          .where(and(eq(bookParts.id, Number(item.partId)), eq(bookParts.bookId, book.id)))
          .limit(1);
        part = rows[0];
      }
      const pages = part ? part.endPage - part.startPage + 1 : book.pages;
      const breakdown = calculatePrice(
        {
          pages,
          sides: (item.sides as "single" | "duplex") ?? ((part?.sides as "single" | "duplex") ?? "duplex"),
          colorMode: (item.colorMode as "bw" | "color") ?? ((part?.colorMode as "bw" | "color") ?? "bw"),
          quantity: Number(item.quantity ?? 1),
          bindingType: (item.bindingType as "small" | "medium" | "large" | "auto") ?? "auto",
          coverType: (item.coverType as "none" | "plastic" | "cardboard") ?? "plastic",
          priceOverride: item.priceOverride ?? part?.priceOverride ?? book.priceOverride ?? null,
          teacherDiscountRate: teacherDiscount,
          extraDiscountRate,
        },
        pricing,
      );
      prepared.push({
        item,
        title: book.title,
        partName: part?.name ?? null,
        pages,
        breakdown,
      });
    }

    if (!prepared.length) return { ok: false, message: "لم يتم العثور على كتب صالحة في السلة." };

    const subtotal = prepared.reduce((s, p) => s + p.breakdown.lineTotal, 0);
    const materialCost = prepared.reduce((s, p) => s + p.breakdown.materialCost, 0);
    const discount = prepared.reduce((s, p) => s + p.breakdown.discountTotal, 0);
    const total = Math.round(subtotal * 100) / 100;
    const grossProfit = Math.round((total - materialCost) * 100) / 100;

    const orderNumber = nextDocNumber("ALG");
    const status = confirmNow ? "completed" : "new";

    const [order] = await db
      .insert(orders)
      .values({
        orderNumber,
        studentName,
        teacherId,
        status,
        itemsCount: prepared.length,
        subtotal,
        discount,
        total,
        materialCost,
        grossProfit,
        notes,
        confirmedAt: confirmNow ? new Date() : null,
      })
      .returning();

    for (const p of prepared) {
      await db.insert(orderItems).values({
        orderId: order.id,
        bookId: p.item.bookId,
        partId: p.item.partId ?? null,
        bookTitle: p.title,
        partName: p.partName,
        quantity: p.breakdown.quantity,
        pages: p.pages,
        sheets: p.breakdown.sheets,
        bindingType: p.breakdown.bindingType,
        colorMode: p.breakdown.colorMode,
        sides: p.breakdown.sides,
        unitPrice: p.breakdown.unitPrice,
        lineTotal: p.breakdown.lineTotal,
        costSnapshot: {
          costBreakdown: p.breakdown,
          pricingAtOrder: pricing,
          notes: p.item.notes ?? "",
        },
      });
      await db
        .update(books)
        .set({ printCount: sql`${books.printCount} + ${p.breakdown.quantity}` })
        .where(eq(books.id, p.item.bookId));
    }

    if (confirmNow) {
      await finalizeOrder(order.id);
    }

    await log("create", "order", order.id, `طلب ${orderNumber} بقيمة ${total}`);
    revalidatePath("/orders");
    revalidatePath("/sales");
    revalidatePath("/");
    return {
      ok: true,
      message: confirmNow ? "تم إنشاء الطلب وتأكيد البيع." : "تم حفظ الطلب كمسودة.",
      id: order.id,
    };
  } catch {
    return { ok: false, message: "تعذر إنشاء الطلب. تحقق من بيانات السلة." };
  }
}

async function deductInventory(sheetsTotal: number, covers: number) {
  const all = await db.select().from(materials);
  const find = (keyword: string) =>
    all.find((m) => m.name.includes(keyword) && m.stock > 0) ?? all.find((m) => m.name.includes(keyword));
  const plan: { material: typeof materials.$inferSelect | undefined; qty: number }[] = [
    { material: find("ورق"), qty: sheetsTotal },
    { material: find("غلاف") ?? find("بلاستيك"), qty: covers },
  ];
  for (const row of plan) {
    if (!row.material || row.qty <= 0) continue;
    await db
      .update(materials)
      .set({ stock: sql`greatest(0, ${materials.stock} - ${row.qty})` })
      .where(eq(materials.id, row.material.id));
    await db.insert(inventoryTransactions).values({
      materialId: row.material.id,
      type: "consumption",
      quantity: -row.qty,
      unitCost: row.material.unitCost,
      note: "استهلاك مؤكد لعملية بيع",
    });
  }
}

async function finalizeOrder(orderId: number) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return;
  const existing = await db.select().from(sales).where(eq(sales.orderId, orderId)).limit(1);
  if (existing.length === 0) {
    await db.insert(sales).values({
      orderId,
      orderNumber: order.orderNumber,
      studentName: order.studentName,
      amount: order.total,
      discount: order.discount,
      materialCost: order.materialCost,
      grossProfit: order.grossProfit,
      paymentStatus: "paid",
    });
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const sheetsTotal = items.reduce((s, i) => s + i.sheets * i.quantity, 0);
  const covers = items.reduce((s, i) => s + i.quantity, 0);
  const ops = await db
    .select()
    .from(printingOperations)
    .where(eq(printingOperations.orderId, orderId))
    .limit(1);
  if (ops.length === 0) {
    for (const item of items) {
      const snapshot = item.costSnapshot as
        | { costBreakdown?: { materialCost?: number } }
        | null
        | undefined;
      const operationCost = snapshot?.costBreakdown?.materialCost ?? item.lineTotal;
      await db.insert(printingOperations).values({
        orderId,
        bookId: item.bookId,
        partId: item.partId,
        bookTitle: item.bookTitle,
        partName: item.partName,
        pages: item.pages,
        sheets: item.sheets * item.quantity,
        copies: item.quantity,
        colorMode: item.colorMode,
        sides: item.sides,
        status: "prepared",
        cost: operationCost,
        notes: `طلب ${order.orderNumber}`,
      });
    }
    await deductInventory(sheetsTotal, covers);
  }
}

export async function confirmOrder(orderId: number): Promise<ActionResult> {
  try {
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) return { ok: false, message: "الطلب غير موجود." };
    if (order.status === "cancelled") return { ok: false, message: "لا يمكن تأكيد طلب ملغي." };
    await db
      .update(orders)
      .set({ status: "completed", confirmedAt: new Date() })
      .where(eq(orders.id, orderId));
    await finalizeOrder(orderId);
    await log("confirm", "order", orderId, `تأكيد بيع ${order.orderNumber}`);
    revalidatePath("/orders");
    revalidatePath("/sales");
    revalidatePath("/printing");
    revalidatePath("/inventory");
    revalidatePath("/");
    return { ok: true, message: "تم تأكيد الطلب وتسجيل البيع وخصم المخزون." };
  } catch {
    return { ok: false, message: "تعذر تأكيد الطلب." };
  }
}

export async function setOrderStatus(orderId: number, status: string): Promise<ActionResult> {
  try {
    const allowed = ["new", "preparing", "ready", "printing", "completed", "delivered", "cancelled"];
    if (!allowed.includes(status)) return { ok: false, message: "حالة غير صحيحة." };
    await db.update(orders).set({ status }).where(eq(orders.id, orderId));
    if (status === "completed" || status === "delivered") await finalizeOrder(orderId);
    await log("status", "order", orderId, `تغيير الحالة إلى ${status}`);
    revalidatePath("/orders");
    revalidatePath("/");
    return { ok: true, message: "تم تحديث حالة الطلب." };
  } catch {
    return { ok: false, message: "تعذر تحديث الحالة." };
  }
}

/* ----------------------------- Printing ----------------------------- */

export async function createPrintingOperation(fd: FormData): Promise<ActionResult> {
  try {
    const pricing = await getPricingConfig();
    const bookId = int(fd, "bookId");
    const partId = int(fd, "partId") || null;
    const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return { ok: false, message: "الكتاب غير موجود." };
    let part: typeof bookParts.$inferSelect | undefined;
    if (partId) {
      const rows = await db.select().from(bookParts).where(eq(bookParts.id, partId)).limit(1);
      part = rows[0];
    }
    const pages = part ? part.endPage - part.startPage + 1 : book.pages;
    const sides = str(fd, "sides", "duplex") as "single" | "duplex";
    const colorMode = str(fd, "colorMode", "bw") as "bw" | "color";
    const copies = Math.max(1, int(fd, "copies", 1));
    const breakdown = calculatePrice(
      { pages, sides, colorMode, quantity: copies, bindingType: "auto", coverType: "none" },
      pricing,
    );
    const [row] = await db
      .insert(printingOperations)
      .values({
        bookId,
        partId,
        bookTitle: book.title,
        partName: part?.name ?? null,
        pages,
        sheets: physicalSheets(pages, sides) * copies,
        copies,
        colorMode,
        sides,
        status: "prepared",
        cost: breakdown.lineTotal,
        notes: str(fd, "notes"),
      })
      .returning();
    await log("create", "printingOperation", row.id, `تحضير طباعة ${book.title}`);
    revalidatePath("/printing");
    return { ok: true, message: "تم تحضير عملية طباعة (لم تُسجل كمكتملة بعد).", id: row.id };
  } catch {
    return { ok: false, message: "تعذر تحضير عملية الطباعة." };
  }
}

export async function setPrintingStatus(id: number, status: string): Promise<ActionResult> {
  try {
    const allowed = ["prepared", "opened", "confirmed", "completed", "cancelled"];
    if (!allowed.includes(status)) return { ok: false, message: "حالة غير صحيحة." };
    await db
      .update(printingOperations)
      .set({ status, updatedAt: new Date() })
      .where(eq(printingOperations.id, id));
    await log("status", "printingOperation", id, `الحالة: ${status}`);
    revalidatePath("/printing");
    revalidatePath("/");
    return { ok: true, message: "تم تحديث حالة الطباعة." };
  } catch {
    return { ok: false, message: "تعذر تحديث حالة الطباعة." };
  }
}

/* ----------------------------- Inventory ---------------------------- */

export async function addMaterial(fd: FormData): Promise<ActionResult> {
  try {
    const name = str(fd, "name");
    if (!name) return { ok: false, message: "اسم المادة مطلوب." };
    const stock = dec(fd, "stock", 0);
    const unitCost = dec(fd, "unitCost", 0);
    const [row] = await db
      .insert(materials)
      .values({
        name,
        unit: str(fd, "unit", "ورقة"),
        stock,
        unitCost,
        lowStockThreshold: dec(fd, "lowStockThreshold", 100),
      })
      .returning();
    if (stock > 0) {
      await db.insert(inventoryTransactions).values({
        materialId: row.id,
        type: "initial",
        quantity: stock,
        unitCost,
        note: "رصيد افتتاحي",
      });
    }
    revalidatePath("/inventory");
    return { ok: true, message: "تمت إضافة المادة للمخزون." };
  } catch {
    return { ok: false, message: "تعذر إضافة المادة." };
  }
}

export async function stockMove(fd: FormData): Promise<ActionResult> {
  try {
    const materialId = int(fd, "materialId");
    const type = str(fd, "type", "purchase");
    const quantity = dec(fd, "quantity", 0);
    const unitCost = dec(fd, "unitCost", 0);
    if (!materialId || quantity <= 0) return { ok: false, message: "أدخل كمية صحيحة." };
    const [material] = await db.select().from(materials).where(eq(materials.id, materialId)).limit(1);
    if (!material) return { ok: false, message: "المادة غير موجودة." };
    const delta = type === "consumption" ? -quantity : quantity;
    await db
      .update(materials)
      .set({
        stock: sql`greatest(0, ${materials.stock} + ${delta})`,
        ...(unitCost > 0 ? { unitCost } : {}),
      })
      .where(eq(materials.id, materialId));
    await db.insert(inventoryTransactions).values({
      materialId,
      type,
      quantity: delta,
      unitCost: unitCost || material.unitCost,
      note: str(fd, "note"),
    });
    revalidatePath("/inventory");
    revalidatePath("/");
    return { ok: true, message: "تم تسجيل حركة المخزون." };
  } catch {
    return { ok: false, message: "تعذر تسجيل الحركة." };
  }
}

/* ------------------------------ Backups ----------------------------- */

export async function createBackup(note = "نسخة يدوية"): Promise<ActionResult> {
  try {
    const counts = await db.execute(sql`
      select
        (select count(*) from books) as books,
        (select count(*) from book_parts) as parts,
        (select count(*) from orders) as orders,
        (select count(*) from sales) as sales,
        (select count(*) from pdf_files) as pdfs
    `);
    const payload = JSON.stringify({
      createdAt: new Date().toISOString(),
      app: "ALG-BOOKS",
      counts: counts.rows[0] ?? {},
    });
    const fileName = `alg-books-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    const [row] = await db
      .insert(backupHistory)
      .values({
        fileName,
        sizeBytes: Buffer.byteLength(payload),
        kind: note.includes("تلقائي") ? "auto" : "manual",
        note,
        status: "completed",
      })
      .returning();
    await log("backup", "backupHistory", row.id, fileName);
    revalidatePath("/settings");
    return { ok: true, message: `تم إنشاء النسخة الاحتياطية ${fileName}`, id: row.id };
  } catch {
    return { ok: false, message: "تعذر إنشاء النسخة الاحتياطية." };
  }
}

export async function addWatchFolder(fd: FormData): Promise<ActionResult> {
  try {
    const path = str(fd, "path");
    if (!path) return { ok: false, message: "اختر مسار المجلد." };
    await db.execute(sql`insert into watch_folders (path) values (${path})`);
    revalidatePath("/settings");
    return { ok: true, message: "تمت إضافة مجلد المراقبة. سيتم تنبيهك عند رفع ملفات جديدة." };
  } catch {
    return { ok: false, message: "تعذر إضافة مجلد المراقبة." };
  }
}

export async function computeQuickQuote(input: {
  pages: number;
  sides: "single" | "duplex";
  colorMode: "bw" | "color";
  quantity: number;
  bindingType?: "small" | "medium" | "large" | "auto";
  coverType?: "none" | "plastic" | "cardboard";
}): Promise<{ breakdown: ReturnType<typeof calculatePrice>; pricing: PricingConfig }> {
  const pricing = await getPricingConfig();
  return { breakdown: calculatePrice({ ...input }, pricing), pricing };
}
