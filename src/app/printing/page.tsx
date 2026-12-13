import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookParts, books, printingOperations } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { ActionButton, ActionForm } from "@/components/Interactive";
import { EmptyState, PageHeader, Panel, StatCard, Tabs } from "@/components/ui";
import { createPrintingOperation, setPrintingStatus } from "@/app/actions";
import { getAppSettings, getBooks } from "@/lib/queries";
import { currency, formatDateTime, num, printingStatusLabels, printingStatusTone } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PrintingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "all" } = await searchParams;
  const [ops, bookList, settings] = await Promise.all([
    db
      .select({
        op: printingOperations,
        bookPdf: books.pdfFileId,
        partPdf: bookParts.pdfFileId,
        partPages: bookParts.endPage,
        partStart: bookParts.startPage,
      })
      .from(printingOperations)
      .leftJoin(books, eq(printingOperations.bookId, books.id))
      .leftJoin(bookParts, eq(printingOperations.partId, bookParts.id))
      .orderBy(desc(printingOperations.createdAt))
      .limit(100),
    getBooks({}),
    getAppSettings(),
  ]);

  const filtered = status === "all" ? ops : ops.filter((o) => o.op.status === status);
  const counts = (s: string) => ops.filter((o) => o.op.status === s).length;
  const completed = ops.filter((o) => o.op.status === "completed");
  const completedSheets = completed.reduce((sum, o) => sum + o.op.sheets, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Foxit / Windows Printing"
        title="عمليات الطباعة وتكامل Foxit"
        subtitle="كل عملية تمر بمسار واضح: تحضير → فتح في Foxit → تأكيد الطباعة → مكتمل. مجرد فتح الملف لا يُسجل طباعة مكتملة."
        actions={
          <Link href="/books" className="btn btn-ghost">
            <Icon name="books" className="h-4 w-4" />
            اختيار كتاب
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="إجمالي العمليات" value={num(ops.length)} icon="printing" />
        <StatCard label="جاهزة / مفتوحة" value={num(counts("prepared") + counts("opened"))} icon="pdf" tone="accent" />
        <StatCard label="مكتملة" value={num(completed.length)} icon="check" tone="success" />
        <StatCard label="أفرخ مطبوعة" value={num(completedSheets)} icon="inventory" tone="primary" />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
        <Panel title="تحضير عملية طباعة" icon="plus">
          <ActionForm action={createPrintingOperation} submitLabel="تحضير العملية" resetOnSuccess>
            <div className="space-y-2">
              <div>
                <label className="label">الكتاب *</label>
                <select name="bookId" required className="select">
                  <option value="">— اختر الكتاب —</option>
                  {bookList.map((b) => (
                    <option key={b.id} value={b.id}>{b.title} ({b.pages} صفحة)</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">نسخ</label>
                  <input name="copies" type="number" min={1} defaultValue={1} className="input" />
                </div>
                <div>
                  <label className="label">الوجه</label>
                  <select name="sides" className="select" defaultValue={settings?.defaultDuplex ?? "duplex"}>
                    <option value="duplex">وجهين</option>
                    <option value="single">وجه واحد</option>
                  </select>
                </div>
                <div>
                  <label className="label">اللون</label>
                  <select name="colorMode" className="select" defaultValue="bw">
                    <option value="bw">أبيض وأسود</option>
                    <option value="color">ملون</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">ملاحظات</label>
                <input name="notes" className="input" placeholder="مثال: تدبيس + غلاف بلاستيك" />
              </div>
            </div>
          </ActionForm>
          <div className="mt-3 rounded-xl p-2.5 text-[0.68rem] leading-relaxed" style={{ background: "var(--panel-2)", color: "var(--ink-soft)" }}>
            <p className="font-bold" style={{ color: "var(--ink)" }}>إعداد Foxit الحالي</p>
            <p dir="ltr" className="truncate text-right">{settings?.foxitPath}</p>
            <p>الطابعة الافتراضية: {settings?.defaultPrinter}</p>
            <Link href="/settings" className="mt-1 inline-block font-bold" style={{ color: "var(--primary)" }}>تعديل المسار والإعدادات ←</Link>
          </div>
        </Panel>

        <div className="space-y-3">
          <Tabs
            active={`/printing?status=${status}`}
            tabs={[
              { href: "/printing?status=all", label: "الكل", count: ops.length },
              { href: "/printing?status=prepared", label: "محضّر", count: counts("prepared") },
              { href: "/printing?status=opened", label: "فُتح في Foxit", count: counts("opened") },
              { href: "/printing?status=confirmed", label: "مؤكد", count: counts("confirmed") },
              { href: "/printing?status=completed", label: "مكتمل", count: counts("completed") },
              { href: "/printing?status=cancelled", label: "ملغي", count: counts("cancelled") },
            ]}
          />
          <Panel title="سجل العمليات" icon="printing" padded={false}>
            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState icon="printing" title="لا عمليات مطابقة" description="حضّر عملية طباعة من النموذج المجاور أو من صفحة الكتاب." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>الكتاب</th>
                      <th>الجزء</th>
                      <th>صفحات</th>
                      <th>أفرخ</th>
                      <th>نسخ</th>
                      <th>النمط</th>
                      <th>التكلفة</th>
                      <th>الحالة</th>
                      <th>التاريخ</th>
                      <th>إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(({ op, bookPdf, partPdf }) => {
                      const fileId = partPdf ?? bookPdf;
                      return (
                        <tr key={op.id}>
                          <td className="max-w-[180px]">
                            <p className="truncate font-bold">{op.bookTitle}</p>
                            {op.notes && <p className="truncate text-[0.62rem] muted">{op.notes}</p>}
                          </td>
                          <td className="muted">{op.partName ?? "كامل"}</td>
                          <td>{op.pages}</td>
                          <td>{op.sheets}</td>
                          <td>{op.copies}</td>
                          <td className="muted">{op.colorMode === "color" ? "ملون" : "أبيض وأسود"} · {op.sides === "duplex" ? "وجهين" : "وجه واحد"}</td>
                          <td>{currency(op.cost)}</td>
                          <td><span className={`badge ${printingStatusTone[op.status]}`}>{printingStatusLabels[op.status]}</span></td>
                          <td className="muted whitespace-nowrap">{formatDateTime(op.createdAt)}</td>
                          <td>
                            <div className="flex flex-wrap gap-1">
                              {fileId && (
                                <Link href={`/api/files/${fileId}`} target="_blank" className="btn btn-primary btn-xs">
                                  <Icon name="eye" className="h-3 w-3" />
                                  فتح PDF
                                </Link>
                              )}
                              {op.status === "prepared" && (
                                <ActionButton action={setPrintingStatus.bind(null, op.id, "opened")} label="سُجل الفتح في Foxit" icon="pdf" />
                              )}
                              {op.status === "opened" && (
                                <ActionButton action={setPrintingStatus.bind(null, op.id, "confirmed")} label="تأكيد الطباعة" icon="check" variant="accent" />
                              )}
                              {op.status === "confirmed" && (
                                <ActionButton action={setPrintingStatus.bind(null, op.id, "completed")} label="مكتمل" icon="check" variant="primary" />
                              )}
                              {!["completed", "cancelled"].includes(op.status) && (
                                <ActionButton action={setPrintingStatus.bind(null, op.id, "cancelled")} label="إلغاء" variant="danger" confirmText="إلغاء عملية الطباعة؟" />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
