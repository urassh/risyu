import { describe, expect, it } from "vitest";
import { academicEnglish, dataScience, envPlanning, sampleCourses } from "./fixtures";
import { createSearchIndex, searchSuggestions } from "./search";

const index = createSearchIndex(sampleCourses);
const codes = (query: string) => index.search(query).map((c) => c.code);

describe("createSearchIndex", () => {
  it("returns every course for an empty query", () => {
    expect(index.search("  ")).toHaveLength(sampleCourses.length);
  });

  it("finds by course name", () => {
    expect(codes("環境")).toContain(envPlanning.code);
    expect(codes("academic english")[0]).toBe(academicEnglish.code);
    expect(codes("でーたさいえんす")[0]).toBe(dataScience.code);
  });

  it("finds by half-width katakana (via the eligibility note)", () => {
    expect(codes("ｱｶﾃﾞﾐｯｸ")).toContain(academicEnglish.code);
  });

  it("finds by instructor name, ignoring spaces", () => {
    expect(codes("中條純子")[0]).toBe(academicEnglish.code);
    expect(codes("鈴木")[0]).toBe(dataScience.code);
  });

  it("finds by course code", () => {
    expect(codes("YBZ051101")[0]).toBe(academicEnglish.code);
  });

  it("returns nothing for an unrelated query", () => {
    expect(codes("量子力学")).toEqual([]);
  });
});

describe("searchSuggestions", () => {
  it("lists course names and instructors once each", () => {
    const suggestions = searchSuggestions(sampleCourses);
    expect(suggestions).toContain(dataScience.name);
    expect(suggestions).toContain(academicEnglish.instructors[0]);
    expect(new Set(suggestions).size).toBe(suggestions.length);
  });

  it("leaves out courses that are no longer offered", () => {
    const removed = {
      ...envPlanning,
      name: "廃止された授業",
      removedAt: "2026-12-20T00:00:00+09:00",
    };
    expect(searchSuggestions([removed])).toEqual([]);
  });
});
