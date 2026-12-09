import {
  type CatalogCourse,
  type CourseRef,
  emptyTimetable,
  type Term,
  type Timetable,
} from "@risyu/shared";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  addCourse,
  removeCourse,
  timetableQuartersOfCourse,
  timetableQuartersOfTerm,
} from "./model";
import { loadTimetableRecord, subscribeTimetables, updateTimetables } from "./store";

export type TermTimetables = {
  /** 学期の2つの Q の時間割（Q の順） */
  timetables: Timetable[];
  /** 学期のどれかの Q に入っている授業か */
  has: (code: string) => boolean;
  add: (course: CatalogCourse) => void;
  remove: (ref: CourseRef) => void;
};

/** 学期の時間割（2つの Q）。別のタブでの編集も反映する */
export function useTermTimetables(term: Term | undefined): TermTimetables {
  const quarters = useMemo(() => (term ? timetableQuartersOfTerm(term) : []), [term]);

  // Q ごとの保存値（同じ文字列なら同じオブジェクト）をつないだキーで変化を見る
  const snapshot = useSyncExternalStore(subscribeTimetables, () =>
    quarters
      .map((q) => {
        const record = loadTimetableRecord(q);
        return record ? `${record.version}@${record.updatedAt}` : "";
      })
      .join("|"),
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: snapshot が変わったら読み直す
  const timetables = useMemo(
    () =>
      quarters.map((quarter) => loadTimetableRecord(quarter)?.timetable ?? emptyTimetable(quarter)),
    [quarters, snapshot],
  );

  const codes = useMemo(
    () => new Set(timetables.flatMap((t) => t.courses.map((c) => c.code))),
    [timetables],
  );

  const add = useCallback(
    (course: CatalogCourse) => {
      if (!term) return;
      const targets = timetableQuartersOfCourse(term, course);
      updateTimetables(quarters, (current) =>
        addCourse(current, { term, code: course.code }, targets),
      );
    },
    [term, quarters],
  );

  const remove = useCallback(
    (ref: CourseRef) => updateTimetables(quarters, (current) => removeCourse(current, ref)),
    [quarters],
  );

  return useMemo(
    () => ({ timetables, has: (code: string) => codes.has(code), add, remove }),
    [timetables, codes, add, remove],
  );
}
