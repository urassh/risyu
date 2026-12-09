import { describe, expect, it } from "vitest";
import {
  brokenLocalTimetableKey,
  emptyTimetable,
  localTimetableKey,
  localTimetableRecordSchema,
  migrateLocalTimetableRecord,
  nextLocalTimetableRecord,
} from "./local-timetable";

const record = {
  version: 3,
  updatedAt: "2026-12-08T12:34:56.000Z",
  timetable: {
    schemaVersion: 1,
    quarter: "2026-3q",
    tap: false,
    courses: [{ term: "2026-fall", code: "ybz051101" }],
  },
};

describe("localTimetableRecordSchema", () => {
  it("accepts a valid record", () => {
    expect(localTimetableRecordSchema.safeParse(record).success).toBe(true);
  });

  it("rejects a bad version or updatedAt", () => {
    expect(localTimetableRecordSchema.safeParse({ ...record, version: 0 }).success).toBe(false);
    expect(localTimetableRecordSchema.safeParse({ ...record, version: 1.5 }).success).toBe(false);
    expect(localTimetableRecordSchema.safeParse({ ...record, updatedAt: "昨日" }).success).toBe(
      false,
    );
  });

  it("rejects an invalid timetable", () => {
    const timetable = { ...record.timetable, courses: [{ term: "2026-spring", code: "x" }] };
    expect(localTimetableRecordSchema.safeParse({ ...record, timetable }).success).toBe(false);
  });
});

describe("migrateLocalTimetableRecord", () => {
  it("reads a v1 record", () => {
    expect(migrateLocalTimetableRecord(record, "2026-3q")).toEqual(record);
  });

  it("rejects a record for another quarter", () => {
    expect(migrateLocalTimetableRecord(record, "2026-4q")).toBeUndefined();
  });

  it("rejects unknown versions and garbage", () => {
    const future = { ...record, timetable: { ...record.timetable, schemaVersion: 99 } };
    expect(migrateLocalTimetableRecord(future, "2026-3q")).toBeUndefined();
    expect(migrateLocalTimetableRecord(null, "2026-3q")).toBeUndefined();
    expect(migrateLocalTimetableRecord("x", "2026-3q")).toBeUndefined();
    expect(migrateLocalTimetableRecord({}, "2026-3q")).toBeUndefined();
  });
});

describe("nextLocalTimetableRecord", () => {
  const now = new Date("2026-12-09T00:00:00.000Z");

  it("starts at version 1", () => {
    const next = nextLocalTimetableRecord(undefined, emptyTimetable("2026-3q"), now);
    expect(next).toEqual({
      version: 1,
      updatedAt: "2026-12-09T00:00:00.000Z",
      timetable: emptyTimetable("2026-3q"),
    });
    expect(localTimetableRecordSchema.safeParse(next).success).toBe(true);
  });

  it("increments the version", () => {
    const parsed = localTimetableRecordSchema.parse(record);
    expect(nextLocalTimetableRecord(parsed, parsed.timetable, now).version).toBe(4);
  });
});

describe("keys", () => {
  it("uses the quarter", () => {
    expect(localTimetableKey("2026-3q")).toBe("risyu:timetable:2026-3q");
    expect(brokenLocalTimetableKey("2026-3q")).toBe("risyu:timetable:2026-3q:broken");
  });
});
