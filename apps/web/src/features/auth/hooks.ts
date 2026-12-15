import type { AuthSession } from "@risyu/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { adoptDepartmentPreference } from "@/features/preferences/departments";
import { clearEntryYear, saveEntryYear } from "@/features/preferences/entry-year";
import { fetchHandoff, fetchSession, logout } from "./api";

export type AuthState = { status: "loading" } | ({ status: "ready" } & AuthSession);

/**
 * ログインの状態。ログイン中なら一度だけ入学年度・学科を受け取って保存する（ADR 0015）。
 * 入学年度はログインのたびに上書きし、学科は保存済みが空のときだけ入れる。
 */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const handedOff = useRef(false);

  useEffect(() => {
    let active = true;
    fetchSession().then(async (session) => {
      if (!active) return;
      setState({ status: "ready", ...session });
      // セッションが切れていたら、ログアウトと同じく入学年度を消す（共用の端末に残さない。ADR 0015）。
      // 状態を取れなかったとき（enabled: false）は消さない
      if (session.enabled && !session.authenticated) clearEntryYear();
      if (!session.authenticated || handedOff.current) return;
      handedOff.current = true;
      const handoff = await fetchHandoff();
      if (!handoff) return;
      saveEntryYear(handoff.entryYear);
      if (handoff.department) adoptDepartmentPreference(handoff.department);
    });
    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    const ok = await logout();
    if (ok) {
      clearEntryYear();
      setState({ status: "ready", enabled: true, authenticated: false });
    }
    return ok;
  }, []);

  return { state, signOut };
}
