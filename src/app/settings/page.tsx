import { desc } from "drizzle-orm";
import { db } from "@/db";
import { backupHistory, watchFolders } from "@/db/schema";
import { Icon } from "@/components/Icon";
import { ActionButton, ActionForm } from "@/components/Interactive";
import { PageHeader, Panel } from "@/components/ui";
import { getAppSettings, getPricingConfig } from "@/lib/queries";
import { addWatchFolder, createBackup, savePricing, saveSettings } from "@/app/actions";
import { currency, formatDateTime } from "@/lib/format";
import { roundingLabels } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, pricing, backups, folders] = await Promise.all([
    getAppSettings(),
    getPricingConfig(),
    db.select().from(backupHistory).orderBy(desc(backupHistory.createdAt)).limit(10),
    db.select().from(watchFolders).orderBy(desc(watchFolders.createdAt)).limit(20),
  ]);

  const priceFields: { name: keyof typeof pricing; label: string; step?: string }[] = [
    { name: "bwSingle", label: "أبيض/أسود وجه واحد", step: "0.05" },
    { name: "bwDuplex", label: "أبيض/أسود وجهين", step: "0.05" },
    { name: "colorSingle", label: "ملون وجه واحد", step: "0.5" },
    { name: "colorDuplex", label: "ملون وجهين", step: "0.5" },
    { name: "bindingSmall", label: "تجليد صغير", step: "0.5" },
    { name: "bindingMedium", label: "تجليد متوسط", step: "0.5" },
    { name: "bindingLarge", label: "تجليد كبير", step: "0.5" },
    { name: "plasticCover", label: "غلاف بلاستيك", step: "0.5" },
    { name: "cardboardCover", label: "غلاف كرتون", step: "0.5" },
    { name: "stapling", label: "تدبيس", step: "0.5" },
    { name: "finishing", label: "خدمات تشطيب إضافية", step: "0.5" },
    { name: "profitMargin", label: "هامش الربح %", step: "1" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="الإعدادات"
        title="إعدادات المكتبة والتسعير والطباعة والنسخ الاحتياطي"
        subtitle="كل القيم قابلة للتحرير وتُطبق فورًا على الطلبات الجديدة، مع الحفاظ على الأسعار التاريخية للطلبات القديمة."
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="الإعدادات العامة" icon="settings">
          <ActionForm action={saveSettings} submitLabel="حفظ الإعدادات" resetOnSuccess={false}>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="label">اسم المكتبة</label>
                <input name="libraryName" className="input" defaultValue={settings?.libraryName ?? "مكتبة الجمال التعليمية"} />
              </div>
              <div>
                <label className="label">هاتف المكتبة</label>
                <input name="phone" className="input" defaultValue={settings?.phone ?? "01222355769"} />
              </div>
              <div>
                <label className="label">المطور / المسؤول</label>
                <input name="developer" className="input" defaultValue={settings?.developer ?? "م/ وائل الجمال"} />
              </div>
              <div>
                <label className="label">العام الدراسي الافتراضي</label>
                <input name="defaultYear" className="input" defaultValue={settings?.defaultYear ?? "2025/2026"} />
              </div>
              <div>
                <label className="label">المظهر الافتراضي</label>
                <select name="theme" className="select" defaultValue={settings?.theme ?? "dark"}>
                  <option value="dark">داكن</option>
                  <option value="light">فاتح</option>
                </select>
              </div>
              <div>
                <label className="label">النسخ التلقائي كل (ساعة)</label>
                <input name="autoBackupHours" type="number" min={1} max={168} className="input" defaultValue={settings?.autoBackupHours ?? 24} />
              </div>
              <label className="flex items-center gap-2 text-[0.74rem] font-semibold">
                <input type="checkbox" name="autoBackup" defaultChecked={settings?.autoBackup ?? true} />
                تفعيل النسخ الاحتياطي التلقائي
              </label>
            </div>
            <input type="hidden" name="foxitPath" value={settings?.foxitPath ?? ""} />
            <input type="hidden" name="defaultPrinter" value={settings?.defaultPrinter ?? ""} />
            <input type="hidden" name="defaultDuplex" value={settings?.defaultDuplex ?? "duplex"} />
          </ActionForm>
        </Panel>

        <Panel title="إعدادات الطباعة و Foxit" icon="printing">
          <ActionForm action={saveSettings} submitLabel="حفظ إعدادات الطباعة" resetOnSuccess={false}>
            <div className="grid gap-2">
              <div>
                <label className="label">مسار Foxit PDF Reader / Editor</label>
                <input name="foxitPath" dir="ltr" className="input" defaultValue={settings?.foxitPath ?? "C:\\Program Files\\Foxit Software\\Foxit PDF Reader\\FoxitPDFReader.exe"} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">الطابعة الافتراضية</label>
                  <input name="defaultPrinter" className="input" defaultValue={settings?.defaultPrinter ?? "Default Printer"} />
                </div>
                <div>
                  <label className="label">وضع الوجه الافتراضي</label>
                  <select name="defaultDuplex" className="select" defaultValue={settings?.defaultDuplex ?? "duplex"}>
                    <option value="duplex">وجهين (دوبلكس)</option>
                    <option value="single">وجه واحد</option>
                  </select>
                </div>
              </div>
              <div className="rounded-lg p-2 text-[0.68rem]" style={{ background: "var(--panel-2)", color: "var(--ink-soft)" }}>
                في نسخة الويب يفتح زر «فتح PDF» الملف في عارض PDF بالمتصفح أو Foxit حسب تسجيل النظام. تسجيل حالة «مكتمل» لا يحدث تلقائيًا عند الفتح — يتطلب تأكيدًا صريحًا من شاشة الطباعة.
              </div>
            </div>
            <input type="hidden" name="libraryName" value={settings?.libraryName ?? ""} />
            <input type="hidden" name="phone" value={settings?.phone ?? ""} />
            <input type="hidden" name="developer" value={settings?.developer ?? ""} />
            <input type="hidden" name="defaultYear" value={settings?.defaultYear ?? ""} />
            <input type="hidden" name="theme" value={settings?.theme ?? "dark"} />
            <input type="hidden" name="autoBackupHours" value={settings?.autoBackupHours ?? 24} />
            <input type="hidden" name="autoBackup" value={settings?.autoBackup ? "on" : ""} />
          </ActionForm>
        </Panel>
      </div>

      <Panel title="محرك التسعير" icon="sales">
        <ActionForm action={savePricing} submitLabel="حفظ إعدادات التسعير" resetOnSuccess={false}>
          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {priceFields.map((f) => (
              <div key={String(f.name)}>
                <label className="label">{f.label}</label>
                <input
                  name={String(f.name)}
                  type="number"
                  step={f.step ?? "0.5"}
                  min={0}
                  className="input"
                  defaultValue={Number(pricing[f.name])}
                />
              </div>
            ))}
            <div>
              <label className="label">حد التجليد الصغير (فرخ)</label>
              <input name="smallMaxSheets" type="number" min={1} className="input" defaultValue={pricing.smallMaxSheets} />
            </div>
            <div>
              <label className="label">حد التجليد المتوسط (فرخ)</label>
              <input name="mediumMaxSheets" type="number" min={1} className="input" defaultValue={pricing.mediumMaxSheets} />
            </div>
            <div>
              <label className="label">حد خصم الكمية (نسخة)</label>
              <input name="bulkThreshold" type="number" min={1} className="input" defaultValue={pricing.bulkThreshold} />
            </div>
            <div>
              <label className="label">خصم الكمية %</label>
              <input name="bulkDiscountRate" type="number" min={0} max={100} step="0.5" className="input" defaultValue={pricing.bulkDiscountRate} />
            </div>
            <div>
              <label className="label">خصم المعلم الافتراضي %</label>
              <input name="teacherDiscountRate" type="number" min={0} max={100} step="0.5" className="input" defaultValue={pricing.teacherDiscountRate} />
            </div>
            <div>
              <label className="label">طريقة التقريب</label>
              <select name="roundingMode" className="select" defaultValue={pricing.roundingMode}>
                {Object.entries(roundingLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">خطوة التقريب</label>
              <input name="roundingStep" type="number" min={0.5} step="0.5" className="input" defaultValue={pricing.roundingStep} />
            </div>
          </div>
          <p className="mt-2 text-[0.68rem]" style={{ color: "var(--ink-soft)" }}>
            مثال: تكلفة الطباعة الحالية أبيض/أسود وجهين {currency(pricing.bwDuplex, 2)} للفرخ، والتجليد المتوسط {currency(pricing.bindingMedium, 2)}.
          </p>
        </ActionForm>
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="النسخ الاحتياطي" icon="download">
          <div className="flex flex-wrap gap-2">
            <ActionButton action={createBackup.bind(null, "نسخة يدوية من لوحة الإعدادات")} label="إنشاء نسخة احتياطية" icon="download" variant="primary" />
            <a href="/api/backup" className="btn btn-ghost">
              <Icon name="download" className="h-4 w-4" />
              تنزيل نسخة JSON كاملة
            </a>
          </div>
          <p className="mt-2 text-[0.7rem]" style={{ color: "var(--ink-soft)" }}>
            النسخة الكاملة تشمل منطق البيانات؛ ملفات PDF المحفوظة تُنسخ من مخزن التطبيق. النسخ يُسجل في السجل أدناه للتحقق.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>الملف</th><th>النوع</th><th>الحجم</th><th>الحالة</th><th>التاريخ</th></tr>
              </thead>
              <tbody>
                {backups.length === 0 && <tr><td colSpan={5} className="muted text-center">لا نسخ مسجلة بعد.</td></tr>}
                {backups.map((b) => (
                  <tr key={b.id}>
                    <td className="max-w-[180px] truncate" dir="ltr">{b.fileName}</td>
                    <td><span className="badge">{b.kind === "auto" ? "تلقائي" : "يدوي"}</span></td>
                    <td className="muted">{b.sizeBytes} B</td>
                    <td><span className="badge badge-success">{b.status === "completed" ? "سليمة" : b.status}</span></td>
                    <td className="muted whitespace-nowrap">{formatDateTime(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="مجلدات المراقبة" icon="upload">
          <ActionForm action={addWatchFolder} submitLabel="إضافة مجلد" resetOnSuccess>
            <label className="label">مسار المجلد المراقب</label>
            <input name="path" dir="ltr" className="input" placeholder="D:\\Library\\Incoming" required />
          </ActionForm>
          <ul className="mt-2 space-y-1">
            {folders.length === 0 && <li className="text-[0.72rem] muted">لا مجلدات مراقبة مسجلة.</li>}
            {folders.map((f) => (
              <li key={f.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.72rem]" style={{ borderColor: "var(--line)" }}>
                <Icon name="upload" className="h-3.5 w-3.5" />
                <span className="min-w-0 flex-1 truncate" dir="ltr">{f.path}</span>
                <span className="badge badge-success">نشط</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[0.68rem]" style={{ color: "var(--ink-soft)" }}>
            الملفات الجديدة تُستورد إلى «صندوق الوارد» في استوديو PDF بعد التحقق من النوع والتكرار، ثم تُربط بكتاب.
          </p>
        </Panel>
      </div>

      <Panel title="معلومات النظام والتوثيق" icon="info">
        <div className="grid gap-3 text-[0.76rem] md:grid-cols-3">
          <div className="rounded-xl p-3" style={{ background: "var(--panel-2)" }}>
            <p className="mb-1 font-extrabold">ALG-BOOKS v1.0</p>
            <p className="muted">نظام إدارة المكتبة والطباعة والبيع. تم تطبيقه كتطبيق ويب متكامل يعمل بنفس الوظائف الأساسية مع محرك PDF على الخادم.</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: "var(--panel-2)" }}>
            <p className="mb-1 font-extrabold">المطور والدعم</p>
            <p className="muted">م/ وائل الجمال</p>
            <p className="muted" dir="ltr">01222355769</p>
          </div>
          <div className="rounded-xl p-3" style={{ background: "var(--panel-2)" }}>
            <p className="mb-1 font-extrabold">حماية البيانات</p>
            <p className="muted">أسماء ملفات PDF تُولّد بمعرّفات فريدة، وتُحفظ خارج جذر الموقع، مع سجل نشاط لكل عملية حساسة.</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
