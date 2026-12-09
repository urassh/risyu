import { describe, expect, it } from "vitest";
import { departmentPreference, parseDepartmentPreference } from "./preferences";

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
