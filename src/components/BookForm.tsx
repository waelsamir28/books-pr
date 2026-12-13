"use client";

import { useState } from "react";
import { ActionForm, UploadWidget } from "./Interactive";
import { Icon } from "./Icon";
import { coverTones } from "@/lib/format";

interface Option {
  id: number;
  name: string;
  stageId?: number;
}

interface AcademicOptions {
  stages: Option[];
  grades: Option[];
  subjects: Option[];
  teachers: Option[];
  years: Option[];
}

interface BookFormProps {
  action: (fd: FormData) => Promise<{ ok: boolean; message: string; id?: number }>;
  academic: AcademicOptions;
  book?: {
    id: number;
    title: string;
    teacherId: number | null;
    stageId: number | null;
    gradeId: number | null;
    subjectId: number | null;
    academicYearId: number | null;
    description: string | null;
    printingNotes: string | null;
    status: string;
    pages: number;
    coverTone: string;
    isColor: boolean;
    isSolved: boolean;
    isBooklet: boolean;
    priceOverride: number | null;
    pdfFileId?: string | null;
  };
  initialPdf?: { id: string; originalName: string; pages: number; sizeBytes: number };
}

export function BookForm({ action, academic, book, initialPdf }: BookFormProps) {
  const [stageId, setStageId] = useState<string>(book?.stageId ? String(book.stageId) : "");
  const [tone, setTone] = useState(book?.coverTone ?? "royal");
  const [pages, setPages] = useState(book?.pages ?? initialPdf?.pages ?? 0);
  const [title, setTitle] = useState(book?.title ?? "");
  const [subject, setSubject] = useState(book?.subjectId ? String(book.subjectId) : "");

  const grades = stageId ? academic.grades.filter((g) => String(g.stageId) === stageId) : academic.grades;
  const subjectName = academic.subjects.find((s) => String(s.id) === subject)?.name ?? "";

  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <div className="surface p-4">
        <ActionForm action={action} submitLabel={book ? "تحديث الكتاب" : "حفظ الكتاب"} resetOnSuccess={!book}>
          {book && <input type="hidden" name="id" value={book.id} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">عنوان الكتاب / المذكرة *</label>
              <input name="title" required defaultValue={book?.title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="مثال: مذكرة اللغة العربية — الوحدة الأولى" />
            </div>
            <div>
              <label className="label">المعلم</label>
              <select name="teacherId" defaultValue={book?.teacherId ?? ""} className="select">
                <option value="">— اختر المعلم —</option>
                {academic.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">أو أضف معلمًا جديدًا</label>
              <input name="newTeacher" className="input" placeholder="اسم المعلم الجديد" />
            </div>
            <div>
              <label className="label">المرحلة التعليمية</label>
              <select name="stageId" value={stageId} onChange={(e) => setStageId(e.target.value)} className="select">
                <option value="">— اختر المرحلة —</option>
                {academic.stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">الصف</label>
              <select name="gradeId" defaultValue={book?.gradeId ?? ""} className="select">
                <option value="">— اختر الصف —</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">المادة</label>
              <select name="subjectId" value={subject} onChange={(e) => setSubject(e.target.value)} className="select">
                <option value="">— اختر المادة —</option>
                {academic.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">العام الدراسي</label>
              <select name="academicYearId" defaultValue={book?.academicYearId ?? ""} className="select">
                <option value="">— اختر العام —</option>
                {academic.years.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">عدد الصفحات (يُقرأ تلقائيًا من PDF)</label>
              <input name="pages" type="number" min={0} value={pages} onChange={(e) => setPages(Number(e.target.value) || 0)} className="input" />
            </div>
            <div>
              <label className="label">سعر بيع ثابت (اختياري)</label>
              <input name="priceOverride" type="number" step="0.5" min={0} defaultValue={book?.priceOverride ?? ""} className="input" placeholder="اتركه فارغًا للحساب التلقائي" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">وصف الكتاب</label>
              <textarea name="description" rows={2} defaultValue={book?.description ?? ""} className="textarea" placeholder="وصف مختصر للمحتوى" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">ملاحظات الطباعة</label>
              <textarea name="printingNotes" rows={2} defaultValue={book?.printingNotes ?? ""} className="textarea" placeholder="مثال: الغلاف كرتون، التجليد كبير، تدبيس منتصف" />
            </div>
            <div className="sm:col-span-2">
              <UploadWidget label="ملف PDF الأصلي (اختياري عند التعديل)" initial={initialPdf ? { ...initialPdf, duplicate: false } : undefined} />
            </div>
            <div>
              <label className="label">حالة الكتاب</label>
              <select name="status" defaultValue={book?.status ?? "active"} className="select">
                <option value="active">منشور</option>
                <option value="draft">مسودة</option>
                <option value="archived">مؤرشف</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[0.7rem] font-semibold" style={{ borderColor: "var(--line)" }}>
                <input type="checkbox" name="isColor" defaultChecked={book?.isColor} /> ملون
              </label>
              <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[0.7rem] font-semibold" style={{ borderColor: "var(--line)" }}>
                <input type="checkbox" name="isSolved" defaultChecked={book?.isSolved} /> محلول
              </label>
              <label className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[0.7rem] font-semibold" style={{ borderColor: "var(--line)" }}>
                <input type="checkbox" name="isBooklet" defaultChecked={book?.isBooklet} /> مذكرة
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="label">لون الغلاف</label>
              <input type="hidden" name="coverTone" value={tone} />
              <div className="flex gap-2">
                {coverTones.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`h-8 w-12 rounded-lg cover-tone-${t} ${tone === t ? "ring-2 ring-offset-2" : "opacity-70"}`}
                    style={{ boxShadow: tone === t ? "0 0 0 2px var(--primary)" : undefined }}
                    aria-label={t}
                  />
                ))}
              </div>
            </div>
          </div>
        </ActionForm>
      </div>

      <div className="space-y-3">
        <div className={`relative h-64 overflow-hidden rounded-2xl cover-tone-${tone} book-spine p-4 text-white shadow-xl`}>
          <div className="flex items-center justify-between">
            <span className="rounded-md bg-white/20 px-2 py-0.5 text-[0.6rem] font-bold">ALG-BOOKS</span>
            <Icon name="books" className="h-5 w-5 opacity-80" />
          </div>
          <div className="absolute bottom-4 right-4 left-4">
            <p className="line-clamp-3 text-[1rem] font-extrabold leading-tight">{title || "عنوان الكتاب"}</p>
            <p className="mt-1 text-[0.7rem] text-white/80">{subjectName || "المادة"} · {pages || 0} صفحة</p>
            <div className="mt-2 h-1 w-10 rounded bg-amber-400" />
          </div>
        </div>
        <div className="surface p-3 text-[0.72rem]" style={{ color: "var(--ink-soft)" }}>
          <p className="mb-1 font-bold" style={{ color: "var(--ink)" }}>تلميحات سريعة</p>
          <ul className="list-inside list-disc space-y-1 leading-relaxed">
            <li>ارفع PDF ليُستخرج عدد الصفحات ويُكتشف التكرار تلقائيًا.</li>
            <li>أضف المعلم من قاعدة البيانات أو اكتب اسمًا جديدًا ليُضاف فورًا.</li>
            <li>بعد الحفظ يمكنك تقسيم الكتاب إلى أجزاء بأسعار وتجليد مستقل.</li>
            <li>السعر الفارغ يعني حساب تلقائي من محرك التسعير.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
