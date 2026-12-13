import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ActionForm } from "@/components/Interactive";
import { EmptyState, Meter, PageHeader, Panel, StatCard } from "@/components/ui";
import { getInventory } from "@/lib/queries";
import { addMaterial, stockMove } from "@/app/actions";
import { currency, formatDateTime, num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const { items, trx } = await getInventory();
  const valuation = items.reduce((s, m) => s + m.stock * m.unitCost, 0);
  const low = items.filter((m) => m.stock <= m.lowStockThreshold);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="المخزون"
        title="مواد الطباعة والتجليد"
        subtitle="رصيد افتتاحي، مشتريات، استهلاك، وتسويات — لا يُخصم المخزون إلا عند تأكيد البيع أو عملية الطباعة."
        actions={
          <a href="/api/reports/export?type=inventory" className="btn btn-ghost">
            <Icon name="download" className="h-4 w-4" />
            تصدير المخزون
          </a>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="أصناف المخزون" value={num(items.length)} icon="inventory" />
        <StatCard label="قيمة المخزون" value={currency(valuation)} icon="sales" tone="success" />
        <StatCard label="تحت حد التنبيه" value={num(low.length)} icon="info" tone="danger" />
        <StatCard label="حركات مسجلة" value={num(trx.length)} icon="reports" tone="accent" />
      </div>

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <Panel title="أرصدة المواد" icon="inventory" padded={false}>
          {items.length === 0 ? (
            <div className="p-4">
              <EmptyState icon="inventory" title="لا مواد مسجلة" description="أضف الورق والأغلفة والتجليد من النموذج المجاور لبدء حساب التكاليف." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>المادة</th>
                    <th>الرصيد</th>
                    <th>الوحدة</th>
                    <th>تكلفة الوحدة</th>
                    <th>القيمة</th>
                    <th>حد التنبيه</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((m) => (
                    <tr key={m.id}>
                      <td className="font-bold">{m.name}</td>
                      <td>{num(m.stock)}</td>
                      <td className="muted">{m.unit}</td>
                      <td>{currency(m.unitCost, 2)}</td>
                      <td className="font-semibold">{currency(m.stock * m.unitCost)}</td>
                      <td className="muted">{num(m.lowStockThreshold)}</td>
                      <td className="w-32">
                        {m.stock <= m.lowStockThreshold ? (
                          <span className="badge badge-danger">منخفض</span>
                        ) : (
                          <Meter value={m.stock} max={Math.max(m.lowStockThreshold * 3, 1)} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-3">
          <Panel title="إضافة مادة" icon="plus">
            <ActionForm action={addMaterial} submitLabel="إضافة للمخزون" resetOnSuccess>
              <div className="space-y-2">
                <div>
                  <label className="label">اسم المادة *</label>
                  <input name="name" required className="input" placeholder="مثال: ورق A4 80 جرام" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">الرصيد الافتتاحي</label>
                    <input name="stock" type="number" step="0.5" min={0} defaultValue={0} className="input" />
                  </div>
                  <div>
                    <label className="label">الوحدة</label>
                    <input name="unit" className="input" defaultValue="ورقة" />
                  </div>
                  <div>
                    <label className="label">تكلفة الوحدة</label>
                    <input name="unitCost" type="number" step="0.01" min={0} defaultValue={0} className="input" />
                  </div>
                  <div>
                    <label className="label">حد التنبيه</label>
                    <input name="lowStockThreshold" type="number" min={0} defaultValue={100} className="input" />
                  </div>
                </div>
              </div>
            </ActionForm>
          </Panel>

          <Panel title="تسجيل حركة" icon="inventory">
            <ActionForm action={stockMove} submitLabel="تسجيل الحركة" resetOnSuccess>
              <div className="space-y-2">
                <div>
                  <label className="label">المادة</label>
                  <select name="materialId" required className="select">
                    <option value="">— اختر —</option>
                    {items.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({num(m.stock)} {m.unit})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">النوع</label>
                    <select name="type" className="select">
                      <option value="purchase">شراء</option>
                      <option value="consumption">استهلاك</option>
                      <option value="adjustment">تسوية</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">الكمية</label>
                    <input name="quantity" type="number" step="0.5" min={0} required className="input" />
                  </div>
                  <div>
                    <label className="label">تكلفة الوحدة</label>
                    <input name="unitCost" type="number" step="0.01" min={0} className="input" placeholder="اختياري" />
                  </div>
                  <div>
                    <label className="label">ملاحظة</label>
                    <input name="note" className="input" placeholder="مرجع العملية" />
                  </div>
                </div>
              </div>
            </ActionForm>
          </Panel>
        </div>
      </div>

      <Panel title="آخر حركات المخزون" icon="reports" padded={false} action={<Link href="/reports" className="btn btn-ghost btn-xs">تقارير المخزون</Link>}>
        {trx.length === 0 ? (
          <p className="p-4 text-[0.78rem] muted">لا حركات مسجلة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>النوع</th>
                  <th>الكمية</th>
                  <th>تكلفة الوحدة</th>
                  <th>ملاحظة</th>
                  <th>التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {trx.map(({ trx: t, materialName }) => (
                  <tr key={t.id}>
                    <td className="font-semibold">{materialName ?? "—"}</td>
                    <td>
                      <span className={`badge ${t.quantity >= 0 ? "badge-success" : "badge-danger"}`}>
                        {t.type === "purchase" ? "شراء" : t.type === "consumption" ? "استهلاك" : t.type === "initial" ? "رصيد افتتاحي" : "تسوية"}
                      </span>
                    </td>
                    <td className="font-bold">{num(t.quantity)}</td>
                    <td>{currency(t.unitCost, 2)}</td>
                    <td className="muted">{t.note ?? "—"}</td>
                    <td className="muted whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
