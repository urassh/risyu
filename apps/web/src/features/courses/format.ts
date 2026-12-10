import {
  type CatalogSlot,
  type CatalogTarget,
  type Day,
  type Department,
  departmentSchema,
  departments,
  type Quarter,
} from "@risyu/shared";

export const dayLabels: Record<Day, string> = {
  mon: "月",
  tue: "火",
  wed: "水",
  thu: "木",
  fri: "金",
  sat: "土",
};

/**
 * 時限ごとの授業時間。都市大はキャンパスによらず固定。
 * 6限以降は確認できていないので載せない（表では時刻を出さない）。
 */
export const periodTimes: Record<number, { start: string; end: string }> = {
  1: { start: "09:20", end: "11:00" },
  2: { start: "11:10", end: "12:50" },
  3: { start: "13:40", end: "15:20" },
  4: { start: "15:30", end: "17:10" },
  5: { start: "17:20", end: "19:00" },
};

/** 2026-fall → 2026年度 後期 */
export function termLabel(term: string): string {
  const [year, semester] = term.split("-");
  return `${year}年度 ${semester === "spring" ? "前期" : "後期"}`;
}

/** Q3 → 3Q */
export function quarterLabel(quarter: Quarter): string {
  return `${quarter.slice(1)}Q`;
}

/** 月1 */
export function slotLabel(slot: Pick<CatalogSlot, "day" | "period">): string {
  return `${dayLabels[slot.day]}${slot.period}`;
}

/**
 * Q と曜限の表示。同じ曜限の Q はまとめる。
 * 例: 「3Q・4Q 月1」「3Q 月3・月4」「3Q 月1 / 4Q 火2」
 * slots は quarter → day → period の順（API の並び順）を前提にする。
 */
export function formatSchedule(slots: CatalogSlot[]): string {
  if (slots.length === 0) return "曜限なし";
  const byQuarter = new Map<Quarter, string[]>();
  for (const slot of slots) {
    const list = byQuarter.get(slot.quarter) ?? [];
    const label = slotLabel(slot);
    if (!list.includes(label)) list.push(label);
    byQuarter.set(slot.quarter, list);
  }
  const groups = new Map<string, Quarter[]>();
  for (const [quarter, labels] of byQuarter) {
    const pattern = labels.join("・");
    groups.set(pattern, [...(groups.get(pattern) ?? []), quarter]);
  }
  return [...groups]
    .map(([pattern, quarters]) => `${quarters.map(quarterLabel).join("・")} ${pattern}`)
    .join(" / ");
}

/** 教室の表示。元データに全角・半角の混在（例: 72A と 72Ａ）があるので NFKC で揃える */
export function roomLabel(room: string): string {
  return room.normalize("NFKC").trim();
}

/** 教室の一覧（重複を除く）。教室が無ければ null */
export function formatRooms(slots: CatalogSlot[]): string | null {
  const rooms = [
    ...new Set(
      slots
        .map((slot) => slot.room)
        .filter((room) => room !== null)
        .map(roomLabel),
    ),
  ];
  return rooms.length > 0 ? rooms.join("・") : null;
}

export function departmentLabel(department: Department, short = true): string {
  const info = departments[department];
  return short ? (info.shortName ?? info.name) : info.name;
}

/**
 * 対象学科と学年の表示。学科ごとに学年をまとめる。
 * 例: 「環創 1・2年 / 環経 1年」
 */
export function formatTargets(targets: CatalogTarget[], short = true): string {
  const order = departmentSchema.options;
  const byDepartment = new Map<Department, number[]>();
  for (const target of targets) {
    const years = byDepartment.get(target.department) ?? [];
    if (!years.includes(target.year)) years.push(target.year);
    byDepartment.set(target.department, years);
  }
  return [...byDepartment]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(
      ([department, years]) =>
        `${departmentLabel(department, short)} ${years.sort((a, b) => a - b).join("・")}年`,
    )
    .join(" / ");
}
