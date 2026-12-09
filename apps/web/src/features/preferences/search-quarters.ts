import {
  parseSearchQuartersPreference,
  type Quarter,
  SEARCH_QUARTERS_PREFERENCE_KEY,
  type SearchQuartersPreference,
  type Term,
  withSearchQuarters,
} from "@risyu/shared";

// 授業を探すの絞り込みで選んだ Q の保存。学期ごとに持つ。

function load(): SearchQuartersPreference {
  try {
    const raw = localStorage.getItem(SEARCH_QUARTERS_PREFERENCE_KEY);
    return parseSearchQuartersPreference(raw === null ? null : JSON.parse(raw));
  } catch {
    return parseSearchQuartersPreference(null);
  }
}

/** 学期の保存されている Q。無ければ空 */
export function loadSearchQuarters(term: Term): Quarter[] {
  return load().terms[term] ?? [];
}

export function saveSearchQuarters(term: Term, quarters: Quarter[]): void {
  try {
    localStorage.setItem(
      SEARCH_QUARTERS_PREFERENCE_KEY,
      JSON.stringify(withSearchQuarters(load(), term, quarters)),
    );
  } catch {
    // 保存できなくても絞り込みはそのまま使える
  }
}
