"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon, Logo } from "./Icon";

const NAV = [
  { href: "/", label: "لوحة التحكم", icon: "dashboard" },
  { href: "/books", label: "المكتبة والكتب", icon: "books" },
  { href: "/studio", label: "استوديو PDF", icon: "pdf" },
  { href: "/orders", label: "طلبات الطلاب", icon: "orders" },
  { href: "/printing", label: "عمليات الطباعة", icon: "printing" },
  { href: "/sales", label: "المبيعات", icon: "sales" },
  { href: "/inventory", label: "المخزون", icon: "inventory" },
  { href: "/reports", label: "التقارير", icon: "reports" },
  { href: "/academic", label: "البيانات الأكاديمية", icon: "academic" },
  { href: "/settings", label: "الإعدادات", icon: "settings" },
];

interface AppShellProps {
  children: React.ReactNode;
  libraryName: string;
  phone: string;
  developer: string;
  pendingOrders: number;
  alerts: number;
}

export function AppShell({
  children,
  libraryName,
  phone,
  developer,
  pendingOrders,
  alerts,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const stored = (localStorage.getItem("alg-theme") as "dark" | "light" | null) ?? "dark";
    setTheme(stored);
    document.documentElement.classList.toggle("dark", stored === "dark");
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('input[data-global-search="true"]')?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        router.push("/studio");
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        router.push("/books");
      }
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("alg-theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const sidebar = (
    <aside
      className="flex h-full flex-col gap-2 border-l px-3 py-4 transition-all duration-300"
      style={{ background: "var(--sidebar)", color: "var(--sidebar-ink)", width: collapsed ? 84 : 268 }}
    >
      <div className="mb-1 flex items-center gap-2.5 px-1">
        <Logo size={collapsed ? 42 : 40} />
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[1.02rem] font-extrabold leading-tight tracking-tight text-white">ALG-BOOKS</p>
            <p className="truncate text-[0.66rem]" style={{ color: "var(--sidebar-ink)", opacity: 0.7 }}>
              {libraryName}
            </p>
          </div>
        )}
      </div>

      <div className="my-1 h-px w-full bg-white/10" />

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {NAV.map((item) => {
          const isActive = active(item.href);
          const badge =
            item.href === "/orders" && pendingOrders > 0
              ? pendingOrders
              : item.href === "/inventory" && alerts > 0
                ? alerts
                : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link"
              data-active={isActive}
              title={item.label}
              style={isActive ? undefined : { color: "var(--sidebar-ink)" }}
            >
              <Icon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {badge !== null && (
                <span
                  className="rounded-full px-1.5 py-px text-[0.62rem] font-bold"
                  style={{ background: "#F59E0B", color: "#1f2937" }}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="mt-1 hidden items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2 text-[0.72rem] font-semibold text-white/70 transition hover:bg-white/10 lg:flex"
      >
        <Icon name="chevron" className={`h-4 w-4 transition-transform ${collapsed ? "" : "rotate-180"}`} />
        {!collapsed && "تصغير القائمة"}
      </button>

      {!collapsed && (
        <div className="mt-1 rounded-xl border border-white/10 bg-white/5 p-2.5 text-[0.66rem] leading-relaxed text-white/70">
          <p className="font-bold text-white/90">{developer}</p>
          <p dir="ltr" className="text-right">📞 {phone}</p>
          <p className="mt-1 text-white/45">ALG-BOOKS v1.0 — Windows / Web</p>
        </div>
      )}
    </aside>
  );

  return (
    <div className="min-h-screen">
      {/* Custom title bar */}
      <header
        className="no-print sticky top-0 z-40 flex h-[58px] items-center gap-3 border-b px-3 backdrop-blur-xl sm:px-5"
        style={{ background: "color-mix(in srgb, var(--panel) 88%, transparent)", borderColor: "var(--line)" }}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="btn btn-ghost !p-2 lg:hidden"
          aria-label="القائمة"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden h-7 w-1 rounded-full sm:block" style={{ background: "var(--accent)" }} />
          <h2 className="truncate text-[0.92rem] font-bold">
            {NAV.find((n) => active(n.href))?.label ?? "لوحة التحكم"}
          </h2>
          <span className="badge badge-primary hidden sm:inline-flex">نسخة إنتاج</span>
        </div>

        <form
          className="mr-auto hidden max-w-sm flex-1 items-center gap-2 rounded-xl border px-3 py-1.5 md:flex"
          style={{ background: "var(--panel-2)", borderColor: "var(--line)" }}
          onSubmit={(e) => {
            e.preventDefault();
            router.push(query.trim() ? `/books?q=${encodeURIComponent(query.trim())}` : "/books");
          }}
        >
          <Icon name="search" className="h-4 w-4" style={{ color: "var(--ink-soft)" }} />
          <input
            data-global-search="true"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن كتاب، معلم، مادة…"
            className="w-full bg-transparent text-[0.8rem] outline-none"
            style={{ color: "var(--ink)" }}
          />
          <kbd className="hidden rounded border px-1 text-[0.62rem] lg:block" style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}>
            Ctrl K
          </kbd>
        </form>

        <div className="mr-auto flex items-center gap-1.5 md:mr-0">
          <Link href="/orders/new" className="btn btn-primary hidden sm:inline-flex">
            <Icon name="plus" className="h-4 w-4" />
            طلب جديد
          </Link>
          <button type="button" className="btn btn-ghost relative !p-2" onClick={() => router.push("/orders")} aria-label="التنبيهات">
            <Icon name="bell" className="h-[18px] w-[18px]" />
            {pendingOrders > 0 && (
              <span className="absolute -top-1 -left-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[0.6rem] font-bold text-slate-900">
                {pendingOrders}
              </span>
            )}
          </button>
          <button type="button" className="btn btn-ghost !p-2" onClick={toggleTheme} aria-label="تبديل المظهر">
            <Icon name={theme === "dark" ? "sun" : "moon"} className="h-[18px] w-[18px]" />
          </button>
          <div className="mx-1 hidden h-7 w-px sm:block" style={{ background: "var(--line)" }} />
          <div className="hidden items-center gap-2 sm:flex">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-[0.7rem] font-bold text-white">
              و.ج
            </div>
            <div className="leading-tight">
              <p className="text-[0.72rem] font-bold">{developer}</p>
              <p className="text-[0.62rem]" style={{ color: "var(--ink-soft)" }}>
                مدير المكتبة
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        <div className="no-print hidden lg:sticky lg:top-[58px] lg:block lg:h-[calc(100vh-58px)]">{sidebar}</div>

        {mobileOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="absolute inset-0 bg-black/55 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
              aria-hidden
            />
            <div className="relative mr-auto h-full shadow-2xl">{sidebar}</div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-slate-900"
              aria-label="إغلاق"
            >
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>
        )}

        <main className="min-w-0 flex-1 px-3 pb-16 pt-4 sm:px-5 lg:px-6">{children}</main>
      </div>

      {/* Persistent status bar */}
      <footer
        className="no-print fixed bottom-0 right-0 left-0 z-30 flex h-8 items-center gap-3 border-t px-4 text-[0.66rem]"
        style={{
          background: "color-mix(in srgb, var(--panel) 92%, transparent)",
          borderColor: "var(--line)",
          color: "var(--ink-soft)",
          backdropFilter: "blur(12px)",
        }}
      >
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          متصل بقاعدة البيانات
        </span>
        <span className="hidden sm:inline">•</span>
        <span className="hidden sm:inline">PDF Engine: pdf-lib (يعمل على الخادم)</span>
        <span className="hidden md:inline">•</span>
        <span className="hidden md:inline">الطلبات المعلقة: {pendingOrders}</span>
        <span className="mr-auto truncate">
          {developer} — <span dir="ltr">{phone}</span>
        </span>
      </footer>
    </div>
  );
}
