"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "./Icon";
import {
  bindingLabels,
  calculatePrice,
  colorModeLabels,
  coverLabels,
  physicalSheets,
  suggestBinding,
  type PricingConfig,
} from "@/lib/pricing";
import { currency } from "@/lib/format";

type ActionState = { ok: boolean; message: string; id?: number } | null;
type ServerAction = (fd: FormData) => Promise<{ ok: boolean; message: string; id?: number }>;

export function Feedback({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div
      className={`toast rounded-xl border px-3 py-2 text-[0.76rem] font-semibold ${
        state.ok ? "badge-success" : "badge-danger"
      }`}
      role="status"
    >
      {state.message}
    </div>
  );
}

export function ActionForm({
  action,
  children,
  submitLabel = "حفظ",
  className = "",
  resetOnSuccess = true,
  extraActions,
}: {
  action: ServerAction;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  extraActions?: React.ReactNode;
}) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        startTransition(async () => {
          const res = await action(fd);
          setState(res);
          if (res.ok) {
            if (resetOnSuccess) form.reset();
            router.refresh();
          }
        });
      }}
    >
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ التنفيذ…" : submitLabel}
        </button>
        {extraActions}
        <div className="flex-1">
          <Feedback state={state} />
        </div>
      </div>
    </form>
  );
}

export function ActionButton({
  action,
  label,
  pendingLabel = "جارٍ…",
  variant = "ghost",
  icon,
  confirmText,
  className = "",
  onDone,
}: {
  action: () => Promise<{ ok: boolean; message: string; id?: number }>;
  label: string;
  pendingLabel?: string;
  variant?: "primary" | "ghost" | "accent" | "danger";
  icon?: string;
  confirmText?: string;
  className?: string;
  onDone?: (ok: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<ActionState>(null);
  const router = useRouter();

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        className={`btn btn-${variant} btn-xs`}
        disabled={pending}
        onClick={() => {
          if (confirmText && !window.confirm(confirmText)) return;
          startTransition(async () => {
            const res = await action();
            setMsg(res);
            onDone?.(res.ok);
            router.refresh();
            setTimeout(() => setMsg(null), 4000);
          });
        }}
      >
        {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
        {pending ? pendingLabel : label}
      </button>
      {msg && (
        <span className="text-[0.66rem] font-semibold" style={{ color: msg.ok ? "var(--success)" : "var(--danger)" }}>
          {msg.message}
        </span>
      )}
    </span>
  );
}

interface UploadedFile {
  id: string;
  originalName: string;
  pages: number;
  sizeBytes: number;
  duplicate: boolean;
}

export function UploadWidget({
  idField = "pdfFileId",
  pagesField = "pages",
  inbox = true,
  label = "ملف PDF الأصلي",
  onUploaded,
  initial,
}: {
  idField?: string;
  pagesField?: string;
  inbox?: boolean;
  label?: string;
  onUploaded?: (file: UploadedFile) => void;
  initial?: UploadedFile;
}) {
  const [files, setFiles] = useState<UploadedFile[]>(initial ? [initial] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const upload = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      Array.from(list).forEach((f) => fd.append("files", f));
      fd.append("inbox", String(inbox));
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = (await res.json()) as { ok: boolean; files?: UploadedFile[]; message?: string; warnings?: string[] };
      if (!res.ok || !json.ok) {
        setError(json.message ?? "تعذر رفع الملف.");
      } else {
        setFiles((prev) => [...(json.files ?? []), ...prev].slice(0, 8));
        if (json.warnings?.length) setError(json.warnings.join(" | "));
        onUploaded?.(json.files![0]);
        router.refresh();
      }
    } catch {
      setError("تعذر الاتصال بخدمة الرفع.");
    } finally {
      setBusy(false);
    }
  };

  const primary = files[0];

  return (
    <div>
      <label className="label">{label}</label>
      <input type="hidden" name={idField} value={primary?.id ?? ""} />
      <input type="hidden" name={pagesField} value={primary?.pages ?? ""} />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void upload(e.dataTransfer.files);
        }}
        className="rounded-xl border-2 border-dashed px-4 py-5 text-center transition"
        style={{
          borderColor: drag ? "var(--primary)" : "var(--line)",
          background: drag ? "color-mix(in srgb, var(--primary) 10%, transparent)" : "var(--panel-2)",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          multiple
          className="hidden"
          onChange={(e) => void upload(e.target.files)}
        />
        <div className="flex flex-col items-center gap-1.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--panel)", color: "var(--primary)" }}>
            <Icon name="upload" className="h-5 w-5" />
          </div>
          <p className="text-[0.78rem] font-bold">{busy ? "جارٍ التحقق والرفع…" : "اسحب ملف PDF هنا أو اختر من الجهاز"}</p>
          <p className="text-[0.64rem]" style={{ color: "var(--ink-soft)" }}>
            PDF فقط • حتى 30 ميجابايت • يتم استخراج عدد الصفحات وكشف التكرار تلقائيًا
          </p>
          <button type="button" className="btn btn-ghost btn-xs mt-1" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Icon name="pdf" className="h-3.5 w-3.5" />
            اختيار ملف
          </button>
        </div>
      </div>
      {error && <p className="mt-1 text-[0.7rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.7rem]"
              style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}
            >
              <Icon name="pdf" className="h-4 w-4 shrink-0" style={{ color: "var(--danger)" }} />
              <span className="truncate font-semibold">{f.originalName}</span>
              <span className="badge">{f.pages} صفحة</span>
              <span className="badge">{(f.sizeBytes / 1024 / 1024).toFixed(2)} MB</span>
              {f.duplicate && <span className="badge badge-accent">مكرر</span>}
              <Link href={`/api/files/${f.id}`} target="_blank" className="mr-auto text-[0.66rem] font-bold" style={{ color: "var(--primary)" }}>
                معاينة
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PdfPreview({
  fileId,
  title,
  pages,
  label = "معاينة",
  variant = "ghost",
  className = "",
}: {
  fileId: string;
  title: string;
  pages: number;
  label?: string;
  variant?: "primary" | "ghost" | "accent" | "danger";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState("page-width");
  const [full, setFull] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") setPage((p) => Math.min(pages, p + 1));
      if (e.key === "ArrowRight") setPage((p) => Math.max(1, p - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pages]);

  return (
    <>
      <button type="button" className={`btn btn-${variant} btn-xs ${className}`} onClick={() => setOpen(true)}>
        <Icon name="eye" className="h-3.5 w-3.5" />
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-6">
          <div
            ref={wrapRef}
            className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl ${
              full ? "h-full w-full" : "h-[92vh] w-full max-w-5xl"
            }`}
            style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          >
            <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2" style={{ borderColor: "var(--line)" }}>
              <Icon name="pdf" className="h-4 w-4" style={{ color: "var(--danger)" }} />
              <p className="max-w-[40%] truncate text-[0.78rem] font-bold">{title}</p>
              <span className="badge">{pages} صفحة</span>
              <div className="mr-auto flex items-center gap-1">
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                  <Icon name="back" className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={pages}
                  value={page}
                  onChange={(e) => setPage(Math.min(pages, Math.max(1, Number(e.target.value) || 1)))}
                  className="input !w-16 !py-0.5 text-center text-[0.7rem]"
                />
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>
                  <Icon name="chevron" className="h-3.5 w-3.5 rotate-180" />
                </button>
                <select className="select !w-auto !py-0.5 text-[0.68rem]" value={zoom} onChange={(e) => setZoom(e.target.value)}>
                  <option value="page-width">ملاءمة العرض</option>
                  <option value="page-fit">ملاءمة الصفحة</option>
                  <option value="100">100%</option>
                  <option value="150">150%</option>
                  <option value="200">200%</option>
                </select>
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setFull((v) => !v)}>
                  <Icon name="eye" className="h-3.5 w-3.5" />
                  {full ? "عادي" : "ملء الشاشة"}
                </button>
                <Link href={`/api/files/${fileId}?download=1`} className="btn btn-ghost btn-xs">
                  <Icon name="download" className="h-3.5 w-3.5" />
                </Link>
                <button type="button" className="btn btn-danger btn-xs" onClick={() => setOpen(false)}>
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-800">
              <iframe
                key={`${page}-${zoom}`}
                src={`/api/files/${fileId}#page=${page}&zoom=${zoom}&toolbar=0&navpanes=0&view=FitH`}
                title={title}
                className="h-full w-full"
              />
            </div>
            <div className="flex items-center justify-between border-t px-3 py-1.5 text-[0.64rem]" style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}>
              <span>مسافة/Esc للإغلاق • الأسهم للتنقل بين الصفحات</span>
              <span>
                صفحة {page} من {pages}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function QuoteCalculator({ pricing, initialPages = 120 }: { pricing: PricingConfig; initialPages?: number }) {
  const [pages, setPages] = useState(initialPages);
  const [sides, setSides] = useState<"single" | "duplex">("duplex");
  const [colorMode, setColorMode] = useState<"bw" | "color">("bw");
  const [quantity, setQuantity] = useState(1);
  const [cover, setCover] = useState<"none" | "plastic" | "cardboard">("plastic");
  const [binding, setBinding] = useState<"auto" | "small" | "medium" | "large">("auto");

  const breakdown = useMemo(
    () => calculatePrice({ pages, sides, colorMode, quantity, coverType: cover, bindingType: binding }, pricing),
    [pages, sides, colorMode, quantity, cover, binding, pricing],
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <div>
          <label className="label">عدد الصفحات</label>
          <input type="number" min={1} className="input" value={pages} onChange={(e) => setPages(Math.max(1, Number(e.target.value) || 1))} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">وضع الطباعة</label>
            <select className="select" value={colorMode} onChange={(e) => setColorMode(e.target.value as "bw" | "color")}>
              <option value="bw">أبيض وأسود</option>
              <option value="color">ملون</option>
            </select>
          </div>
          <div>
            <label className="label">الوجه</label>
            <select className="select" value={sides} onChange={(e) => setSides(e.target.value as "single" | "duplex")}>
              <option value="duplex">وجهين</option>
              <option value="single">وجه واحد</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">التجليد</label>
            <select className="select" value={binding} onChange={(e) => setBinding(e.target.value as typeof binding)}>
              <option value="auto">تلقائي ({bindingLabels[suggestBinding(physicalSheets(pages, sides), pricing)]})</option>
              <option value="small">صغير</option>
              <option value="medium">متوسط</option>
              <option value="large">كبير</option>
            </select>
          </div>
          <div>
            <label className="label">الغلاف</label>
            <select className="select" value={cover} onChange={(e) => setCover(e.target.value as typeof cover)}>
              <option value="none">بدون</option>
              <option value="plastic">بلاستيك</option>
              <option value="cardboard">كرتون</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">عدد النسخ</label>
          <input type="number" min={1} className="input" value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} />
        </div>
      </div>

      <div className="rounded-xl border p-3 text-[0.74rem]" style={{ borderColor: "var(--line)", background: "var(--panel-2)" }}>
        <p className="mb-2 text-[0.8rem] font-extrabold">تفصيل التكلفة</p>
        <Row label={`طباعة ${colorModeLabels[colorMode]} — ${physicalSheets(pages, sides)} فرخ`} value={currency(breakdown.printingUnit, 2)} />
        <Row label={bindingLabels[breakdown.bindingType]} value={currency(breakdown.bindingUnit, 2)} />
        <Row label={coverLabels[breakdown.coverType]} value={currency(breakdown.coverUnit, 2)} />
        {breakdown.staplingUnit > 0 && <Row label="تدبيس" value={currency(breakdown.staplingUnit, 2)} />}
        <div className="my-1.5 h-px" style={{ background: "var(--line)" }} />
        <Row label="تكلفة النسخة" value={currency(breakdown.unitCost, 2)} />
        <Row label={`هامش ربح ${pricing.profitMargin}%`} value={currency(breakdown.marginUnit, 2)} />
        <Row label="سعر البيع للنسخة" value={currency(breakdown.listUnit, 2)} bold />
        {breakdown.discounts.map((d) => (
          <Row key={d.label} label={`${d.label} (${d.rate}%)`} value={`- ${currency(d.amount, 2)}`} tone="danger" />
        ))}
        <div className="my-1.5 h-px" style={{ background: "var(--line)" }} />
        <Row label={`الإجمالي (${quantity} نسخة)`} value={currency(breakdown.lineTotal, 2)} bold />
        <Row label="هامش الربح المتوقع" value={currency(breakdown.profit, 2)} tone="success" />
      </div>
    </div>
  );
}

function Row({ label, value, bold, tone }: { label: string; value: string; bold?: boolean; tone?: "success" | "danger" }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span style={{ color: "var(--ink-soft)" }}>{label}</span>
      <span
        className={bold ? "font-extrabold" : "font-semibold"}
        style={{ color: tone === "success" ? "var(--success)" : tone === "danger" ? "var(--danger)" : "var(--ink)" }}
      >
        {value}
      </span>
    </div>
  );
}
