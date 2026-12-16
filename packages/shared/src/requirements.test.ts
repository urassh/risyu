import { describe, expect, it } from "vitest";
import {
  checkRequirements,
  normalizeSubjectName,
  type Requirements,
  requirementsSchema,
} from "./requirements";

function valid(): Requirements {
  return {
    schemaVersion: 1,
    department: "social-media",
    entryYear: 2026,
    source: {
      title: "2026年度 学修要覧 メディア情報学部",
      url: "https://example.com/youran.pdf",
      sha256: "0".repeat(64),
    },
    totalCredits: 10,
    freeElectiveCredits: 2,
    categories: [
      {
        id: "foreign-language",
        name: "外国語科目",
        parent: "基礎科目",
        minCredits: 2,
        requiredCredits: 1,
      },
      { id: "physical-education", name: "体育科目", parent: "基礎科目", minCredits: 1 },
      {
        id: "specialized",
        name: "専門科目",
        minCredits: 5,
        requiredCredits: 2,
        subcategories: [{ id: "department-foundation", name: "学科基盤科目" }],
      },
    ],
    electiveGroups: [
      { id: "pe", name: "体育科目 選択必修", category: "physical-education", minCredits: 1 },
    ],
    courses: [
      {
        name: "Reading and Writing(1a)",
        credits: 0.5,
        category: "foreign-language",
        type: "required",
      },
      {
        name: "Reading and Writing(1b)",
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
        name: "基礎体育(1b)",
        credits: 0.5,
        category: "physical-education",
        type: "elective-required",
        group: "pe",
      },
      {
        name: "統計学基礎",
        credits: 2,
        category: "specialized",
        subcategory: "department-foundation",
        type: "required",
        tags: ["MS"],
      },
      { name: "事例研究(1)", credits: 2, category: "specialized", type: "elective" },
    ],
    tagRules: [
      {
        name: "数理・データサイエンスプログラム",
        tags: ["MS", "DS"],
        minCredits: 4,
        including: [{ tags: ["DS"], minCredits: 1 }],
      },
    ],
    caps: [{ names: ["教養特別講義"], maxCredits: 6 }],
    milestones: [
      {
        name: "卒業研究に着手",
        minCredits: 100,
        minMonthsEnrolled: 36,
        requiredCourses: ["事例研究(1)"],
      },
    ],
  };
}

const messages = (data: Requirements) => checkRequirements(data).map((i) => i.path);

describe("requirementsSchema", () => {
  it("accepts valid data", () => {
    expect(requirementsSchema.safeParse(valid()).success).toBe(true);
  });

  it("rejects credits that are not multiples of 0.5", () => {
    const data = valid();
    // biome-ignore lint/style/noNonNullAssertion: テストのデータ
    data.courses[0]!.credits = 0.3;
    expect(requirementsSchema.safeParse(data).success).toBe(false);
  });

  it("rejects unknown types and tags", () => {
    expect(
      requirementsSchema.safeParse({
        ...valid(),
        courses: [{ ...valid().courses[0], type: "must" }],
      }).success,
    ).toBe(false);
    expect(
      requirementsSchema.safeParse({
        ...valid(),
        courses: [{ ...valid().courses[0], tags: ["AI"] }],
      }).success,
    ).toBe(false);
  });
});

describe("checkRequirements", () => {
  it("returns no issues for valid data", () => {
    expect(checkRequirements(valid())).toEqual([]);
  });

  it("detects a total that does not add up", () => {
    expect(messages({ ...valid(), totalCredits: 124 })).toEqual(["totalCredits"]);
  });

  it("detects required credits that do not match", () => {
    const data = valid();
    // biome-ignore lint/style/noNonNullAssertion: テストのデータ
    data.categories[0]!.requiredCredits = 4;
    expect(messages(data)).toEqual(["categories[0].requiredCredits"]);
  });

  it("detects undefined categories, subcategories and groups", () => {
    const data = valid();
    data.courses.push(
      { name: "A", credits: 2, category: "nothing", type: "elective" },
      { name: "B", credits: 2, category: "specialized", subcategory: "nothing", type: "elective" },
      {
        name: "C",
        credits: 2,
        category: "specialized",
        type: "elective-required",
        group: "nothing",
      },
    );
    expect(messages(data)).toEqual([
      "courses[6].category",
      "courses[7].subcategory",
      "courses[8].group",
    ]);
  });

  it("requires a group only for elective-required courses", () => {
    const data = valid();
    data.courses.push(
      { name: "A", credits: 1, category: "specialized", type: "elective-required" },
      { name: "B", credits: 1, category: "physical-education", type: "elective", group: "pe" },
    );
    expect(messages(data)).toEqual(["courses[6].group", "courses[7].group"]);
  });

  it("detects a group in a different category from the course", () => {
    const data = valid();
    data.courses.push({
      name: "A",
      credits: 1,
      category: "specialized",
      type: "elective-required",
      group: "pe",
    });
    expect(messages(data)).toEqual(["courses[6].group"]);
  });

  it("detects groups whose courses cannot reach minCredits", () => {
    const data = valid();
    // biome-ignore lint/style/noNonNullAssertion: テストのデータ
    data.electiveGroups[0]!.minCredits = 2;
    expect(messages(data)).toEqual(["electiveGroups[0].minCredits"]);
  });

  it("detects duplicated names after normalization", () => {
    const data = valid();
    data.courses.push({
      name: "統計学基礎 ",
      credits: 2,
      category: "specialized",
      type: "elective",
    });
    data.courses.push({
      name: "Ｒｅａｄｉｎｇ and Writing（1a）",
      credits: 1,
      category: "specialized",
      type: "elective",
    });
    expect(messages(data)).toEqual(["courses[6].name", "courses[7].name"]);
  });

  it("detects milestones that name a missing course", () => {
    const data = valid();
    // biome-ignore lint/style/noNonNullAssertion: テストのデータ
    data.milestones[0]!.requiredCourses.push("事例研究(2)");
    expect(messages(data)).toEqual(["milestones[0].requiredCourses[1]"]);
  });
});

describe("normalizeSubjectName", () => {
  it("unifies full-width letters, spaces and brackets", () => {
    expect(normalizeSubjectName("ＬＡＮ環境演習")).toBe("LAN環境演習");
    expect(normalizeSubjectName("LAN環境演習")).toBe("LAN環境演習");
    expect(normalizeSubjectName("Reading and Writing（1a）")).toBe("ReadingandWriting(1a)");
    expect(normalizeSubjectName("ＮＰＯと　ソーシャルビジネス")).toBe("NPOとソーシャルビジネス");
    expect(normalizeSubjectName("教養ゼミナール【AIを活用した楽曲創作】")).toBe(
      "教養ゼミナール(AIを活用した楽曲創作)",
    );
    expect(normalizeSubjectName("SD PBL(1)")).toBe(normalizeSubjectName("ＳＤ　ＰＢＬ（１）"));
  });
});
