import { describe, expect, it } from "vitest";
import {
  accountNamePreference,
  departmentPreference,
  emptyTimetableView,
  entryYearPreference,
  parseAccountNamePreference,
  parseDepartmentPreference,
  parseEntryYearPreference,
  parseSearchQuartersPreference,
  parseTimetableViewPreference,
  withSaturday,
  withSearchQuarters,
  withTimetableView,
} from "./preferences";

describe("department preference", () => {
  it("round-trips departments without duplicates", () => {
    const value = departmentPreference(["env-creation", "social-media", "env-creation"]);
    expect(value).toEqual({ schemaVersion: 1, departments: ["env-creation", "social-media"] });
    expect(parseDepartmentPreference(JSON.parse(JSON.stringify(value)))).toEqual([
      "env-creation",
      "social-media",
    ]);
  });

  it("treats unreadable values as no selection", () => {
    expect(parseDepartmentPreference(null)).toEqual([]);
    expect(parseDepartmentPreference({ schemaVersion: 2, departments: [] })).toEqual([]);
    expect(parseDepartmentPreference({ schemaVersion: 1, departments: ["環創"] })).toEqual([]);
    expect(parseDepartmentPreference(["env-creation"])).toEqual([]);
  });
});

describe("timetable view preference", () => {
  it("updates one term and keeps the others", () => {
    const empty = parseTimetableViewPreference(null);
    expect(empty).toEqual({ schemaVersion: 1, terms: {} });
    const a = withTimetableView(empty, "2026-fall", { tab: "Q3" });
    const b = withTimetableView(a, "2026-fall", { tab: "Q4" });
    const c = withTimetableView(b, "2027-spring", { tab: "Q2" });
    expect(c.terms).toEqual({
      "2026-fall": { tab: "Q4", saturday: [] },
      "2027-spring": { tab: "Q2", saturday: [] },
    });
    expect(parseTimetableViewPreference(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it("keeps Saturday per timetable", () => {
    const view = emptyTimetableView;
    const a = withSaturday(view, "Q3", true);
    expect(a.saturday).toEqual(["Q3"]);
    expect(withSaturday(a, "Q3", true).saturday).toEqual(["Q3"]);
    expect(withSaturday(a, "Q4", true).saturday).toEqual(["Q3", "Q4"]);
    expect(withSaturday(a, "Q3", false).saturday).toEqual([]);
    // 土曜日を保存する前の値も読める
    expect(
      parseTimetableViewPreference({ schemaVersion: 1, terms: { "2026-fall": { tab: "Q3" } } })
        .terms["2026-fall"],
    ).toEqual({ tab: "Q3", saturday: [] });
  });

  it("treats unreadable values as empty", () => {
    for (const bad of [
      { schemaVersion: 2, terms: {} },
      { schemaVersion: 1, terms: { "2026-winter": { tab: null } } },
      { schemaVersion: 1, terms: { "2026-fall": { tab: "Q5" } } },
    ]) {
      expect(parseTimetableViewPreference(bad)).toEqual({ schemaVersion: 1, terms: {} });
    }
  });
});

describe("search quarters preference", () => {
  it("keeps quarters per term without duplicates", () => {
    const empty = parseSearchQuartersPreference(undefined);
    const a = withSearchQuarters(empty, "2026-fall", ["Q3", "Q3"]);
    const b = withSearchQuarters(a, "2027-spring", ["Q1", "Q2"]);
    const c = withSearchQuarters(b, "2026-fall", []);
    expect(c.terms).toEqual({ "2026-fall": [], "2027-spring": ["Q1", "Q2"] });
    expect(parseSearchQuartersPreference(JSON.parse(JSON.stringify(b)))).toEqual(b);
  });

  it("treats unreadable values as empty", () => {
    expect(
      parseSearchQuartersPreference({ schemaVersion: 1, terms: { "2026-fall": ["3Q"] } }),
    ).toEqual({ schemaVersion: 1, terms: {} });
  });
});

describe("entry year preference", () => {
  it("round-trips", () => {
    expect(parseEntryYearPreference(entryYearPreference(2023))).toBe(2023);
  });

  it("returns null for invalid values", () => {
    expect(parseEntryYearPreference(null)).toBeNull();
    expect(parseEntryYearPreference({ schemaVersion: 2, entryYear: 2023 })).toBeNull();
    expect(parseEntryYearPreference({ schemaVersion: 1, entryYear: "2023" })).toBeNull();
    expect(parseEntryYearPreference({ schemaVersion: 1, entryYear: 23 })).toBeNull();
  });
});

describe("account name preference", () => {
  it("round-trips", () => {
    expect(parseAccountNamePreference(accountNamePreference("g2342001"))).toBe("g2342001");
  });

  it("returns null for invalid values", () => {
    expect(parseAccountNamePreference(null)).toBeNull();
    expect(parseAccountNamePreference({ schemaVersion: 1, accountName: "2342001" })).toBeNull();
    expect(parseAccountNamePreference({ schemaVersion: 1, accountName: "g234200" })).toBeNull();
    expect(
      parseAccountNamePreference({ schemaVersion: 1, accountName: "g2342001@tcu.ac.jp" }),
    ).toBeNull();
    expect(parseAccountNamePreference({ schemaVersion: 2, accountName: "g2342001" })).toBeNull();
  });
});
