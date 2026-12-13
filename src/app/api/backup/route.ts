import { desc } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  appSettings,
  bookParts,
  books,
  educationalStages,
  grades,
  orderItems,
  orders,
  pdfFiles,
  pricingSettings,
  printingOperations,
  sales,
  subjects,
  teachers,
} from "@/db/schema";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [
      settings,
      pricing,
      stages,
      allGrades,
      allSubjects,
      allTeachers,
      years,
      allBooks,
      parts,
      files,
      allOrders,
      items,
      salesRows,
      printing,
    ] = await Promise.all([
      db.select().from(appSettings),
      db.select().from(pricingSettings),
      db.select().from(educationalStages),
      db.select().from(grades),
      db.select().from(subjects),
      db.select().from(teachers),
      db.select().from(academicYears),
      db.select().from(books),
      db.select().from(bookParts),
      db.select().from(pdfFiles),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(sales),
      db.select().from(printingOperations),
    ]);

    const payload = {
      app: "ALG-BOOKS",
      version: "1.0.0",
      createdAt: new Date().toISOString(),
      developer: "م/ وائل الجمال",
      tables: {
        appSettings: settings,
        pricingSettings: pricing,
        educationalStages: stages,
        grades: allGrades,
        subjects: allSubjects,
        teachers: allTeachers,
        academicYears: years,
        books: allBooks,
        bookParts: parts,
        pdfFiles: files,
        orders: allOrders,
        orderItems: items,
        sales: salesRows,
        printingOperations: printing,
      },
      note: "نسخة JSON لمنطق البيانات. ملفات PDF تُحفظ منفصلة في مخزن .data/pdfs ويجب نسخها ضمن النسخة الاحتياطية الكاملة.",
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="alg-books-backup-${Date.now()}.json"`,
      },
    });
  } catch {
    return Response.json({ ok: false, message: "تعذر إنشاء النسخة الاحتياطية." }, { status: 500 });
  }
}
