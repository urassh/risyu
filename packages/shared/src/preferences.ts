import { z } from "zod";
import { type Quarter, quarterSchema, type Term, termSchema } from "./course-import";
import { type Department, departmentSchema } from "./department";

// ゲストが絞り込みで選んだ学科（ADR 0011）。localStorage に置き、絞り込みの既定にだけ使う。

export const DEPARTMENT_PREFERENCE_KEY = "risyu:preferences:departments";

export const departmentPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  departments: z.array(departmentSchema),
});

export type DepartmentPreference = z.infer<typeof departmentPreferenceSchema>;

/** 保存されている値を読む。読めない・形式が違えば空（未選択） */
export function parseDepartmentPreference(value: unknown): Department[] {
  const result = departmentPreferenceSchema.safeParse(value);
  return result.success ? [...new Set(result.data.departments)] : [];
}

export function departmentPreference(departments: Department[]): DepartmentPreference {
  return { schemaVersion: 1, departments: [...new Set(departments)] };
}

// 時間割の表示（学期ごとに、選んだ Q と、スマートフォンで開いている Q のタブ）。
// 画面の表示の状態だけで、個人を推測できる情報は入れない。

export const TIMETABLE_VIEW_PREFERENCE_KEY = "risyu:preferences:timetable-view";

export const timetableViewSchema = z.object({
  /** 学期の選択で選んだ Q。null は学期の両方の Q */
  quarter: quarterSchema.nullable(),
  /** 両方の Q を出すとき、スマートフォンで開いている Q のタブ */
  tab: quarterSchema.nullable(),
});

export const timetableViewPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  /** 学期（例: 2026-fall）ごとの表示 */
  terms: z.record(termSchema, timetableViewSchema),
});

export type TimetableView = z.infer<typeof timetableViewSchema>;
export type TimetableViewPreference = z.infer<typeof timetableViewPreferenceSchema>;

export const emptyTimetableView: TimetableView = { quarter: null, tab: null };

/** 保存されている値を読む。読めない・形式が違えば空 */
export function parseTimetableViewPreference(value: unknown): TimetableViewPreference {
  const result = timetableViewPreferenceSchema.safeParse(value);
  return result.success ? result.data : { schemaVersion: 1, terms: {} };
}

/** 学期の表示を書き換えた値 */
export function withTimetableView(
  preference: TimetableViewPreference,
  term: Term,
  view: Partial<TimetableView>,
): TimetableViewPreference {
  const current = preference.terms[term] ?? emptyTimetableView;
  return { schemaVersion: 1, terms: { ...preference.terms, [term]: { ...current, ...view } } };
}

// 授業を探すの絞り込みで選んだ Q（学期ごと）。時間割の表示と同じく、次回の既定にだけ使う。

export const SEARCH_QUARTERS_PREFERENCE_KEY = "risyu:preferences:search-quarters";

export const searchQuartersPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  terms: z.record(termSchema, z.array(quarterSchema)),
});

export type SearchQuartersPreference = z.infer<typeof searchQuartersPreferenceSchema>;

/** 保存されている値を読む。読めない・形式が違えば空 */
export function parseSearchQuartersPreference(value: unknown): SearchQuartersPreference {
  const result = searchQuartersPreferenceSchema.safeParse(value);
  return result.success ? result.data : { schemaVersion: 1, terms: {} };
}

/** 学期の Q を書き換えた値 */
export function withSearchQuarters(
  preference: SearchQuartersPreference,
  term: Term,
  quarters: Quarter[],
): SearchQuartersPreference {
  return {
    schemaVersion: 1,
    terms: { ...preference.terms, [term]: [...new Set(quarters)] },
  };
}
