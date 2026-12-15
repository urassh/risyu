import { describe, expect, it } from "vitest";
import { departmentSchema } from "./department";
import {
  accountNameOf,
  departmentCodes,
  extractStudentNumber,
  parseStudentNumber,
} from "./student-number";

describe("extractStudentNumber", () => {
  it("reads the 7 digits from preferred_username", () => {
    expect(extractStudentNumber({ preferred_username: "g2342001@tcu.ac.jp" })).toBe("2342001");
  });

  it("ignores case", () => {
    expect(extractStudentNumber({ preferred_username: "G2342001@TCU.AC.JP" })).toBe("2342001");
  });

  it("rejects other domains", () => {
    expect(extractStudentNumber({ preferred_username: "g2342001@example.com" })).toBeNull();
    expect(extractStudentNumber({ preferred_username: "g2342001@tcu.ac.jp.example.com" })).toBe(
      null,
    );
  });

  it("rejects @g.tcu.ac.jp (Google accounts)", () => {
    expect(extractStudentNumber({ preferred_username: "g2342001@g.tcu.ac.jp" })).toBeNull();
  });

  it("rejects 6 and 8 digits", () => {
    expect(extractStudentNumber({ preferred_username: "g234200@tcu.ac.jp" })).toBeNull();
    expect(extractStudentNumber({ preferred_username: "g23420011@tcu.ac.jp" })).toBeNull();
  });

  it("falls back to email", () => {
    expect(extractStudentNumber({ email: "g2342001@tcu.ac.jp" })).toBe("2342001");
    expect(
      extractStudentNumber({ preferred_username: "staff@tcu.ac.jp", email: "g2342001@tcu.ac.jp" }),
    ).toBe("2342001");
  });

  it("returns null when nothing matches", () => {
    expect(extractStudentNumber({})).toBeNull();
    expect(extractStudentNumber({ preferred_username: 1, email: null })).toBeNull();
  });
});

describe("parseStudentNumber", () => {
  it("maps the five departments in the table", () => {
    expect(parseStudentNumber("2336001")).toEqual({ entryYear: 2023, department: "env-creation" });
    expect(parseStudentNumber("2437001")?.department).toBe("env-management-systems");
    expect(parseStudentNumber("2541001")?.department).toBe("social-media");
    expect(parseStudentNumber("2242001")).toEqual({
      entryYear: 2022,
      department: "information-systems",
    });
    expect(parseStudentNumber("2646001")?.department).toBe("design-data-science");
  });

  it("returns department null for codes not in the table", () => {
    expect(parseStudentNumber("2311001")).toEqual({ entryYear: 2023, department: null });
  });

  it("rejects anything but 7 digits", () => {
    expect(parseStudentNumber("233600")).toBeNull();
    expect(parseStudentNumber("23360011")).toBeNull();
    expect(parseStudentNumber("23a6001")).toBeNull();
    expect(parseStudentNumber("")).toBeNull();
  });

  it("only maps to known departments", () => {
    for (const department of Object.values(departmentCodes)) {
      expect(departmentSchema.options).toContain(department);
    }
  });
});

describe("accountNameOf", () => {
  it("prefixes g to the student number", () => {
    expect(accountNameOf("2342001")).toBe("g2342001");
  });
});
