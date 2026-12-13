import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ActionButton } from "@/components/Interactive";
import { EmptyState, PageHeader, Panel, StatCard, Tabs } from "@/components/ui";
import { getOrdersWithItems } from "@/lib/queries";
import { confirmOrder, setOrderStatus } from "@/app/actions";
import { currency, formatDateTime, num, orderStatusLabels, orderStatusTone } from "@/lib/format";
import { bindingLabels, colorModeLabels } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "all" } = await searchParams;
  const orders = await getOrdersWithItems(80);
  const filtered = status === "all" ? orders : orders.filter((o) => o.status === status);

  const totalValue = filtered.reduce((s, o) => s + o.total, 0);
  const confirmed = orders.filter((o) => ["completed", "delivered"].includes(o.status));
  const pending = orders.filter((o) => ["new", "preparing", "ready", "printing"].includes(o.status));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="الطلبات"
        title="طلبات الطلاب وسجل البيع"
        subtitle="متابعة دورة حياة الطلب من الإنشاء حتى التسليم، مع تأكيد البيع وخصم المخزون عند الإتمام فقط."
        actions={
          <Link href="/orders/new" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            طلب جديد
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="إجمالي الطلبات" value={num(orders.length)} icon="orders" />
        <StatCard label="قيد التنفيذ" value={num(pending.length)} icon="printing" tone="accent" />
        <StatCard label="مكتملة / مسلّمة" value={num(confirmed.length)} icon="check" tone="success" />
        <StatCard label="قيمة المعروض" value={currency(totalValue)} icon="sales" tone="primary" />
      </div>

      <Tabs
        active={`/orders?status=${status}`}
        tabs={[
          { href: "/orders?status=all", label: "الكل", count: orders.length },
          { href: "/orders?status=new", label: "جديد", count: orders.filter((o) => o.status === "new").length },
          { href: "/orders?status=preparing", label: "تحت التجهيز" },
          { href: "/orders?status=ready", label: "جاهز للطباعة" },
          { href: "/orders?status=completed", label: "مكتمل" },
          { href: "/orders?status=cancelled", label: "ملغي" },
        ]}
      />

      <Panel title="قائمة الطلبات" icon="orders" padded={false}>
        {filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon="orders"
              title="لا طلبات في هذا التصنيف"
              description="أنشئ طلبًا جديدًا من سلة الطلاب وأضف الكتب أو الأجزاء المطلوبة."
              action={<Link href="/orders/new" className="btn btn-primary btn-xs mt-2">إنشاء طلب</Link>}
            />
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--line)" }}>
            {filtered.map((order) => (
              <div key={order.id} className="p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: "var(--panel-2)", color: "var(--primary)" }}>
                    <Icon name="orders" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.82rem] font-extrabold">{order.studentName || "عميل نقدي"}</p>
                    <p className="text-[0.64rem]" style={{ color: "var(--ink-soft)" }}>
                      {order.orderNumber} · {formatDateTime(order.createdAt)} · {order.itemsCount} عنصر
                    </p>
                  </div>
                  <span className={`badge ${orderStatusTone[order.status]}`}>{orderStatusLabels[order.status]}</span>
                  <div className="mr-auto text-right">
                    <p className="text-[0.9rem] font-extrabold">{currency(order.total)}</p>
                    <p className="text-[0.6rem]" style={{ color: "var(--ink-soft)" }}>
                      خصم {currency(order.discount)} · ربح {currency(order.grossProfit)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {order.status === "new" && (
                      <>
                        <ActionButton action={setOrderStatus.bind(null, order.id, "preparing")} label="بدء التجهيز" icon="printing" />
                        <ActionButton action={confirmOrder.bind(null, order.id)} label="تأكيد البيع" icon="check" variant="primary" />
                      </>
                    )}
                    {order.status === "preparing" && (
                      <ActionButton action={setOrderStatus.bind(null, order.id, "ready")} label="جاهز للطباعة" icon="check" />
                    )}
                    {order.status === "ready" && (
                      <ActionButton action={setOrderStatus.bind(null, order.id, "printing")} label="بدء الطباعة" icon="printing" />
                    )}
                    {order.status === "printing" && (
                      <ActionButton action={setOrderStatus.bind(null, order.id, "completed")} label="اكتمال التنفيذ" icon="check" variant="primary" />
                    )}
                    {order.status === "completed" && (
                      <ActionButton action={setOrderStatus.bind(null, order.id, "delivered")} label="تم التسليم" icon="check" variant="primary" />
                    )}
                    {!["cancelled", "delivered"].includes(order.status) && (
                      <ActionButton
                        action={setOrderStatus.bind(null, order.id, "cancelled")}
                        label="إلغاء"
                        variant="danger"
                        confirmText="إلغاء الطلب؟ لن يتم خصم مخزون إضافي."
                      />
                    )}
                  </div>
                </div>

                {order.items.length > 0 && (
                  <div className="mt-2 overflow-x-auto rounded-lg border" style={{ borderColor: "var(--line)" }}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>الكتاب</th>
                          <th>الجزء</th>
                          <th>كمية</th>
                          <th>أفرخ/نسخة</th>
                          <th>النمط</th>
                          <th>تجليد</th>
                          <th>سعر الوحدة</th>
                          <th>الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.items.map((item) => (
                          <tr key={item.id}>
                            <td className="font-semibold">{item.bookTitle}</td>
                            <td className="muted">{item.partName ?? "كامل"}</td>
                            <td>{item.quantity}</td>
                            <td>{item.sheets}</td>
                            <td className="muted">{colorModeLabels[item.colorMode as "bw" | "color"]} · {item.sides === "duplex" ? "وجهين" : "وجه واحد"}</td>
                            <td className="muted">{bindingLabels[item.bindingType as "small" | "medium" | "large"]}</td>
                            <td>{currency(item.unitPrice, 2)}</td>
                            <td className="font-bold">{currency(item.lineTotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {order.notes && <p className="mt-1.5 text-[0.68rem]" style={{ color: "var(--ink-soft)" }}>ملاحظات: {order.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
