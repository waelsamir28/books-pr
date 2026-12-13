import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ActionButton, ActionForm } from "@/components/Interactive";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/ui";
import { getAcademicData } from "@/lib/queries";
import { addAcademicEntity, deleteAcademicEntity } from "@/app/actions";
import { currency, num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AcademicPage() {
  const academic = await getAcademicData();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="البيانات الأكاديمية"
        title="المراحل والصفوف والمواد والمعلمون"
        subtitle="البنية الهرمية التي يعتمد عليها تصنيف المكتبة: المرحلة → الصف → المادة → المعلم → الكتاب."
        actions={
          <Link href="/books/new" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            كتاب جديد
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <StatCard label="المراحل" value={num(academic.stages.length)} icon="academic" />
        <StatCard label="الصفوف" value={num(academic.grades.length)} icon="books" tone="accent" />
        <StatCard label="المواد" value={num(academic.subjects.length)} icon="pdf" tone="primary" />
        <StatCard label="المعلمون" value={num(academic.teachers.length)} icon="academic" tone="success" />
        <StatCard label="الأعوام الدراسية" value={num(academic.years.length)} icon="reports" />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="المراحل التعليمية" icon="academic">
          <ActionForm action={addAcademicEntity} submitLabel="إضافة مرحلة" resetOnSuccess>
            <input type="hidden" name="kind" value="stage" />
            <label className="label">اسم المرحلة</label>
            <input name="name" required className="input" placeholder="مثال: المرحلة الإعدادية" />
          </ActionForm>
          <ul className="mt-3 space-y-1">
            {academic.stages.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.74rem]" style={{ borderColor: "var(--line)" }}>
                <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                <span className="badge">{academic.grades.filter((g) => g.stageId === s.id).length} صف</span>
                <ActionButton action={deleteAcademicEntity.bind(null, "stage", s.id)} label="حذف" variant="danger" confirmText="حذف المرحلة؟" />
              </li>
            ))}
            {academic.stages.length === 0 && <p className="text-[0.72rem] muted">لا مراحل بعد.</p>}
          </ul>
        </Panel>

        <Panel title="الصفوف الدراسية" icon="books">
          <ActionForm action={addAcademicEntity} submitLabel="إضافة صف" resetOnSuccess>
            <input type="hidden" name="kind" value="grade" />
            <div className="space-y-2">
              <div>
                <label className="label">اسم الصف</label>
                <input name="name" required className="input" placeholder="مثال: الصف الثاني الإعدادي" />
              </div>
              <div>
                <label className="label">المرحلة</label>
                <select name="stageId" className="select" required>
                  <option value="">— اختر —</option>
                  {academic.stages.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </ActionForm>
          <ul className="mt-3 space-y-1">
            {academic.grades.map((g) => (
              <li key={g.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.74rem]" style={{ borderColor: "var(--line)" }}>
                <span className="min-w-0 flex-1 truncate font-semibold">{g.name}</span>
                <span className="badge">{academic.stages.find((s) => s.id === g.stageId)?.name ?? "—"}</span>
                <ActionButton action={deleteAcademicEntity.bind(null, "grade", g.id)} label="حذف" variant="danger" confirmText="حذف الصف؟" />
              </li>
            ))}
            {academic.grades.length === 0 && <p className="text-[0.72rem] muted">لا صفوف بعد.</p>}
          </ul>
        </Panel>

        <Panel title="المواد" icon="pdf">
          <ActionForm action={addAcademicEntity} submitLabel="إضافة مادة" resetOnSuccess>
            <input type="hidden" name="kind" value="subject" />
            <div className="grid grid-cols-[1fr_52px] gap-2">
              <div>
                <label className="label">اسم المادة</label>
                <input name="name" required className="input" placeholder="مثال: اللغة العربية" />
              </div>
              <div>
                <label className="label">اللون</label>
                <input name="color" type="color" defaultValue="#2563EB" className="input h-[38px] p-1" />
              </div>
            </div>
          </ActionForm>
          <ul className="mt-3 space-y-1">
            {academic.subjects.map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.74rem]" style={{ borderColor: "var(--line)" }}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                <ActionButton action={deleteAcademicEntity.bind(null, "subject", s.id)} label="حذف" variant="danger" confirmText="حذف المادة؟" />
              </li>
            ))}
            {academic.subjects.length === 0 && <p className="text-[0.72rem] muted">لا مواد بعد.</p>}
          </ul>
        </Panel>
      </div>

      <Panel title="المعلمون وأداؤهم" icon="academic" action={<span className="badge">{academic.teachers.length} معلم</span>}>
        <div className="mb-3">
          <ActionForm action={addAcademicEntity} submitLabel="إضافة معلم" resetOnSuccess>
            <input type="hidden" name="kind" value="teacher" />
            <div className="grid gap-2 sm:grid-cols-4">
              <div>
                <label className="label">اسم المعلم *</label>
                <input name="name" required className="input" placeholder="اسم المعلم" />
              </div>
              <div>
                <label className="label">الهاتف</label>
                <input name="phone" className="input" placeholder="01xxxxxxxxx" />
              </div>
              <div>
                <label className="label">خصم المعلم %</label>
                <input name="discountRate" type="number" min={0} max={100} step="0.5" defaultValue={0} className="input" />
              </div>
              <div>
                <label className="label">ملاحظات</label>
                <input name="notes" className="input" placeholder="ملاحظات تعاقدية" />
              </div>
            </div>
          </ActionForm>
        </div>

        {academic.teachers.length === 0 ? (
          <EmptyState icon="academic" title="لا معلمون بعد" description="أضف معلمًا من النموذج أعلاه ليظهر في اختيارات الكتب." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {academic.teachers.map((t) => (
              <div key={t.id} className="card p-2.5">
                <div className="flex items-start gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-[0.72rem] font-bold text-white">
                    {t.name.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.82rem] font-extrabold">{t.name}</p>
                    <p className="truncate text-[0.64rem]" style={{ color: "var(--ink-soft)" }} dir="ltr">{t.phone || "بدون هاتف"}</p>
                  </div>
                  {t.discountRate > 0 && <span className="badge badge-accent">خصم {t.discountRate}%</span>}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>
                  <div><p className="font-bold text-[0.76rem]" style={{ color: "var(--ink)" }}>{t.bookCount}</p>كتاب</div>
                  <div><p className="font-bold text-[0.76rem]" style={{ color: "var(--ink)" }}>{num(t.copies)}</p>نسخة</div>
                  <div><p className="font-bold text-[0.76rem]" style={{ color: "var(--success)" }}>{currency(t.revenue)}</p>إيراد</div>
                </div>
                <div className="mt-1.5 flex justify-end">
                  <ActionButton action={deleteAcademicEntity.bind(null, "teacher", t.id)} label="حذف" variant="danger" confirmText="حذف المعلم؟ ستبقى الكتب بدون معلم." />
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <div className="grid gap-3 md:grid-cols-2">
        <Panel title="الأعوام الدراسية" icon="reports">
          <ActionForm action={addAcademicEntity} submitLabel="إضافة عام" resetOnSuccess>
            <input type="hidden" name="kind" value="year" />
            <label className="label">اسم العام</label>
            <input name="name" required className="input" placeholder="2026/2027" />
          </ActionForm>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {academic.years.map((y) => (
              <li key={y.id} className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[0.74rem]" style={{ borderColor: "var(--line)" }}>
                <span className="font-semibold">{y.name}</span>
                <ActionButton action={deleteAcademicEntity.bind(null, "year", y.id)} label="×" variant="danger" />
              </li>
            ))}
            {academic.years.length === 0 && <p className="text-[0.72rem] muted">لا أعوام مسجلة.</p>}
          </ul>
        </Panel>
        <Panel title="ملخص سريع" icon="info">
          <ul className="space-y-1.5 text-[0.76rem]">
            <li className="flex items-center justify-between"><span className="muted">إجمالي الكتب المرتبطة</span><span className="font-bold">{num(academic.teachers.reduce((s, t) => s + t.bookCount, 0))}</span></li>
            <li className="flex items-center justify-between"><span className="muted">إجمالي النسخ المطلوبة</span><span className="font-bold">{num(academic.teachers.reduce((s, t) => s + t.copies, 0))}</span></li>
            <li className="flex items-center justify-between"><span className="muted">إجمالي إيراد المعلمين</span><span className="font-bold" style={{ color: "var(--success)" }}>{currency(academic.teachers.reduce((s, t) => s + t.revenue, 0))}</span></li>
          </ul>
          <div className="mt-3 rounded-lg p-2 text-[0.68rem]" style={{ background: "var(--panel-2)", color: "var(--ink-soft)" }}>
            خصم المعلم يُطبق تلقائيًا على سعر بيع كتبه عند إضافته لسلة الطالب، ويمكن تجاوزه بخصم إضافي.
          </div>
        </Panel>
      </div>
    </div>
  );
}
