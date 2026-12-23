import { describe, expect, it } from "vitest";
import type { CatalogCourse } from "./course-catalog";
import { parseProfile, profile } from "./profile";
import type { Requirements } from "./requirements";
import {
  aliasNameFor,
  parseEligibilityAliases,
  summarizeTimetableCredits,
} from "./timetable-credits";

function course(code: string, name: string, overrides: Partial<CatalogCourse> = {}): CatalogCourse {
  return {
    code,
    name,
    isRetake: false,
    classLabel: null,
    campus: "yokohama",
    subjectId: 1,
    credits: null,
    category: null,
    instructors: [],
    slots: [],
    targets: [],
    note: null,
    removedAt: null,
    ...overrides,
  };
}

const requirements: Requirements = {
  schemaVersion: 1,
  department: "social-media",
  entryYear: 2026,
  source: { title: "テスト", url: "https://example.com/a.pdf", sha256: "0".repeat(64) },
  totalCredits: 20,
  freeElectiveCredits: 2,
  categories: [
    { id: "foreign-language", name: "外国語科目", parent: "基礎科目", minCredits: 4 },
    { id: "physical-education", name: "体育科目", parent: "基礎科目", minCredits: 1 },
    {
      id: "specialized",
      name: "専門科目",
      minCredits: 13,
      subcategories: [
        { id: "department-foundation", name: "学科基盤科目" },
        { id: "department-specialized", name: "学科専門科目" },
      ],
    },
  ],
  electiveGroups: [
    { id: "pe", name: "体育", category: "physical-education", minCredits: 1 },
    { id: "sm-1", name: "△1", category: "specialized", minCredits: 2 },
  ],
  courses: [
    {
      name: "Reading and Writing(2a)",
      credits: 0.5,
      category: "foreign-language",
      type: "required",
    },
    {
      name: "基礎体育(1a)",
      credits: 0.5,
      category: "physical-education",
      type: "elective-required",
      group: "pe",
    },
    {
      name: "LAN環境演習",
      credits: 2,
      category: "specialized",
      subcategory: "department-foundation",
      type: "elective-required",
      group: "sm-1",
    },
    {
      name: "情報環境論",
      credits: 2,
      category: "specialized",
      subcategory: "department-specialized",
      type: "elective",
    },
    { name: "事例研究(1)", credits: 2, category: "specialized", type: "required" },
    { name: "文学で学ぶ英語", credits: 1, category: "foreign-language", type: "elective" },
    {
      name: "アイデアソン演習",
      credits: 1,
      category: "specialized",
      type: "elective",
      countsToGraduation: false,
    },
  ],
  tagRules: [],
  caps: [],
  milestones: [],
};

const ref = (code: string) => ({ term: "2026-fall" as const, code });

function summarize(
  courses: CatalogCourse[],
  refs = courses.map((c) => ref(c.code)),
  entryYear = 2026,
) {
  return summarizeTimetableCredits({
    courses: refs,
    catalog: new Map(courses.map((c) => [c.code, c])),
    requirements,
    entryYear,
  });
}

const creditsOf = (summary: ReturnType<typeof summarize>, id: string) =>
  summary.categories.find((c) => c.id === id);

describe("summarizeTimetableCredits", () => {
  it("counts a course spanning two quarters once", () => {
    const c = course("a", "情報環境論");
    // 3Q・4Q の両方の時間割に入っている
    const summary = summarize([c], [ref("a"), ref("a")]);
    expect(summary.totalCredits).toBe(2);
    expect(creditsOf(summary, "specialized")?.credits).toBe(2);
  });

  it("sums credits by category and subcategory", () => {
    const summary = summarize([
      course("a", "情報環境論"),
      course("b", "LAN環境演習"),
      course("c", "事例研究(1)"),
    ]);
    const specialized = creditsOf(summary, "specialized");
    expect(specialized?.credits).toBe(6);
    expect(specialized?.minCredits).toBe(13);
    expect(specialized?.subcategories).toEqual([
      { id: "department-foundation", name: "学科基盤科目", credits: 2 },
      { id: "department-specialized", name: "学科専門科目", credits: 2 },
    ]);
    expect(summary.categories.map((c) => c.id)).toEqual([
      "foreign-language",
      "physical-education",
      "specialized",
    ]);
  });

  it("sums half credits", () => {
    const summary = summarize([
      course("a", "Reading and Writing(2a)"),
      course("b", "基礎体育(1a)"),
    ]);
    expect(summary.totalCredits).toBe(1);
    expect(creditsOf(summary, "foreign-language")?.credits).toBe(0.5);
    expect(creditsOf(summary, "physical-education")?.credits).toBe(0.5);
  });

  it("matches names that differ in full-width and half-width characters", () => {
    const summary = summarize([
      course("a", "ＬＡＮ環境演習"),
      course("b", "Reading and Writing（2a）"),
    ]);
    expect(summary.unmatched).toEqual([]);
    expect(summary.totalCredits).toBe(2.5);
  });

  it("matches by an alias that applies to the entry year and department", () => {
    const old = course("a", "Literature in English", {
      targets: [
        {
          department: "social-media",
          year: 4,
          eligibilityNote: "対象[26-16]/19-16:文学で学ぶ英語",
        },
      ],
    });
    expect(summarize([old], undefined, 2018).totalCredits).toBe(1);
    // 入学年度が範囲外なら読み替えない
    expect(summarize([old], undefined, 2026).unmatched.map((u) => u.course.code)).toEqual(["a"]);
  });

  it("counts courses that cannot be matched as free electives", () => {
    const summary = summarize([
      course("a", "情報環境論"),
      course("b", "建築設計製図", { credits: 2 }),
      course("c", "謎の授業"),
    ]);
    expect(summary.totalCredits).toBe(4);
    expect(summary.freeElective).toEqual({
      credits: 2,
      minCredits: 2,
      fromOverflow: 0,
      fromUnmatched: 2,
    });
    expect(summary.unmatched.map((u) => [u.course.name, u.credits])).toEqual([
      ["建築設計製図", 2],
      ["謎の授業", null],
    ]);
  });

  it("moves credits over a category's minimum to free electives", () => {
    const summary = summarizeTimetableCredits({
      courses: [ref("a"), ref("b")],
      catalog: new Map([
        ["a", course("a", "Reading and Writing(2a)")],
        ["b", course("b", "文学で学ぶ英語")],
      ]),
      requirements: {
        ...requirements,
        categories: requirements.categories.map((c) =>
          c.id === "foreign-language" ? { ...c, minCredits: 1 } : c,
        ),
      },
      entryYear: 2026,
    });
    const foreign = summary.categories.find((c) => c.id === "foreign-language");
    expect(foreign?.credits).toBe(1);
    expect(foreign?.overflow).toBe(0.5);
    expect(summary.freeElective.fromOverflow).toBe(0.5);
    expect(summary.freeElective.credits).toBe(0.5);
    // 合計は変わらない
    expect(summary.totalCredits).toBe(1.5);
  });

  it("looks up free elective credits in other departments' requirements", () => {
    const other = (entryYear: number, credits: number): Requirements => ({
      ...requirements,
      department: "information-systems",
      entryYear,
      courses: [{ name: "ＯＳ論", credits, category: "specialized", type: "elective" }],
    });
    const summary = summarizeTimetableCredits({
      courses: [ref("a")],
      catalog: new Map([["a", course("a", "OS論")]]),
      requirements,
      entryYear: 2026,
      // 同じ入学年度のデータを先に見る
      creditSources: [other(2025, 1), other(2026, 2)],
    });
    expect(summary.unmatched.map((u) => u.credits)).toEqual([2]);
    expect(summary.freeElective.credits).toBe(2);
    expect(summary.totalCredits).toBe(2);
  });

  it("keeps courses that do not count toward graduation out of the categories", () => {
    const summary = summarize([course("a", "アイデアソン演習")]);
    expect(creditsOf(summary, "specialized")?.credits).toBe(0);
    expect(summary.notCounted.map((n) => n.course.code)).toEqual(["a"]);
    expect(summary.totalCredits).toBe(1);
  });

  it("marks required and elective-required courses", () => {
    const summary = summarize([
      course("a", "事例研究(1)"),
      course("b", "LAN環境演習"),
      course("c", "情報環境論"),
    ]);
    expect(summary.marked.map((m) => [m.course.code, m.mark])).toEqual([
      ["a", "required"],
      ["b", "elective-required"],
    ]);
  });

  it("skips courses missing from the catalog or removed", () => {
    const removed = course("a", "情報環境論", { removedAt: "2026-10-01T00:00:00Z" });
    const summary = summarize([removed], [ref("a"), ref("missing")]);
    expect(summary.totalCredits).toBe(0);
    expect(summary.unmatched).toEqual([]);
  });
});

describe("parseEligibilityAliases", () => {
  it("reads aliases", () => {
    expect(parseEligibilityAliases("対象[19-16]/18-16:文学で学ぶ英語")).toEqual([
      { from: 2016, to: 2018, subjectName: "文学で学ぶ英語" },
    ]);
    expect(parseEligibilityAliases("対象[26-16]/19-16:法と市民（憲法を含む）")).toEqual([
      { from: 2016, to: 2019, subjectName: "法と市民（憲法を含む）" },
    ]);
    expect(
      parseEligibilityAliases("対象[25-15]/24-23:グローバル化と環境　22以前：食糧問題と環境"),
    ).toEqual([{ from: 2023, to: 2024, subjectName: "グローバル化と環境" }]);
  });

  it("returns nothing without an alias", () => {
    expect(parseEligibilityAliases(null)).toEqual([]);
    expect(parseEligibilityAliases("対象[26-26]")).toEqual([]);
    expect(parseEligibilityAliases("対象[26-25:理工学部+環境学部,26-15:情報工学部]")).toEqual([]);
  });

  it("applies only to the student's department", () => {
    const c = course("a", "Academic English(2)", {
      targets: [
        {
          department: "env-creation",
          year: 4,
          eligibilityNote: "対象[19-15]/18-15:アカデミック・イングリッシュ・セミナー",
        },
      ],
    });
    expect(aliasNameFor(c, "env-creation", 2017)).toBe("アカデミック・イングリッシュ・セミナー");
    expect(aliasNameFor(c, "social-media", 2017)).toBeUndefined();
  });
});

describe("profile", () => {
  it("reads only valid values", () => {
    expect(parseProfile(profile("social-media", 2026))).toEqual({
      schemaVersion: 1,
      department: "social-media",
      entryYear: 2026,
    });
    expect(parseProfile({ schemaVersion: 1, department: "unknown", entryYear: 2026 })).toBeNull();
    expect(parseProfile("social-media")).toBeNull();
    expect(parseProfile(null)).toBeNull();
  });
});
