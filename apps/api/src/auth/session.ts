import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { sign, verify } from "hono/jwt";
import type { AppEnv } from "../env";
import { readAuthConfig } from "./config";

// セッション（ADR 0004）。HS256 の JWT を Cookie に入れ、サーバーにセッションを持たない。

export const SESSION_COOKIE = "risyu_session"; // __Host- を付けて使う（prefix: "host"）
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export async function issueSessionToken(key: string, userId: string, now: number): Promise<string> {
  return sign({ sub: userId, iat: now, exp: now + SESSION_TTL_SECONDS }, key, "HS256");
}

/** 検証できればユーザー ID。改ざん・期限切れ・形式違いは null */
export async function verifySessionToken(
  key: string,
  token: string | undefined,
): Promise<string | null> {
  if (!token) return null;
  try {
    const payload = await verify(token, key, "HS256");
    return typeof payload.sub === "string" && payload.sub !== "" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** ログイン必須の API に付ける。検証できなければ 401。`c.get("userId")` でユーザー ID を取れる */
export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const config = readAuthConfig(c.env ?? {});
  const userId = config
    ? await verifySessionToken(config.sessionKey, getCookie(c, SESSION_COOKIE, "host"))
    : null;
  if (!userId) return c.json({ error: "ログインが必要です" }, 401);
  c.set("userId", userId);
  await next();
});
