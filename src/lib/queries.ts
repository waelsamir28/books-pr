import { and, asc, count, desc, eq, gte, ilike, or, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import {
  academicYears,
  activityLogs,
  appSettings,
  bookParts,
  books,
  educationalStages,
  grades,
  inventoryTransactions,
  materials,
  orderItems,
  orders,
  pdfFiles,
  pdfVersions,
  pricingSettings,
  printingOperations,
  sales,
  subjects,
  teachers,
} from "@/db/schema";
import { defaultPricing, type PricingConfig } from "./pricing";

export async function getPricingConfig(): Promise<PricingConfig & { id: number }> {
  try {
    const [row] = await db.select().from(pricingSettings).where(eq(pricingSettings.id, 1)).limit(1);
    if (!row) return { ...defaultPricing, id: 1 };
    return {
      id: row.id,
      bwSingle: row.bwSingle,
      bwDuplex: row.bwDuplex,
      colorSingle: row.colorSingle,
      colorDuplex: row.colorDuplex,
      bindingSmall: row.bindingSmall,
      bindingMedium: row.bindingMedium,
      bindingLarge: row.bindingLarge,
      smallMaxSheets: row.smallMaxSheets,
      mediumMaxSheets: row.mediumMaxSheets,
      plasticCover: row.plasticCover,
      cardboardCover: row.cardboardCover,
      stapling: row.stapling,
      finishing: row.finishing,
      profitMargin: row.profitMargin,
      bulkThreshold: row.bulkThreshold,
      bulkDiscountRate: row.bulkDiscountRate,
      teacherDiscountRate: row.teacherDiscountRate,
      roundingMode: row.roundingMode as PricingConfig["roundingMode"],
      roundingStep: row.roundingStep,
    };
  } catch {
    return { ...defaultPricing, id: 1 };
  }
}

export async function getAppSettings() {
  try {
    const [row] = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
    return row ?? null;
  } catch {
    return null;
  }
}

export interface BookFilters {
  q?: string;
  subjectId?: number;
  gradeId?: number;
  teacherId?: number;
  stageId?: number;
  favorites?: boolean;
}

export async function getBooks(filters: BookFilters = {}) {
  const conditions = [];
  if (filters.q) {
    const like = `%${filters.q}%`;
    conditions.push(
      or(ilike(books.title, like), ilike(teachers.name, like), ilike(subjects.name, like)),
    );
  }
  if (filters.subjectId) conditions.push(eq(books.subjectId, filters.subjectId));
  if (filters.gradeId) conditions.push(eq(books.gradeId, filters.gradeId));
  if (filters.teacherId) conditions.push(eq(books.teacherId, filters.teacherId));
  if (filters.stageId) conditions.push(eq(books.stageId, filters.stageId));
  if (filters.favorites) conditions.push(eq(books.isFavorite, true));

  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      description: books.description,
      printingNotes: books.printingNotes,
      status: books.status,
      pages: books.pages,
      pdfFileId: books.pdfFileId,
      coverTone: books.coverTone,
      isColor: books.isColor,
      isSolved: books.isSolved,
      isBooklet: books.isBooklet,
      isFavorite: books.isFavorite,
      priceOverride: books.priceOverride,
      printCount: books.printCount,
      createdAt: books.createdAt,
      updatedAt: books.updatedAt,
      teacherId: books.teacherId,
      teacherName: teachers.name,
      subjectId: books.subjectId,
      subjectName: subjects.name,
      subjectColor: subjects.color,
      gradeId: books.gradeId,
      gradeName: grades.name,
      stageName: educationalStages.name,
      academicYear: academicYears.name,
      partCount: sql<number>`(select count(*) from ${bookParts} bp where bp.book_id = ${books.id} and bp.active = true)`,
    })
    .from(books)
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id))
    .leftJoin(grades, eq(books.gradeId, grades.id))
    .leftJoin(educationalStages, eq(books.stageId, educationalStages.id))
    .leftJoin(academicYears, eq(books.academicYearId, academicYears.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(books.updatedAt))
    .limit(200);

  return rows;
}

export type BookRow = Awaited<ReturnType<typeof getBooks>>[number];

export async function getBook(id: number) {
  const [row] = await db
    .select({
      book: books,
      teacherName: teachers.name,
      teacherDiscount: teachers.discountRate,
      subjectName: subjects.name,
      gradeName: grades.name,
      stageName: educationalStages.name,
      academicYear: academicYears.name,
      pdfOriginalName: pdfFiles.originalName,
      pdfPages: pdfFiles.pages,
      pdfSize: pdfFiles.sizeBytes,
    })
    .from(books)
    .leftJoin(teachers, eq(books.teacherId, teachers.id))
    .leftJoin(subjects, eq(books.subjectId, subjects.id))
    .leftJoin(grades, eq(books.gradeId, grades.id))
    .leftJoin(educationalStages, eq(books.stageId, educationalStages.id))
    .leftJoin(academicYears, eq(books.academicYearId, academicYears.id))
    .leftJoin(pdfFiles, eq(books.pdfFileId, pdfFiles.id))
    .where(eq(books.id, id))
    .limit(1);

  if (!row) return null;

  const parts = await db
    .select()
    .from(bookParts)
    .where(eq(bookParts.bookId, id))
    .orderBy(asc(bookParts.sortOrder), asc(bookParts.startPage));

  const versions = await db
    .select()
    .from(pdfVersions)
    .where(eq(pdfVersions.bookId, id))
    .orderBy(desc(pdfVersions.version));

  const timeline = await db
    .select()
    .from(printingOperations)
    .where(eq(printingOperations.bookId, id))
    .orderBy(desc(printingOperations.createdAt))
    .limit(10);

  return { ...row, parts, versions, timeline };
}

export async function getAcademicData() {
  const [stages, allGrades, allSubjects, allTeachers, years] = await Promise.all([
    db.select().from(educationalStages).orderBy(asc(educationalStages.sortOrder), asc(educationalStages.id)),
    db.select().from(grades).orderBy(asc(grades.sortOrder), asc(grades.id)),
    db.select().from(subjects).orderBy(asc(subjects.sortOrder), asc(subjects.id)),
    db.select().from(teachers).orderBy(asc(teachers.name)),
    db.select().from(academicYears).orderBy(desc(academicYears.id)),
  ]);
  const bookCounts = await db
    .select({ teacherId: books.teacherId, total: count() })
    .from(books)
    .groupBy(books.teacherId);
  const teacherSales = await db
    .select({
      teacherId: books.teacherId,
      revenue: sql<number>`coalesce(sum(${orderItems.lineTotal}), 0)`,
      copies: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
    })
    .from(orderItems)
    .innerJoin(books, eq(orderItems.bookId, books.id))
    .groupBy(books.teacherId);

  return {
    stages,
    grades: allGrades,
    subjects: allSubjects,
    years,
    teachers: allTeachers.map((t) => ({
      ...t,
      bookCount: Number(bookCounts.find((b) => b.teacherId === t.id)?.total ?? 0),
      revenue: Number(teacherSales.find((s) => s.teacherId === t.id)?.revenue ?? 0),
      copies: Number(teacherSales.find((s) => s.teacherId === t.id)?.copies ?? 0),
    })),
  };
}

export async function getDashboardData() {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [
    booksCount,
    partsCount,
    sheetsSum,
    todaySales,
    todayOrders,
    monthSales,
    printingCount,
    pendingOrders,
    recentBooks,
    topBooks,
    favoriteBooks,
    pendingList,
    recentPrinting,
    lowStock,
    activity,
    weekSales,
  ] = await Promise.all([
    db.select({ value: count() }).from(books),
    db.select({ value: count() }).from(bookParts),
    db.select({ value: sum(books.pages) }).from(books),
    db
      .select({
        amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
        profit: sql<number>`coalesce(sum(${sales.grossProfit}), 0)`,
        orders: count(),
      })
      .from(sales)
      .where(gte(sales.createdAt, todayStart)),
    db.select({ value: count() }).from(orders).where(gte(orders.createdAt, todayStart)),
    db
      .select({
        amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
        profit: sql<number>`coalesce(sum(${sales.grossProfit}), 0)`,
        cost: sql<number>`coalesce(sum(${sales.materialCost}), 0)`,
      })
      .from(sales)
      .where(gte(sales.createdAt, monthStart)),
    db.select({ value: count() }).from(printingOperations),
    db
      .select({ value: count() })
      .from(orders)
      .where(or(eq(orders.status, "new"), eq(orders.status, "preparing"), eq(orders.status, "ready"))),
    db.select().from(books).orderBy(desc(books.createdAt)).limit(4),
    db
      .select({
        id: books.id,
        title: books.title,
        printCount: books.printCount,
        subjectName: subjects.name,
        teacherName: teachers.name,
        coverTone: books.coverTone,
      })
      .from(books)
      .leftJoin(subjects, eq(books.subjectId, subjects.id))
      .leftJoin(teachers, eq(books.teacherId, teachers.id))
      .orderBy(desc(books.printCount))
      .limit(5),
    db
      .select({
        id: books.id,
        title: books.title,
        subjectName: subjects.name,
        teacherName: teachers.name,
        updatedAt: books.updatedAt,
        coverTone: books.coverTone,
      })
      .from(books)
      .leftJoin(subjects, eq(books.subjectId, subjects.id))
      .leftJoin(teachers, eq(books.teacherId, teachers.id))
      .where(eq(books.isFavorite, true))
      .orderBy(desc(books.updatedAt))
      .limit(5),
    db
      .select()
      .from(orders)
      .where(or(eq(orders.status, "new"), eq(orders.status, "preparing"), eq(orders.status, "ready")))
      .orderBy(desc(orders.createdAt))
      .limit(5),
    db.select().from(printingOperations).orderBy(desc(printingOperations.createdAt)).limit(6),
    db
      .select()
      .from(materials)
      .where(sql`${materials.stock} <= ${materials.lowStockThreshold}`)
      .orderBy(asc(materials.stock))
      .limit(5),
    db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(8),
    db
      .select({
        day: sql<string>`to_char(${sales.createdAt}, 'YYYY-MM-DD')`,
        amount: sql<number>`coalesce(sum(${sales.amount}), 0)`,
      })
      .from(sales)
      .where(gte(sales.createdAt, new Date(Date.now() - 6 * 86400000)))
      .groupBy(sql`to_char(${sales.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${sales.createdAt}, 'YYYY-MM-DD')`),
  ]);

  return {
    totals: {
      books: Number(booksCount[0]?.value ?? 0),
      parts: Number(partsCount[0]?.value ?? 0),
      pages: Number(sheetsSum[0]?.value ?? 0),
      todaySales: Number(todaySales[0]?.amount ?? 0),
      todaySalesOrders: Number(todaySales[0]?.orders ?? 0),
      todayProfit: Number(todaySales[0]?.profit ?? 0),
      todayOrders: Number(todayOrders[0]?.value ?? 0),
      printing: Number(printingCount[0]?.value ?? 0),
      pending: Number(pendingOrders[0]?.value ?? 0),
      monthRevenue: Number(monthSales[0]?.amount ?? 0),
      monthProfit: Number(monthSales[0]?.profit ?? 0),
      monthCost: Number(monthSales[0]?.cost ?? 0),
    },
    recentBooks,
    topBooks,
    favoriteBooks,
    pendingList,
    recentPrinting,
    lowStock,
    activity,
    weekSales: weekSales.map((w) => ({ day: w.day, amount: Number(w.amount) })),
  };
}

export async function getOrdersWithItems(limit = 60) {
  const rows = await db
    .select({
      order: orders,
      items: sql<number>`(select count(*) from ${orderItems} oi where oi.order_id = ${orders.id})`,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(limit);

  const allItems = rows.length
    ? await db
        .select()
        .from(orderItems)
        .orderBy(asc(orderItems.id))
    : [];

  return rows.map((r) => ({
    ...r.order,
    itemsCount: Number(r.items),
    items: allItems.filter((i) => i.orderId === r.order.id),
  }));
}

export async function getPrintingOperations(limit = 100) {
  return db.select().from(printingOperations).orderBy(desc(printingOperations.createdAt)).limit(limit);
}

export async function getSales(limit = 100) {
  return db.select().from(sales).orderBy(desc(sales.createdAt)).limit(limit);
}

export async function getInventory() {
  const [items, trx] = await Promise.all([
    db.select().from(materials).orderBy(asc(materials.id)),
    db
      .select({ trx: inventoryTransactions, materialName: materials.name })
      .from(inventoryTransactions)
      .leftJoin(materials, eq(inventoryTransactions.materialId, materials.id))
      .orderBy(desc(inventoryTransactions.createdAt))
      .limit(30),
  ]);
  return { items, trx };
}

export async function getPdfLibrary() {
  return db.select().from(pdfFiles).orderBy(desc(pdfFiles.createdAt)).limit(100);
}
