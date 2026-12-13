import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db";
const STORAGE = path.join(process.cwd(), ".data", "pdfs");
const pool = new Pool({ connectionString: DATABASE_URL });

const tones = ["royal", "amber", "emerald", "violet", "rose"];

async function makePdf(title, subtitle, pages) {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i += 1) {
    const page = doc.addPage([595, 842]);
    const isCover = i === 1;
    page.drawRectangle({
      x: 0,
      y: isCover ? 0 : 842 - 60,
      width: 595,
      height: isCover ? 842 : 60,
      color: isCover ? rgb(0.11, 0.23, 0.5) : rgb(0.96, 0.97, 0.99),
    });
    if (isCover) {
      page.drawText("ALG-BOOKS", { x: 60, y: 740, size: 26, font: bold, color: rgb(0.98, 0.65, 0.1) });
      page.drawText(title, { x: 60, y: 640, size: 24, font: bold, color: rgb(1, 1, 1) });
      page.drawText(subtitle, { x: 60, y: 605, size: 13, font: regular, color: rgb(0.85, 0.9, 1) });
      page.drawText("Educational Library Edition", { x: 60, y: 90, size: 11, font: regular, color: rgb(0.8, 0.85, 1) });
      page.drawText("Eng. Wael Elgammal  |  01222355769", { x: 60, y: 70, size: 10, font: regular, color: rgb(0.75, 0.8, 1) });
    } else {
      page.drawText(title, { x: 40, y: 812, size: 12, font: bold, color: rgb(0.15, 0.23, 0.36) });
      page.drawText(`Page ${i} of ${pages}`, { x: 490, y: 812, size: 9, font: regular, color: rgb(0.4, 0.45, 0.55) });
      let y = 740;
      for (let line = 0; line < 18; line += 1) {
        page.drawText(
          `${i}.${line + 1}  Sample exercise content for the ALG-BOOKS printing workflow.`,
          { x: 50, y, size: 10, font: regular, color: rgb(0.2, 0.25, 0.33) },
        );
        y -= 34;
      }
    }
    page.drawRectangle({ x: 40, y: 40, width: 515, height: 2, color: rgb(0.96, 0.65, 0.1) });
  }
  return doc.save();
}

async function splitPdf(bytes, ranges) {
  const source = await PDFDocument.load(bytes);
  const out = [];
  for (const range of ranges) {
    const doc = await PDFDocument.create();
    const indices = [];
    for (let p = range.start; p <= range.end; p += 1) indices.push(p - 1);
    const copied = await doc.copyPages(source, indices);
    copied.forEach((p) => doc.addPage(p));
    out.push({ ...range, bytes: await doc.save() });
  }
  return out;
}

async function saveFile(bytes, originalName, kind, client) {
  await mkdir(STORAGE, { recursive: true });
  const id = randomUUID();
  const storedName = `${randomUUID()}.pdf`;
  await writeFile(path.join(STORAGE, storedName), bytes);
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPageCount();
  await client.query(
    `insert into pdf_files (id, original_name, stored_name, pages, size_bytes, checksum, kind)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [id, originalName, storedName, pages, bytes.byteLength, checksum, kind],
  );
  return { id, pages };
}

async function main() {
  const client = await pool.connect();
  try {
    const existing = await client.query("select count(*)::int as count from books");
    if (existing.rows[0].count > 0) {
      console.log("Seed skipped — data already present.");
      return;
    }

    await client.query("begin");

    // Academic structure
    const stageNames = ["المرحلة الابتدائية", "المرحلة الإعدادية", "المرحلة الثانوية"];
    const stageIds = [];
    for (const [i, name] of stageNames.entries()) {
      const r = await client.query(
        "insert into educational_stages (name, sort_order) values ($1,$2) returning id",
        [name, i + 1],
      );
      stageIds.push(r.rows[0].id);
    }

    const gradePlan = [
      { stage: 0, names: ["الصف الرابع الابتدائي", "الصف الخامس الابتدائي", "الصف السادس الابتدائي"] },
      { stage: 1, names: ["الصف الأول الإعدادي", "الصف الثاني الإعدادي", "الصف الثالث الإعدادي"] },
      { stage: 2, names: ["الصف الأول الثانوي", "الصف الثاني الثانوي", "الصف الثالث الثانوي"] },
    ];
    const gradeIds = [];
    for (const plan of gradePlan) {
      for (const [i, name] of plan.names.entries()) {
        const r = await client.query(
          "insert into grades (stage_id, name, sort_order) values ($1,$2,$3) returning id",
          [stageIds[plan.stage], name, i + 1],
        );
        gradeIds.push({ id: r.rows[0].id, stageId: stageIds[plan.stage], name });
      }
    }

    const subjectNames = [
      ["اللغة العربية", "#2563EB"],
      ["الرياضيات", "#F59E0B"],
      ["العلوم", "#10B981"],
      ["اللغة الإنجليزية", "#8B5CF6"],
      ["الدراسات الاجتماعية", "#F43F5E"],
    ];
    const subjectIds = [];
    for (const [i, [name, color]] of subjectNames.entries()) {
      const r = await client.query(
        "insert into subjects (name, color, sort_order) values ($1,$2,$3) returning id",
        [name, color, i + 1],
      );
      subjectIds.push(r.rows[0].id);
    }

    const teacherPlan = [
      ["أ. محمد عبد الرحمن", "01001234567", 5],
      ["أ. سارة إبراهيم", "01112345678", 8],
      ["أ. أحمد فتحي", "01223456789", 0],
      ["أ. منى الشرقاوي", "01034567890", 10],
      ["أ. خالد السيد", "01145678901", 5],
    ];
    const teacherIds = [];
    for (const [name, phone, discount] of teacherPlan) {
      const r = await client.query(
        "insert into teachers (name, phone, discount_rate, notes) values ($1,$2,$3,$4) returning id",
        [name, phone, discount, "معلم شريك في المكتبة"],
      );
      teacherIds.push(r.rows[0].id);
    }

    const yearRes = await client.query(
      "insert into academic_years (name, is_active) values ('2025/2026', true) returning id",
    );
    const yearId = yearRes.rows[0].id;
    await client.query("insert into academic_years (name, is_active) values ('2024/2025', false)");

    // Settings
    await client.query(
      `insert into app_settings (id, library_name, phone, developer, default_year, theme)
       values (1, 'مكتبة الجمال التعليمية', '01222355769', 'م/ وائل الجمال', '2025/2026', 'dark')`,
    );
    await client.query("insert into pricing_settings (id) values (1)");

    // Materials
    const materialPlan = [
      ["ورق A4 80 جرام", "ورقة", 12000, 0.35, 2000],
      ["ورق A3 80 جرام", "ورقة", 3500, 0.7, 800],
      ["غلاف بلاستيك شفاف", "غلاف", 420, 3.5, 150],
      ["غلاف كرتون", "غلاف", 180, 6.5, 100],
      ["دبابيس تدبيس", "علبة", 35, 12, 20],
      ["شريط تجليد حلزوني", "متر", 220, 4.2, 60],
    ];
    const materialIds = [];
    for (const [name, unit, stock, unitCost, threshold] of materialPlan) {
      const r = await client.query(
        "insert into materials (name, unit, stock, unit_cost, low_stock_threshold) values ($1,$2,$3,$4,$5) returning id",
        [name, unit, stock, unitCost, threshold],
      );
      materialIds.push(r.rows[0].id);
      await client.query(
        "insert into inventory_transactions (material_id, type, quantity, unit_cost, note) values ($1,'initial',$2,$3,'رصيد افتتاحي')",
        [r.rows[0].id, stock, unitCost],
      );
    }

    // Books with generated PDFs
    const bookPlan = [
      ["مذكرة اللغة العربية — النحو والبلاغة", 0, 0, 0, 0, 84, true, true],
      ["مراجعة الرياضيات الشاملة", 1, 3, 1, 1, 56, false, true],
      ["العلوم — الترم الأول", 1, 4, 2, 2, 32, true, false],
      ["English Grammar Booster", 2, 6, 3, 3, 120, false, false],
      ["الدراسات الاجتماعية — جغرافيا مصر", 2, 7, 4, 4, 44, true, true],
      ["اللغة العربية — القراءة والنصوص", 0, 1, 0, 0, 28, false, false],
      ["الرياضيات — الهندسة الفراغية", 2, 8, 1, 1, 64, false, true],
      ["العلوم المتكاملة — مراجعة نهائية", 2, 6, 2, 3, 38, true, false],
      ["English Workbook — Primary", 0, 2, 3, 4, 24, false, false],
      ["مراجعة الدراسات — ليلة الامتحان", 1, 5, 4, 0, 20, false, true],
    ];

    const bookIds = [];
    for (const [index, plan] of bookPlan.entries()) {
      const [title, stageIdx, gradeIdx, subjIdx, teacherIdx, pages, isColor, isSolved] = plan;
      const grade = gradeIds[gradeIdx];
      const latinSubjects = ["Arabic Language", "Mathematics", "Science", "English", "Social Studies"];
      const pdfTitle = `${latinSubjects[subjIdx]} Notes #${index + 1}`;
      const bytes = await makePdf(pdfTitle, `Grade level ${gradeIdx + 1} - ${pages} pages`, pages);
      const file = await saveFile(bytes, `${title}.pdf`, "book", client);

      const r = await client.query(
        `insert into books
         (title, teacher_id, stage_id, grade_id, subject_id, academic_year_id, description, printing_notes,
          status, pages, pdf_file_id, cover_tone, is_color, is_solved, is_booklet, is_favorite, print_count)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9,$10,$11,$12,$13,$14,$15,$16) returning id`,
        [
          title,
          teacherIds[teacherIdx],
          stageIds[stageIdx],
          grade.id,
          subjectIds[subjIdx],
          yearId,
          "مذكرة تعليمية معتمدة من المكتبة — تشمل شرحًا وأسئلة وتدريبات محلولة.",
          index % 3 === 0 ? "الغلاف كرتون والتجليد كبير" : "غلاف بلاستيك شفاف + تدبيس",
          pages,
          file.id,
          tones[index % tones.length],
          isColor,
          isSolved,
          index % 4 === 0,
          index % 3 === 0,
          Math.floor(Math.random() * 24) + 2,
        ],
      );
      const bookId = r.rows[0].id;
      bookIds.push({ id: bookId, pages, title });
      await client.query(
        "insert into pdf_versions (book_id, pdf_file_id, version, label, pages) values ($1,$2,1,'النسخة الأصلية',$3)",
        [bookId, file.id, pages],
      );
      await client.query(
        "insert into inventory_transactions (material_id, type, quantity, unit_cost, note) values ($1,'purchase',10,0.35,'إضافة مخزون دورية')",
        [materialIds[0]],
      );
    }

    // Split the first two books into real parts
    for (const bookIndex of [0, 3]) {
      const book = bookIds[bookIndex];
      const fileRow = await client.query("select * from pdf_files where id = (select pdf_file_id from books where id=$1)", [book.id]);
      const storedPath = path.join(STORAGE, fileRow.rows[0].stored_name);
      const { readFile } = await import("node:fs/promises");
      const bytes = await readFile(storedPath);
      const total = book.pages;
      const q = Math.ceil(total / 3);
      const ranges = [
        { name: "الجزء الأول", start: 1, end: q },
        { name: "الجزء الثاني", start: q + 1, end: Math.min(total, q * 2) },
        { name: "الجزء الثالث", start: Math.min(total, q * 2) + 1, end: total },
      ];
      const parts = await splitPdf(bytes, ranges);
      for (const [i, part] of parts.entries()) {
        const partFile = await saveFile(part.bytes, `${book.title} - ${part.name}.pdf`, "part", client);
        await client.query(
          `insert into book_parts
           (book_id, name, start_page, end_page, binding_type, color_mode, sides, printing_notes, pdf_file_id, sort_order)
           values ($1,$2,$3,$4,$5,$6,'duplex',$7,$8,$9)`,
          [
            book.id,
            part.name,
            part.start,
            part.end,
            part.end - part.start < 40 ? "small" : "medium",
            bookIndex === 0 ? "bw" : "color",
            i === 0 ? "يبدأ الجزء بمراجعة سريعة" : "",
            partFile.id,
            i + 1,
          ],
        );
      }
    }

    // Orders + items + sales + printing operations
    const orderPlan = [
      ["أحمد محمود", "completed", 1, ["الجزء الأول", null], 2],
      ["منة الله سامي", "completed", 2, [null, null], 1],
      ["يوسف عبد الله", "preparing", 3, ["الجزء الثاني", null], 1],
      ["سلمى حسن", "new", 4, [null, null], 3],
      ["كريم مصطفى", "delivered", 0, ["الجزء الأول", "الجزء الثالث"], 1],
      ["نور الدين طارق", "printing", 6, [null, null], 2],
    ];

    let orderSeq = 1;
    for (const [studentName, status, bookIdx, partNames, qty] of orderPlan) {
      const book = bookIds[bookIdx];
      const pages = book.pages;
      const sheets = Math.ceil(pages / 2) * qty;
      const unitPrice = Math.round((sheets * 0.9 + 12 + 4) * 1.25);
      const lineTotal = unitPrice * qty;
      const cost = Math.round(sheets * 0.6 + 16);
      const orderNumber = `ALG-20260101-${1000 + orderSeq}`;
      orderSeq += 1;
      const confirmed = ["completed", "delivered"].includes(status);
      const orderRes = await client.query(
        `insert into orders
         (order_number, student_name, status, items_count, subtotal, discount, total, material_cost, gross_profit, notes, confirmed_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
        [
          orderNumber,
          studentName,
          status,
          1,
          lineTotal,
          Math.round(lineTotal * 0.05),
          Math.round(lineTotal * 0.95),
          cost,
          Math.round(lineTotal * 0.95) - cost,
          "تسليم بمقر المكتبة",
          confirmed ? new Date() : null,
        ],
      );
      const orderId = orderRes.rows[0].id;
      await client.query(
        `insert into order_items
         (order_id, book_id, book_title, part_name, quantity, pages, sheets, binding_type, color_mode, sides, unit_price, line_total, cost_snapshot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'duplex',$10,$11,$12)`,
        [
          orderId,
          book.id,
          book.title,
          partNames[0] ?? null,
          qty,
          pages,
          Math.ceil(pages / 2),
          sheets > 80 ? "large" : "medium",
          bookIdx % 3 === 0 ? "color" : "bw",
          unitPrice,
          lineTotal,
          JSON.stringify({ seeded: true, materialCost: cost }),
        ],
      );
      if (confirmed) {
        await client.query(
          `insert into sales (order_id, order_number, student_name, amount, discount, material_cost, gross_profit, payment_status, created_at)
           values ($1,$2,$3,$4,$5,$6,$7,'paid', now() - ($8 || ' days')::interval)`,
          [orderId, orderNumber, studentName, Math.round(lineTotal * 0.95), Math.round(lineTotal * 0.05), cost, Math.round(lineTotal * 0.95) - cost, orderSeq],
        );
      }
      await client.query(
        `insert into printing_operations
         (order_id, book_id, book_title, pages, sheets, copies, color_mode, sides, status, cost, notes, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,'duplex',$8,$9,$10, now() - ($11 || ' days')::interval)`,
        [
          orderId,
          book.id,
          book.title,
          pages,
          sheets,
          qty,
          bookIdx % 3 === 0 ? "color" : "bw",
          confirmed ? "completed" : status === "printing" ? "opened" : "prepared",
          lineTotal,
          `طلب ${orderNumber}`,
          orderSeq,
        ],
      );
    }

    // Extra sales for the last 10 days (daily report chart)
    const today = new Date();
    for (let i = 0; i < 10; i += 1) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const amount = 320 + Math.floor(Math.random() * 900);
      const cost = Math.round(amount * 0.52);
      await client.query(
        `insert into sales (order_number, student_name, amount, discount, material_cost, gross_profit, payment_status, created_at)
         values ($1,$2,$3,$4,$5,$6,'paid',$7)`,
        [
          `ALG-WALKIN-${2000 + i}`,
          ["عميل نقدي", "طالب زائر", "مدرسة النور", "عميل نقدي"][i % 4],
          amount,
          Math.round(amount * 0.03),
          cost,
          amount - cost,
          d,
        ],
      );
    }

    await client.query(
      "insert into activity_logs (action, entity, entity_id, details) values ('seed','database',null,'تهيئة بيانات تجريبية شاملة للمكتبة')",
    );

    await client.query("commit");
    console.log("Seed completed: academic data, 10 books, PDFs, parts, orders, sales, inventory.");
  } catch (error) {
    await client.query("rollback");
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
