import Link from "next/link";
import { Icon } from "@/components/Icon";
import { BookCard } from "@/components/BookCard";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { getAcademicData, getBooks, getPricingConfig } from "@/lib/queries";
import { num } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BooksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; subjectId?: string; gradeId?: string; stageId?: string; teacherId?: string; favorites?: string }>;
}) {
  const params = await searchParams;
  const [books, academic, pricing] = await Promise.all([
    getBooks({
      q: params.q,
      subjectId: params.subjectId ? Number(params.subjectId) : undefined,
      gradeId: params.gradeId ? Number(params.gradeId) : undefined,
      stageId: params.stageId ? Number(params.stageId) : undefined,
      teacherId: params.teacherId ? Number(params.teacherId) : undefined,
      favorites: params.favorites === "1",
    }),
    getAcademicData(),
    getPricingConfig(),
  ]);

  const totalPages = books.reduce((s, b) => s + b.pages, 0);
  const withPdf = books.filter((b) => b.pdfFileId).length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="إدارة المكتبة"
        title="الكتب والمذكرات وأجزاء الطباعة"
        subtitle="تنظيم هرمي: المرحلة → الصف → المادة → المعلم → الكتاب → الأجزاء. اضغط على كتاب لعرض ملفه وتقسيمه."
        actions={
          <>
            <Link href="/books/new" className="btn btn-primary">
              <Icon name="plus" className="h-4 w-4" />
              كتاب جديد
            </Link>
            <Link href="/studio" className="btn btn-ghost">
              <Icon name="upload" className="h-4 w-4" />
              استيراد PDF
            </Link>
            <Link href={params.favorites === "1" ? "/books" : "/books?favorites=1"} className={`btn ${params.favorites === "1" ? "btn-accent" : "btn-ghost"}`}>
              <Icon name="star" className="h-4 w-4" />
              المفضلة
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <StatCard label="كتب معروضة" value={num(books.length)} icon="books" />
        <StatCard label="إجمالي الصفحات" value={num(totalPages)} icon="pdf" tone="accent" />
        <StatCard label="ملفات PDF مرتبطة" value={num(withPdf)} icon="check" tone="success" />
        <StatCard label="أجزاء مستقلة" value={num(books.reduce((s, b) => s + Number(b.partCount), 0))} icon="scissors" tone="primary" />
      </div>

      <form className="surface flex flex-wrap items-end gap-2 p-3" action="/books">
        <div className="min-w-[180px] flex-1">
          <label className="label">بحث</label>
          <input name="q" defaultValue={params.q ?? ""} className="input" placeholder="عنوان الكتاب أو المعلم أو المادة" />
        </div>
        <div>
          <label className="label">المرحلة</label>
          <select name="stageId" defaultValue={params.stageId ?? ""} className="select !w-auto">
            <option value="">الكل</option>
            {academic.stages.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">الصف</label>
          <select name="gradeId" defaultValue={params.gradeId ?? ""} className="select !w-auto">
            <option value="">الكل</option>
            {academic.grades.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">المادة</label>
          <select name="subjectId" defaultValue={params.subjectId ?? ""} className="select !w-auto">
            <option value="">الكل</option>
            {academic.subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">المعلم</label>
          <select name="teacherId" defaultValue={params.teacherId ?? ""} className="select !w-auto">
            <option value="">الكل</option>
            {academic.teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          <Icon name="search" className="h-4 w-4" />
          تصفية
        </button>
        <Link href="/books" className="btn btn-ghost">إعادة تعيين</Link>
      </form>

      {books.length === 0 ? (
        <EmptyState
          icon="books"
          title="لا توجد كتب مطابقة"
          description="ابدأ بإضافة كتاب أو استيراد ملف PDF من استوديو PDF، ثم حدد البيانات الأكاديمية وأجزاء التقسيم."
          action={<Link href="/books/new" className="btn btn-primary btn-xs mt-2">إضافة أول كتاب</Link>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {books.map((book) => (
            <BookCard key={book.id} book={book} pricing={pricing} />
          ))}
        </div>
      )}
    </div>
  );
}
