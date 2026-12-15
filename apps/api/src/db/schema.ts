import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

// 授業マスタ（ADR 0009）。正は手書きの SQL（apps/api/migrations/0001_create_course_master.sql）。
// drizzle-kit でマイグレーションを生成しない。テーブルを変えたらマイグレーションとこのファイルを同じ PR で変える。

export const terms = sqliteTable("terms", {
  id: text("id").primaryKey(),
  year: integer("year").notNull(),
  semester: text("semester", { enum: ["spring", "fall"] }).notNull(),
});

export const departments = sqliteTable("departments", {
  code: text("code").primaryKey(),
  faculty: text("faculty").notNull(),
  campus: text("campus", { enum: ["yokohama", "setagaya"] }).notNull(),
  name: text("name").notNull(),
  shortName: text("short_name").unique(),
});

export const subjects = sqliteTable("subjects", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  credits: real("credits"),
  category: text("category"),
});

export const courses = sqliteTable(
  "courses",
  {
    id: integer("id").primaryKey(),
    termId: text("term_id")
      .notNull()
      .references(() => terms.id),
    code: text("code").notNull(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id),
    campus: text("campus", { enum: ["yokohama", "setagaya"] }).notNull(),
    name: text("name").notNull(),
    isRetake: integer("is_retake", { mode: "boolean" }).notNull(),
    classLabel: text("class_label"),
    note: text("note"),
    removedAt: text("removed_at"),
  },
  (t) => [unique().on(t.termId, t.code), index("courses_subject_id").on(t.subjectId)],
);

export const courseSlots = sqliteTable(
  "course_slots",
  {
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    quarter: text("quarter", { enum: ["Q1", "Q2", "Q3", "Q4"] }).notNull(),
    day: text("day", { enum: ["mon", "tue", "wed", "thu", "fri", "sat"] }).notNull(),
    period: integer("period").notNull(),
    room: text("room"),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.quarter, t.day, t.period] })],
);

export const courseInstructors = sqliteTable(
  "course_instructors",
  {
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.position] })],
);

export const courseTargets = sqliteTable(
  "course_targets",
  {
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    departmentCode: text("department_code")
      .notNull()
      .references(() => departments.code),
    year: integer("year").notNull(),
    eligibilityNote: text("eligibility_note"),
  },
  (t) => [
    primaryKey({ columns: [t.courseId, t.departmentCode, t.year] }),
    index("course_targets_department").on(t.departmentCode, t.year),
  ],
);

export const courseImports = sqliteTable("course_imports", {
  id: integer("id").primaryKey(),
  termId: text("term_id")
    .notNull()
    .references(() => terms.id),
  source: text("source").notNull(),
  r2Key: text("r2_key"),
  sha256: text("sha256").notNull(),
  importedAt: text("imported_at").notNull(),
});

// ログインユーザー（ADR 0008）。正は apps/api/migrations/0007_create_users.sql。
// 個人を推測できる情報（名前・メールアドレス・学籍番号）は持たない。
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull(),
});
