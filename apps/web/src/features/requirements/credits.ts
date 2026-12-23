import {
  type CatalogCourse,
  type CourseRef,
  type CreditCourseMark,
  type Profile,
  summarizeTimetableCredits,
  type TimetableCreditSummary,
} from "@risyu/shared";
import { useEffect, useMemo } from "react";
import { markSignedOut, useAuth } from "@/features/auth/hooks";
import { loadEntryYear } from "@/features/preferences/entry-year";
import { useProfile } from "@/features/preferences/profile";
import { useRequirements } from "./hooks";

// 時間割の単位数（ADR 0018、タスク 07）。ログイン中だけ。集計はブラウザで行い、サーバーに送らない。

export type TimetableCreditsState =
  /** ログインの状態を確かめている・ログインが使えない */
  | { status: "hidden" }
  | { status: "guest" }
  /** 学科が分からない。entryYear はログインで決まった入学年度（無ければ null） */
  | { status: "no-profile"; entryYear: number | null }
  | { status: "loading" }
  | { status: "error"; message: string; reload: () => void }
  /** その学科・入学年度の卒業要件データがまだ無い */
  | { status: "no-data"; profile: Profile }
  | { status: "ready"; profile: Profile; summary: TimetableCreditSummary };

/**
 * 表示中の半期の時間割の単位数。
 * `courses` は半期の2つの Q の時間割の授業（同じ授業が2回入っていてよい）、`catalog` はその学期の授業マスタ。
 */
export function useTimetableCredits(
  courses: CourseRef[],
  catalog: ReadonlyMap<string, CatalogCourse>,
): TimetableCreditsState {
  const { state: auth } = useAuth();
  const authenticated = auth.status === "ready" && auth.authenticated;
  const profile = useProfile();
  const requirements = useRequirements(authenticated);

  // セッションが切れていた
  useEffect(() => {
    if (requirements.status === "unauthorized") markSignedOut();
  }, [requirements.status]);

  const data =
    requirements.status === "ready" && profile
      ? requirements.data.requirements.find(
          (r) => r.department === profile.department && r.entryYear === profile.entryYear,
        )
      : undefined;

  const allRequirements =
    requirements.status === "ready" ? requirements.data.requirements : undefined;
  const summary = useMemo(
    () =>
      data && profile
        ? summarizeTimetableCredits({
            courses,
            catalog,
            requirements: data,
            entryYear: profile.entryYear,
            creditSources: allRequirements,
          })
        : undefined,
    [data, profile, courses, catalog, allRequirements],
  );

  if (auth.status === "loading" || !auth.enabled) return { status: "hidden" };
  if (!auth.authenticated || requirements.status === "unauthorized") return { status: "guest" };
  if (!profile) return { status: "no-profile", entryYear: loadEntryYear() };
  if (requirements.status === "error") {
    return { status: "error", message: requirements.message, reload: requirements.reload };
  }
  if (requirements.status !== "ready") return { status: "loading" };
  if (!summary) return { status: "no-data", profile };
  return { status: "ready", profile, summary };
}

/** 時間割のコマに出す必修（○）・選択必修（△）の印 */
export function creditMarks(state: TimetableCreditsState): Map<string, CreditCourseMark> {
  const marks = new Map<string, CreditCourseMark>();
  if (state.status !== "ready") return marks;
  for (const { course, mark } of state.summary.marked) marks.set(course.code, mark);
  return marks;
}

export const markSymbols: Record<CreditCourseMark, { symbol: string; label: string }> = {
  required: { symbol: "○", label: "必修" },
  "elective-required": { symbol: "△", label: "選択必修" },
};
