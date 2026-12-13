import Link from "next/link";
import { asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bookParts,
  books,
  materials,
  orderItems,
  orders,
  printingOperations,
  sales,
  subjects,
  teachers,
} from "@/db/schema";
import { Icon } from "@/components/Icon";
import { PrintButton } from "@/components/PrintButton";
import { Bars, EmptyState, PageHeader, Panel, StatCard, Tabs } from "@/components/ui";
import { currency, formatDate, num } from "@/lib/format";

export const dynamic = "force-dynamic";

const REPORTS = [
  { key: "daily", label: "تقرير يومي" },
  { key: "monthly", label: "تقرير شهري" },
  { key: "teachers", label: "تقرير المعلمين" },
  { key: "subjects", label: "تقرير المواد" },
  { key: "most", label: "الأكثر طلبًا" },
  { key: "printing", label: "عمليات الطباعة" },
  { key: "inventory", label: "المخزون" },
  { key: "profit", label: "الأرباح والتكاليف" },
];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "daily" } = await searchParams;
  const since = new Date();
  since.setDate(since.getDate() - 29);

  const daily = await db
    .select({
      day: sql<string>`to_char(${sales.createdAt}, 'YYYY-MM-DD')`,
      orders: sql<number>`count(*)`,
      amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
      cost: sql<number>`coalesce(sum(${sales.materialCost}), 0)`,
      profit: sql<number>`coalesce(sum(${sales.grossProfit}), 0)`,
      discount: sql<number>`coalesce(sum(${sales.discount}), 0)`,
    })
    .from(sales)
    .where(gte(sales.createdAt, since))
    .groupBy(sql`to_char(${sales.createdAt}, 'YYYY-MM-DD')`)
    .orderBy(desc(sql`to_char(${sales.createdAt}, 'YYYY-MM-DD')`));

  const monthly = await db
    .select({
      month: sql<string>`to_char(${sales.createdAt}, 'YYYY-MM')`,
      orders: sql<number>`count(*)`,
      amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
      cost: sql<number>`coalesce(sum(${sales.materialCost}), 0)`,
      profit: sql<number>`coalesce(sum(${sales.grossProfit}), 0)`,
    })
    .from(sales)
    .groupBy(sql`to_char(${sales.createdAt}, 'YYYY-MM')`)
    .orderBy(desc(sql`to_char(${sales.createdAt}, 'YYYY-MM')`))
    .limit(12);

  const teacherReport = await db
    .select({
      id: teachers.id,
      name: teachers.name,
      discountRate: teachers.discountRate,
      booksCount: sql<number>`count(distinct ${books.id})`,
      copies: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
      revenue: sql<number>`coalesce(sum(${orderItems.lineTotal}), 0)`,
      profit: sql<number>`coalesce(sum(${orderItems.lineTotal} - (${orderItems.unitPrice} * ${orderItems.quantity} * 0.6)), 0)`,
    })
    .from(teachers)
    .leftJoin(books, eq(books.teacherId, teachers.id))
    .leftJoin(orderItems, eq(orderItems.bookId, books.id))
    .groupBy(teachers.id, teachers.name, teachers.discountRate)
    .orderBy(desc(sql`coalesce(sum(${orderItems.lineTotal}), 0)`));

  const subjectReport = await db
    .select({
      id: subjects.id,
      name: subjects.name,
      color: subjects.color,
      booksCount: sql<number>`count(distinct ${books.id})`,
      copies: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
      revenue: sql<number>`coalesce(sum(${orderItems.lineTotal}), 0)`,
    })
    .from(subjects)
    .leftJoin(books, eq(books.subjectId, subjects.id))
    .leftJoin(orderItems, eq(orderItems.bookId, books.id))
    .groupBy(subjects.id, subjects.name, subjects.color)
    .orderBy(desc(sql`coalesce(sum(${orderItems.lineTotal}), 0)`));

  const mostRequested = await db
    .select({
      id: books.id,
      title: books.title,
      pages: books.pages,
      printCount: books.printCount,
      teacherName: teachers.name,
      subjectName: subjects.name,
      parts: sql<number>`(select count(*) from ${bookParts} bp where bp.book_id = ${books.id})`,
    })
    .from(books)
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id))
    .orderBy(desc(books.printCount))
    .limit(20);

  const printing = await db
    .select({
      status: printingOperations.status,
      ops: sql<number>`count(*)`,
      sheets: sql<number>`coalesce(sum(${printingOperations.sheets}), 0)`,
      cost: sql<number>`coalesce(sum(${printingOperations.cost}), 0)`,
    })
    .from(printingOperations)
    .groupBy(printingOperations.status);

  const inventory = await db.select().from(materials).orderBy(asc(materials.name));

  const [totals] = await db
    .select({
      amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
      cost: sql<number>`coalesce(sum(${sales.materialCost}), 0)`,
      profit: sql<number>`coalesce(sum(${sales.grossProfit}), 0)`,
      discount: sql<number>`coalesce(sum(${sales.discount}), 0)`,
    })
    .from(sales);

  const [ordersCount] = await db.select({ value: sql<number>`count(*)` }).from(orders);
  const totalSales = Number(totals?.amount ?? 0);
  const totalCost = Number(totals?.cost ?? 0);
  const totalProfit = Number(totals?.profit ?? 0);
  const valuation = inventory.reduce((s, m) => s + m.stock * m.unitCost, 0);

  const dailyChart = [...daily]
    .reverse()
    .slice(-14)
    .map((d) => ({ label: d.day.slice(5), value: Number(d.amount), hint: d.day }));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="التقارير"
        title="تقارير المبيعات والتكاليف والطباعة"
        subtitle="تقارير جاهزة للطباعة والتصدير إلى Excel، مبنية على الأسعار التاريخية المحفوظة مع كل طلب."
        actions={
          <>
            <PrintButton />
            <a href="/api/reports/export?type=sales" className="btn btn-ghost">
              <Icon name="download" className="h-4 w-4" />
              تصدير المبيعات
            </a>
            <a href="/api/reports/export?type=orders" className="btn btn-ghost">
              <Icon name="download" className="h-4 w-4" />
              تصدير الطلبات
            </a>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="إجمالي المبيعات" value={currency(totalSales)} icon="sales" tone="success" />
        <StatCard label="تكلفة المواد" value={currency(totalCost)} icon="inventory" tone="accent" />
        <StatCard label="صافي الربح" value={currency(totalProfit)} hint={`الهامش ${totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0}%`} icon="reports" />
        <StatCard label="عدد الطلبات" value={num(Number(ordersCount?.value ?? 0))} icon="orders" tone="primary" />
      </div>

      <Tabs active={`/reports?tab=${tab}`} tabs={REPORTS.map((r) => ({ href: `/reports?tab=${r.key}`, label: r.label }))} />

      {tab === "daily" && (
        <div className="grid gap-3 lg:grid-cols-[1fr_1.3fr]">
          <Panel title="مبيعات آخر 14 يومًا" icon="sales">
            {dailyChart.length === 0 ? <EmptyState icon="sales" title="لا مبيعات في الفترة" /> : <Bars data={dailyChart} height={170} />}
          </Panel>
          <Panel title="تفصيل يومي (30 يومًا)" icon="reports" padded={false}>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr><th>اليوم</th><th>عمليات</th><th>الإيراد</th><th>الخصومات</th><th>التكلفة</th><th>الربح</th></tr>
                </thead>
                <tbody>
                  {daily.length === 0 && <tr><td colSpan={6} className="text-center muted py-4">لا بيانات</td></tr>}
                  {daily.map((d) => (
                    <tr key={d.day}>
                      <td className="font-semibold">{d.day}</td>
                      <td>{num(Number(d.orders))}</td>
                      <td className="font-bold">{currency(Number(d.amount))}</td>
                      <td className="muted">{currency(Number(d.discount))}</td>
                      <td className="muted">{currency(Number(d.cost))}</td>
                      <td style={{ color: "var(--success)" }} className="font-bold">{currency(Number(d.profit))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === "monthly" && (
        <Panel title="تقرير شهري" icon="reports" padded={false}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>الشهر</th><th>عمليات بيع</th><th>الإيراد</th><th>تكلفة المواد</th><th>صافي الربح</th><th>الهامش</th></tr>
              </thead>
              <tbody>
                {monthly.length === 0 && <tr><td colSpan={6} className="text-center muted py-4">لا بيانات</td></tr>}
                {monthly.map((m) => (
                  <tr key={m.month}>
                    <td className="font-semibold">{m.month}</td>
                    <td>{num(Number(m.orders))}</td>
                    <td className="font-bold">{currency(Number(m.amount))}</td>
                    <td className="muted">{currency(Number(m.cost))}</td>
                    <td className="font-bold" style={{ color: "var(--success)" }}>{currency(Number(m.profit))}</td>
                    <td>{Number(m.amount) > 0 ? `${Math.round((Number(m.profit) / Number(m.amount)) * 100)}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "teachers" && (
        <Panel title="أداء المعلمين" icon="academic" padded={false}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>المعلم</th><th>الخصم</th><th>عدد الكتب</th><th>النسخ المطلوبة</th><th>الإيراد</th><th>متوسط سعر النسخة</th></tr>
              </thead>
              <tbody>
                {teacherReport.length === 0 && <tr><td colSpan={6} className="text-center muted py-4">لا بيانات</td></tr>}
                {teacherReport.map((t) => (
                  <tr key={t.id}>
                    <td className="font-bold">{t.name}</td>
                    <td>{t.discountRate}%</td>
                    <td>{num(Number(t.booksCount))}</td>
                    <td>{num(Number(t.copies))}</td>
                    <td className="font-bold">{currency(Number(t.revenue))}</td>
                    <td className="muted">
                      {Number(t.copies) > 0 ? currency(Number(t.revenue) / Number(t.copies), 2) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "subjects" && (
        <Panel title="تقرير المواد" icon="books" padded={false}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>المادة</th><th>عدد الكتب</th><th>النسخ</th><th>الإيراد</th></tr>
              </thead>
              <tbody>
                {subjectReport.length === 0 && <tr><td colSpan={4} className="text-center muted py-4">لا بيانات</td></tr>}
                {subjectReport.map((s) => (
                  <tr key={s.id}>
                    <td className="font-bold"><span className="ml-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}</td>
                    <td>{num(Number(s.booksCount))}</td>
                    <td>{num(Number(s.copies))}</td>
                    <td className="font-bold">{currency(Number(s.revenue))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "most" && (
        <Panel title="الكتب الأكثر طلبًا" icon="star" padded={false} action={<Link href="/books" className="btn btn-ghost btn-xs">المكتبة</Link>}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>#</th><th>الكتاب</th><th>المعلم</th><th>المادة</th><th>الصفحات</th><th>الأجزاء</th><th>مرات الطلب/الطباعة</th></tr>
              </thead>
              <tbody>
                {mostRequested.length === 0 && <tr><td colSpan={7} className="text-center muted py-4">لا بيانات</td></tr>}
                {mostRequested.map((b, i) => (
                  <tr key={b.id}>
                    <td>{i + 1}</td>
                    <td className="font-bold">{b.title}</td>
                    <td className="muted">{b.teacherName ?? "—"}</td>
                    <td className="muted">{b.subjectName ?? "—"}</td>
                    <td>{num(b.pages)}</td>
                    <td>{num(Number(b.parts))}</td>
                    <td><span className="badge badge-primary">{b.printCount}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "printing" && (
        <div className="grid gap-3 md:grid-cols-2">
          <Panel title="ملخص حالات الطباعة" icon="printing" padded={false}>
            <table className="table">
              <thead><tr><th>الحالة</th><th>العمليات</th><th>الأفرخ</th><th>التكلفة</th></tr></thead>
              <tbody>
                {printing.length === 0 && <tr><td colSpan={4} className="text-center muted py-4">لا عمليات</td></tr>}
                {printing.map((p) => (
                  <tr key={p.status}>
                    <td className="font-bold">{p.status}</td>
                    <td>{num(Number(p.ops))}</td>
                    <td>{num(Number(p.sheets))}</td>
                    <td>{currency(Number(p.cost))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel title="تصدير" icon="download">
            <p className="mb-2 text-[0.76rem] muted">يتم تصدير التقارير بصيغة CSV متوافقة مع Excel مع ترميز UTF-8 يدعم العربية.</p>
            <div className="flex flex-wrap gap-2">
              <a href="/api/reports/export?type=printing" className="btn btn-primary btn-xs">تصدير عمليات الطباعة</a>
              <a href="/api/reports/export?type=inventory" className="btn btn-ghost btn-xs">تصدير المخزون</a>
              <a href="/api/reports/export?type=orders" className="btn btn-ghost btn-xs">تصدير الطلبات</a>
            </div>
          </Panel>
        </div>
      )}

      {tab === "inventory" && (
        <Panel title="تقرير المخزون والتقييم" icon="inventory" padded={false}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>المادة</th><th>الرصيد</th><th>الوحدة</th><th>تكلفة الوحدة</th><th>القيمة</th><th>حد التنبيه</th><th>الحالة</th></tr></thead>
              <tbody>
                {inventory.length === 0 && <tr><td colSpan={7} className="text-center muted py-4">لا مواد</td></tr>}
                {inventory.map((m) => (
                  <tr key={m.id}>
                    <td className="font-bold">{m.name}</td>
                    <td>{num(m.stock)}</td>
                    <td className="muted">{m.unit}</td>
                    <td>{currency(m.unitCost, 2)}</td>
                    <td className="font-semibold">{currency(m.stock * m.unitCost)}</td>
                    <td className="muted">{num(m.lowStockThreshold)}</td>
                    <td>{m.stock <= m.lowStockThreshold ? <span className="badge badge-danger">منخفض</span> : <span className="badge badge-success">جيد</span>}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={4} className="font-extrabold">قيمة المخزون الإجمالية</td><td className="font-extrabold" colSpan={3}>{currency(valuation)}</td></tr></tfoot>
            </table>
          </div>
        </Panel>
      )}

      {tab === "profit" && (
        <div className="grid gap-3 md:grid-cols-2">
          <Panel title="الأرباح والتكاليف (إجمالي)" icon="sales">
            <div className="space-y-2 text-[0.8rem]">
              <Line label="إجمالي الإيرادات" value={currency(totalSales)} />
              <Line label="إجمالي الخصومات" value={currency(Number(totals?.discount ?? 0))} />
              <Line label="تكلفة المواد المباشرة" value={currency(totalCost)} />
              <Line label="قيمة المخزون الحالي" value={currency(valuation)} />
              <div className="h-px" style={{ background: "var(--line)" }} />
              <Line label="صافي الربح المسجل" value={currency(totalProfit)} bold />
              <Line label="هامش الربح" value={`${totalSales > 0 ? Math.round((totalProfit / totalSales) * 100) : 0}%`} />
              <p className="text-[0.66rem] muted">
                تُحسب التكلفة من محرك التسعير وقت البيع (ورق + تجليد + أغلفة + تدبيس) وتُحفظ مع كل عنصر طلب، لذلك لا تتأثر بتغيير الأسعار لاحقًا.
              </p>
            </div>
          </Panel>
          <Panel title="توزيع الحالات" icon="orders">
            <Bars
              data={printing.map((p) => ({ label: p.status, value: Number(p.ops), hint: `${p.sheets} فرخ` }))}
              height={150}
            />
            <p className="mt-2 text-[0.68rem] muted">آخر تحديث للتقارير: {formatDate(new Date())}</p>
          </Panel>
        </div>
      )}
    </div>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="muted">{label}</span>
      <span className={bold ? "text-[1rem] font-extrabold" : "font-semibold"} style={bold ? { color: "var(--success)" } : undefined}>{value}</span>
    </div>
  );
}
