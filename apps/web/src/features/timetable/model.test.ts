import { emptyTimetable, type Timetable, timetableSchema } from "@risyu/shared";
import { describe, expect, it } from "vitest";
import { makeCourse } from "../courses/fixtures";
import {
  addCourse,
  conflictsOnAdd,
  courseColor,
  coursesAtSlot,
  findConflicts,
  hasSaturday,
  maxPeriod,
  parseSlotKey,
  removeCourse,
  resolveTimetable,
  setCourseColor,
  timetableQuartersOfCourse,
  timetableQuartersOfTerm,
  toCatalogQuarter,
  toTimetableQuarter,
  totalCredits,
  visibleDays,
} from "./model";

const TERM = "2026-fall";
const empty = (): [Timetable, Timetable] => [emptyTimetable("2026-3q"), emptyTimetable("2026-4q")];
const codesIn = (timetables: Timetable[]) =>
  Object.fromEntries(timetables.map((t) => [t.quarter, t.courses.map((c) => c.code)]));

const bothQuarters = makeCourse({
  code: "ybz051101",
  slots: [
    { quarter: "Q3", day: "mon", period: 1, room: null },
    { quarter: "Q4", day: "mon", period: 1, room: null },
  ],
});
const firstHalf = makeCourse({
  code: "yba611302",
  slots: [
    { quarter: "Q3", day: "mon", period: 3, room: null },
    { quarter: "Q3", day: "mon", period: 4, room: null },
    { quarter: "Q3", day: "thu", period: 3, room: null },
    { quarter: "Q3", day: "thu", period: 4, room: null },
  ],
});
const secondHalf = makeCourse({
  code: "ybz000004",
  slots: [{ quarter: "Q4", day: "mon", period: 1, room: null }],
});
const intensive = makeCourse({ code: "ybz000009", slots: [] });

describe("quarters", () => {
  it("maps terms and quarters", () => {
    expect(timetableQuartersOfTerm("2026-fall")).toEqual(["2026-3q", "2026-4q"]);
    expect(timetableQuartersOfTerm("2027-spring")).toEqual(["2027-1q", "2027-2q"]);
    expect(toTimetableQuarter("2026-fall", "Q4")).toBe("2026-4q");
    expect(toCatalogQuarter("2026-3q")).toBe("Q3");
  });

  it("finds the quarters of a course", () => {
    expect(timetableQuartersOfCourse(TERM, bothQuarters)).toEqual(["2026-3q", "2026-4q"]);
    expect(timetableQuartersOfCourse(TERM, firstHalf)).toEqual(["2026-3q"]);
    expect(timetableQuartersOfCourse(TERM, secondHalf)).toEqual(["2026-4q"]);
    // 曜限の無い授業は学期の両方の Q
    expect(timetableQuartersOfCourse(TERM, intensive)).toEqual(["2026-3q", "2026-4q"]);
  });
});

describe("setCourseColor / courseColor", () => {
  const ref = (code: string) => ({ term: TERM, code });
  const placed = () =>
    addCourse(
      addCourse(empty(), ref(bothQuarters.code), ["2026-3q", "2026-4q"]),
      ref(firstHalf.code),
      ["2026-3q"],
    );

  it("colors a two-quarter course in both quarters", () => {
    const next = setCourseColor(placed(), ref(bothQuarters.code), "lavender");
    expect(next.map((t) => t.courses.find((c) => c.code === bothQuarters.code)?.color)).toEqual([
      "lavender",
      "lavender",
    ]);
    expect(courseColor(next, ref(bothQuarters.code))).toBe("lavender");
    expect(courseColor(next, ref(firstHalf.code))).toBeUndefined();
    for (const timetable of next) expect(timetableSchema.safeParse(timetable).success).toBe(true);
  });

  it("removes the color key when reset to the default", () => {
    const colored = setCourseColor(placed(), ref(bothQuarters.code), "sky");
    const reset = setCourseColor(colored, ref(bothQuarters.code), undefined);
    for (const timetable of reset) {
      const course = timetable.courses.find((c) => c.code === bothQuarters.code);
      expect(course).toEqual({ term: TERM, code: bothQuarters.code });
    }
  });

  it("returns the same object for unchanged timetables", () => {
    const before = placed();
    const next = setCourseColor(before, ref(firstHalf.code), "mint");
    expect(next[0]).not.toBe(before[0]);
    expect(next[1]).toBe(before[1]);
    expect(setCourseColor(next, ref(firstHalf.code), "mint")[0]).toBe(next[0]);
    // 時間割に無い授業は何も変えない
    expect(setCourseColor(before, ref("unknown"), "mint")).toEqual(before);
  });

  it("keeps the color when filling in the missing quarter", () => {
    const [q3, q4] = empty();
    const partial = [{ ...q3, courses: [{ ...ref(bothQuarters.code), color: "yellow" }] }, q4];
    const next = addCourse(partial, ref(bothQuarters.code), ["2026-3q", "2026-4q"]);
    expect(next[1]?.courses).toEqual([{ ...ref(bothQuarters.code), color: "yellow" }]);
  });
});

describe("addCourse / removeCourse", () => {
  const ref = (code: string) => ({ term: TERM, code });

  it("adds a one-quarter course only to that quarter", () => {
    const next = addCourse(
      empty(),
      ref(firstHalf.code),
      timetableQuartersOfCourse(TERM, firstHalf),
    );
    expect(codesIn(next)).toEqual({ "2026-3q": ["yba611302"], "2026-4q": [] });
  });

  it("adds a two-quarter course to both and removes it from both", () => {
    const added = addCourse(
      empty(),
      ref(bothQuarters.code),
      timetableQuartersOfCourse(TERM, bothQuarters),
    );
    expect(codesIn(added)).toEqual({ "2026-3q": ["ybz051101"], "2026-4q": ["ybz051101"] });
    expect(codesIn(removeCourse(added, ref(bothQuarters.code)))).toEqual({
      "2026-3q": [],
      "2026-4q": [],
    });
  });

  it("does not add the same course twice", () => {
    const quarters = timetableQuartersOfCourse(TERM, bothQuarters);
    const once = addCourse(empty(), ref(bothQuarters.code), quarters);
    const twice = addCourse(once, ref(bothQuarters.code), quarters);
    expect(codesIn(twice)).toEqual(codesIn(once));
    // 変わらない時間割は同じオブジェクト
    expect(twice[0]).toBe(once[0]);
    for (const timetable of twice) expect(timetableSchema.safeParse(timetable).success).toBe(true);
  });

  it("fills in the missing quarter when the course is only in one", () => {
    const [q3, q4] = empty();
    const partial = [{ ...q3, courses: [ref(bothQuarters.code)] }, q4];
    const next = addCourse(partial, ref(bothQuarters.code), ["2026-3q", "2026-4q"]);
    expect(codesIn(next)).toEqual({ "2026-3q": ["ybz051101"], "2026-4q": ["ybz051101"] });
    expect(next[0]).toBe(partial[0]);
  });

  it("removes a course left in only one quarter", () => {
    const [q3, q4] = empty();
    const partial = [q3, { ...q4, courses: [ref(bothQuarters.code), ref(secondHalf.code)] }];
    const next = removeCourse(partial, ref(bothQuarters.code));
    expect(codesIn(next)).toEqual({ "2026-3q": [], "2026-4q": ["ybz000004"] });
    expect(next[0]).toBe(partial[0]);
  });
});

describe("findConflicts", () => {
  it("finds slots with two or more courses", () => {
    const conflicts = findConflicts([bothQuarters, firstHalf, secondHalf]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toMatchObject({ quarter: "Q4", day: "mon", period: 1 });
    expect(conflicts[0]?.courses.map((c) => c.code)).toEqual(["ybz051101", "ybz000004"]);
  });

  it("returns nothing when no slots overlap", () => {
    expect(findConflicts([firstHalf, secondHalf, intensive])).toEqual([]);
  });

  it("does not count a course against itself", () => {
    const duplicated = makeCourse({
      code: "x",
      slots: [
        { quarter: "Q3", day: "mon", period: 1, room: "A" },
        { quarter: "Q3", day: "mon", period: 1, room: "B" },
      ],
    });
    expect(findConflicts([duplicated])).toEqual([]);
  });

  it("sorts by quarter, day and period", () => {
    const a = makeCourse({
      code: "a",
      slots: [
        { quarter: "Q4", day: "mon", period: 1, room: null },
        { quarter: "Q3", day: "fri", period: 2, room: null },
        { quarter: "Q3", day: "mon", period: 5, room: null },
      ],
    });
    const b = makeCourse({ code: "b", slots: a.slots });
    expect(findConflicts([a, b]).map((c) => `${c.quarter}-${c.day}-${c.period}`)).toEqual([
      "Q3-mon-5",
      "Q3-fri-2",
      "Q4-mon-1",
    ]);
  });
});

describe("conflictsOnAdd", () => {
  it("lists the slots the new course would share", () => {
    const conflicts = conflictsOnAdd(secondHalf, [bothQuarters, firstHalf]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.courses.map((c) => c.code)).toEqual(["ybz000004", "ybz051101"]);
  });

  it("ignores conflicts that do not involve the new course", () => {
    expect(conflictsOnAdd(firstHalf, [bothQuarters, secondHalf])).toEqual([]);
  });

  it("ignores the course itself when it is already placed", () => {
    expect(conflictsOnAdd(bothQuarters, [bothQuarters])).toEqual([]);
  });
});

describe("resolveTimetable", () => {
  it("splits available and discontinued courses", () => {
    const removed = makeCourse({ code: "gone", removedAt: "2026-12-20T00:00:00+09:00" });
    const catalog = new Map([bothQuarters, removed].map((c) => [c.code, c]));
    const timetable = {
      ...emptyTimetable("2026-3q"),
      courses: [
        { term: TERM, code: "ybz051101" },
        { term: TERM, code: "gone" },
        { term: TERM, code: "missing" },
      ],
    };
    const resolved = resolveTimetable(timetable, catalog);
    expect(resolved.courses.map((c) => c.code)).toEqual(["ybz051101"]);
    expect(resolved.discontinued.map((d) => [d.ref.code, d.course?.code])).toEqual([
      ["gone", "gone"],
      ["missing", undefined],
    ]);
  });
});

describe("visibleDays", () => {
  const weekdays = ["mon", "tue", "wed", "thu", "fri"];
  const all = [...weekdays, "sat"];
  const saturdayQ4 = makeCourse({
    slots: [
      { quarter: "Q3", day: "mon", period: 2, room: null },
      { quarter: "Q4", day: "sat", period: 2, room: null },
    ],
  });

  it("hides Saturday unless asked or the timetable has a Saturday course", () => {
    expect(visibleDays([], "Q3", false)).toEqual(weekdays);
    expect(visibleDays([firstHalf], "Q3", false)).toEqual(weekdays);
    expect(visibleDays([], "Q3", true)).toEqual(all);
    expect(visibleDays([firstHalf, saturdayQ4], "Q4", false)).toEqual(all);
  });

  it("looks only at the slots of the timetable's quarter", () => {
    expect(hasSaturday([saturdayQ4], "Q4")).toBe(true);
    expect(hasSaturday([saturdayQ4], "Q3")).toBe(false);
    expect(visibleDays([saturdayQ4], "Q3", false)).toEqual(weekdays);
  });
});

describe("maxPeriod / totalCredits", () => {
  it("shows at least 5 periods", () => {
    expect(maxPeriod([])).toBe(5);
    expect(maxPeriod([firstHalf])).toBe(5);
    expect(
      maxPeriod([makeCourse({ slots: [{ quarter: "Q3", day: "mon", period: 7, room: null }] })]),
    ).toBe(7);
  });

  it("sums credits only when every course has them", () => {
    expect(totalCredits([])).toBe(0);
    expect(totalCredits([makeCourse({ credits: 2 }), makeCourse({ credits: 1 })])).toBe(3);
    expect(totalCredits([makeCourse({ credits: 2 }), makeCourse({ credits: null })])).toBeNull();
  });
});

describe("parseSlotKey", () => {
  it("parses a slot key and rejects bad values", () => {
    expect(parseSlotKey("Q3-mon-1")).toEqual({ quarter: "Q3", day: "mon", period: 1 });
    for (const bad of [null, "", "Q5-mon-1", "Q3-sun-1", "Q3-mon-0", "Q3-mon-8", "Q3-mon-x"]) {
      expect(parseSlotKey(bad)).toBeUndefined();
    }
  });
});

describe("coursesAtSlot", () => {
  const retake = makeCourse({
    code: "a-retake",
    isRetake: true,
    slots: [{ quarter: "Q4", day: "mon", period: 1, room: null }],
  });
  const other = makeCourse({
    code: "b-other",
    slots: [{ quarter: "Q4", day: "mon", period: 1, room: null }],
    targets: [{ department: "social-media", year: 1, eligibilityNote: null }],
  });
  const removed = makeCourse({
    code: "c-removed",
    removedAt: "2026-12-20T00:00:00+09:00",
    slots: [{ quarter: "Q4", day: "mon", period: 1, room: null }],
  });
  const all = [bothQuarters, firstHalf, secondHalf, retake, other, removed];
  const slot = { quarter: "Q4" as const, day: "mon" as const, period: 1 };
  const codes = (r: { courses: { code: string }[] }) => r.courses.map((c) => c.code);
  const none = () => false;

  it("lists open courses at the slot, pinned ones first", () => {
    const result = coursesAtSlot(all, slot, {
      departments: [],
      includeRetake: false,
      pinned: (code) => code === secondHalf.code,
    });
    expect(codes(result)).toEqual(["ybz000004", "ybz051101", "b-other"]);
    expect(result.hiddenRetakeCount).toBe(1);
  });

  it("includes retake classes and filters by department", () => {
    expect(
      codes(coursesAtSlot(all, slot, { departments: [], includeRetake: true, pinned: none })),
    ).toEqual(["ybz051101", "ybz000004", "a-retake", "b-other"]);
    expect(
      codes(
        coursesAtSlot(all, slot, {
          departments: ["social-media"],
          includeRetake: false,
          pinned: none,
        }),
      ),
    ).toEqual(["b-other"]);
  });

  it("puts courses that conflict with the timetable last", () => {
    const result = coursesAtSlot(all, slot, {
      departments: [],
      includeRetake: true,
      pinned: (code) => code === "b-other",
      conflicts: (course) => course.code === "ybz051101" || course.code === "ybz000004",
    });
    expect(codes(result)).toEqual(["b-other", "a-retake", "ybz051101", "ybz000004"]);
  });

  it("always shows pinned courses, even retake classes and other departments", () => {
    const result = coursesAtSlot(all, slot, {
      departments: ["social-media"],
      includeRetake: false,
      pinned: (code) => code === retake.code || code === bothQuarters.code,
    });
    expect(codes(result)).toEqual(["ybz051101", "a-retake", "b-other"]);
    expect(result.hiddenRetakeCount).toBe(0);
  });
});
