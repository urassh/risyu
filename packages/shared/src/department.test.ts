import { describe, expect, it } from "vitest";
import {
  campusOfDepartment,
  departmentSchema,
  departments,
  faculties,
  facultySchema,
} from "./department";

describe("departments", () => {
  it("has info for every department and faculty", () => {
    for (const department of departmentSchema.options) {
      expect(departments[department]).toBeDefined();
    }
    for (const faculty of facultySchema.options) {
      expect(faculties[faculty]).toBeDefined();
    }
  });

  it("every faculty has at least one department", () => {
    const used = new Set(Object.values(departments).map((info) => info.faculty));
    expect([...used].sort()).toEqual([...facultySchema.options].sort());
  });

  it("has 13 departments in Setagaya and 5 in Yokohama", () => {
    const count = (campus: string) =>
      departmentSchema.options.filter((d) => campusOfDepartment(d) === campus).length;
    expect(count("setagaya")).toBe(13);
    expect(count("yokohama")).toBe(5);
  });
});
