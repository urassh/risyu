import type { CourseCatalog, TermList } from "@risyu/shared";
import { useEffect, useState } from "react";
import { fetchCatalog, fetchTerms } from "./api";
import { loadStoredCatalog, loadStoredTerms } from "./storage";

export type LoadState<T> =
  | { status: "loading"; data?: undefined; offline: false }
  | { status: "ready"; data: T; offline: boolean; revalidating: boolean }
  | { status: "error"; data?: undefined; error: string; offline: false };

function initial<T>(stored: T | undefined): LoadState<T> {
  // 保存済みのデータがあれば先に表示し、裏で再検証する
  return stored
    ? { status: "ready", data: stored, offline: false, revalidating: true }
    : { status: "loading", offline: false };
}

function useLoad<T>(
  key: string | undefined,
  load: () => Promise<{ data: T; offline: boolean }>,
  stored: () => T | undefined,
): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ status: "loading", offline: false });

  // biome-ignore lint/correctness/useExhaustiveDependencies: key が変わったときだけ読み込み直す
  useEffect(() => {
    if (key === undefined) return;
    let cancelled = false;
    setState(initial(stored()));
    load().then(
      ({ data, offline }) => {
        if (!cancelled) setState({ status: "ready", data, offline, revalidating: false });
      },
      (error: unknown) => {
        if (cancelled) return;
        setState({
          status: "error",
          error: error instanceof Error ? error.message : "授業データを取得できませんでした",
          offline: false,
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  return state;
}

/** 学期の一覧（新しい順） */
export function useTerms(): LoadState<TermList> {
  return useLoad("terms", fetchTerms, loadStoredTerms);
}

/** 学期の授業データ。term が undefined の間は読み込まない */
export function useCatalog(term: string | undefined): LoadState<CourseCatalog> {
  return useLoad(
    term,
    () => fetchCatalog(term ?? ""),
    () => (term ? loadStoredCatalog(term) : undefined),
  );
}
