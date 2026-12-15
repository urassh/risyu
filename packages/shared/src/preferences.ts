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

// 時間割の表示（学期ごとに、開いている Q のタブと、土曜日を出す時間割）。
// 画面の表示の状態だけで、個人を推測できる情報は入れない。

export const TIMETABLE_VIEW_PREFERENCE_KEY = "risyu:preferences:timetable-view";

export const timetableViewSchema = z.object({
  /** 開いている Q のタブ（画面が狭く、Q をタブで切り替えるとき） */
  tab: quarterSchema.nullable(),
  /**
   * 自分で土曜日を出した時間割の Q。ふだんは月〜金だけを出す。
   * 土曜日の授業が入っている時間割は、ここに無くても土曜日を出す。
   */
  saturday: z.array(quarterSchema).default([]),
});

export const timetableViewPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  /** 学期（例: 2026-fall）ごとの表示 */
  terms: z.record(termSchema, timetableViewSchema),
});

export type TimetableView = z.infer<typeof timetableViewSchema>;
export type TimetableViewPreference = z.infer<typeof timetableViewPreferenceSchema>;

export const emptyTimetableView: TimetableView = { tab: null, saturday: [] };

/** Q の時間割で土曜日を出すかを書き換えた値 */
export function withSaturday(view: TimetableView, quarter: Quarter, show: boolean): TimetableView {
  const others = view.saturday.filter((q) => q !== quarter);
  return { ...view, saturday: show ? [...others, quarter] : others };
}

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

// ログインで決まった入学年度（ADR 0015）。授業一覧の絞り込みにだけ使う。
// ユーザーが選ぶ画面は作らない。サーバーに送らない。ログアウトで消す。

export const ENTRY_YEAR_PREFERENCE_KEY = "risyu:preferences:entry-year";

export const entryYearPreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  entryYear: z.number().int().min(2000).max(2099),
});

export type EntryYearPreference = z.infer<typeof entryYearPreferenceSchema>;

/** 保存されている値を読む。読めない・形式が違えば null（未設定） */
export function parseEntryYearPreference(value: unknown): number | null {
  const result = entryYearPreferenceSchema.safeParse(value);
  return result.success ? result.data.entryYear : null;
}

export function entryYearPreference(entryYear: number): EntryYearPreference {
  return { schemaVersion: 1, entryYear };
}

// ログイン中のアカウント名（`g` + 学籍番号。ADR 0016）。ヘッダーの表示にだけ使う。
// サーバーに送らない。ログアウト・セッション切れで消す。

export const ACCOUNT_NAME_PREFERENCE_KEY = "risyu:preferences:account-name";

const accountNameSchema = z.string().regex(/^g\d{7}$/);

export const accountNamePreferenceSchema = z.object({
  schemaVersion: z.literal(1),
  accountName: accountNameSchema,
});

export type AccountNamePreference = z.infer<typeof accountNamePreferenceSchema>;

/** 保存されている値を読む。読めない・形式が違えば null */
export function parseAccountNamePreference(value: unknown): string | null {
  const result = accountNamePreferenceSchema.safeParse(value);
  return result.success ? result.data.accountName : null;
}

export function accountNamePreference(accountName: string): AccountNamePreference {
  return { schemaVersion: 1, accountName };
}

// ログイン直後に API（POST /api/auth/handoff）から受け取る値（ADR 0015・0016）

export const authHandoffSchema = z.object({
  entryYear: z.number().int().min(2000).max(2099),
  department: departmentSchema.nullable(),
  accountName: accountNameSchema,
});

export type AuthHandoff = z.infer<typeof authHandoffSchema>;

export const authSessionSchema = z.object({
  enabled: z.boolean(),
  authenticated: z.boolean(),
});

export type AuthSession = z.infer<typeof authSessionSchema>;
