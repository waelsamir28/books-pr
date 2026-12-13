import type { SVGProps } from "react";

const paths: Record<string, string> = {
  dashboard:
    "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
  books:
    "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Zm0 15A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z",
  pdf: "M6 2h8l4 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 1.5V7h3.5M8 12h8M8 16h5",
  orders:
    "M4 5h16M4 10h16M4 15h10M4 20h7M17 14l3 3-3 3",
  printing:
    "M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7v-7Z",
  sales: "M4 18V9m5 9V5m5 13v-7m5 7V7",
  inventory:
    "M3 7l9-4 9 4-9 4-9-4Zm0 0v10l9 4 9-4V7M12 11v10",
  reports:
    "M5 3h9l5 5v13H5V3Zm9 0v5h5M8 13h8M8 17h5",
  academic:
    "M12 3 2 8l10 5 10-5-10-5Zm-6 8v5l6 3 6-3v-5",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.8l2-1.5-2-3.4-2.3 1a8 8 0 0 0-3-1.7L14 2h-4l-.5 2.6a8 8 0 0 0-3 1.7l-2.3-1-2 3.4 2 1.5A8 8 0 0 0 4 12c0 .6.1 1.2.2 1.8l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 3 1.7L10 22h4l.5-2.6a8 8 0 0 0 3-1.7l2.3 1 2-3.4-2-1.5c.1-.6.2-1.2.2-1.8Z",
  star: "M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.4 6.4 20.3l1.1-6.2L3 9.7l6.2-.9L12 3Z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",
  plus: "M12 5v14M5 12h14",
  moon: "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-15v2m0 18v2M4.2 4.2l1.4 1.4m12.8 12.8 1.4 1.4M2 12h2m18 0h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  bell: "M18 16H6l1.5-3V9a4.5 4.5 0 1 1 9 0v4L18 16Zm-8 4h4",
  chevron: "M15 6l-6 6 6 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "M6 6l12 12M18 6 6 18",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  scissors: "M6 3l9 12M6 21 18 3M8 9a3 3 0 1 1-4-4 3 3 0 0 1 4 4Zm8 10a3 3 0 1 0 4-4 3 3 0 0 0-4 4Z",
  download: "M12 3v12m0 0 4-4m-4 4-4-4M4 19h16",
  upload: "M12 21V9m0 0 4 4M12 9 8 13M4 5h16",
  check: "M4 12l5 5L20 6",
  back: "M9 6l6 6-6 6",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M11 12h1v5h1",
};

export function Icon({
  name,
  className = "h-5 w-5",
  ...props
}: { name: keyof typeof paths | string; className?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name] ?? paths.info} />
    </svg>
  );
}

export function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="ALG-BOOKS">
      <defs>
        <linearGradient id="algLogoA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="algLogoB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#algLogoA)" />
      <path d="M10 14.5c4.6-2.2 8.6-1.6 14 1.4v19c-5.4-3-9.4-3.6-14-1.4v-19Z" fill="#fff" opacity="0.94" />
      <path d="M38 14.5c-4.6-2.2-8.6-1.6-14 1.4v19c5.4-3 9.4-3.6 14-1.4v-19Z" fill="#DBEAFE" />
      <path d="M27 6.5h7l-4.6 5.4H22.6L27 6.5Z" fill="url(#algLogoB)" />
      <path d="M22 31.5c3.2-1.4 5.4-1.2 8 0" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
