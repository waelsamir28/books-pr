import { asc } from "drizzle-orm";
import { db } from "@/db";
import { bookParts } from "@/db/schema";
import { BasketBuilder, type BasketBook } from "@/components/BasketBuilder";
import { PageHeader, Panel } from "@/components/ui";
import { getAcademicData, getBooks, getPricingConfig } from "@/lib/queries";
import { num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ book?: string; part?: string }>;
}) {
  const { book, part } = await searchParams;
  const [books, pricing, academic, parts] = await Promise.all([
    getBooks({}),
    getPricingConfig(),
    getAcademicData(),
    db.select().from(bookParts).orderBy(asc(bookParts.bookId), asc(bookParts.sortOrder)),
  ]);

  const basketBooks: BasketBook[] = books.map((b) => ({
    id: b.id,
    title: b.title,
    pages: b.pages,
    isColor: b.isColor,
    priceOverride: b.priceOverride,
    teacherId: b.teacherId,
    teacherName: b.teacherName,
    subjectName: b.subjectName,
    gradeName: b.gradeName,
    coverTone: b.coverTone,
    parts: parts
      .filter((p) => p.bookId === b.id && p.active)
      .map((p) => ({
        id: p.id,
        name: p.name,
        pages: p.endPage - p.startPage + 1,
        bindingType: p.bindingType,
        colorMode: p.colorMode,
        sides: p.sides,
        priceOverride: p.priceOverride,
      })),
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="طلبات الطلاب"
        title="سلة طلب جديدة"
        subtitle={`${num(basketBooks.length)} كتابًا متاحًا · ${num(parts.length)} جزءًا · يتم حساب الأفرخ والتكلفة والتجليد والخصومات تلقائيًا قبل الحفظ.`}
      />
      <Panel title="إعدادات افتراضية" icon="settings">
        <div className="grid grid-cols-2 gap-2 text-[0.72rem] sm:grid-cols-4">
          <div className="rounded-lg p-2" style={{ background: "var(--panel-2)" }}>
            <p style={{ color: "var(--ink-soft)" }}>طباعة أبيض/أسود (وجهين)</p>
            <p className="font-bold">{pricing.bwDuplex} ج.م / فرخ</p>
          </div>
          <div className="rounded-lg p-2" style={{ background: "var(--panel-2)" }}>
            <p style={{ color: "var(--ink-soft)" }}>طباعة ملونة (وجهين)</p>
            <p className="font-bold">{pricing.colorDuplex} ج.م / فرخ</p>
          </div>
          <div className="rounded-lg p-2" style={{ background: "var(--panel-2)" }}>
            <p style={{ color: "var(--ink-soft)" }}>هامش الربح</p>
            <p className="font-bold">{pricing.profitMargin}%</p>
          </div>
          <div className="rounded-lg p-2" style={{ background: "var(--panel-2)" }}>
            <p style={{ color: "var(--ink-soft)" }}>خصم الكمية</p>
            <p className="font-bold">{pricing.bulkDiscountRate}% فوق {pricing.bulkThreshold} نسخة</p>
          </div>
        </div>
      </Panel>
      <BasketBuilder
        books={basketBooks}
        pricing={pricing}
        teachers={academic.teachers.map((t) => ({ id: t.id, name: t.name, discountRate: t.discountRate }))}
        initialBookId={book ? Number(book) : undefined}
        initialPartId={part ? Number(part) : undefined}
      />
    </div>
  );
}
