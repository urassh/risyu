import {
  brokenLocalTimetableKey,
  emptyTimetable,
  LOCAL_TIMETABLE_PREFIX,
  type LocalTimetableRecord,
  localTimetableKey,
  migrateLocalTimetableRecord,
  nextLocalTimetableRecord,
  type Timetable,
  type TimetableQuarter,
} from "@risyu/shared";

// ゲストの時間割の保存（localStorage。ADR 0003）。Q ごとに1つのキー。
// 別のタブでの編集は storage イベントで受け取る。

type Listener = () => void;
const listeners = new Set<Listener>();

// useSyncExternalStore 用に、同じ文字列からは同じオブジェクトを返す
const cache = new Map<TimetableQuarter, { raw: string | null; record?: LocalTimetableRecord }>();

function notify(): void {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent): void {
  // key が null のときは localStorage.clear()
  if (event.key === null || event.key.startsWith(LOCAL_TIMETABLE_PREFIX)) notify();
}

export function subscribeTimetables(listener: Listener): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 壊れている・形式が違うデータは捨てずに `:broken` のキーに退避し、空で始める */
function quarantine(quarter: TimetableQuarter, raw: string): void {
  try {
    localStorage.setItem(brokenLocalTimetableKey(quarter), raw);
    localStorage.removeItem(localTimetableKey(quarter));
  } catch {
    // 退避できなくても、読み込みは空として続ける
  }
}

/** 保存されている時間割。無い・読めなければ undefined */
export function loadTimetableRecord(quarter: TimetableQuarter): LocalTimetableRecord | undefined {
  const raw = readRaw(localTimetableKey(quarter));
  const cached = cache.get(quarter);
  if (cached && cached.raw === raw) return cached.record;

  let record: LocalTimetableRecord | undefined;
  if (raw !== null) {
    try {
      record = migrateLocalTimetableRecord(JSON.parse(raw), quarter);
    } catch {
      record = undefined;
    }
    if (!record) {
      quarantine(quarter, raw);
      cache.set(quarter, { raw: null });
      return undefined;
    }
  }
  cache.set(quarter, { raw, record });
  return record;
}

export function loadTimetable(quarter: TimetableQuarter): Timetable {
  return loadTimetableRecord(quarter)?.timetable ?? emptyTimetable(quarter);
}

/**
 * 時間割を書き換える。update は今の時間割を受け取り、新しい時間割を返す純粋な関数。
 * 変わった Q だけ version を +1 して保存する。
 */
export function updateTimetables(
  quarters: TimetableQuarter[],
  update: (timetables: Timetable[]) => Timetable[],
): void {
  const records = quarters.map(loadTimetableRecord);
  const current = quarters.map((quarter, i) => records[i]?.timetable ?? emptyTimetable(quarter));
  const next = update(current);
  let changed = false;
  next.forEach((timetable, i) => {
    const quarter = quarters[i];
    if (!quarter || timetable === current[i]) return;
    const record = nextLocalTimetableRecord(records[i], timetable);
    try {
      localStorage.setItem(localTimetableKey(quarter), JSON.stringify(record));
      changed = true;
    } catch {
      // 容量超過・プライベートモードなど。保存できなかったことは呼び出し側で扱わない
    }
  });
  if (changed) notify();
}
