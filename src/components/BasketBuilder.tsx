"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "./Icon";
import { createOrder } from "@/app/actions";
import {
  bindingLabels,
  calculatePrice,
  colorModeLabels,
  coverLabels,
  type PricingConfig,
} from "@/lib/pricing";
import { currency, num } from "@/lib/format";

export interface BasketBook {
  id: number;
  title: string;
  pages: number;
  isColor: boolean;
  priceOverride: number | null;
  teacherId: number | null;
  teacherName: string | null;
  subjectName: string | null;
  gradeName: string | null;
  coverTone: string;
  parts: { id: number; name: string; pages: number; bindingType: string; colorMode: string; sides: string; priceOverride: number | null }[];
}

export interface BasketItem {
  key: string;
  bookId: number;
  partId: number | null;
  bookTitle: string;
  partName: string | null;
  pages: number;
  quantity: number;
  sides: "single" | "duplex";
  colorMode: "bw" | "color";
  bindingType: "auto" | "small" | "medium" | "large";
  coverType: "none" | "plastic" | "cardboard";
  priceOverride: number | null;
}

export function BasketBuilder({
  books,
  pricing,
  teachers,
  initialBookId,
  initialPartId,
}: {
  books: BasketBook[];
  pricing: PricingConfig;
  teachers: { id: number; name: string; discountRate: number }[];
  initialBookId?: number;
  initialPartId?: number;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<BasketItem[]>(() => {
    const book = books.find((b) => b.id === initialBookId);
    if (!book) return [];
    const part = initialPartId ? book.parts.find((p) => p.id === initialPartId) : undefined;
    return [
      {
        key: `${book.id}-${part?.id ?? "all"}`,
        bookId: book.id,
        partId: part?.id ?? null,
        bookTitle: book.title,
        partName: part?.name ?? null,
        pages: part?.pages ?? book.pages,
        quantity: 1,
        sides: (part?.sides as "single" | "duplex") ?? "duplex",
        colorMode: (part?.colorMode as "bw" | "color") ?? (book.isColor ? "color" : "bw"),
        bindingType: "auto",
        coverType: "plastic",
        priceOverride: part?.priceOverride ?? book.priceOverride,
      },
    ];
  });
  const [studentName, setStudentName] = useState("");
  const [teacherId, setTeacherId] = useState<string>("");
  const [extraDiscountRate, setExtraDiscountRate] = useState(0);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const teacherDiscount = teachers.find((t) => String(t.id) === teacherId)?.discountRate ?? 0;

  const priced = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        breakdown: calculatePrice(
          {
            pages: item.pages,
            sides: item.sides,
            colorMode: item.colorMode,
            quantity: item.quantity,
            bindingType: item.bindingType,
            coverType: item.coverType,
            priceOverride: item.priceOverride,
            teacherDiscountRate: teacherDiscount,
            extraDiscountRate,
          },
          pricing,
        ),
      })),
    [items, pricing, teacherDiscount, extraDiscountRate],
  );

  const totals = priced.reduce(
    (acc, p) => ({
      lineTotal: acc.lineTotal + p.breakdown.lineTotal,
      discount: acc.discount + p.breakdown.discountTotal,
      cost: acc.cost + p.breakdown.materialCost,
      sheets: acc.sheets + p.breakdown.sheets * p.breakdown.quantity,
    }),
    { lineTotal: 0, discount: 0, cost: 0, sheets: 0 },
  );
  const profit = totals.lineTotal - totals.cost;

  const addBook = (book: BasketBook, partId: number | null) => {
    const part = partId ? book.parts.find((p) => p.id === partId) : undefined;
    const key = `${book.id}-${part?.id ?? "all"}`;
    setItems((prev) => {
      const found = prev.find((p) => p.key === key);
      if (found) return prev.map((p) => (p.key === key ? { ...p, quantity: p.quantity + 1 } : p));
      return [
        ...prev,
        {
          key,
          bookId: book.id,
          partId: part?.id ?? null,
          bookTitle: book.title,
          partName: part?.name ?? null,
          pages: part?.pages ?? book.pages,
          quantity: 1,
          sides: (part?.sides as "single" | "duplex") ?? "duplex",
          colorMode: (part?.colorMode as "bw" | "color") ?? (book.isColor ? "color" : "bw"),
          bindingType: "auto",
          coverType: "plastic",
          priceOverride: part?.priceOverride ?? book.priceOverride,
        },
      ];
    });
  };

  const updateItem = (key: string, patch: Partial<BasketItem>) =>
    setItems((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const filtered = books.filter((b) => {
    if (!query.trim()) return true;
    const q = query.trim();
    return [b.title, b.teacherName, b.subjectName, b.gradeName].some((v) => v?.includes(q));
  });

  const submit = (confirm: boolean) => {
    if (items.length === 0) {
      setMessage({ ok: false, text: "السلة فارغة — أضف كتابًا أو جزءًا أولًا." });
      return;
    }
    const fd = new FormData();
    fd.set(
      "items",
      JSON.stringify(
        items.map((i) => ({
          bookId: i.bookId,
          partId: i.partId,
          quantity: i.quantity,
          sides: i.sides,
          colorMode: i.colorMode,
          bindingType: i.bindingType,
          coverType: i.coverType,
          priceOverride: i.priceOverride,
        })),
      ),
    );
    fd.set("studentName", studentName);
    fd.set("teacherId", teacherId);
    fd.set("extraDiscountRate", String(extraDiscountRate));
    fd.set("notes", notes);
    fd.set("confirm", confirm ? "on" : "");

    startTransition(async () => {
      const res = await createOrder(fd);
      setMessage({ ok: res.ok, text: res.message });
      if (res.ok) {
        setItems([]);
        setStudentName("");
        setNotes("");
        router.refresh();
        if (confirm) router.push("/orders");
      }
    });
  };

  return (
    <div className="grid gap-3 xl:grid-cols-[1.25fr_1fr]">
      <section className="surface overflow-hidden">
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5" style={{ borderColor: "var(--line)" }}>
          <h3 className="section-title">
            <Icon name="books" className="h-4 w-4" style={{ color: "var(--primary)" }} />
            اختر الكتب والأجزاء
          </h3>
          <div className="mr-auto flex items-center gap-1.5 rounded-lg border px-2 py-1" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
            <Icon name="search" className="h-3.5 w-3.5" style={{ color: "var(--ink-soft)" }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث سريع"
              className="w-36 bg-transparent text-[0.74rem] outline-none"
            />
          </div>
        </header>
        <div className="max-h-[560px] divide-y overflow-y-auto" style={{ borderColor: "var(--line)" }}>
          {filtered.length === 0 && <p className="p-4 text-[0.78rem] muted">لا نتائج مطابقة — جرّب كلمة أخرى أو أضف كتابًا جديدًا.</p>}
          {filtered.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center gap-2 p-2.5">
              <span className={`h-10 w-8 shrink-0 rounded cover-tone-${b.coverTone}`} />
              <div className="min-w-0 flex-1">
                <Link href={`/books/${b.id}`} className="block truncate text-[0.8rem] font-bold hover:underline">{b.title}</Link>
                <p className="truncate text-[0.64rem]" style={{ color: "var(--ink-soft)" }}>
                  {b.teacherName ?? "بدون معلم"} · {b.subjectName ?? "—"} · {b.gradeName ?? "—"} · {num(b.pages)} صفحة
                </p>
              </div>
              <button type="button" className="btn btn-primary btn-xs" onClick={() => addBook(b, null)}>
                الكتاب كامل
              </button>
              {b.parts.map((p) => (
                <button key={p.id} type="button" className="btn btn-ghost btn-xs" onClick={() => addBook(b, p.id)}>
                  {p.name} ({p.pages}ص)
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="surface flex flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b px-3 py-2.5" style={{ borderColor: "var(--line)" }}>
          <h3 className="section-title">
            <Icon name="orders" className="h-4 w-4" style={{ color: "var(--accent)" }} />
            سلة الطالب ({items.length})
          </h3>
          {items.length > 0 && (
            <button type="button" className="btn btn-danger btn-xs" onClick={() => setItems([])}>تفريغ السلة</button>
          )}
        </header>

        <div className="max-h-[360px] space-y-2 overflow-y-auto p-2.5">
          {items.length === 0 && (
            <div className="rounded-xl border border-dashed p-5 text-center text-[0.76rem]" style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}>
              السلة فارغة — أضف كتابًا كاملًا أو جزءًا من القائمة.
            </div>
          )}
          {priced.map((item) => (
            <div key={item.key} className="rounded-xl border p-2" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
              <div className="flex items-start gap-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.76rem] font-bold">{item.bookTitle}</p>
                  <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>
                    {item.partName ? `${item.partName} · ` : ""}{item.pages} صفحة · {item.breakdown.sheets} فرخ/نسخة
                  </p>
                </div>
                <button type="button" className="btn btn-danger btn-xs" onClick={() => setItems((p) => p.filter((x) => x.key !== item.key))}>
                  <Icon name="close" className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1">
                <div>
                  <label className="label !text-[0.6rem]">الكمية</label>
                  <input type="number" min={1} className="input !py-0.5 !text-[0.7rem]" value={item.quantity} onChange={(e) => updateItem(item.key, { quantity: Math.max(1, Number(e.target.value) || 1) })} />
                </div>
                <div>
                  <label className="label !text-[0.6rem]">اللون</label>
                  <select className="select !py-0.5 !text-[0.68rem]" value={item.colorMode} onChange={(e) => updateItem(item.key, { colorMode: e.target.value as BasketItem["colorMode"] })}>
                    <option value="bw">أبيض وأسود</option>
                    <option value="color">ملون</option>
                  </select>
                </div>
                <div>
                  <label className="label !text-[0.6rem]">الوجه</label>
                  <select className="select !py-0.5 !text-[0.68rem]" value={item.sides} onChange={(e) => updateItem(item.key, { sides: e.target.value as BasketItem["sides"] })}>
                    <option value="duplex">وجهين</option>
                    <option value="single">وجه واحد</option>
                  </select>
                </div>
                <div>
                  <label className="label !text-[0.6rem]">الغلاف</label>
                  <select className="select !py-0.5 !text-[0.68rem]" value={item.coverType} onChange={(e) => updateItem(item.key, { coverType: e.target.value as BasketItem["coverType"] })}>
                    <option value="none">بدون</option>
                    <option value="plastic">بلاستيك</option>
                    <option value="cardboard">كرتون</option>
                  </select>
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between text-[0.64rem]" style={{ color: "var(--ink-soft)" }}>
                <span>
                  {bindingLabels[item.breakdown.bindingType]} · {colorModeLabels[item.breakdown.colorMode]} · {coverLabels[item.breakdown.coverType]}
                </span>
                <span className="font-extrabold" style={{ color: "var(--primary)" }}>{currency(item.breakdown.lineTotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t p-2.5" style={{ borderColor: "var(--line)" }}>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">اسم الطالب (اختياري)</label>
              <input className="input" value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="اسم الطالب" />
            </div>
            <div>
              <label className="label">المعلم / الخصم</label>
              <select className="select" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                <option value="">بدون خصم معلم</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.discountRate}%)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">خصم إضافي %</label>
              <input type="number" min={0} max={100} className="input" value={extraDiscountRate} onChange={(e) => setExtraDiscountRate(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} />
            </div>
            <div>
              <label className="label">ملاحظات</label>
              <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="تعليمات التنفيذ" />
            </div>
          </div>

          <div className="mt-2 space-y-0.5 rounded-xl p-2 text-[0.72rem]" style={{ background: "var(--panel-2)" }}>
            <Row label={`إجمالي الأفرخ المطلوبة`} value={`${num(totals.sheets)} فرخ`} />
            <Row label="الخصومات" value={`- ${currency(totals.discount)}`} />
            <Row label="تكلفة المواد (ورق/تجليد/أغلفة)" value={currency(totals.cost)} />
            <Row label="هامش الربح المتوقع" value={currency(profit)} tone="success" />
            <div className="my-1 h-px" style={{ background: "var(--line)" }} />
            <Row label="الإجمالي النهائي" value={currency(totals.lineTotal)} bold />
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" className="btn btn-primary flex-1" disabled={pending || items.length === 0} onClick={() => submit(true)}>
              <Icon name="check" className="h-4 w-4" />
              {pending ? "جارٍ الحفظ…" : "تأكيد الطلب والبيع"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={pending || items.length === 0} onClick={() => submit(false)}>
              حفظ كمسودة
            </button>
          </div>
          {message && (
            <p className="mt-1.5 text-[0.72rem] font-bold" style={{ color: message.ok ? "var(--success)" : "var(--danger)" }}>
              {message.text}
            </p>
          )}
          <p className="mt-1 text-[0.6rem]" style={{ color: "var(--ink-soft)" }}>
            الأسعار تُحسب نهائيًا على الخادم من محرك التسعير وتُحفظ في الطلب كسعر تاريخي.
          </p>
        </div>
      </section>
    </div>
  );
}

function Row({ label, value, tone, bold }: { label: string; value: string; tone?: "success"; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span style={{ color: "var(--ink-soft)" }}>{label}</span>
      <span
        className={bold ? "text-[0.86rem] font-extrabold" : "font-semibold"}
        style={{ color: tone === "success" ? "var(--success)" : "var(--ink)" }}
      >
        {value}
      </span>
    </div>
  );
}
