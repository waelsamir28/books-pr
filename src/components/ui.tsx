import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "./Icon";

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[0.68rem] font-bold uppercase tracking-[0.14em]" style={{ color: "var(--accent)" }}>
            {eyebrow}
          </p>
        )}
        <h1 className="text-[1.35rem] font-extrabold leading-tight sm:text-[1.6rem]">{title}</h1>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-[0.8rem] leading-relaxed" style={{ color: "var(--ink-soft)" }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const toneStyles: Record<string, { bg: string; color: string }> = {
  primary: { bg: "color-mix(in srgb, var(--primary) 16%, transparent)", color: "var(--primary)" },
  accent: { bg: "color-mix(in srgb, var(--accent) 18%, transparent)", color: "var(--accent)" },
  success: { bg: "color-mix(in srgb, var(--success) 16%, transparent)", color: "var(--success)" },
  danger: { bg: "color-mix(in srgb, var(--danger) 15%, transparent)", color: "var(--danger)" },
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: string;
  tone?: "primary" | "accent" | "success" | "danger";
  href?: string;
}) {
  const style = toneStyles[tone];
  const body = (
    <div className="card flex h-full items-start gap-3 p-3.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: style.bg, color: style.color }}>
        <Icon name={icon} className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-[0.7rem] font-semibold" style={{ color: "var(--ink-soft)" }}>
          {label}
        </p>
        <p className="mt-0.5 truncate text-[1.15rem] font-extrabold leading-tight">{value}</p>
        {hint && (
          <p className="mt-0.5 truncate text-[0.66rem]" style={{ color: "var(--ink-soft)" }}>
            {hint}
          </p>
        )}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Panel({
  title,
  icon,
  action,
  children,
  className = "",
  padded = true,
}: {
  title?: string;
  icon?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={`surface overflow-hidden ${className}`}>
      {(title || action) && (
        <header
          className="flex items-center justify-between gap-2 border-b px-4 py-3"
          style={{ borderColor: "var(--line)" }}
        >
          <h3 className="section-title">
            {icon && <Icon name={icon} className="h-4 w-4" style={{ color: "var(--primary)" }} />}
            {title}
          </h3>
          {action}
        </header>
      )}
      <div className={padded ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon = "info",
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center" style={{ borderColor: "var(--line)" }}>
      <div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "var(--panel-2)", color: "var(--ink-soft)" }}>
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <p className="text-[0.9rem] font-bold">{title}</p>
      {description && (
        <p className="max-w-md text-[0.75rem] leading-relaxed" style={{ color: "var(--ink-soft)" }}>
          {description}
        </p>
      )}
      {action}
    </div>
  );
}

export function Bars({
  data,
  height = 96,
}: {
  data: { label: string; value: number; hint?: string }[];
  height?: number;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={`${d.label}-${i}`} className="group flex flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[0.6rem] font-bold" style={{ color: "var(--ink-soft)" }}>
            {d.value > 0 ? Math.round(d.value) : ""}
          </span>
          <div
            className="w-full rounded-t-md transition-all duration-300"
            style={{
              height: `${Math.max(4, (d.value / max) * (height - 28))}px`,
              background:
                i === data.length - 1
                  ? "linear-gradient(180deg, var(--accent), #d97706)"
                  : "linear-gradient(180deg, var(--primary), color-mix(in srgb, var(--primary) 45%, transparent))",
            }}
            title={d.hint}
          />
          <span className="text-[0.58rem]" style={{ color: "var(--ink-soft)" }}>
            {d.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  const color = pct > 70 ? "var(--success)" : pct > 35 ? "var(--accent)" : "var(--danger)";
  return (
    <div>
      {label && (
        <div className="mb-1 flex items-center justify-between text-[0.68rem]" style={{ color: "var(--ink-soft)" }}>
          <span>{label}</span>
          <span>{pct}%</span>
        </div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--bg-soft)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function Tabs({ tabs, active }: { tabs: { href: string; label: string; count?: number }[]; active: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5 rounded-xl p-1" style={{ background: "var(--panel-2)" }}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className="rounded-lg px-3 py-1.5 text-[0.76rem] font-semibold transition"
          style={
            active === t.href
              ? { background: "var(--primary)", color: "#fff" }
              : { color: "var(--ink-soft)" }
          }
        >
          {t.label}
          {typeof t.count === "number" && (
            <span className="mr-1.5 rounded-full bg-black/10 px-1.5 text-[0.62rem]">{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}

export function KeyValue({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[0.76rem]">
      {items.map((it) => (
        <div key={it.label} className="min-w-0">
          <dt style={{ color: "var(--ink-soft)" }}>{it.label}</dt>
          <dd className="truncate font-semibold">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
