import { describe, expect, it } from "vitest";
import { formatRooms, formatSchedule, formatTargets } from "./format";

describe("formatSchedule", () => {
  it("merges quarters with the same slots", () => {
    expect(
      formatSchedule([
        { quarter: "Q3", day: "mon", period: 1, room: null },
        { quarter: "Q4", day: "mon", period: 1, room: null },
      ]),
    ).toBe("3Q・4Q 月1");
  });

  it("lists several slots in one quarter", () => {
    expect(
      formatSchedule([
        { quarter: "Q3", day: "mon", period: 3, room: null },
        { quarter: "Q3", day: "mon", period: 4, room: null },
      ]),
    ).toBe("3Q 月3・月4");
  });

  it("separates quarters with different slots", () => {
    expect(
      formatSchedule([
        { quarter: "Q3", day: "mon", period: 1, room: null },
        { quarter: "Q4", day: "tue", period: 2, room: null },
      ]),
    ).toBe("3Q 月1 / 4Q 火2");
  });

  it("handles no slots", () => {
    expect(formatSchedule([])).toBe("曜限なし");
  });
});

describe("formatRooms", () => {
  it("dedupes rooms and skips null", () => {
    expect(
      formatRooms([
        { quarter: "Q3", day: "mon", period: 1, room: "32B" },
        { quarter: "Q4", day: "mon", period: 1, room: "32B" },
        { quarter: "Q4", day: "tue", period: 1, room: "21A" },
        { quarter: "Q4", day: "wed", period: 1, room: null },
      ]),
    ).toBe("32B・21A");
    expect(formatRooms([{ quarter: "Q3", day: "mon", period: 1, room: null }])).toBeNull();
    expect(
      formatRooms([
        { quarter: "Q3", day: "fri", period: 1, room: "72A" },
        { quarter: "Q4", day: "fri", period: 1, room: "72Ａ" },
      ]),
    ).toBe("72A");
  });
});

describe("formatTargets", () => {
  it("groups years by department in department order", () => {
    expect(
      formatTargets([
        { department: "env-management-systems", year: 1, eligibilityNote: null },
        { department: "env-creation", year: 2, eligibilityNote: null },
        { department: "env-creation", year: 1, eligibilityNote: null },
      ]),
    ).toBe("環創 1・2年 / 環経 1年");
  });

  it("uses full names when short is false or no short name exists", () => {
    expect(
      formatTargets([{ department: "env-creation", year: 1, eligibilityNote: null }], false),
    ).toBe("環境創生学科 1年");
    expect(formatTargets([{ department: "architecture", year: 3, eligibilityNote: null }])).toBe(
      "建築学科 3年",
    );
  });
});
