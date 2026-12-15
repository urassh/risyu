import type { AuthSession } from "@risyu/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearAccountName,
  loadAccountName,
  saveAccountName,
} from "@/features/preferences/account-name";
import { adoptDepartmentPreference } from "@/features/preferences/departments";
import { clearEntryYear, saveEntryYear } from "@/features/preferences/entry-year";
import { fetchHandoff, fetchSession, logout } from "./api";

export type AuthState =
  | { status: "loading" }
  | ({ status: "ready"; accountName: string | null } & AuthSession);

/** ログアウト・セッション切れで、ログインで保存した値を消す（共用の端末に残さない。ADR 0015・0016） */
function clearSignedInValues() {
  clearEntryYear();
  clearAccountName();
}

/**
 * ログインの状態。ログイン中なら一度だけ入学年度・学科・アカウント名を受け取って保存する（ADR 0015・0016）。
 * 入学年度とアカウント名はログインのたびに上書きし、学科は保存済みが空のときだけ入れる。
 */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const handedOff = useRef(false);

  useEffect(() => {
    let active = true;
    fetchSession().then(async (session) => {
      if (!active) return;
      // セッションが切れていたら消す。状態を取れなかったとき（enabled: false）は消さない
      if (session.enabled && !session.authenticated) clearSignedInValues();
      setState({
        status: "ready",
        ...session,
        accountName: session.authenticated ? loadAccountName() : null,
      });
      if (!session.authenticated || handedOff.current) return;
      handedOff.current = true;
      const handoff = await fetchHandoff();
      if (!handoff) return;
      saveEntryYear(handoff.entryYear);
      saveAccountName(handoff.accountName);
      if (handoff.department) adoptDepartmentPreference(handoff.department);
      if (active) {
        setState((prev) =>
          prev.status === "ready" ? { ...prev, accountName: handoff.accountName } : prev,
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    const ok = await logout();
    if (ok) {
      clearSignedInValues();
      setState({ status: "ready", enabled: true, authenticated: false, accountName: null });
    }
    return ok;
  }, []);

  return { state, signOut };
}
