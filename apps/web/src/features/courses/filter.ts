import {
  type CatalogCourse,
  type Day,
  type Department,
  daySchema,
  departmentSchema,
  type Quarter,
  quarterSchema,
} from "@risyu/shared";

// 絞り込み（A3）。状態は URL のクエリに持たせ、localStorage には保存しない（ADR 0003）。

export type CourseFilter = {
  query: string;
  departments: Department[];
  years: number[];
  quarters: Quarter[];
  days: Day[];
  periods: number[];
  includeRetake: boolean;
};

export const emptyFilter: CourseFilter = {
  query: "",
  departments: [],
  years: [],
  quarters: [],
  days: [],
  periods: [],
  includeRetake: false,
};

export const YEARS = [1, 2, 3, 4] as const;
/** 時限は 1〜5（6・7 限の授業は無い） */
export const PERIODS = [1, 2, 3, 4, 5] as const;

/** 学期の2つの Q */
export function quartersOfTerm(term: string): Quarter[] {
  return term.endsWith("-spring") ? ["Q1", "Q2"] : ["Q3", "Q4"];
}

/** 絞り込みパネルで選んでいる条件の数（検索語と、学期・Q の選択で選ぶ Q は数えない） */
export function countActiveFilters(filter: CourseFilter): number {
  return (
    filter.departments.length +
    filter.years.length +
    filter.days.length +
    filter.periods.length +
    (filter.includeRetake ? 1 : 0)
  );
}

/** 再履修クラス以外の条件に合うか */
function matchesExceptRetake(course: CatalogCourse, filter: CourseFilter): boolean {
  if (course.removedAt !== null) return false;

  // 学科・学年は同じ対象（学科 × 学年）の組で合えばよい
  if (filter.departments.length > 0 || filter.years.length > 0) {
    const ok = course.targets.some(
      (target) =>
        (filter.departments.length === 0 || filter.departments.includes(target.department)) &&
        (filter.years.length === 0 || filter.years.includes(target.year)),
    );
    if (!ok) return false;
  }

  // Q・曜日・時限は同じコマで合えばよい
  if (filter.quarters.length > 0 || filter.days.length > 0 || filter.periods.length > 0) {
    const ok = course.slots.some(
      (slot) =>
        (filter.quarters.length === 0 || filter.quarters.includes(slot.quarter)) &&
        (filter.days.length === 0 || filter.days.includes(slot.day)) &&
        (filter.periods.length === 0 || filter.periods.includes(slot.period)),
    );
    if (!ok) return false;
  }

  return true;
}

export function matchesFilter(course: CatalogCourse, filter: CourseFilter): boolean {
  if (course.isRetake && !filter.includeRetake) return false;
  return matchesExceptRetake(course, filter);
}

export type FilterResult = {
  courses: CatalogCourse[];
  /** 再履修クラスを含めれば出てくる件数（含めていないときだけ数える） */
  hiddenRetakeCount: number;
};

/** 検索語の絞り込み（あいまい検索）を済ませた候補に、それ以外の条件をかける */
export function applyFilter(candidates: CatalogCourse[], filter: CourseFilter): FilterResult {
  const courses: CatalogCourse[] = [];
  let hiddenRetakeCount = 0;
  for (const course of candidates) {
    if (!matchesExceptRetake(course, filter)) continue;
    if (course.isRetake && !filter.includeRetake) hiddenRetakeCount++;
    else courses.push(course);
  }
  return { courses, hiddenRetakeCount };
}

// ---- URL のクエリ ----

function parseList<T>(value: string | null, parse: (item: string) => T | undefined): T[] {
  if (!value) return [];
  const result: T[] = [];
  for (const item of value.split(",")) {
    const parsed = parse(item.trim());
    if (parsed !== undefined && !result.includes(parsed)) result.push(parsed);
  }
  return result;
}

function parseEnum<T extends string>(schema: {
  safeParse(v: unknown): { success: boolean; data?: T };
}) {
  return (item: string): T | undefined => {
    const result = schema.safeParse(item);
    return result.success ? result.data : undefined;
  };
}

function parseIntIn(allowed: readonly number[]) {
  return (item: string): number | undefined => {
    const value = Number(item);
    return allowed.includes(value) ? value : undefined;
  };
}

export function filterFromParams(params: URLSearchParams): CourseFilter {
  return {
    query: params.get("q") ?? "",
    departments: parseList(params.get("dept"), parseEnum<Department>(departmentSchema)),
    years: parseList(params.get("year"), parseIntIn(YEARS)),
    quarters: parseList(params.get("quarter"), parseEnum<Quarter>(quarterSchema)),
    days: parseList(params.get("day"), parseEnum<Day>(daySchema)),
    periods: parseList(params.get("period"), parseIntIn(PERIODS)),
    includeRetake: params.get("retake") === "1",
  };
}

/** 絞り込みを URL のクエリに書く。絞り込み以外のキー（term・course など）は残す */
export function filterToParams(
  filter: CourseFilter,
  base = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(base);
  // 条件が変わったら 1 ページ目に戻す
  params.delete("page");
  const set = (key: string, values: readonly (string | number)[]) => {
    if (values.length > 0) params.set(key, values.join(","));
    else params.delete(key);
  };
  if (filter.query) params.set("q", filter.query);
  else params.delete("q");
  set("dept", filter.departments);
  set("year", filter.years);
  set("quarter", filter.quarters);
  set("day", filter.days);
  set("period", filter.periods);
  if (filter.includeRetake) params.set("retake", "1");
  else params.delete("retake");
  return params;
}
