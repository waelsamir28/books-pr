import type { Metadata } from "next";
import type { ReactNode } from "react";
import { and, count, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, materials, orders } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ALG-BOOKS | نظام إدارة المكتبة والطباعة",
  description:
    "ALG-BOOKS — نظام احترافي لإدارة الكتب التعليمية والمذكرات وتقسيم PDF والطباعة وطلبات الطلاب والتكاليف والمخزون والمبيعات. م/ وائل الجمال.",
};

const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('alg-theme') || 'dark';
    if (t === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

async function loadShellData() {
  try {
    const [settings] = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
    const [{ value: pending }] = await db
      .select({ value: count() })
      .from(orders)
      .where(and(eq(orders.status, "new")));
    const [{ value: preparing }] = await db
      .select({ value: count() })
      .from(orders)
      .where(and(eq(orders.status, "preparing")));
    const [{ value: low }] = await db
      .select({ value: count() })
      .from(materials)
      .where(lte(materials.stock, materials.lowStockThreshold));

    return {
      libraryName: settings?.libraryName ?? "مكتبة الجمال التعليمية",
      phone: settings?.phone ?? "01222355769",
      developer: settings?.developer ?? "م/ وائل الجمال",
      pendingOrders: Number(pending ?? 0) + Number(preparing ?? 0),
      alerts: Number(low ?? 0),
    };
  } catch {
    return {
      libraryName: "مكتبة الجمال التعليمية",
      phone: "01222355769",
      developer: "م/ وائل الجمال",
      pendingOrders: 0,
      alerts: 0,
    };
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const shell = await loadShellData();

  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <AppShell {...shell}>{children}</AppShell>
      </body>
    </html>
  );
}
