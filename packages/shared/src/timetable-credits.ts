import type { CatalogCourse } from "./course-catalog";
import type { Department } from "./department";
import {
  normalizeSubjectName,
  type RequirementCourse,
  type RequirementCourseType,
  type Requirements,
} from "./requirements";
import type { CourseRef } from "./timetable";

// 時間割の単位数の表示（ADR 0018、機能分解 B6）。ブラウザで計算し、結果をサーバーに送らない。

export type EligibilityAlias = { from: number; to: number; subjectName: string };

/**
 * 受講対象の原文から読み替え（ADR 0014 の `aliases`）だけを読む。
 * 例: `対象[19-16]/18-16:文学で学ぶ英語` → 2016〜2018年度入学は「文学で学ぶ英語」。
 * 科目名は次の空白まで（`/24-23:グローバル化と環境　22以前：…` の後ろは読まない）。
 * タスク 05 の `parseEligibility` ができたら、その `aliases` に置き換える。
 */
export function parseEligibilityAliases(note: string | null): EligibilityAlias[] {
  if (!note) return [];
  // PDF の折り返しの改行は詰める（科目名の途中で折り返していることがある）
  const text = note.replace(/[\r\n]+/g, "");
  const aliases: EligibilityAlias[] = [];
  for (const match of text.matchAll(/\/\s*(\d{2})\s*-\s*(\d{2})\s*[:：]\s*([^\s　]+)/g)) {
    const [a, b] = [2000 + Number(match[1]), 2000 + Number(match[2])];
    aliases.push({ from: Math.min(a, b), to: Math.max(a, b), subjectName: match[3] as string });
  }
  return aliases;
}

/** 本人の学科・入学年度に当てはまる読み替えの科目名。無ければ undefined */
export function aliasNameFor(
  course: CatalogCourse,
  department: Department,
  entryYear: number,
): string | undefined {
  for (const target of course.targets) {
    if (target.department !== department) continue;
    for (const alias of parseEligibilityAliases(target.eligibilityNote)) {
      if (alias.from <= entryYear && entryYear <= alias.to) return alias.subjectName;
    }
  }
  return undefined;
}

export type CreditCourseMark = Exclude<RequirementCourseType, "elective">;

export type MatchedCourse = { course: CatalogCourse; requirement: RequirementCourse };

export type UnmatchedCourse = {
  course: CatalogCourse;
  /** 授業マスタの単位数。無ければ null */
  credits: number | null;
};

export type CategoryCredits = {
  id: string;
  name: string;
  parent: string | null;
  /** 時間割の単位 */
  credits: number;
  /** 卒業要件の最低単位 */
  minCredits: number;
  /** 下位の区分ごとの単位（下位の区分の無い科目は数えない） */
  subcategories: { id: string; name: string; credits: number }[];
};

export type TimetableCreditSummary = {
  /** 合計単位。判定できない授業は含めない（卒業要件に算入されない授業は含める） */
  totalCredits: number;
  /** 卒業要件の区分の順 */
  categories: CategoryCredits[];
  /** 必修・選択必修の授業（時間割の順） */
  marked: (MatchedCourse & { mark: CreditCourseMark })[];
  /** 卒業要件に算入されない授業（区分の合計に入れない） */
  notCounted: MatchedCourse[];
  /** 本人の卒業要件データに見つからない授業 */
  unmatched: UnmatchedCourse[];
};

/**
 * 表示中の半期の時間割の単位数を、本人の卒業要件データで集計する（ADR 0018）。
 * - `courses` は表示中の半期の Q（1Q・2Q または 3Q・4Q）の時間割の授業。同じ学期・講義コードは1回だけ数える
 * - 授業マスタに無い・開講されなくなった授業は数えない（時間割の画面で別に出す）
 * - 科目名を正規化して照合する。本人に当てはまる読み替えがあれば、その科目名を先に試す
 */
export function summarizeTimetableCredits({
  courses,
  catalog,
  requirements,
  entryYear,
}: {
  courses: CourseRef[];
  catalog: ReadonlyMap<string, CatalogCourse>;
  requirements: Requirements;
  entryYear: number;
}): TimetableCreditSummary {
  const byName = new Map<string, RequirementCourse>();
  for (const course of requirements.courses) {
    const key = normalizeSubjectName(course.name);
    if (!byName.has(key)) byName.set(key, course);
  }

  const categories = new Map<string, CategoryCredits>(
    requirements.categories.map((category) => [
      category.id,
      {
        id: category.id,
        name: category.name,
        parent: category.parent ?? null,
        credits: 0,
        minCredits: category.minCredits,
        subcategories: (category.subcategories ?? []).map((sub) => ({
          id: sub.id,
          name: sub.name,
          credits: 0,
        })),
      },
    ]),
  );

  const summary: TimetableCreditSummary = {
    totalCredits: 0,
    categories: [],
    marked: [],
    notCounted: [],
    unmatched: [],
  };

  const seen = new Set<string>();
  for (const ref of courses) {
    const key = `${ref.term}/${ref.code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const course = catalog.get(ref.code);
    if (!course || course.removedAt !== null) continue;

    const alias = aliasNameFor(course, requirements.department, entryYear);
    const requirement =
      (alias !== undefined ? byName.get(normalizeSubjectName(alias)) : undefined) ??
      byName.get(normalizeSubjectName(course.name));
    if (!requirement) {
      summary.unmatched.push({ course, credits: course.credits });
      continue;
    }

    summary.totalCredits += requirement.credits;
    if (requirement.type !== "elective") {
      summary.marked.push({ course, requirement, mark: requirement.type });
    }
    if (requirement.countsToGraduation === false) {
      summary.notCounted.push({ course, requirement });
      continue;
    }
    const category = categories.get(requirement.category);
    if (!category) continue; // checkRequirements で弾いているので来ない
    category.credits += requirement.credits;
    const sub = category.subcategories.find((s) => s.id === requirement.subcategory);
    if (sub) sub.credits += requirement.credits;
  }

  summary.categories = [...categories.values()];
  return summary;
}
