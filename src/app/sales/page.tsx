import Link from "next/link";
import { Icon } from "@/components/Icon";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/ui";
import { getSales } from "@/lib/queries";
import { currency, formatDateTime, num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  const sales = await getSales(200);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const todaySales = sales.filter((s) => new Date(s.createdAt) >= today);
  const monthSales = sales.filter((s) => new Date(s.createdAt) >= monthStart);
  const sum = (rows: typeof sales, key: "amount" | "grossProfit" | "materialCost" | "discount") =>
    rows.reduce((acc, r) => acc + Number(r[key] ?? 0), 0);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="المبيعات"
        title="سجل المبيعات والأرباح"
        subtitle="كل عملية بيع مرتبطة برقم طلب وتحتفظ بتكلفة المواد والأسعار التاريخية وقت البيع."
        actions={
          <>
            <a href="/api/reports/export?type=sales" className="btn btn-ghost">
              <Icon name="download" className="h-4 w-4" />
              تصدير Excel (CSV)
            </a>
            <Link href="/orders/new" className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              بيع جديد
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="مبيعات اليوم" value={currency(sum(todaySales, "amount"))} hint={`${todaySales.length} عملية`} icon="sales" tone="success" />
        <StatCard label="مبيعات الشهر" value={currency(sum(monthSales, "amount"))} hint={`${monthSales.length} عملية`} icon="reports" />
        <StatCard label="تكلفة المواد" value={currency(sum(monthSales, "materialCost"))} hint="خلال الشهر" icon="inventory" tone="accent" />
        <StatCard label="صافي الربح" value={currency(sum(monthSales, "grossProfit"))} hint="خلال الشهر" icon="check" tone="success" />
      </div>

      <Panel title="آخر عمليات البيع" icon="sales" padded={false} action={<span className="badge">{num(sales.length)} عملية</span>}>
        {sales.length === 0 ? (
          <div className="p-4">
            <EmptyState icon="sales" title="لا مبيعات مسجلة" description="أكّد طلبًا من صفحة الطلبات ليظهر هنا مع حساب الربح." action={<Link href="/orders/new" className="btn btn-primary btn-xs mt-2">إنشاء طلب</Link>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>الطالب</th>
                  <th>الإجمالي</th>
                  <th>الخصم</th>
                  <th>تكلفة المواد</th>
                  <th>صافي الربح</th>
                  <th>الدفع</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold" dir="ltr">{s.orderNumber}</td>
                    <td>{s.studentName || "عميل نقدي"}</td>
                    <td className="font-bold">{currency(s.amount)}</td>
                    <td className="muted">{currency(s.discount)}</td>
                    <td className="muted">{currency(s.materialCost)}</td>
                    <td className="font-bold" style={{ color: "var(--success)" }}>{currency(s.grossProfit)}</td>
                    <td>
                      <span className={`badge ${s.paymentStatus === "paid" ? "badge-success" : "badge-accent"}`}>
                        {s.paymentStatus === "paid" ? "مدفوع" : "معلق"}
                      </span>
                    </td>
                    <td className="muted whitespace-nowrap">{formatDateTime(s.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="font-extrabold">الإجمالي</td>
                  <td className="font-extrabold">{currency(sales.reduce((a, s) => a + s.amount, 0))}</td>
                  <td colSpan={2} />
                  <td className="font-extrabold" style={{ color: "var(--success)" }}>
                    {currency(sales.reduce((a, s) => a + s.grossProfit, 0))}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
