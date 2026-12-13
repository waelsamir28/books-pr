import { notFound } from "next/navigation";
import { BookForm } from "@/components/BookForm";
import { PageHeader } from "@/components/ui";
import { getAcademicData, getBook } from "@/lib/queries";
import { saveBook } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function EditBookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookId = Number(id);
  const [detail, academic] = await Promise.all([getBook(bookId), getAcademicData()]);
  if (!detail) notFound();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="المكتبة · تعديل"
        title={`تعديل: ${detail.book.title}`}
        subtitle="رفع ملف بديل يحفظ الإصدار السابق ولا يمس أسعار أو فواتير الطلبات القديمة."
      />
      <BookForm
        action={saveBook}
        academic={academic}
        book={{
          id: detail.book.id,
          title: detail.book.title,
          teacherId: detail.book.teacherId,
          stageId: detail.book.stageId,
          gradeId: detail.book.gradeId,
          subjectId: detail.book.subjectId,
          academicYearId: detail.book.academicYearId,
          description: detail.book.description,
          printingNotes: detail.book.printingNotes,
          status: detail.book.status,
          pages: detail.book.pages,
          coverTone: detail.book.coverTone,
          isColor: detail.book.isColor,
          isSolved: detail.book.isSolved,
          isBooklet: detail.book.isBooklet,
          priceOverride: detail.book.priceOverride,
          pdfFileId: detail.book.pdfFileId,
        }}
      />
    </div>
  );
}
