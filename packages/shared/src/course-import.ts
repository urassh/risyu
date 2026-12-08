import { z } from "zod";
import { departmentSchema } from "./department";

// 授業データのインポート形式（ADR 0007）。フィールドは手書きのサンプルを作りながら確定させる。

export const quarterSchema = z.enum(["Q1", "Q2", "Q3", "Q4"]);

/** 授業データの学期（半期）。例: `2026-fall` */
export const termSchema = z.string().regex(/^\d{4}-(spring|fall)$/);

export const daySchema = z.enum(["mon", "tue", "wed", "thu", "fri", "sat"]);

export const slotSchema = z.object({
  day: daySchema,
  period: z.int().min(1).max(7),
});

export const courseSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  instructors: z.array(z.string()),
  credits: z.number().nonnegative(),
  quarters: z.array(quarterSchema).min(1),
  slots: z.array(slotSchema),
  room: z.string().nullable(),
  category: z.string(),
  targetDepartments: z.array(departmentSchema),
});

export const courseImportFileSchema = z.object({
  schemaVersion: z.literal(1),
  term: termSchema,
  generatedAt: z.iso.datetime({ offset: true }),
  source: z.string(),
  courses: z.array(courseSchema),
});

export type Quarter = z.infer<typeof quarterSchema>;
export type Term = z.infer<typeof termSchema>;
export type Day = z.infer<typeof daySchema>;
export type Slot = z.infer<typeof slotSchema>;
export type Course = z.infer<typeof courseSchema>;
export type CourseImportFile = z.infer<typeof courseImportFileSchema>;
