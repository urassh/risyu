import { z } from "zod";
import { type Term, termSchema } from "./course-import";

// 学生の時間割（ADR 0010）。ログイン時は vault `term/<年度>-<Q>` の暗号化前の中身、ゲストは localStorage にそのまま保存する。

/** 時間割の Q。例: `2026-3q` */
export const timetableQuarterSchema = z.string().regex(/^\d{4}-[1-4]q$/);

/** 授業マスタへの参照。学期と講義コードで1つの授業に決まる（ADR 0009 の `UNIQUE(term_id, code)`） */
export const courseRefSchema = z.object({
  term: termSchema,
  code: z.string().min(1),
});

/**
 * 時間割のコマの背景色（ADR 0017）。色の id（例: `lavender`）を持ち、実際の色は画面側で決める。
 * 知らない id も受け入れる（新しい色を足しても、古い画面で時間割ごと読めなくならないように）。
 */
export const courseColorSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(32);

/** 時間割に入れた授業。授業マスタへの参照と、本人が決めた表示の設定 */
export const timetableCourseSchema = courseRefSchema.extend({
  /** 背景色。無ければ既定の色 */
  color: courseColorSchema.optional(),
});

export const timetableSchema = z
  .object({
    schemaVersion: z.literal(1),
    quarter: timetableQuarterSchema,
    /** この Q に TAP で留学しているか */
    tap: z.boolean(),
    courses: z.array(timetableCourseSchema),
  })
  .superRefine((value, ctx) => {
    const term = termOfQuarter(value.quarter);
    const seen = new Set<string>();
    value.courses.forEach((course, index) => {
      if (course.term !== term) {
        ctx.addIssue({
          code: "custom",
          path: ["courses", index, "term"],
          message: `${value.quarter} の授業は ${term} の授業データを参照する`,
        });
      }
      const key = `${course.term}/${course.code}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["courses", index],
          message: `授業が重複している: ${key}`,
        });
      }
      seen.add(key);
    });
  });

export type TimetableQuarter = z.infer<typeof timetableQuarterSchema>;
export type CourseRef = z.infer<typeof courseRefSchema>;
export type CourseColor = z.infer<typeof courseColorSchema>;
export type TimetableCourse = z.infer<typeof timetableCourseSchema>;
export type Timetable = z.infer<typeof timetableSchema>;

/** Q から授業データの学期を求める（1q・2q → spring、3q・4q → fall） */
export function termOfQuarter(quarter: TimetableQuarter): Term {
  const [year, q] = quarter.split("-");
  return `${year}-${q === "1q" || q === "2q" ? "spring" : "fall"}`;
}
