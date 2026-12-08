import { z } from "zod";
import { daySchema, quarterSchema, termSchema } from "./course-import";
import { campusSchema, departmentSchema } from "./department";

// 授業データの配信用の形式（ADR 0007・0009）。`GET /api/courses/:term` が返し、ブラウザが保存・利用する。

/** 授業のコマ（Q × 曜限） */
export const catalogSlotSchema = z.object({
  quarter: quarterSchema,
  day: daySchema,
  period: z.int().min(1).max(7),
  room: z.string().nullable(),
});

/** 授業の受講対象（学科 × 学年） */
export const catalogTargetSchema = z.object({
  department: departmentSchema,
  year: z.int().min(1).max(6),
  /** 受講対象/再履修者科目名（原文） */
  eligibilityNote: z.string().nullable(),
});

export const catalogCourseSchema = z.object({
  /** 講義コード */
  code: z.string().min(1),
  /** 「再・」を外した科目名 */
  name: z.string().min(1),
  isRetake: z.boolean(),
  classLabel: z.string().nullable(),
  campus: campusSchema,
  subjectId: z.int(),
  credits: z.number().nonnegative().nullable(),
  category: z.string().nullable(),
  /** 担当者（並び順は時間割表の順） */
  instructors: z.array(z.string()),
  /** quarter → day → period の順 */
  slots: z.array(catalogSlotSchema),
  targets: z.array(catalogTargetSchema),
  note: z.string().nullable(),
  /** 取り込み直しで消えた授業は除外せずに返し、消えた日時を入れる */
  removedAt: z.string().nullable(),
});

/** 授業データの版。最新の `course_imports` の `id` と `sha256` の先頭16文字。例: `5-249641bf9a21db4f` */
export const catalogVersionSchema = z.string().regex(/^\d+-[0-9a-f]{16}$/);

export const courseCatalogSchema = z.object({
  schemaVersion: z.literal(1),
  term: termSchema,
  version: catalogVersionSchema,
  /** 講義コードの昇順 */
  courses: z.array(catalogCourseSchema),
});

export const termSummarySchema = z.object({
  id: termSchema,
  year: z.int(),
  semester: z.enum(["spring", "fall"]),
  version: catalogVersionSchema,
});

/** `GET /api/terms` のレスポンス。新しい順 */
export const termListSchema = z.object({
  terms: z.array(termSummarySchema),
});

export type CatalogSlot = z.infer<typeof catalogSlotSchema>;
export type CatalogTarget = z.infer<typeof catalogTargetSchema>;
export type CatalogCourse = z.infer<typeof catalogCourseSchema>;
export type CourseCatalog = z.infer<typeof courseCatalogSchema>;
export type TermSummary = z.infer<typeof termSummarySchema>;
export type TermList = z.infer<typeof termListSchema>;

/** 授業データの版を作る */
export function catalogVersion(importId: number, sha256: string): string {
  return `${importId}-${sha256.slice(0, 16)}`;
}
