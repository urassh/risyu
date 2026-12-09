import { describe, expect, it } from "vitest";
import {
  departmentPreference,
  parseDepartmentPreference,
  parseSearchQuartersPreference,
  parseTimetableViewPreference,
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
    const a = withTimetableView(empty, "2026-fall", { quarter: "Q3" });
    const b = withTimetableView(a, "2026-fall", { tab: "Q4" });
    const c = withTimetableView(b, "2027-spring", { quarter: null, tab: "Q2" });
    expect(c.terms).toEqual({
      "2026-fall": { quarter: "Q3", tab: "Q4" },
      "2027-spring": { quarter: null, tab: "Q2" },
    });
    expect(parseTimetableViewPreference(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it("treats unreadable values as empty", () => {
    for (const bad of [
      { schemaVersion: 2, terms: {} },
      { schemaVersion: 1, terms: { "2026-winter": { quarter: null, tab: null } } },
      { schemaVersion: 1, terms: { "2026-fall": { quarter: "Q5", tab: null } } },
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
