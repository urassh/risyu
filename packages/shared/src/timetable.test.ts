import { describe, expect, it } from "vitest";
import { termOfQuarter, timetableSchema } from "./timetable";

function makeTimetable(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    quarter: "2026-3q",
    tap: false,
    courses: [{ term: "2026-fall", code: "ybz051101" }],
    ...overrides,
  };
}

describe("timetableSchema", () => {
  it("accepts a valid timetable", () => {
    expect(timetableSchema.safeParse(makeTimetable()).success).toBe(true);
  });

  it("accepts an empty timetable", () => {
    expect(timetableSchema.safeParse(makeTimetable({ courses: [] })).success).toBe(true);
  });

  it("rejects an invalid quarter", () => {
    expect(timetableSchema.safeParse(makeTimetable({ quarter: "2026-5q" })).success).toBe(false);
    expect(timetableSchema.safeParse(makeTimetable({ quarter: "2026-fall" })).success).toBe(false);
  });

  it("rejects a course from another term", () => {
    const result = timetableSchema.safeParse(
      makeTimetable({ courses: [{ term: "2026-spring", code: "ybz051101" }] }),
    );
    expect(result.success).toBe(false);
  });

  it("accepts a course with a color and keeps it", () => {
    const result = timetableSchema.safeParse(
      makeTimetable({ courses: [{ term: "2026-fall", code: "ybz051101", color: "lavender" }] }),
    );
    expect(result.success).toBe(true);
    expect(result.data?.courses[0]?.color).toBe("lavender");
  });

  it("accepts a color id it does not know yet", () => {
    const result = timetableSchema.safeParse(
      makeTimetable({ courses: [{ term: "2026-fall", code: "ybz051101", color: "new-color-2" }] }),
    );
    expect(result.success).toBe(true);
  });

  it("rejects a color that is not an id", () => {
    for (const color of ["#ff0000", "", "Red", "a".repeat(33)]) {
      const result = timetableSchema.safeParse(
        makeTimetable({ courses: [{ term: "2026-fall", code: "ybz051101", color }] }),
      );
      expect(result.success).toBe(false);
    }
  });

  it("rejects duplicate courses", () => {
    const course = { term: "2026-fall", code: "ybz051101" };
    expect(timetableSchema.safeParse(makeTimetable({ courses: [course, course] })).success).toBe(
      false,
    );
  });
});

describe("termOfQuarter", () => {
  it("maps 1q and 2q to spring, 3q and 4q to fall", () => {
    expect(termOfQuarter("2026-1q")).toBe("2026-spring");
    expect(termOfQuarter("2026-2q")).toBe("2026-spring");
    expect(termOfQuarter("2026-3q")).toBe("2026-fall");
    expect(termOfQuarter("2026-4q")).toBe("2026-fall");
  });
});
