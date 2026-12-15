import {
  DEPARTMENT_PREFERENCE_KEY,
  type Department,
  departmentPreference,
  parseDepartmentPreference,
} from "@risyu/shared";

// 絞り込みで選んだ学科の保存（ADR 0011）。授業を探す・時間割の「この時間の授業」で共用する。
// サーバーには送らない。

const EMPTY: Department[] = [];
let cache: { raw: string | null; value: Department[] } = { raw: null, value: EMPTY };

function readRaw(): string | null {
  try {
    return localStorage.getItem(DEPARTMENT_PREFERENCE_KEY);
  } catch {
    return null;
  }
}

/** 保存されている学科。無い・読めなければ空 */
export function loadDepartmentPreference(): Department[] {
  const raw = readRaw();
  if (raw === cache.raw) return cache.value;
  let value = EMPTY;
  if (raw !== null) {
    try {
      value = parseDepartmentPreference(JSON.parse(raw));
    } catch {
      value = EMPTY;
    }
  }
  cache = { raw, value };
  return value;
}

export function saveDepartmentPreference(departments: Department[]): void {
  try {
    localStorage.setItem(
      DEPARTMENT_PREFERENCE_KEY,
      JSON.stringify(departmentPreference(departments)),
    );
  } catch {
    // 保存できなくても絞り込みはそのまま使える
  }
}

// ログイン直後に学科を入れたとき（ADR 0015）、開いている画面に知らせる
const ADOPTED_EVENT = "risyu:department-preference-adopted";

/** 保存済みの学科が空のときだけ学科を入れる（ユーザーの選択を上書きしない）。入れたら true */
export function adoptDepartmentPreference(department: Department): boolean {
  if (loadDepartmentPreference().length > 0) return false;
  saveDepartmentPreference([department]);
  window.dispatchEvent(new Event(ADOPTED_EVENT));
  return true;
}

export function onDepartmentPreferenceAdopted(listener: () => void): () => void {
  window.addEventListener(ADOPTED_EVENT, listener);
  return () => window.removeEventListener(ADOPTED_EVENT, listener);
}
