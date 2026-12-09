import { describe, expect, it } from "vitest";
import {
  applyFilter,
  type CourseFilter,
  countActiveFilters,
  emptyFilter,
  filterFromParams,
  filterToParams,
  matchesFilter,
  quartersOfTerm,
} from "./filter";
import {
  academicEnglish,
  dataScience,
  envPlanning,
  removedCourse,
  sampleCourses,
} from "./fixtures";

const filter = (overrides: Partial<CourseFilter>): CourseFilter => ({
  ...emptyFilter,
  ...overrides,
});
const codes = (filtered: { code: string }[]) => filtered.map((c) => c.code);

describe("matchesFilter", () => {
  it("hides removed courses and retake classes by default", () => {
    expect(codes(sampleCourses.filter((c) => matchesFilter(c, emptyFilter)))).toEqual([
      envPlanning.code,
      dataScience.code,
    ]);
    expect(matchesFilter(removedCourse, filter({ includeRetake: true }))).toBe(false);
  });

  it("shows retake classes when includeRetake is on", () => {
    expect(matchesFilter(academicEnglish, filter({ includeRetake: true }))).toBe(true);
  });

  it("matches department and year on the same target", () => {
    expect(matchesFilter(envPlanning, filter({ departments: ["env-creation"], years: [1] }))).toBe(
      true,
    );
    // 環創 2年 という対象は無い（環創 1年・環経 2年）
    expect(matchesFilter(envPlanning, filter({ departments: ["env-creation"], years: [2] }))).toBe(
      false,
    );
    expect(matchesFilter(envPlanning, filter({ years: [2] }))).toBe(true);
    expect(matchesFilter(dataScience, filter({ departments: ["env-creation"] }))).toBe(false);
  });

  it("matches quarter, day and period on the same slot", () => {
    expect(matchesFilter(envPlanning, filter({ quarters: ["Q3"], days: ["mon"] }))).toBe(true);
    expect(matchesFilter(envPlanning, filter({ quarters: ["Q4"] }))).toBe(false);
    expect(matchesFilter(envPlanning, filter({ days: ["mon"], periods: [3, 5] }))).toBe(true);
    expect(matchesFilter(envPlanning, filter({ days: ["tue"], periods: [3] }))).toBe(false);
    expect(matchesFilter(dataScience, filter({ days: ["mon", "tue"] }))).toBe(true);
  });

  it("combines all conditions (環創・1年・3Q・月)", () => {
    const f = filter({
      departments: ["env-creation"],
      years: [1],
      quarters: ["Q3"],
      days: ["mon"],
    });
    expect(codes(sampleCourses.filter((c) => matchesFilter(c, f)))).toEqual([envPlanning.code]);
  });
});

describe("applyFilter", () => {
  it("counts retake classes hidden by the default", () => {
    const result = applyFilter(sampleCourses, filter({ days: ["mon"] }));
    expect(codes(result.courses)).toEqual([envPlanning.code]);
    expect(result.hiddenRetakeCount).toBe(1);
  });

  it("does not count hidden retakes when they are included", () => {
    const result = applyFilter(sampleCourses, filter({ includeRetake: true }));
    expect(codes(result.courses)).toEqual([
      academicEnglish.code,
      envPlanning.code,
      dataScience.code,
    ]);
    expect(result.hiddenRetakeCount).toBe(0);
  });
});

describe("URL params", () => {
  it("round-trips a filter", () => {
    const f = filter({
      query: "環境",
      departments: ["env-creation", "social-media"],
      years: [1],
      quarters: ["Q3"],
      days: ["mon", "fri"],
      periods: [1, 2],
      includeRetake: true,
    });
    const params = filterToParams(f);
    expect(params.toString()).toBe(
      "q=%E7%92%B0%E5%A2%83&dept=env-creation%2Csocial-media&year=1&quarter=Q3&day=mon%2Cfri&period=1%2C2&retake=1",
    );
    expect(filterFromParams(params)).toEqual(f);
  });

  it("keeps other keys and removes cleared ones", () => {
    const base = new URLSearchParams("term=2026-fall&dept=env-creation&q=x");
    expect(filterToParams(emptyFilter, base).toString()).toBe("term=2026-fall");
  });

  it("resets the page", () => {
    const base = new URLSearchParams("term=2026-fall&page=3");
    expect(filterToParams(filter({ years: [1] }), base).toString()).toBe("term=2026-fall&year=1");
  });

  it("ignores invalid and duplicate values", () => {
    const params = new URLSearchParams(
      "dept=env-creation,環創,env-creation&year=0,1,9&day=sun,mon&period=6,7,5&quarter=Q5,Q4",
    );
    expect(filterFromParams(params)).toEqual(
      filter({
        departments: ["env-creation"],
        years: [1],
        days: ["mon"],
        periods: [5],
        quarters: ["Q4"],
      }),
    );
  });
});

describe("helpers", () => {
  it("quartersOfTerm", () => {
    expect(quartersOfTerm("2026-spring")).toEqual(["Q1", "Q2"]);
    expect(quartersOfTerm("2026-fall")).toEqual(["Q3", "Q4"]);
  });

  it("countActiveFilters ignores the query and quarters", () => {
    expect(countActiveFilters(filter({ query: "x", quarters: ["Q3"] }))).toBe(0);
    expect(countActiveFilters(filter({ years: [1, 2], includeRetake: true }))).toBe(3);
  });
});
