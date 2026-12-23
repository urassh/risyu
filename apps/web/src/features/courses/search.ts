import { type CatalogCourse, normalizeForSearch } from "@risyu/shared";
import Fuse from "fuse.js";

// あいまい検索（A2）。検索語と検索対象の両方を normalizeForSearch で正規化してから照合する。

type Entry = {
  course: CatalogCourse;
  name: string;
  instructors: string[];
  code: string;
  /** 受講対象の原文（再履修クラスの旧科目名などが入っている） */
  eligibility: string[];
};

export type CourseSearchIndex = {
  search(query: string): CatalogCourse[];
};

export function createSearchIndex(courses: CatalogCourse[]): CourseSearchIndex {
  const entries: Entry[] = courses.map((course) => ({
    course,
    name: normalizeForSearch(course.name),
    instructors: course.instructors.map(normalizeForSearch),
    code: normalizeForSearch(course.code),
    eligibility: course.targets
      .map((target) => target.eligibilityNote)
      .filter((note) => note !== null)
      .map(normalizeForSearch),
  }));

  const fuse = new Fuse(entries, {
    keys: [
      { name: "name", weight: 3 },
      { name: "instructors", weight: 2 },
      { name: "code", weight: 2 },
      { name: "eligibility", weight: 0.5 },
    ],
    threshold: 0.3,
    ignoreLocation: true,
    ignoreFieldNorm: true,
  });

  return {
    search(query) {
      const normalized = normalizeForSearch(query);
      if (!normalized) return courses;
      return fuse.search(normalized).map((result) => result.item.course);
    },
  };
}

/**
 * 検索欄の入力候補（P13）。授業名と担当者名を重複なく、五十音順で返す。
 * 同じ姓の担当者が複数いても、途中まで入力すればフルネームの候補から選べる。
 */
export function searchSuggestions(courses: CatalogCourse[]): string[] {
  const terms = new Set<string>();
  for (const course of courses) {
    if (course.removedAt !== null) continue;
    terms.add(course.name);
    for (const instructor of course.instructors) terms.add(instructor);
  }
  return [...terms].sort(new Intl.Collator("ja").compare);
}
