import {
  emptyTimetableView,
  parseTimetableViewPreference,
  type Term,
  TIMETABLE_VIEW_PREFERENCE_KEY,
  type TimetableView,
  type TimetableViewPreference,
  withTimetableView,
} from "@risyu/shared";

// 時間割の表示（選んだ Q・開いている Q のタブ）の保存。学期ごとに持つ。

function load(): TimetableViewPreference {
  try {
    const raw = localStorage.getItem(TIMETABLE_VIEW_PREFERENCE_KEY);
    return parseTimetableViewPreference(raw === null ? null : JSON.parse(raw));
  } catch {
    return parseTimetableViewPreference(null);
  }
}

/** 学期の保存されている表示。無ければ両方の Q・タブ未指定 */
export function loadTimetableView(term: Term): TimetableView {
  return load().terms[term] ?? emptyTimetableView;
}

export function saveTimetableView(term: Term, view: Partial<TimetableView>): void {
  try {
    localStorage.setItem(
      TIMETABLE_VIEW_PREFERENCE_KEY,
      JSON.stringify(withTimetableView(load(), term, view)),
    );
  } catch {
    // 保存できなくても表示はそのまま使える
  }
}
