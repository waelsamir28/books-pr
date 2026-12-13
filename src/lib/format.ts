export const currency = (value: number | string | null | undefined, digits = 0) => {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  const safe = Number.isFinite(n) ? n : 0;
  return `${safe.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ج.م`;
};

export const num = (value: number | string | null | undefined) => {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-US");
};

const dateFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDate = (value: Date | string | null | undefined) => {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return dateFmt.format(d);
};

export const formatDateTime = (value: Date | string | null | undefined) => {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return dateTimeFmt.format(d);
};

export const relativeTime = (value: Date | string | null | undefined) => {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  const diff = Date.now() - d.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `قبل ${minutes} دقيقة`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `قبل ${hours} ساعة`;
  const days = Math.round(hours / 24);
  if (days < 30) return `قبل ${days} يوم`;
  return formatDate(d);
};

export const orderStatusLabels: Record<string, string> = {
  new: "جديد",
  preparing: "تحت التجهيز",
  ready: "جاهز للطباعة",
  printing: "جاري الطباعة",
  completed: "مكتمل",
  delivered: "تم التسليم",
  cancelled: "ملغي",
};

export const orderStatusTone: Record<string, string> = {
  new: "badge-primary",
  preparing: "badge-accent",
  ready: "badge-accent",
  printing: "badge-primary",
  completed: "badge-success",
  delivered: "badge-success",
  cancelled: "badge-danger",
};

export const printingStatusLabels: Record<string, string> = {
  prepared: "تم التحضير",
  opened: "تم الفتح في Foxit",
  confirmed: "تم تأكيد الطباعة",
  completed: "مكتمل",
  cancelled: "ملغي",
};

export const printingStatusTone: Record<string, string> = {
  prepared: "badge",
  opened: "badge-accent",
  confirmed: "badge-primary",
  completed: "badge-success",
  cancelled: "badge-danger",
};

export const bookStatusLabels: Record<string, string> = {
  active: "منشور",
  draft: "مسودة",
  archived: "مؤرشف",
};

export const coverTones = ["royal", "amber", "emerald", "violet", "rose"] as const;

export function nextDocNumber(prefix = "ORD") {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  const rand = Math.floor(Math.random() * 9000 + 1000);
  return `${prefix}-${stamp}-${rand}`;
}
