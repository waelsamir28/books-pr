"use client";

import { Icon } from "./Icon";

export function PrintButton({ label = "طباعة التقرير" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-ghost no-print" onClick={() => window.print()}>
      <Icon name="printing" className="h-4 w-4" />
      {label}
    </button>
  );
}
