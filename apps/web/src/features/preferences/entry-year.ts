import {
  ENTRY_YEAR_PREFERENCE_KEY,
  entryYearPreference,
  parseEntryYearPreference,
} from "@risyu/shared";

// ログインで決まった入学年度（ADR 0015）。ユーザーが選ぶ画面は作らない。サーバーに送らない。

/** 保存されている入学年度。無い・読めなければ null */
export function loadEntryYear(): number | null {
  try {
    const raw = localStorage.getItem(ENTRY_YEAR_PREFERENCE_KEY);
    return raw === null ? null : parseEntryYearPreference(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveEntryYear(entryYear: number): void {
  try {
    localStorage.setItem(ENTRY_YEAR_PREFERENCE_KEY, JSON.stringify(entryYearPreference(entryYear)));
  } catch {
    // 保存できなくてもほかの機能は使える
  }
}

/** ログアウトで消す（共用の端末に残さない） */
export function clearEntryYear(): void {
  try {
    localStorage.removeItem(ENTRY_YEAR_PREFERENCE_KEY);
  } catch {
    // 消せなくても続ける
  }
}
