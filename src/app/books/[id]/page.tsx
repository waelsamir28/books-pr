import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { BookCover } from "@/components/BookCover";
import { SplitPlanner } from "@/components/SplitPlanner";
import { ActionButton, ActionForm, PdfPreview } from "@/components/Interactive";
import { EmptyState, KeyValue, PageHeader, Panel } from "@/components/ui";
import { getBook, getPricingConfig } from "@/lib/queries";
import { deleteBook, createPrintingOperation, toggleFavorite } from "@/app/actions";
import {
  bookStatusLabels,
  currency,
  formatDate,
  formatDateTime,
  num,
  printingStatusLabels,
  printingStatusTone,
  relativeTime,
} from "@/lib/format";
import { bindingLabels, calculatePrice, colorModeLabels, physicalSheets, sidesLabels } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isFinite(bookId)) notFound();
  const [detail, pricing] = await Promise.all([getBook(bookId), getPricingConfig()]);
  if (!detail) notFound();

  const { book, parts, versions, timeline } = detail;
  const teacherDiscount = detail.teacherDiscount ?? 0;
  const bookPrice = calculatePrice(
    {
      pages: book.pages,
      sides: "duplex",
      colorMode: book.isColor ? "color" : "bw",
      quantity: 1,
      bindingType: "auto",
      coverType: "plastic",
      priceOverride: book.priceOverride,
      teacherDiscountRate: teacherDiscount,
    },
    pricing,
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`${detail.stageName ?? "بدون مرحلة"} · ${detail.gradeName ?? "بدون صف"} · ${detail.subjectName ?? "بدون مادة"}`}
        title={book.title}
        subtitle={book.description ?? "لا يوجد وصف مسجل لهذا الكتاب."}
        actions={
          <>
            <Link href="/books" className="btn btn-ghost">
              <Icon name="back" className="h-4 w-4" />
              المكتبة
            </Link>
            <Link href={`/books/${book.id}/edit`} className="btn btn-ghost">
              <Icon name="settings" className="h-4 w-4" />
              تعديل
            </Link>
            <Link href={`/orders/new?book=${book.id}`} className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              إضافة للسلة
            </Link>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
        <div className="space-y-3">
          <div className="surface p-3">
            <BookCover
              title={book.title}
              subject={detail.subjectName}
              teacher={detail.teacherName}
              tone={book.coverTone}
              pages={book.pages}
              isColor={book.isColor}
              isSolved={book.isSolved}
              size="lg"
            />
            <div className="mt-3">
              <KeyValue
                items={[
                  { label: "المعلم", value: detail.teacherName ?? "—" },
                  { label: "المادة", value: detail.subjectName ?? "—" },
                  { label: "الصف", value: detail.gradeName ?? "—" },
                  { label: "العام الدراسي", value: detail.academicYear ?? "—" },
                  { label: "عدد الصفحات", value: `${num(book.pages)} صفحة` },
                  { label: "الأفرخ (دوبلكس)", value: `${num(physicalSheets(book.pages, "duplex"))} فرخ` },
                  { label: "التجليد المقترح", value: bindingLabels[bookPrice.bindingType] },
                  { label: "السعر المقترح", value: currency(bookPrice.listUnit) },
                  { label: "مرات الطباعة", value: `${book.printCount} مرة` },
                  { label: "الحالة", value: bookStatusLabels[book.status] ?? book.status },
                  { label: "أضيف", value: formatDate(book.createdAt) },
                  { label: "آخر تحديث", value: formatDateTime(book.updatedAt) },
                ]}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {book.pdfFileId ? (
                <>
                  <PdfPreview fileId={book.pdfFileId} title={book.title} pages={book.pages} variant="primary" label="معاينة الكتاب" />
                  <Link href={`/api/files/${book.pdfFileId}?download=1`} className="btn btn-ghost btn-xs">
                    <Icon name="download" className="h-3.5 w-3.5" />
                    تنزيل PDF
                  </Link>
                </>
              ) : (
                <Link href={`/books/${book.id}/edit`} className="btn btn-accent btn-xs">ارفع ملف PDF</Link>
              )}
              <ActionButton action={toggleFavorite.bind(null, book.id)} label={book.isFavorite ? "إزالة من المفضلة" : "إضافة للمفضلة"} icon="star" variant="ghost" />
              <ActionButton
                action={deleteBook.bind(null, book.id)}
                label="حذف"
                icon="close"
                variant="danger"
                confirmText="حذف الكتاب؟ سيتم الاحتفاظ بملفات PDF الأصلية في المخزن."
              />
            </div>
            {book.printingNotes && (
              <p className="mt-2 rounded-lg p-2 text-[0.7rem]" style={{ background: "var(--accent-soft)" }}>
                <strong>ملاحظات الطباعة:</strong> {book.printingNotes}
              </p>
            )}
          </div>

          <Panel title="تحضير طباعة سريع" icon="printing">
            <ActionForm action={createPrintingOperation} submitLabel="تحضير العملية" resetOnSuccess={false}>
              <input type="hidden" name="bookId" value={book.id} />
              <div className="space-y-2">
                <div>
                  <label className="label">الجزء</label>
                  <select name="partId" className="select">
                    <option value="">الكتاب كامل ({book.pages} صفحة)</option>
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.endPage - p.startPage + 1} صفحة)</option>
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
                    <select name="sides" className="select" defaultValue={book.isColor ? "single" : "duplex"}>
                      <option value="duplex">وجهين</option>
                      <option value="single">وجه واحد</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">اللون</label>
                    <select name="colorMode" className="select" defaultValue={book.isColor ? "color" : "bw"}>
                      <option value="bw">أبيض وأسود</option>
                      <option value="color">ملون</option>
                    </select>
                  </div>
                </div>
                <p className="text-[0.66rem]" style={{ color: "var(--ink-soft)" }}>
                  التحضير لا يعني إتمام الطباعة — يتم تسجيل الإتمام بعد تأكيدك من شاشة الطباعة.
                </p>
              </div>
            </ActionForm>
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel
            title={`أجزاء الكتاب (${parts.length})`}
            icon="scissors"
            padded={false}
            action={<span className="badge badge-primary">سعر تلقائي من محرك التسعير</span>}
          >
            {parts.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon="scissors"
                  title="لم يتم تقسيم الكتاب بعد"
                  description="استخدم المخطط بالأسفل لتقسيم الملف إلى أجزاء مستقلة بأسعار وتجليد وملاحظات مستقلة."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>الجزء</th>
                      <th>الصفحات</th>
                      <th>أفرخ</th>
                      <th>التجليد</th>
                      <th>النمط</th>
                      <th>السعر</th>
                      <th>المعاينة / السلة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parts.map((p) => {
                      const b = calculatePrice(
                        {
                          pages: p.endPage - p.startPage + 1,
                          sides: p.sides as "single" | "duplex",
                          colorMode: p.colorMode as "bw" | "color",
                          quantity: 1,
                          bindingType: p.bindingType as "small" | "medium" | "large",
                          coverType: "plastic",
                          priceOverride: p.priceOverride,
                          teacherDiscountRate: teacherDiscount,
                        },
                        pricing,
                      );
                      return (
                        <tr key={p.id}>
                          <td className="font-bold">{p.name}
                            {p.printingNotes && <p className="text-[0.62rem] muted">{p.printingNotes}</p>}
                          </td>
                          <td className="muted">{p.startPage}–{p.endPage}</td>
                          <td>{b.sheets}</td>
                          <td className="muted">{bindingLabels[b.bindingType]}</td>
                          <td className="muted">{colorModeLabels[b.colorMode]} · {sidesLabels[b.sides]}</td>
                          <td className="whitespace-nowrap font-bold" style={{ color: "var(--primary)" }}>{currency(b.lineTotal)}</td>
                          <td>
                            <div className="flex gap-1">
                              {p.pdfFileId && <PdfPreview fileId={p.pdfFileId} title={`${book.title} — ${p.name}`} pages={p.endPage - p.startPage + 1} label="عرض" />}
                              <Link href={`/orders/new?book=${book.id}&part=${p.id}`} className="btn btn-primary btn-xs">
                                <Icon name="plus" className="h-3 w-3" />
                                سلة
                              </Link>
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

          <Panel title="المقسّم الذكي — خطة التقسيم المباشرة" icon="scissors">
            <SplitPlanner
              bookId={book.id}
              pages={book.pages}
              pricing={pricing}
              teacherDiscount={teacherDiscount}
              defaults={{ colorMode: book.isColor ? "color" : "bw", sides: "duplex" }}
            />
          </Panel>

          <div className="grid gap-3 md:grid-cols-2">
            <Panel title="إصدارات الملف" icon="pdf">
              {versions.length === 0 ? (
                <p className="text-[0.74rem] muted">لا توجد إصدارات مسجلة — ارفع الملف من صفحة التعديل.</p>
              ) : (
                <ul className="space-y-2">
                  {versions.map((v) => (
                    <li key={v.id} className="flex items-center gap-2 text-[0.72rem]">
                      <span className="badge badge-primary">v{v.version}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{v.label}</p>
                        <p className="text-[0.62rem] muted">{num(v.pages)} صفحة · {formatDateTime(v.createdAt)}</p>
                      </div>
                      {v.pdfFileId && (
                        <PdfPreview fileId={v.pdfFileId} title={`إصدار ${v.version}`} pages={v.pages} label="عرض" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[0.64rem] muted">
                استبدال الملف يُنشئ إصدارًا جديدًا ولا يحذف النسخ السابقة؛ تبقى فواتير الطلبات وأسعارها التاريخية كما هي.
              </p>
            </Panel>

            <Panel title="سجل الطباعة" icon="printing">
              {timeline.length === 0 ? (
                <p className="text-[0.74rem] muted">لم تُسجل عمليات طباعة لهذا الكتاب بعد.</p>
              ) : (
                <ul className="space-y-1.5 text-[0.7rem]">
                  {timeline.map((t) => (
                    <li key={t.id} className="flex items-center gap-2">
                      <span className={`badge ${printingStatusTone[t.status]}`}>{printingStatusLabels[t.status]}</span>
                      <span className="min-w-0 flex-1 truncate">{t.partName ?? "الكتاب كامل"} · {t.sheets} فرخ</span>
                      <span className="muted whitespace-nowrap">{relativeTime(t.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
