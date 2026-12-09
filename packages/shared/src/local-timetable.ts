import { z } from "zod";
import { type Timetable, type TimetableQuarter, timetableSchema } from "./timetable";

// ゲストの時間割の localStorage の値（ADR 0003・0010）。Q ごとに1つのキーに置く。

export const localTimetableRecordSchema = z.object({
  /** 編集のたびに +1（ログイン後の同期で使う。ADR 0003） */
  version: z.int().positive(),
  /** 編集のたびに更新 */
  updatedAt: z.iso.datetime(),
  timetable: timetableSchema,
});

export type LocalTimetableRecord = z.infer<typeof localTimetableRecordSchema>;

export const LOCAL_TIMETABLE_PREFIX = "risyu:timetable:";

/** 例: `risyu:timetable:2026-3q` */
export function localTimetableKey(quarter: TimetableQuarter): string {
  return `${LOCAL_TIMETABLE_PREFIX}${quarter}`;
}

/** 壊れている・形式が違うデータの退避先。例: `risyu:timetable:2026-3q:broken` */
export function brokenLocalTimetableKey(quarter: TimetableQuarter): string {
  return `${localTimetableKey(quarter)}:broken`;
}

/** 空の時間割 */
export function emptyTimetable(quarter: TimetableQuarter): Timetable {
  return { schemaVersion: 1, quarter, tap: false, courses: [] };
}

/**
 * localStorage から読んだ値を今の形式にする。読めなければ undefined。
 * `timetable.schemaVersion` を見て古い形式を変換する入口（今は v1 だけ）。
 */
export function migrateLocalTimetableRecord(
  value: unknown,
  quarter: TimetableQuarter,
): LocalTimetableRecord | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const timetable = (value as { timetable?: unknown }).timetable;
  const schemaVersion =
    typeof timetable === "object" && timetable !== null
      ? (timetable as { schemaVersion?: unknown }).schemaVersion
      : undefined;

  switch (schemaVersion) {
    case 1: {
      const result = localTimetableRecordSchema.safeParse(value);
      if (!result.success || result.data.timetable.quarter !== quarter) return undefined;
      return result.data;
    }
    // 形式を変えたら、ここに `case <古い版>:` を足して今の形式に変換する
    default:
      return undefined;
  }
}

/** 時間割を編集した後の値。version を +1 し、updatedAt を更新する */
export function nextLocalTimetableRecord(
  previous: LocalTimetableRecord | undefined,
  timetable: Timetable,
  now: Date = new Date(),
): LocalTimetableRecord {
  return {
    version: (previous?.version ?? 0) + 1,
    updatedAt: now.toISOString(),
    timetable,
  };
}
