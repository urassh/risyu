import type { AuthSession } from "@risyu/shared";
import { useSyncExternalStore } from "react";
import {
  clearAccountName,
  loadAccountName,
  saveAccountName,
} from "@/features/preferences/account-name";
import { adoptDepartmentPreference } from "@/features/preferences/departments";
import { clearEntryYear, saveEntryYear } from "@/features/preferences/entry-year";
import { adoptProfile, clearProfile } from "@/features/preferences/profile";
import { fetchHandoff, fetchSession, logout } from "./api";

export type AuthState =
  | { status: "loading" }
  | ({ status: "ready"; accountName: string | null } & AuthSession);

/** ログアウト・セッション切れで、ログインで保存した値を消す（共用の端末に残さない。ADR 0015・0016・0018） */
function clearSignedInValues() {
  clearEntryYear();
  clearAccountName();
  clearProfile();
}

// ログインの状態はヘッダーと時間割の画面で共有する。セッションの確認と受け渡し（handoff）はページを開いて一度だけ行う
let state: AuthState = { status: "loading" };
let started = false;
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * セッションを確かめ、ログイン中なら一度だけ入学年度・学科・アカウント名を受け取って保存する（ADR 0015・0016・0018）。
 * 入学年度とアカウント名はログインのたびに上書きし、絞り込みの学科と `risyu:profile` はまだ無いときだけ入れる。
 */
async function start() {
  const session = await fetchSession();
  // セッションが切れていたら消す。状態を取れなかったとき（enabled: false）は消さない
  if (session.enabled && !session.authenticated) clearSignedInValues();
  setState({
    status: "ready",
    ...session,
    accountName: session.authenticated ? loadAccountName() : null,
  });
  if (!session.authenticated) return;
  const handoff = await fetchHandoff();
  if (!handoff) return;
  saveEntryYear(handoff.entryYear);
  saveAccountName(handoff.accountName);
  if (handoff.department) {
    adoptDepartmentPreference(handoff.department);
    // 学科が null のときは作らない（単位数の欄は「学科が分からない」と出す）
    adoptProfile(handoff.department, handoff.entryYear);
  }
  if (state.status === "ready") setState({ ...state, accountName: handoff.accountName });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    void start();
  }
  return () => listeners.delete(listener);
}

/** セッションが切れていた（API が 401 を返した）とき。ログインで保存した値を消してゲストにする */
export function markSignedOut() {
  clearSignedInValues();
  setState({ status: "ready", enabled: true, authenticated: false, accountName: null });
}

async function signOut(): Promise<boolean> {
  const ok = await logout();
  if (ok) markSignedOut();
  return ok;
}

export function useAuth() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
  return { state: current, signOut };
}
