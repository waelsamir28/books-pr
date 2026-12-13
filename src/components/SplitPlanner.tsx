"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { splitBookPdf } from "@/app/actions";
import {
  bindingLabels,
  calculatePrice,
  colorModeLabels,
  physicalSheets,
  type PricingConfig,
} from "@/lib/pricing";
import { currency } from "@/lib/format";

interface PlanRow {
  name: string;
  startPage: number;
  endPage: number;
  bindingType: "auto" | "small" | "medium" | "large";
  colorMode: "bw" | "color";
  sides: "single" | "duplex";
  printingNotes: string;
  priceOverride: string;
}

const makeRow = (start: number, end: number, index: number, defaults?: Partial<PlanRow>): PlanRow => ({
  name: defaults?.name ?? `الجزء ${index}`,
  startPage: start,
  endPage: end,
  bindingType: defaults?.bindingType ?? "auto",
  colorMode: defaults?.colorMode ?? "bw",
  sides: defaults?.sides ?? "duplex",
  printingNotes: defaults?.printingNotes ?? "",
  priceOverride: defaults?.priceOverride ?? "",
});

export function SplitPlanner({
  bookId,
  pages,
  pricing,
  teacherDiscount = 0,
  defaults,
}: {
  bookId: number;
  pages: number;
  pricing: PricingConfig;
  teacherDiscount?: number;
  defaults?: { colorMode?: "bw" | "color"; sides?: "single" | "duplex" };
}) {
  const [rows, setRows] = useState<PlanRow[]>([
    makeRow(1, Math.min(pages, Math.max(1, Math.ceil(pages / 2))), 1, defaults),
    makeRow(Math.min(pages, Math.ceil(pages / 2)) + 1, pages, 2, defaults),
  ]);
  const [partCount, setPartCount] = useState(2);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const update = (index: number, patch: Partial<PlanRow>) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const validation = useMemo(() => {
    const errors: string[] = [];
    if (pages <= 0) errors.push("ارفع ملف PDF أولًا ليتم قراءة عدد الصفحات.");
    rows.forEach((r, i) => {
      if (!Number.isFinite(r.startPage) || !Number.isFinite(r.endPage)) errors.push(`الجزء ${i + 1}: أرقام غير صحيحة.`);
      if (r.startPage < 1) errors.push(`الجزء ${i + 1}: صفحة البداية يجب أن تكون 1 على الأقل.`);
      if (r.endPage < r.startPage) errors.push(`الجزء ${i + 1}: النهاية أصغر من البداية.`);
      if (r.endPage > pages) errors.push(`الجزء ${i + 1}: النهاية تتجاوز ${pages} صفحة.`);
      if (!r.name.trim()) errors.push(`الجزء ${i + 1}: الاسم مطلوب.`);
    });
    const sorted = [...rows].sort((a, b) => a.startPage - b.startPage);
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].startPage <= sorted[i - 1].endPage) {
        errors.push(`تداخل بين "${sorted[i - 1].name}" و "${sorted[i].name}".`);
      }
    }
    const covered = new Set<number>();
    rows.forEach((r) => {
      for (let p = Math.max(1, r.startPage); p <= Math.min(pages, r.endPage); p += 1) covered.add(p);
    });
    const missing = pages > 0 && rows.length > 0 ? pages - covered.size : 0;

    const priced = rows.map((r) => {
      const partPages = Math.max(0, r.endPage - r.startPage + 1);
      return {
        ...r,
        partPages,
        breakdown: calculatePrice(
          {
            pages: partPages,
            sides: r.sides,
            colorMode: r.colorMode,
            quantity: 1,
            bindingType: r.bindingType,
            coverType: "plastic",
            priceOverride: r.priceOverride ? Number(r.priceOverride) : null,
            teacherDiscountRate: teacherDiscount,
          },
          pricing,
        ),
      };
    });

    return {
      errors,
      missing,
      priced,
      totalPrice: priced.reduce((s, p) => s + p.breakdown.lineTotal, 0),
      totalSheets: priced.reduce((s, p) => s + p.breakdown.sheets, 0),
    };
  }, [rows, pages, pricing, teacherDiscount]);

  const autoSplit = () => {
    const n = Math.max(2, Math.min(30, partCount));
    const per = Math.ceil(pages / n);
    const next: PlanRow[] = [];
    let start = 1;
    for (let i = 0; i < n && start <= pages; i += 1) {
      const end = Math.min(pages, start + per - 1);
      next.push(makeRow(start, end, i + 1, defaults));
      start = end + 1;
    }
    setRows(next);
  };

  const sequential = () => {
    const next = rows.map((r) => ({ ...r }));
    let cursor = 1;
    next.forEach((r) => {
      const size = Math.max(1, r.endPage - r.startPage + 1);
      r.startPage = cursor;
      r.endPage = Math.min(pages, cursor + size - 1);
      cursor = r.endPage + 1;
    });
    setRows(next);
  };

  const submit = () => {
    setMessage(null);
    if (validation.errors.length) {
      setMessage({ ok: false, text: validation.errors[0] });
      return;
    }
    startTransition(async () => {
      const res = await splitBookPdf(
        bookId,
        JSON.stringify(
          rows.map((r) => ({
            name: r.name,
            startPage: r.startPage,
            endPage: r.endPage,
            bindingType: r.bindingType,
            colorMode: r.colorMode,
            sides: r.sides,
            printingNotes: r.printingNotes,
            priceOverride: r.priceOverride ? Number(r.priceOverride) : null,
          })),
        ),
      );
      setMessage({ ok: res.ok, text: res.message });
      if (res.ok) router.refresh();
    });
  };

  if (pages <= 0) {
    return (
      <div className="rounded-xl border border-dashed p-4 text-center text-[0.78rem]" style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}>
        ارفع ملف PDF للكتاب أولًا لتتمكن من تقسيمه إلى أجزاء مستقلة.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2 rounded-xl p-2.5" style={{ background: "var(--panel-2)" }}>
        <div>
          <label className="label">عدد الأجزاء</label>
          <input type="number" min={2} max={30} value={partCount} onChange={(e) => setPartCount(Number(e.target.value) || 2)} className="input !w-24" />
        </div>
        <button type="button" className="btn btn-primary btn-xs" onClick={autoSplit}>
          <Icon name="scissors" className="h-3.5 w-3.5" />
          توزيع تلقائي
        </button>
        <button type="button" className="btn btn-ghost btn-xs" onClick={sequential}>
          ترتيب متتالي بدون فراغات
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={() => setRows((p) => [...p, makeRow(Math.min(pages, (p.at(-1)?.endPage ?? 0) + 1), pages, p.length + 1, defaults)])}
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          جزء جديد
        </button>
        <span className="badge">{pages} صفحة متاحة</span>
        <span className="badge badge-primary">{validation.totalSheets} فرخ إجمالي</span>
        <span className="mr-auto text-[0.82rem] font-extrabold">
          الإجمالي المقترح: <span style={{ color: "var(--primary)" }}>{currency(validation.totalPrice)}</span>
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>اسم الجزء</th>
              <th>من</th>
              <th>إلى</th>
              <th>صفحات</th>
              <th>أفرخ</th>
              <th>التجليد</th>
              <th>اللون</th>
              <th>الوجه</th>
              <th>سعر ثابت</th>
              <th>السعر</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {validation.priced.map((r, i) => (
              <tr key={i}>
                <td className="muted">{i + 1}</td>
                <td>
                  <input className="input !py-1 !text-[0.72rem]" value={r.name} onChange={(e) => update(i, { name: e.target.value })} />
                  <input
                    className="input mt-1 !py-1 !text-[0.66rem]"
                    placeholder="ملاحظات الطباعة"
                    value={r.printingNotes}
                    onChange={(e) => update(i, { printingNotes: e.target.value })}
                  />
                </td>
                <td><input type="number" min={1} max={pages} className="input !w-16 !py-1 !text-[0.72rem]" value={r.startPage} onChange={(e) => update(i, { startPage: Number(e.target.value) })} /></td>
                <td><input type="number" min={1} max={pages} className="input !w-16 !py-1 !text-[0.72rem]" value={r.endPage} onChange={(e) => update(i, { endPage: Number(e.target.value) })} /></td>
                <td className="font-bold">{r.partPages}</td>
                <td>{physicalSheets(r.partPages, r.sides)}</td>
                <td>
                  <select className="select !w-[110px] !py-1 !text-[0.68rem]" value={r.bindingType} onChange={(e) => update(i, { bindingType: e.target.value as PlanRow["bindingType"] })}>
                    <option value="auto">تلقائي ({bindingLabels[r.breakdown.bindingType]})</option>
                    <option value="small">صغير</option>
                    <option value="medium">متوسط</option>
                    <option value="large">كبير</option>
                  </select>
                </td>
                <td>
                  <select className="select !w-[92px] !py-1 !text-[0.68rem]" value={r.colorMode} onChange={(e) => update(i, { colorMode: e.target.value as PlanRow["colorMode"] })}>
                    <option value="bw">أبيض وأسود</option>
                    <option value="color">ملون</option>
                  </select>
                </td>
                <td>
                  <select className="select !w-[88px] !py-1 !text-[0.68rem]" value={r.sides} onChange={(e) => update(i, { sides: e.target.value as PlanRow["sides"] })}>
                    <option value="duplex">وجهين</option>
                    <option value="single">وجه واحد</option>
                  </select>
                </td>
                <td><input type="number" min={0} step="0.5" className="input !w-20 !py-1 !text-[0.72rem]" placeholder="تلقائي" value={r.priceOverride} onChange={(e) => update(i, { priceOverride: e.target.value })} /></td>
                <td className="whitespace-nowrap font-bold" style={{ color: "var(--primary)" }}>{currency(r.breakdown.lineTotal)}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-danger btn-xs"
                    disabled={rows.length <= 1}
                    onClick={() => setRows((p) => p.filter((_, idx) => idx !== i))}
                  >
                    <Icon name="close" className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" onClick={submit} disabled={pending}>
          <Icon name="scissors" className="h-4 w-4" />
          {pending ? "جارٍ تقسيم الملف وإنشاء النسخ…" : `تنفيذ التقسيم وإنشاء ${rows.length} ملف PDF`}
        </button>
        <span className="text-[0.7rem]" style={{ color: "var(--ink-soft)" }}>
          {colorModeLabels[defaults?.colorMode ?? "bw"]} • يتم إنشاء ملف مستقل لكل جزء داخل المخزن الآمن
        </span>
        {message && (
          <span className="text-[0.74rem] font-bold" style={{ color: message.ok ? "var(--success)" : "var(--danger)" }}>
            {message.text}
          </span>
        )}
      </div>

      {validation.errors.length > 0 && (
        <div className="rounded-xl border p-2.5 text-[0.72rem]" style={{ borderColor: "var(--danger)", background: "color-mix(in srgb, var(--danger) 10%, transparent)", color: "var(--danger)" }}>
          <p className="mb-1 font-bold">تحقق من الخطة قبل التنفيذ:</p>
          <ul className="list-inside list-disc space-y-0.5">
            {validation.errors.slice(0, 5).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {validation.errors.length === 0 && validation.missing > 0 && (
        <p className="text-[0.72rem] font-semibold" style={{ color: "var(--accent)" }}>
          تنبيه: {validation.missing} صفحة غير مشمولة في أي جزء (مسموح إذا كنت تريد تجاهلها).
        </p>
      )}
    </div>
  );
}
