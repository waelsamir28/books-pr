import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookParts, books, inboxFiles, pdfFiles } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { UploadWidget } from "@/components/Interactive";
import { SplitPlanner } from "@/components/SplitPlanner";
import { CoverDesigner, MergeForm } from "@/components/StudioTools";
import { EmptyState, PageHeader, Panel, StatCard, Tabs } from "@/components/ui";
import { getAppSettings, getBooks, getPricingConfig } from "@/lib/queries";
import { formatDateTime, num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; book?: string }>;
}) {
  const { tab = "import", book: selectedBook } = await searchParams;
  const [bookList, pricing, settings, inbox] = await Promise.all([
    getBooks({}),
    getPricingConfig(),
    getAppSettings(),
    db
      .select({
        inbox: inboxFiles,
        pdfId: pdfFiles.id,
        originalName: pdfFiles.originalName,
        pages: pdfFiles.pages,
        sizeBytes: pdfFiles.sizeBytes,
      })
      .from(inboxFiles)
      .leftJoin(pdfFiles, eq(inboxFiles.pdfFileId, pdfFiles.id))
      .orderBy(desc(inboxFiles.createdAt))
      .limit(30),
  ]);

  const withPdf = bookList.filter((b) => b.pdfFileId);
  const active = selectedBook ? withPdf.find((b) => b.id === Number(selectedBook)) : withPdf[0];
  const parts = active
    ? await db.select().from(bookParts).where(eq(bookParts.bookId, active.id))
    : [];
  const totalStorage = inbox.reduce((s, i) => s + (i.sizeBytes ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ALG-BOOKS PDF ENGINE"
        title="استوديو PDF — استيراد، تقسيم، أغلفة ودمج"
        subtitle="محرك PDF يعمل على الخادم: استخراج عدد الصفحات، كشف الملفات المكررة، تقسيم حقيقي إلى ملفات مستقلة، ودمج الأجزاء."
        actions={
          <Link href="/books/new" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            كتاب جديد من ملف
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="ملفات في صندوق الوارد" value={num(inbox.length)} icon="upload" />
        <StatCard label="كتب بملف PDF" value={num(withPdf.length)} icon="pdf" tone="primary" />
        <StatCard label="أجزاء مولدة" value={num(bookList.reduce((s, b) => s + Number(b.partCount), 0))} icon="scissors" tone="accent" />
        <StatCard label="حجم الملفات" value={`${(totalStorage / 1024 / 1024).toFixed(1)} MB`} icon="inventory" tone="success" />
      </div>

      <Tabs
        active={`/studio?tab=${tab}`}
        tabs={[
          { href: "/studio?tab=import", label: "استيراد PDF" },
          { href: "/studio?tab=split", label: "المقسّم الذكي" },
          { href: "/studio?tab=merge", label: "دمج الأجزاء" },
          { href: "/studio?tab=cover", label: "غلاف المكتبة" },
        ]}
      />

      {tab === "import" && (
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <Panel title="رفع ملفات PDF" icon="upload">
            <UploadWidget inbox label="اسحب الملفات هنا للاستيراد" />
            <div className="mt-3 rounded-xl p-2.5 text-[0.7rem] leading-relaxed" style={{ background: "var(--panel-2)", color: "var(--ink-soft)" }}>
              <p className="mb-1 font-bold" style={{ color: "var(--ink)" }}>آلية التحقق</p>
              <ul className="list-inside list-disc space-y-0.5">
                <li>PDF فقط، بحد أقصى 30MB للملف.</li>
                <li>يتم حساب SHA-256 لمنع استيراد الملف نفسه مرتين.</li>
                <li>تُحفظ الملفات بأسماء معرّفات فريدة في مخزن خاص خارج مجلد الموقع.</li>
                <li>الأسماء الأصلية تبقى كبيانات وصفية في قاعدة البيانات.</li>
              </ul>
            </div>
          </Panel>

          <Panel title="صندوق الوارد" icon="pdf" padded={false} action={<span className="badge">{inbox.length} ملف</span>}>
            {inbox.length === 0 ? (
              <div className="p-4">
                <EmptyState icon="upload" title="لا ملفات مستوردة" description="ارفع ملفات PDF ليقوم النظام بالتحقق منها واقتراح ربطها بكتاب." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>الملف</th>
                      <th>صفحات</th>
                      <th>الحجم</th>
                      <th>الحالة</th>
                      <th>التاريخ</th>
                      <th>إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inbox.map((row) => (
                      <tr key={row.inbox.id}>
                        <td className="max-w-[200px]">
                          <p className="truncate font-bold">{row.originalName ?? row.inbox.originalName}</p>
                        </td>
                        <td>{num(row.pages ?? row.inbox.pages)}</td>
                        <td className="muted">{((row.sizeBytes ?? row.inbox.sizeBytes) / 1024 / 1024).toFixed(2)} MB</td>
                        <td>
                          <span className={`badge ${row.inbox.status === "imported" ? "badge-success" : "badge-accent"}`}>
                            {row.inbox.status === "imported" ? "مرتبط بكتاب" : "جديد"}
                          </span>
                        </td>
                        <td className="muted whitespace-nowrap">{formatDateTime(row.inbox.createdAt)}</td>
                        <td>
                          <div className="flex gap-1">
                            {row.pdfId && (
                              <>
                                <Link href={`/api/files/${row.pdfId}`} target="_blank" className="btn btn-ghost btn-xs">معاينة</Link>
                                <Link href={`/books/new?pdf=${row.pdfId}`} className="btn btn-primary btn-xs">ربط بكتاب</Link>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "split" && (
        <div className="space-y-3">
          <Panel title="اختر الكتاب" icon="books">
            {withPdf.length === 0 ? (
              <EmptyState icon="pdf" title="لا كتب بملفات PDF" description="ارفع ملفًا من تبويب الاستيراد ثم اربطه بكتاب." />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {withPdf.map((b) => (
                  <Link
                    key={b.id}
                    href={`/studio?tab=split&book=${b.id}`}
                    className="rounded-lg border px-2.5 py-1.5 text-[0.74rem] font-semibold transition"
                    style={{
                      borderColor: active?.id === b.id ? "var(--primary)" : "var(--line)",
                      background: active?.id === b.id ? "color-mix(in srgb, var(--primary) 14%, transparent)" : "var(--panel-2)",
                    }}
                  >
                    {b.title} <span className="muted">({num(b.pages)} صفحة)</span>
                  </Link>
                ))}
              </div>
            )}
          </Panel>

          {active && (
            <Panel
              title={`خطة تقسيم: ${active.title}`}
              icon="scissors"
              action={
                <Link href={`/books/${active.id}`} className="btn btn-ghost btn-xs">
                  صفحة الكتاب
                </Link>
              }
            >
              <SplitPlanner bookId={active.id} pages={active.pages} pricing={pricing} />
            </Panel>
          )}
        </div>
      )}

      {tab === "merge" && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Panel title="اختر الكتاب لدمج أجزائه" icon="books">
            <div className="flex flex-wrap gap-1.5">
              {withPdf.map((b) => (
                <Link
                  key={b.id}
                  href={`/studio?tab=merge&book=${b.id}`}
                  className="rounded-lg border px-2.5 py-1.5 text-[0.74rem] font-semibold"
                  style={{
                    borderColor: active?.id === b.id ? "var(--primary)" : "var(--line)",
                    background: active?.id === b.id ? "color-mix(in srgb, var(--primary) 14%, transparent)" : "var(--panel-2)",
                  }}
                >
                  {b.title}
                </Link>
              ))}
            </div>
          </Panel>
          <Panel title="دمج الملفات" icon="scissors">
            {active ? (
              <MergeForm
                bookId={active.id}
                parts={parts.map((p) => ({ id: p.id, name: p.name, pages: p.endPage - p.startPage + 1 }))}
              />
            ) : (
              <EmptyState icon="books" title="اختر كتابًا" description="اختر كتابًا من القائمة لعرض أجزائه ودمجها." />
            )}
          </Panel>
        </div>
      )}

      {tab === "cover" && (
        <Panel title="غلاف المكتبة المخصص" icon="books">
          <CoverDesigner
            libraryName={settings?.libraryName ?? "مكتبة الجمال التعليمية"}
            phone={settings?.phone ?? "01222355769"}
            defaultYear={settings?.defaultYear ?? "2025/2026"}
          />
        </Panel>
      )}
    </div>
  );
}
