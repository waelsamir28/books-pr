import { BookForm } from "@/components/BookForm";
import { PageHeader } from "@/components/ui";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pdfFiles } from "@/db/schema";
import { getAcademicData } from "@/lib/queries";
import { saveBook } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function NewBookPage({
  searchParams,
}: {
  searchParams: Promise<{ pdf?: string }>;
}) {
  const { pdf } = await searchParams;
  const [academic, initial] = await Promise.all([
    getAcademicData(),
    pdf
      ? db.select().from(pdfFiles).where(eq(pdfFiles.id, pdf)).limit(1)
      : Promise.resolve([]),
  ]);
  const initialPdf = initial[0]
    ? {
        id: initial[0].id,
        originalName: initial[0].originalName,
        pages: initial[0].pages,
        sizeBytes: initial[0].sizeBytes,
      }
    : undefined;
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="المكتبة"
        title="إضافة كتاب جديد"
        subtitle="ارفع ملف PDF واستخرج بياناته تلقائيًا، ثم اربطه بالمرحلة والصف والمادة والمعلم."
      />
      <BookForm action={saveBook} academic={academic} initialPdf={initialPdf} />
    </div>
  );
}
