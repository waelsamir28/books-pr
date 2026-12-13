"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon, Logo } from "./Icon";
import { mergePartsAction } from "@/app/actions";

export function CoverDesigner({
  libraryName,
  phone,
  defaultYear,
}: {
  libraryName: string;
  phone: string;
  defaultYear: string;
}) {
  const [form, setForm] = useState({
    libraryName,
    phone,
    student: "",
    teacher: "",
    subject: "",
    part: "",
    year: defaultYear,
    mono: false,
  });

  const set = (key: keyof typeof form, value: string | boolean) =>
    setForm((p) => ({ ...p, [key]: value }));

  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr]">
      <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
        <div>
          <label className="label">اسم المكتبة</label>
          <input className="input" value={form.libraryName} onChange={(e) => set("libraryName", e.target.value)} />
        </div>
        <div>
          <label className="label">رقم الهاتف</label>
          <input className="input" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
        <div>
          <label className="label">اسم الطالب (اختياري)</label>
          <input className="input" value={form.student} onChange={(e) => set("student", e.target.value)} />
        </div>
        <div>
          <label className="label">اسم المعلم</label>
          <input className="input" value={form.teacher} onChange={(e) => set("teacher", e.target.value)} />
        </div>
        <div>
          <label className="label">المادة</label>
          <input className="input" value={form.subject} onChange={(e) => set("subject", e.target.value)} />
        </div>
        <div>
          <label className="label">الجزء</label>
          <input className="input" value={form.part} onChange={(e) => set("part", e.target.value)} />
        </div>
        <div>
          <label className="label">العام الدراسي</label>
          <input className="input" value={form.year} onChange={(e) => set("year", e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-[0.74rem] font-semibold">
          <input type="checkbox" checked={form.mono} onChange={(e) => set("mono", e.target.checked)} />
          نسخة أبيض وأسود (توفير الحبر)
        </label>
        <button type="button" className="btn btn-primary w-full" onClick={() => window.print()}>
          <Icon name="printing" className="h-4 w-4" />
          طباعة / حفظ الغلاف PDF
        </button>
        <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>
          يُطبع الغلاف بمقاس A4 ويُحفظ كملف PDF من نافذة الطباعة، ويدعم العربية بالكامل.
        </p>
      </div>

      <div className="flex items-start justify-center rounded-xl p-4" style={{ background: "var(--bg-soft)" }}>
        <div
          id="cover-print-area"
          className="cover-print-area relative aspect-[1/1.414] w-full max-w-[340px] overflow-hidden rounded-lg shadow-2xl"
          style={{
            background: form.mono
              ? "repeating-linear-gradient(135deg,#ffffff,#ffffff 10px,#f3f4f6 10px,#f3f4f6 20px)"
              : "linear-gradient(150deg,#1d4ed8 0%,#172554 55%,#0f172a 100%)",
            color: form.mono ? "#111827" : "#ffffff",
          }}
        >
          <div className="absolute inset-0 opacity-25" style={{ background: "radial-gradient(circle at 85% 8%, #f59e0b 0%, transparent 42%)" }} />
          <div className="relative flex h-full flex-col p-5">
            <div className="flex items-center gap-2">
              <Logo size={34} />
              <div>
                <p className="text-[0.78rem] font-extrabold">{form.libraryName || "اسم المكتبة"}</p>
                <p dir="ltr" className="text-[0.62rem] opacity-80">{form.phone}</p>
              </div>
            </div>
            <div className="mt-8 flex-1">
              <p className="text-[0.62rem] tracking-[0.3em] opacity-70">LIBRARY COVER</p>
              <h3 className="mt-2 text-[1.5rem] font-black leading-tight">{form.subject || "المادة"}</h3>
              <p className="mt-1 text-[0.9rem] font-bold opacity-90">{form.part || "اسم الجزء"}</p>
              <div className="mt-4 space-y-1.5 text-[0.74rem]">
                {form.teacher && <p>المعلم: {form.teacher}</p>}
                {form.student && <p>الطالب: {form.student}</p>}
                <p>العام الدراسي: {form.year}</p>
              </div>
            </div>
            <div className="mt-auto">
              <div className="mb-2 h-1 w-16 rounded bg-amber-400" />
              <p className="text-[0.6rem] opacity-70">ALG-BOOKS · نظام إدارة المكتبة والطباعة</p>
              <p className="text-[0.55rem] opacity-60">م/ وائل الجمال — 01222355769</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MergeForm({
  bookId,
  parts,
}: {
  bookId: number;
  parts: { id: number; name: string; pages: number }[];
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [name, setName] = useState("ملف مجمع");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {parts.length === 0 && <p className="text-[0.74rem] muted">لا توجد أجزاء لهذا الكتاب بعد.</p>}
        {parts.map((p) => (
          <label
            key={p.id}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[0.72rem]"
            style={{
              borderColor: selected.includes(p.id) ? "var(--primary)" : "var(--line)",
              background: selected.includes(p.id) ? "color-mix(in srgb, var(--primary) 12%, transparent)" : "var(--panel-2)",
            }}
          >
            <input
              type="checkbox"
              checked={selected.includes(p.id)}
              onChange={(e) =>
                setSelected((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))
              }
            />
            {p.name} ({p.pages} صفحة)
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input !w-48" value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم الملف الناتج" />
        <button
          type="button"
          className="btn btn-primary btn-xs"
          disabled={pending || selected.length < 2}
          onClick={() =>
            startTransition(async () => {
              const res = await mergePartsAction(bookId, selected, name);
              setMsg({ ok: res.ok, text: res.message });
              if (res.ok) {
                setSelected([]);
                router.refresh();
              }
            })
          }
        >
          {pending ? "جارٍ الدمج…" : "دمج الأجزاء المحددة"}
        </button>
        {msg && (
          <span className="text-[0.72rem] font-bold" style={{ color: msg.ok ? "var(--success)" : "var(--danger)" }}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
