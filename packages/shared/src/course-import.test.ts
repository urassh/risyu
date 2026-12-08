import { describe, expect, it } from "vitest";
import { courseImportFileSchema } from "./course-import";

function makeFile(period = 2, department = "env-creation") {
  return {
    schemaVersion: 1,
    term: "2027-spring",
    generatedAt: "2027-03-01T00:00:00+09:00",
    source: "manual",
    courses: [
      {
        code: "XX1234",
        name: "サンプル授業",
        instructors: ["教員A"],
        credits: 2,
        quarters: ["Q1", "Q2"],
        slots: [{ day: "mon", period }],
        room: null,
        category: "専門",
        targetDepartments: [department],
      },
    ],
  };
}

describe("courseImportFileSchema", () => {
  it("accepts a valid file", () => {
    expect(courseImportFileSchema.safeParse(makeFile()).success).toBe(true);
  });

  it("rejects a period out of range", () => {
    expect(courseImportFileSchema.safeParse(makeFile(9)).success).toBe(false);
  });

  it("rejects an unknown department", () => {
    expect(courseImportFileSchema.safeParse(makeFile(2, "環創")).success).toBe(false);
  });
});
