import { desc, gte } from "drizzle-orm";
import { db } from "@/db";
import { materials, orders, printingOperations, sales } from "@/db/schema";

export const runtime = "nodejs";

const BOM = "\uFEFF";

function toCsv(headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (value: string | number | null | undefined) => {
    const s = value === null || value === undefined ? "" : String(value);
    return `"${s.replace(/"/g, '""')}"`;
  };
  return BOM + [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\r\n");
}

export async function GET(request: Request) {
  const type = new URL(request.url).searchParams.get("type") ?? "sales";
  const since = new Date();
  since.setDate(since.getDate() - 31);

  try {
    let csv = "";
    let name = "report";

    if (type === "inventory") {
      const rows = await db.select().from(materials).orderBy(desc(materials.stock));
      csv = toCsv(
        ["المادة", "الوحدة", "الرصيد", "تكلفة الوحدة", "حد التنبيه", "القيمة الإجمالية"],
        rows.map((m) => [
          m.name,
          m.unit,
          m.stock,
          m.unitCost,
          m.lowStockThreshold,
          (m.stock * m.unitCost).toFixed(2),
        ]),
      );
      name = "inventory-report";
    } else if (type === "printing") {
      const rows = await db.select().from(printingOperations).orderBy(desc(printingOperations.createdAt));
      csv = toCsv(
        ["#", "الكتاب", "الجزء", "الصفحات", "الأفرخ", "النسخ", "النمط", "الوجه", "الحالة", "التكلفة", "التاريخ"],
        rows.map((r) => [
          r.id,
          r.bookTitle,
          r.partName,
          r.pages,
          r.sheets,
          r.copies,
          r.colorMode === "color" ? "ملون" : "أبيض وأسود",
          r.sides === "duplex" ? "وجهين" : "وجه واحد",
          r.status,
          r.cost,
          r.createdAt?.toISOString(),
        ]),
      );
      name = "printing-report";
    } else if (type === "orders") {
      const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
      csv = toCsv(
        ["رقم الطلب", "الطالب", "الحالة", "العناصر", "الإجمالي", "الخصم", "التكلفة", "الربح", "التاريخ"],
        rows.map((o) => [
          o.orderNumber,
          o.studentName,
          o.status,
          o.itemsCount,
          o.total,
          o.discount,
          o.materialCost,
          o.grossProfit,
          o.createdAt?.toISOString(),
        ]),
      );
      name = "orders-report";
    } else {
      const rows = await db.select().from(sales).where(gte(sales.createdAt, since)).orderBy(desc(sales.createdAt));
      csv = toCsv(
        ["رقم الطلب", "الطالب", "المبلغ", "الخصم", "تكلفة المواد", "الربح", "حالة الدفع", "التاريخ"],
        rows.map((s) => [
          s.orderNumber,
          s.studentName,
          s.amount,
          s.discount,
          s.materialCost,
          s.grossProfit,
          s.paymentStatus,
          s.createdAt?.toISOString(),
        ]),
      );
      name = "sales-report";
    }

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}.csv"`,
      },
    });
  } catch {
    return Response.json({ ok: false, message: "تعذر تصدير التقرير." }, { status: 500 });
  }
}
