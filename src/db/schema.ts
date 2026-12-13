import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Academic data                                                       */
/* ------------------------------------------------------------------ */

export const educationalStages = pgTable("educational_stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const grades = pgTable(
  "grades",
  {
    id: serial("id").primaryKey(),
    stageId: integer("stage_id")
      .notNull()
      .references(() => educationalStages.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("grades_stage_idx").on(t.stageId)],
);

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#2563EB"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const teachers = pgTable(
  "teachers",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone"),
    discountRate: doublePrecision("discount_rate").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("teachers_name_idx").on(t.name)],
);

export const academicYears = pgTable("academic_years", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/* ------------------------------------------------------------------ */
/* PDF storage (physical files are kept outside the web root)          */
/* ------------------------------------------------------------------ */

export const pdfFiles = pgTable(
  "pdf_files",
  {
    id: text("id").primaryKey(),
    originalName: text("original_name").notNull(),
    storedName: text("stored_name").notNull(),
    pages: integer("pages").notNull().default(0),
    sizeBytes: integer("size_bytes").notNull().default(0),
    checksum: text("checksum").notNull().default(""),
    kind: text("kind").notNull().default("inbox"), // inbox | book | part | version
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pdf_files_checksum_idx").on(t.checksum)],
);

/* ------------------------------------------------------------------ */
/* Catalogue                                                           */
/* ------------------------------------------------------------------ */

export const books = pgTable(
  "books",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    stageId: integer("stage_id").references(() => educationalStages.id, { onDelete: "set null" }),
    gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    academicYearId: integer("academic_year_id").references(() => academicYears.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    printingNotes: text("printing_notes"),
    status: text("status").notNull().default("active"), // active | draft | archived
    pages: integer("pages").notNull().default(0),
    pdfFileId: text("pdf_file_id").references(() => pdfFiles.id, { onDelete: "set null" }),
    coverTone: text("cover_tone").notNull().default("royal"),
    isColor: boolean("is_color").notNull().default(false),
    isSolved: boolean("is_solved").notNull().default(false),
    isBooklet: boolean("is_booklet").notNull().default(false),
    isFavorite: boolean("is_favorite").notNull().default(false),
    priceOverride: doublePrecision("price_override"),
    printCount: integer("print_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("books_teacher_idx").on(t.teacherId),
    index("books_subject_idx").on(t.subjectId),
    index("books_grade_idx").on(t.gradeId),
  ],
);

export const bookParts = pgTable(
  "book_parts",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startPage: integer("start_page").notNull().default(1),
    endPage: integer("end_page").notNull().default(1),
    bindingType: text("binding_type").notNull().default("medium"), // small | medium | large
    colorMode: text("color_mode").notNull().default("bw"), // bw | color
    sides: text("sides").notNull().default("duplex"), // duplex | single
    printingNotes: text("printing_notes"),
    priceOverride: doublePrecision("price_override"),
    pdfFileId: text("pdf_file_id").references(() => pdfFiles.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("book_parts_book_idx").on(t.bookId)],
);

export const pdfVersions = pgTable(
  "pdf_versions",
  {
    id: serial("id").primaryKey(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    pdfFileId: text("pdf_file_id").references(() => pdfFiles.id, { onDelete: "set null" }),
    version: integer("version").notNull().default(1),
    label: text("label").notNull().default(""),
    pages: integer("pages").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pdf_versions_book_idx").on(t.bookId)],
);

/* ------------------------------------------------------------------ */
/* Commercial                                                          */
/* ------------------------------------------------------------------ */

export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  gradeName: text("grade_name"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    studentName: text("student_name"),
    teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    status: text("status").notNull().default("new"),
    itemsCount: integer("items_count").notNull().default(0),
    subtotal: doublePrecision("subtotal").notNull().default(0),
    discount: doublePrecision("discount").notNull().default(0),
    total: doublePrecision("total").notNull().default(0),
    materialCost: doublePrecision("material_cost").notNull().default(0),
    grossProfit: doublePrecision("gross_profit").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("orders_number_idx").on(t.orderNumber), index("orders_status_idx").on(t.status)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
    bookTitle: text("book_title").notNull(),
    partName: text("part_name"),
    quantity: integer("quantity").notNull().default(1),
    pages: integer("pages").notNull().default(0),
    sheets: integer("sheets").notNull().default(0),
    bindingType: text("binding_type").notNull().default("medium"),
    colorMode: text("color_mode").notNull().default("bw"),
    sides: text("sides").notNull().default("duplex"),
    unitPrice: doublePrecision("unit_price").notNull().default(0),
    lineTotal: doublePrecision("line_total").notNull().default(0),
    costSnapshot: jsonb("cost_snapshot").$type<Record<string, unknown>>(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    orderNumber: text("order_number").notNull(),
    studentName: text("student_name"),
    amount: doublePrecision("amount").notNull().default(0),
    discount: doublePrecision("discount").notNull().default(0),
    materialCost: doublePrecision("material_cost").notNull().default(0),
    grossProfit: doublePrecision("gross_profit").notNull().default(0),
    paymentStatus: text("payment_status").notNull().default("paid"), // paid | pending
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sales_created_idx").on(t.createdAt)],
);

export const printingOperations = pgTable(
  "printing_operations",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
    bookTitle: text("book_title").notNull(),
    partName: text("part_name"),
    pages: integer("pages").notNull().default(0),
    sheets: integer("sheets").notNull().default(0),
    copies: integer("copies").notNull().default(1),
    colorMode: text("color_mode").notNull().default("bw"),
    sides: text("sides").notNull().default("duplex"),
    status: text("status").notNull().default("prepared"),
    cost: doublePrecision("cost").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("printing_status_idx").on(t.status)],
);

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export const materials = pgTable("materials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  unit: text("unit").notNull().default("ورقة"),
  stock: doublePrecision("stock").notNull().default(0),
  unitCost: doublePrecision("unit_cost").notNull().default(0),
  lowStockThreshold: doublePrecision("low_stock_threshold").notNull().default(100),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryTransactions = pgTable(
  "inventory_transactions",
  {
    id: serial("id").primaryKey(),
    materialId: integer("material_id")
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // initial | purchase | consumption | adjustment
    quantity: doublePrecision("quantity").notNull().default(0),
    unitCost: doublePrecision("unit_cost").notNull().default(0),
    note: text("note"),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inventory_material_idx").on(t.materialId)],
);

/* ------------------------------------------------------------------ */
/* Configuration & operations                                          */
/* ------------------------------------------------------------------ */

export const pricingSettings = pgTable("pricing_settings", {
  id: integer("id").primaryKey().default(1),
  bwSingle: doublePrecision("bw_single").notNull().default(0.75),
  bwDuplex: doublePrecision("bw_duplex").notNull().default(0.6),
  colorSingle: doublePrecision("color_single").notNull().default(5),
  colorDuplex: doublePrecision("color_duplex").notNull().default(4.5),
  bindingSmall: doublePrecision("binding_small").notNull().default(8),
  bindingMedium: doublePrecision("binding_medium").notNull().default(12),
  bindingLarge: doublePrecision("binding_large").notNull().default(18),
  smallMaxSheets: integer("small_max_sheets").notNull().default(40),
  mediumMaxSheets: integer("medium_max_sheets").notNull().default(80),
  plasticCover: doublePrecision("plastic_cover").notNull().default(4),
  cardboardCover: doublePrecision("cardboard_cover").notNull().default(7),
  stapling: doublePrecision("stapling").notNull().default(2),
  finishing: doublePrecision("finishing").notNull().default(0),
  profitMargin: doublePrecision("profit_margin").notNull().default(25),
  bulkThreshold: integer("bulk_threshold").notNull().default(20),
  bulkDiscountRate: doublePrecision("bulk_discount_rate").notNull().default(10),
  teacherDiscountRate: doublePrecision("teacher_discount_rate").notNull().default(5),
  roundingMode: text("rounding_mode").notNull().default("nearest1"), // nearest1 | nearest5 | step | none
  roundingStep: doublePrecision("rounding_step").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appSettings = pgTable("app_settings", {
  id: integer("id").primaryKey().default(1),
  libraryName: text("library_name").notNull().default("مكتبة الجمال التعليمية"),
  phone: text("phone").notNull().default("01222355769"),
  developer: text("developer").notNull().default("م/ وائل الجمال"),
  defaultYear: text("default_year").notNull().default("2025/2026"),
  theme: text("theme").notNull().default("dark"),
  foxitPath: text("foxit_path")
    .notNull()
    .default("C:\\Program Files\\Foxit Software\\Foxit PDF Reader\\FoxitPDFReader.exe"),
  defaultPrinter: text("default_printer").notNull().default("Default Printer"),
  defaultDuplex: text("default_duplex").notNull().default("duplex"),
  autoBackup: boolean("auto_backup").notNull().default(true),
  autoBackupHours: integer("auto_backup_hours").notNull().default(24),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const backupHistory = pgTable("backup_history", {
  id: serial("id").primaryKey(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  kind: text("kind").notNull().default("manual"), // manual | auto
  status: text("status").notNull().default("completed"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: integer("entity_id"),
  details: text("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inboxFiles = pgTable("inbox_files", {
  id: serial("id").primaryKey(),
  pdfFileId: text("pdf_file_id").references(() => pdfFiles.id, { onDelete: "cascade" }),
  originalName: text("original_name").notNull(),
  pages: integer("pages").notNull().default(0),
  sizeBytes: integer("size_bytes").notNull().default(0),
  status: text("status").notNull().default("new"), // new | imported | ignored
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const watchFolders = pgTable("watch_folders", {
  id: serial("id").primaryKey(),
  path: text("path").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
