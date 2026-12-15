import {
  type AuthHandoff,
  type AuthSession,
  authHandoffSchema,
  authSessionSchema,
} from "@risyu/shared";

// ログイン（タスク 04）の API。ログインしなくても授業・時間割は使える。

const SIGNED_OUT: AuthSession = { enabled: false, authenticated: false };

/** ログインの状態。取れなければ（オフラインなど）ログインを出さない */
export async function fetchSession(): Promise<AuthSession> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (!res.ok) return SIGNED_OUT;
    const parsed = authSessionSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : SIGNED_OUT;
  } catch {
    return SIGNED_OUT;
  }
}

/** ログイン直後に一度だけ、入学年度・学科を受け取る（ADR 0015）。無ければ null */
export async function fetchHandoff(): Promise<AuthHandoff | null> {
  try {
    const res = await fetch("/api/auth/handoff", { method: "POST", cache: "no-store" });
    if (res.status !== 200) return null;
    const parsed = authHandoffSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function logout(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}

export const LOGIN_URL = "/api/auth/login";
