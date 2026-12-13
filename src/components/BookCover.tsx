import { Icon } from "./Icon";

export function BookCover({
  title,
  subject,
  teacher,
  tone = "royal",
  pages,
  isColor,
  isSolved,
  size = "md",
}: {
  title: string;
  subject?: string | null;
  teacher?: string | null;
  tone?: string;
  pages?: number;
  isColor?: boolean;
  isSolved?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const h = size === "sm" ? "h-24" : size === "lg" ? "h-56" : "h-36";
  return (
    <div className={`relative ${h} w-full overflow-hidden rounded-xl cover-tone-${tone || "royal"} book-spine`}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgba(255,255,255,0.22),transparent_55%)]" />
      <div className="absolute inset-y-0 right-0 w-2.5 bg-black/25" />
      <div className="relative flex h-full flex-col justify-between p-3 text-white">
        <div className="flex items-start justify-between gap-1">
          <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[0.56rem] font-bold backdrop-blur">ALG-BOOKS</span>
          <div className="flex gap-1">
            {isColor && <span className="rounded bg-white/25 px-1 py-0.5 text-[0.52rem] font-bold">COLOR</span>}
            {isSolved && <span className="rounded bg-amber-400 px-1 py-0.5 text-[0.52rem] font-bold text-slate-900">محلول</span>}
          </div>
        </div>
        <div>
          <p className={`line-clamp-2 font-extrabold leading-tight ${size === "sm" ? "text-[0.7rem]" : "text-[0.85rem]"}`}>{title}</p>
          {subject && <p className="mt-0.5 truncate text-[0.6rem] text-white/80">{subject}</p>}
          {teacher && <p className="truncate text-[0.58rem] text-white/65">{teacher}</p>}
        </div>
        <div className="flex items-center justify-between text-[0.56rem] text-white/70">
          <span className="flex items-center gap-1">
            <Icon name="pdf" className="h-3 w-3" />
            {pages ? `${pages} صفحة` : "بدون ملف"}
          </span>
          <span className="h-1 w-6 rounded-full bg-amber-400" />
        </div>
      </div>
    </div>
  );
}
