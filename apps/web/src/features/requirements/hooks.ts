import type { RequirementsBundle } from "@risyu/shared";
import { useCallback, useEffect, useState } from "react";
import { fetchRequirements } from "./api";

export type RequirementsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: RequirementsBundle }
  | { status: "unauthorized" }
  | { status: "error"; message: string };

/**
 * 卒業要件データ（全学科・全年度）。`enabled` が true（ログイン中）のときだけ取得する。
 * 学科・入学年度での絞り込みは呼び出し側で行う（URL・ログから学科・年度が分からないようにする。ADR 0006）。
 */
export function useRequirements(enabled: boolean): RequirementsState & { reload: () => void } {
  const [state, setState] = useState<RequirementsState>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt は再読み込みのきっかけ
  useEffect(() => {
    if (!enabled) {
      setState({ status: "idle" });
      return;
    }
    let cancelled = false;
    setState({ status: "loading" });
    fetchRequirements().then((result) => {
      if (cancelled) return;
      if (result.status === "ok") setState({ status: "ready", data: result.data });
      else if (result.status === "unauthorized") setState({ status: "unauthorized" });
      else setState({ status: "error", message: result.message });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}
