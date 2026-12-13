import Link from "next/link";
import { Icon } from "./Icon";
import { BookCover } from "./BookCover";
import { ActionButton, PdfPreview } from "./Interactive";
import { currency, num } from "@/lib/format";
import { calculatePrice, physicalSheets } from "@/lib/pricing";
import type { BookRow } from "@/lib/queries";
import type { PricingConfig } from "@/lib/pricing";
import { toggleFavorite } from "@/app/actions";

export function BookCard({
  book,
  pricing,
  teacherDiscount = 0,
}: {
  book: BookRow;
  pricing: PricingConfig;
  teacherDiscount?: number;
}) {
  const sides = "duplex" as const;
  const breakdown = calculatePrice(
    {
      pages: book.pages,
      sides,
      colorMode: book.isColor ? "color" : "bw",
      quantity: 1,
      bindingType: "auto",
      coverType: "plastic",
      priceOverride: book.priceOverride,
      teacherDiscountRate: teacherDiscount,
    },
    pricing,
  );

  return (
    <article className="card flex flex-col overflow-hidden">
      <div className="p-2 pb-0">
        <BookCover
          title={book.title}
          subject={book.subjectName}
          teacher={book.teacherName}
          tone={book.coverTone}
          pages={book.pages}
          isColor={book.isColor}
          isSolved={book.isSolved}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-start justify-between gap-1">
          <Link href={`/books/${book.id}`} className="line-clamp-1 text-[0.86rem] font-extrabold hover:underline">
            {book.title}
          </Link>
          {book.isFavorite && <Icon name="star" className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />}
        </div>
        <p className="truncate text-[0.68rem]" style={{ color: "var(--ink-soft)" }}>
          {book.teacherName ?? "بدون معلم"} · {book.subjectName ?? "بدون مادة"} · {book.gradeName ?? "—"}
        </p>
        <div className="flex flex-wrap gap-1">
          {book.academicYear && <span className="badge">{book.academicYear}</span>}
          {book.isSolved && <span className="badge badge-success">محلول</span>}
          <span className={`badge ${book.isColor ? "badge-accent" : ""}`}>{book.isColor ? "ملون" : "أبيض وأسود"}</span>
          {book.isBooklet && <span className="badge badge-primary">مذكرة</span>}
          {Number(book.partCount) > 0 && <span className="badge badge-primary">{Number(book.partCount)} جزء</span>}
        </div>
        {book.printingNotes && (
          <p className="line-clamp-1 rounded-md px-1.5 py-1 text-[0.62rem]" style={{ background: "var(--accent-soft)", color: "var(--ink)" }}>
            🖨 {book.printingNotes}
          </p>
        )}
        <div className="mt-auto grid grid-cols-3 gap-1 border-t pt-1.5 text-center text-[0.6rem]" style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}>
          <div>
            <p className="font-bold" style={{ color: "var(--ink)" }}>{num(book.pages)}</p>
            صفحة
          </div>
          <div>
            <p className="font-bold" style={{ color: "var(--ink)" }}>{physicalSheets(book.pages, sides)}</p>
            فرخ
          </div>
          <div>
            <p className="font-bold" style={{ color: "var(--primary)" }}>{currency(breakdown.listUnit)}</p>
            سعر مقترح
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {book.pdfFileId ? (
            <PdfPreview fileId={book.pdfFileId} title={book.title} pages={book.pages} label="معاينة" />
          ) : (
            <Link href={`/books/${book.id}/edit`} className="btn btn-ghost btn-xs">
              <Icon name="upload" className="h-3.5 w-3.5" />
              ارفع PDF
            </Link>
          )}
          <Link href={`/orders/new?book=${book.id}`} className="btn btn-primary btn-xs">
            <Icon name="plus" className="h-3.5 w-3.5" />
            للسلة
          </Link>
          <Link href={`/books/${book.id}`} className="btn btn-ghost btn-xs">تقسيم</Link>
          <Link href={`/books/${book.id}/edit`} className="btn btn-ghost btn-xs">تعديل</Link>
          <ActionButton action={toggleFavorite.bind(null, book.id)} label="★" variant="ghost" className="!ml-0" />
        </div>
        <p className="text-[0.58rem]" style={{ color: "var(--ink-soft)" }}>
          طُبع {book.printCount} مرة · تحديث {new Date(book.updatedAt).toLocaleDateString("ar-EG-u-nu-latn")}
        </p>
      </div>
    </article>
  );
}
