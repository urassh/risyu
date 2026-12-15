import {
  type CatalogCourse,
  type CatalogSlot,
  type CourseColor,
  type CourseRef,
  type Day,
  type Department,
  daySchema,
  type Quarter,
  quarterSchema,
  type Term,
  type Timetable,
  type TimetableQuarter,
} from "@risyu/shared";
import { applyFilter, emptyFilter } from "../courses/filter";

// 時間割の編集と重複コマの判定（B1・B2）。localStorage にも React にも依存しない純粋な関数。

/** 学期の2つの Q（2026-fall → 2026-3q・2026-4q） */
export function timetableQuartersOfTerm(term: Term): TimetableQuarter[] {
  const [year, semester] = term.split("-");
  return semester === "spring" ? [`${year}-1q`, `${year}-2q`] : [`${year}-3q`, `${year}-4q`];
}

/** 授業データの Q（Q3）→ 時間割の Q（2026-3q） */
export function toTimetableQuarter(term: Term, quarter: Quarter): TimetableQuarter {
  return `${term.slice(0, 4)}-${quarter.slice(1)}q`;
}

/** 時間割の Q（2026-3q）→ 授業データの Q（Q3） */
export function toCatalogQuarter(quarter: TimetableQuarter): Quarter {
  return `Q${quarter.slice(-2, -1)}` as Quarter;
}

/**
 * 授業を入れる時間割の Q。コマのある Q のすべて（3Q・4Q にまたがる授業は両方）。
 * コマの無い授業（集中講義など）は Q が分からないので、学期の両方の Q に入れる。
 */
export function timetableQuartersOfCourse(term: Term, course: CatalogCourse): TimetableQuarter[] {
  const all = timetableQuartersOfTerm(term);
  if (course.slots.length === 0) return all;
  const used = new Set(course.slots.map((slot) => toTimetableQuarter(term, slot.quarter)));
  return all.filter((quarter) => used.has(quarter));
}

export function sameCourse(a: CourseRef, b: CourseRef): boolean {
  return a.term === b.term && a.code === b.code;
}

export function hasCourse(timetable: Timetable, ref: CourseRef): boolean {
  return timetable.courses.some((course) => sameCourse(course, ref));
}

/** 授業の背景色。2Q にまたがる授業はどの Q にも同じ色を入れるので、最初に見つかった色 */
export function courseColor(timetables: Timetable[], ref: CourseRef): CourseColor | undefined {
  for (const timetable of timetables) {
    const color = timetable.courses.find((course) => sameCourse(course, ref))?.color;
    if (color) return color;
  }
  return undefined;
}

/**
 * 授業を quarters の時間割すべてに追加する。すでに入っている Q には重ねない。
 * 片方の Q にだけ残っていた授業に色があれば、足す Q にも同じ色を入れる。
 * 変わらなかった時間割は同じオブジェクトを返す。
 */
export function addCourse(
  timetables: Timetable[],
  ref: CourseRef,
  quarters: TimetableQuarter[],
): Timetable[] {
  const color = courseColor(timetables, ref);
  const entry = { term: ref.term, code: ref.code, ...(color ? { color } : {}) };
  return timetables.map((timetable) =>
    quarters.includes(timetable.quarter) && !hasCourse(timetable, ref)
      ? { ...timetable, courses: [...timetable.courses, entry] }
      : timetable,
  );
}

/**
 * 授業の背景色を、授業が入っているすべての Q の時間割で変える。undefined なら既定の色に戻す。
 * 変わらなかった時間割は同じオブジェクトを返す。
 */
export function setCourseColor(
  timetables: Timetable[],
  ref: CourseRef,
  color: CourseColor | undefined,
): Timetable[] {
  return timetables.map((timetable) => {
    const index = timetable.courses.findIndex((course) => sameCourse(course, ref));
    const current = timetable.courses[index];
    if (!current || current.color === color) return timetable;
    const { color: _, ...rest } = current;
    const courses = [...timetable.courses];
    courses[index] = color ? { ...rest, color } : rest;
    return { ...timetable, courses };
  });
}

/** 授業をすべての時間割から外す（片方の Q にだけ残っている場合も外す） */
export function removeCourse(timetables: Timetable[], ref: CourseRef): Timetable[] {
  return timetables.map((timetable) =>
    hasCourse(timetable, ref)
      ? { ...timetable, courses: timetable.courses.filter((course) => !sameCourse(course, ref)) }
      : timetable,
  );
}

// ---- 重複コマ ----

export type SlotKey = `${Quarter}-${Day}-${number}`;

export type SlotPosition = Pick<CatalogSlot, "quarter" | "day" | "period">;

/** URL の値（例: `Q3-mon-1`）からコマを読む。不正なら undefined */
export function parseSlotKey(value: string | null): SlotPosition | undefined {
  if (!value) return undefined;
  const [quarter, day, period] = value.split("-");
  const q = quarterSchema.safeParse(quarter);
  const d = daySchema.safeParse(day);
  const p = Number(period);
  if (!q.success || !d.success || !Number.isInteger(p) || p < 1 || p > 7) return undefined;
  return { quarter: q.data, day: d.data, period: p };
}

export function slotKey(slot: Pick<CatalogSlot, "quarter" | "day" | "period">): SlotKey {
  return `${slot.quarter}-${slot.day}-${slot.period}`;
}

export type Conflict = {
  quarter: Quarter;
  day: Day;
  period: number;
  courses: CatalogCourse[];
};

/** 同じ Q・曜日・時限に2つ以上の授業があるコマ。Q → 曜日 → 時限の順 */
export function findConflicts(courses: CatalogCourse[]): Conflict[] {
  const bySlot = new Map<SlotKey, Conflict>();
  for (const course of courses) {
    // 同じ授業の同じコマは1回だけ数える
    const seen = new Set<SlotKey>();
    for (const slot of course.slots) {
      const key = slotKey(slot);
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = bySlot.get(key) ?? {
        quarter: slot.quarter,
        day: slot.day,
        period: slot.period,
        courses: [],
      };
      entry.courses.push(course);
      bySlot.set(key, entry);
    }
  }
  const dayOrder = ["mon", "tue", "wed", "thu", "fri", "sat"];
  return [...bySlot.values()]
    .filter((entry) => entry.courses.length > 1)
    .sort(
      (a, b) =>
        a.quarter.localeCompare(b.quarter) ||
        dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) ||
        a.period - b.period,
    );
}

/**
 * これから追加する授業が、すでに入っている授業と重なるコマ。
 * 追加前に「月1 で ◯◯ と重なる」と出すために使う。
 */
export function conflictsOnAdd(course: CatalogCourse, placed: CatalogCourse[]): Conflict[] {
  const others = placed.filter((other) => other.code !== course.code);
  return findConflicts([course, ...others]).filter((conflict) => conflict.courses.includes(course));
}

// ---- 授業データとの突き合わせ ----

export type ResolvedTimetable = {
  quarter: TimetableQuarter;
  /** 授業データにあり、開講されている授業（時間割の順） */
  courses: CatalogCourse[];
  /** 開講されなくなった授業（removedAt がある、または講義コードが見つからない） */
  discontinued: { ref: CourseRef; course?: CatalogCourse }[];
};

/** 時間割の参照（学期・講義コード）を授業データで引く（ADR 0010） */
export function resolveTimetable(
  timetable: Timetable,
  catalog: Map<string, CatalogCourse>,
): ResolvedTimetable {
  const courses: CatalogCourse[] = [];
  const discontinued: ResolvedTimetable["discontinued"] = [];
  for (const ref of timetable.courses) {
    const course = catalog.get(ref.code);
    if (course && course.removedAt === null) courses.push(course);
    else discontinued.push({ ref, course });
  }
  return { quarter: timetable.quarter, courses, discontinued };
}

/** 表に出す時限の数。授業データにある最大の時限まで（最低 5 限） */
export function maxPeriod(courses: CatalogCourse[]): number {
  let max = 5;
  for (const course of courses) {
    for (const slot of course.slots) max = Math.max(max, slot.period);
  }
  return max;
}

/** Q の時間割に、その Q の土曜日にコマのある授業が入っているか */
export function hasSaturday(courses: CatalogCourse[], quarter: Quarter): boolean {
  return courses.some((course) =>
    course.slots.some((slot) => slot.quarter === quarter && slot.day === "sat"),
  );
}

/**
 * 表に出す曜日。土曜日に授業のある学生は少ないので、ふだんは月〜金だけ。
 * 自分で土曜日を出したときか、土曜日の授業が入っているときは土曜日も出す。
 */
export function visibleDays(
  courses: CatalogCourse[],
  quarter: Quarter,
  showSaturday: boolean,
): Day[] {
  const days = daySchema.options;
  return showSaturday || hasSaturday(courses, quarter)
    ? [...days]
    : days.filter((day) => day !== "sat");
}

/** 単位数の合計。単位数の無い授業があれば null（合計を出さない） */
export function totalCredits(courses: CatalogCourse[]): number | null {
  let total = 0;
  for (const course of courses) {
    if (course.credits === null) return null;
    total += course.credits;
  }
  return total;
}

// ---- コマから授業を探す ----

export type SlotCourses = {
  /** 固定する授業（時間割に入っている授業）を先に、残りは講義コード順 */
  courses: CatalogCourse[];
  /** 再履修クラスを含めれば出てくる件数（固定する授業は数えない） */
  hiddenRetakeCount: number;
};

/**
 * そのコマ（Q・曜日・時限）に授業がある、開講中の授業。
 * pinned の授業（時間割に入っている授業）は学科・再履修の絞り込みに関係なく出し、先頭に並べる。
 * 残りは、時間割の授業と重ならない授業を先に、重なる授業を後ろに並べる。
 */
export function coursesAtSlot(
  courses: CatalogCourse[],
  slot: SlotPosition,
  options: {
    departments: Department[];
    includeRetake: boolean;
    pinned: (code: string) => boolean;
    /** 時間割の授業と重なる授業か。重なる授業は後ろに並べる */
    conflicts?: (course: CatalogCourse) => boolean;
  },
): SlotCourses {
  const atSlot = {
    ...emptyFilter,
    quarters: [slot.quarter],
    days: [slot.day],
    periods: [slot.period],
  };
  const pinned = applyFilter(courses, { ...atSlot, includeRetake: true }).courses.filter((c) =>
    options.pinned(c.code),
  );
  const result = applyFilter(courses, {
    ...atSlot,
    departments: options.departments,
    includeRetake: options.includeRetake,
  });
  const others = result.courses.filter((c) => !options.pinned(c.code));
  // 重ならない授業を先に、重なる授業を後ろに（それぞれの中の並びは変えない）
  const conflicts = options.conflicts ?? (() => false);
  const ordered = [...others.filter((c) => !conflicts(c)), ...others.filter((c) => conflicts(c))];
  const hiddenRetakeCount = options.includeRetake
    ? 0
    : applyFilter(courses, { ...atSlot, departments: options.departments }).hiddenRetakeCount -
      pinned.filter((c) => c.isRetake && matchesDepartments(c, options.departments)).length;
  return { courses: [...pinned, ...ordered], hiddenRetakeCount };
}

function matchesDepartments(course: CatalogCourse, departments: Department[]): boolean {
  return departments.length === 0 || course.targets.some((t) => departments.includes(t.department));
}
