import Link from "next/link";
import { Icon } from "@/components/Icon";
import { BookCover } from "@/components/BookCover";
import { Bars, EmptyState, Meter, PageHeader, Panel, StatCard } from "@/components/ui";
import { getDashboardData } from "@/lib/queries";
import {
  currency,
  formatDate,
  num,
  orderStatusLabels,
  orderStatusTone,
  printingStatusLabels,
  printingStatusTone,
  relativeTime,
} from "@/lib/format";

export const dynamic = "force-dynamic";

const QUICK = [
  { href: "/books/new", label: "إضافة كتاب", icon: "plus", tone: "primary" },
  { href: "/studio", label: "استيراد PDF", icon: "upload", tone: "accent" },
  { href: "/studio?tab=split", label: "تقسيم PDF", icon: "scissors", tone: "accent" },
  { href: "/orders/new", label: "طلب طالب", icon: "orders", tone: "primary" },
  { href: "/printing", label: "سلة الطباعة", icon: "printing", tone: "primary" },
  { href: "/reports", label: "تقرير اليوم", icon: "reports", tone: "accent" },
];

export default async function DashboardPage() {
  const data = await getDashboardData();
  const week = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    const found = data.weekSales.find((w) => w.day === key);
    return {
      label: new Intl.DateTimeFormat("ar-EG", { weekday: "short" }).format(d),
      value: found?.amount ?? 0,
      hint: formatDate(d),
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ALG-BOOKS · لوحة التحكم"
        title="مرحبًا بك في نظام إدارة المكتبة والطباعة"
        subtitle="نظرة شاملة على الكتب والمذكرات وطلبات الطلاب وعمليات الطباعة والمخزون والأرباح — ببيانات لحظية من قاعدة البيانات."
        actions={
          <>
            <Link href="/orders/new" className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              إنشاء طلب طالب
            </Link>
            <Link href="/books/new" className="btn btn-ghost">
              <Icon name="books" className="h-4 w-4" />
              إضافة كتاب
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="إجمالي الكتب" value={num(data.totals.books)} hint={`${num(data.totals.parts)} جزء مستقل`} icon="books" href="/books" />
        <StatCard label="مبيعات اليوم" value={currency(data.totals.todaySales)} hint={`${data.totals.todaySalesOrders} عملية بيع`} icon="sales" tone="success" href="/sales" />
        <StatCard label="طلبات اليوم" value={num(data.totals.todayOrders)} hint={`${data.totals.pending} طلب معلق`} icon="orders" tone="accent" href="/orders" />
        <StatCard label="عمليات الطباعة" value={num(data.totals.printing)} hint="سجل كامل قابل للتتبع" icon="printing" href="/printing" />
        <StatCard label="إيراد الشهر" value={currency(data.totals.monthRevenue)} hint="من بداية الشهر" icon="reports" tone="primary" href="/reports" />
        <StatCard label="تكلفة المواد" value={currency(data.totals.monthCost)} hint="ورق + تجليد + أغلفة" icon="inventory" tone="accent" href="/inventory" />
        <StatCard label="صافي الربح" value={currency(data.totals.monthProfit)} hint="إيراد − تكلفة مواد" icon="sales" tone="success" href="/reports" />
        <StatCard label="إجمالي الصفحات" value={num(data.totals.pages)} hint="مؤرشفة في المكتبة" icon="pdf" href="/studio" />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel
          title="مبيعات آخر 7 أيام"
          icon="sales"
          className="lg:col-span-2"
          action={<Link href="/reports" className="btn btn-ghost btn-xs">التقارير الكاملة</Link>}
        >
          <Bars data={week} height={150} />
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg py-1.5" style={{ background: "var(--panel-2)" }}>
              <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>مبيعات الشهر</p>
              <p className="text-[0.8rem] font-bold">{currency(data.totals.monthRevenue)}</p>
            </div>
            <div className="rounded-lg py-1.5" style={{ background: "var(--panel-2)" }}>
              <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>أرباح</p>
              <p className="text-[0.8rem] font-bold" style={{ color: "var(--success)" }}>{currency(data.totals.monthProfit)}</p>
            </div>
            <div className="rounded-lg py-1.5" style={{ background: "var(--panel-2)" }}>
              <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>هامش الربح</p>
              <p className="text-[0.8rem] font-bold">
                {data.totals.monthRevenue > 0
                  ? `${Math.round((data.totals.monthProfit / data.totals.monthRevenue) * 100)}%`
                  : "—"}
              </p>
            </div>
          </div>
        </Panel>

        <Panel title="إجراءات سريعة" icon="plus">
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((q) => (
              <Link
                key={q.href + q.label}
                href={q.href}
                className="flex flex-col items-start gap-1.5 rounded-xl border p-2.5 text-[0.72rem] font-bold transition hover:-translate-y-0.5"
                style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
              >
                <span
                  className="grid h-7 w-7 place-items-center rounded-lg"
                  style={{
                    background: q.tone === "accent" ? "color-mix(in srgb, var(--accent) 20%, transparent)" : "color-mix(in srgb, var(--primary) 16%, transparent)",
                    color: q.tone === "accent" ? "var(--accent)" : "var(--primary)",
                  }}
                >
                  <Icon name={q.icon} className="h-4 w-4" />
                </span>
                {q.label}
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel
          title="الأكثر طلبًا"
          icon="star"
          action={<Link href="/reports?tab=most" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>الكل</Link>}
        >
          {data.topBooks.length === 0 ? (
            <EmptyState icon="books" title="لا توجد بيانات بعد" description="أضف كتبًا وسجّل طلبات لعرض الكتب الأكثر طلبًا." />
          ) : (
            <ol className="space-y-2">
              {data.topBooks.map((b, i) => (
                <li key={b.id} className="flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-lg text-[0.66rem] font-extrabold" style={{ background: "var(--panel-2)" }}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/books/${b.id}`} className="block truncate text-[0.76rem] font-bold hover:underline">{b.title}</Link>
                    <p className="truncate text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>{b.subjectName ?? "—"} · {b.teacherName ?? "—"}</p>
                  </div>
                  <span className="badge badge-primary">{b.printCount} نسخة</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="المفضلة" icon="star" action={<Link href="/books?favorites=1" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>عرض</Link>}>
          {data.favoriteBooks.length === 0 ? (
            <EmptyState icon="star" title="لا مفضلة بعد" description="أضف كتبك المتكررة للمفضلة للوصول السريع." />
          ) : (
            <ul className="space-y-2">
              {data.favoriteBooks.map((b) => (
                <li key={b.id} className="flex items-center gap-2">
                  <span className="h-8 w-6 rounded cover-tone-royal" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/books/${b.id}`} className="block truncate text-[0.76rem] font-bold hover:underline">{b.title}</Link>
                    <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>آخر تحديث {relativeTime(b.updatedAt)}</p>
                  </div>
                  <Icon name="star" className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="تنبيهات المخزون" icon="inventory" action={<Link href="/inventory" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>المخزون</Link>}>
          {data.lowStock.length === 0 ? (
            <EmptyState icon="check" title="المخزون في وضع آمن" description="لا توجد مواد تحت حد التنبيه حاليًا." />
          ) : (
            <ul className="space-y-2.5">
              {data.lowStock.map((m) => (
                <li key={m.id}>
                  <div className="mb-1 flex items-center justify-between text-[0.72rem]">
                    <span className="font-bold">{m.name}</span>
                    <span style={{ color: "var(--danger)" }}>{num(m.stock)} {m.unit}</span>
                  </div>
                  <Meter value={m.stock} max={Math.max(m.lowStockThreshold * 2, 1)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel
          title="أحدث الكتب"
          icon="books"
          action={<Link href="/books" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>المكتبة</Link>}
        >
          <div className="grid grid-cols-2 gap-2">
            {data.recentBooks.length === 0 ? (
              <div className="col-span-2">
                <EmptyState icon="books" title="المكتبة فارغة" description="ابدأ بإضافة كتاب جديد أو استيراد PDF." action={<Link href="/books/new" className="btn btn-primary btn-xs mt-1">إضافة كتاب</Link>} />
              </div>
            ) : (
              data.recentBooks.map((b) => (
                <Link key={b.id} href={`/books/${b.id}`} className="block">
                  <BookCover title={b.title} tone={b.coverTone} pages={b.pages} isColor={b.isColor} isSolved={b.isSolved} size="sm" />
                  <p className="mt-1 truncate text-[0.68rem] font-bold">{b.title}</p>
                </Link>
              ))
            )}
          </div>
        </Panel>

        <Panel title="طلبات معلقة" icon="orders" action={<Link href="/orders" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>كل الطلبات</Link>}>
          {data.pendingList.length === 0 ? (
            <EmptyState icon="check" title="لا طلبات معلقة" description="كل الطلبات تم تجهيزها وتسليمها." />
          ) : (
            <ul className="divide-y" style={{ borderColor: "var(--line)" }}>
              {data.pendingList.map((o) => (
                <li key={o.id} className="flex items-center gap-2 py-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.74rem] font-bold">{o.studentName || "عميل نقدي"}</p>
                    <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>{o.orderNumber} · {relativeTime(o.createdAt)}</p>
                  </div>
                  <span className={`badge ${orderStatusTone[o.status]}`}>{orderStatusLabels[o.status]}</span>
                  <span className="text-[0.7rem] font-bold">{currency(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="آخر عمليات الطباعة" icon="printing" action={<Link href="/printing" className="text-[0.68rem] font-bold" style={{ color: "var(--primary)" }}>السجل</Link>}>
          {data.recentPrinting.length === 0 ? (
            <EmptyState icon="printing" title="لا عمليات طباعة" description="أضف كتابًا ثم حضّر عملية طباعة لمتابعة الحالة." />
          ) : (
            <ul className="space-y-1.5">
              {data.recentPrinting.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-[0.72rem]">
                  <span className="grid h-6 w-6 place-items-center rounded-lg" style={{ background: "var(--panel-2)" }}>
                    <Icon name="printing" className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{p.bookTitle}{p.partName ? ` — ${p.partName}` : ""}</p>
                    <p className="text-[0.6rem]" style={{ color: "var(--ink-soft)" }}>{p.sheets} فرخ · {p.copies} نسخة</p>
                  </div>
                  <span className={`badge ${printingStatusTone[p.status]}`}>{printingStatusLabels[p.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="سجل النشاط الأخير" icon="info" padded={false}>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>الحدث</th>
                <th>الكيان</th>
                <th>التفاصيل</th>
                <th>الوقت</th>
              </tr>
            </thead>
            <tbody>
              {data.activity.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center muted">لا يوجد نشاط مسجل بعد — ابدأ بإضافة كتاب أو طلب.</td>
                </tr>
              )}
              {data.activity.map((a) => (
                <tr key={a.id}>
                  <td className="font-semibold">{a.action}</td>
                  <td className="muted">{a.entity}</td>
                  <td className="muted max-w-[380px] truncate">{a.details}</td>
                  <td className="muted whitespace-nowrap">{relativeTime(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
