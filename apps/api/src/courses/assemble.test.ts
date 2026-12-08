import { courseCatalogSchema } from "@risyu/shared";
import { describe, expect, it } from "vitest";
import { assembleCatalog } from "./assemble";
import { sampleRows } from "./fixtures";

describe("assembleCatalog", () => {
  const catalog = assembleCatalog("2026-fall", "5-249641bf9a21db4f", sampleRows);

  it("passes courseCatalogSchema", () => {
    expect(courseCatalogSchema.safeParse(catalog).success).toBe(true);
  });

  it("sorts courses by code", () => {
    expect(catalog.courses.map((c) => c.code)).toEqual(["ybz051101", "ybz051102"]);
  });

  it("sorts slots by quarter, day (mon→sat), period", () => {
    expect(catalog.courses[0]?.slots).toEqual([
      { quarter: "Q3", day: "mon", period: 1, room: "32B" },
      { quarter: "Q3", day: "mon", period: 3, room: "32B" },
      { quarter: "Q3", day: "tue", period: 2, room: null },
      { quarter: "Q3", day: "sat", period: 1, room: null },
      { quarter: "Q4", day: "mon", period: 1, room: "32B" },
    ]);
  });

  it("orders instructors by position", () => {
    expect(catalog.courses[0]?.instructors).toEqual(["教員A", "教員B"]);
  });

  it("keeps every target", () => {
    expect(catalog.courses[0]?.targets).toEqual([
      { department: "env-creation", year: 3, eligibilityNote: null },
      { department: "env-creation", year: 4, eligibilityNote: "対象[19-15]" },
      { department: "env-management-systems", year: 4, eligibilityNote: null },
    ]);
  });

  it("keeps removed courses with removedAt and empty children", () => {
    const removed = catalog.courses[1];
    expect(removed?.removedAt).toBe("2026-12-20T00:00:00+09:00");
    expect(removed?.slots).toEqual([]);
    expect(removed?.instructors).toEqual([]);
    expect(removed?.targets).toEqual([]);
  });

  it("maps course fields", () => {
    expect(catalog.courses[0]).toMatchObject({
      name: "Academic English(2)",
      isRetake: true,
      campus: "yokohama",
      subjectId: 1,
    });
  });
});
