import { accountNameOf, extractStudentNumber, parseStudentNumber } from "@risyu/shared";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { CookieOptions } from "hono/utils/cookie";
import type { AppEnv } from "../env";
import { AUTHORIZE_URL, type AuthConfig, readAuthConfig, SCOPE, TOKEN_URL } from "./config";
import { pkceChallenge, randomToken, signValue, verifyValue } from "./crypto";
import { IdTokenError, verifyIdToken } from "./id-token";
import type { JwksProvider } from "./jwks";
import {
  issueSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "./session";
import { deriveUserId } from "./user-id";
import type { UserRepositoryFactory } from "./users";

// 都市大 Microsoft ログイン（タスク 04）。
// ログに出してよいのは login_error のコードと Entra のエラーコード（AADSTSxxxx）だけ（ADR 0008）。

export type AuthDeps = {
  /** token エンドポイントへの POST。テストで差し替える */
  fetch: typeof fetch;
  jwks: JwksProvider;
  users: UserRepositoryFactory;
  /** ミリ秒 */
  now: () => number;
};

const AUTH_COOKIE = "risyu_auth"; // __Host-risyu_auth
const HANDOFF_COOKIE = "risyu_handoff"; // __Host-risyu_handoff
const AUTH_TTL_SECONDS = 10 * 60;
const HANDOFF_TTL_SECONDS = 2 * 60;

export type LoginErrorCode = "cancelled" | "consent_required" | "expired" | "failed";

function cookieOptions(maxAge: number): CookieOptions {
  return { httpOnly: true, secure: true, sameSite: "Lax", path: "/", maxAge, prefix: "host" };
}

function clearCookie(c: Context<AppEnv>, name: string) {
  deleteCookie(c, name, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    prefix: "host",
  });
}

/** Entra のエラー説明から AADSTS のコードだけを取り出す（説明文そのものはログに出さない） */
export function entraErrorCode(description: string | undefined | null): string | null {
  return description?.match(/AADSTS\d+/)?.[0] ?? null;
}

/** authorize / token のエラーを画面に出すコードに分類する */
export function classifyEntraError(
  error: string | undefined,
  aadsts: string | null,
): LoginErrorCode {
  if (error === "consent_required" || (aadsts && /^AADSTS(65001|90094|90095)$/.test(aadsts))) {
    return "consent_required";
  }
  if (error === "access_denied") return "cancelled";
  return "failed";
}

export function authRoutes(deps: AuthDeps) {
  const routes = new Hono<AppEnv>();
  const nowSeconds = () => Math.floor(deps.now() / 1000);

  /** ログインを使えなければ 404 */
  const enabled = (c: Context<AppEnv>): AuthConfig | null => readAuthConfig(c.env ?? {});

  /** 状態を変える POST は自分の origin からだけ受ける */
  const sameOrigin = (c: Context<AppEnv>, config: AuthConfig) =>
    c.req.header("Origin") === config.origin;

  const fail = (c: Context<AppEnv>, code: LoginErrorCode, aadsts: string | null = null) => {
    console.warn(`[auth] login_error=${code}${aadsts ? ` entra=${aadsts}` : ""}`);
    return c.redirect(`/?login_error=${code}`, 302);
  };

  routes.get("/auth/session", async (c) => {
    c.header("Cache-Control", "no-store");
    const config = enabled(c);
    if (!config) return c.json({ enabled: false, authenticated: false });
    const userId = await verifySessionToken(
      config.sessionKey,
      getCookie(c, SESSION_COOKIE, "host"),
    );
    return c.json({ enabled: true, authenticated: userId !== null });
  });

  routes.get("/auth/login", async (c) => {
    const config = enabled(c);
    if (!config) return c.notFound();
    const state = randomToken();
    const nonce = randomToken();
    const verifier = randomToken();
    const now = nowSeconds();
    setCookie(
      c,
      AUTH_COOKIE,
      await signValue(
        config.sessionKey,
        "auth",
        { state, nonce, verifier },
        now + AUTH_TTL_SECONDS,
      ),
      cookieOptions(AUTH_TTL_SECONDS),
    );
    const params = new URLSearchParams({
      client_id: config.clientId,
      response_type: "code",
      redirect_uri: config.redirectUri,
      response_mode: "query",
      scope: SCOPE,
      state,
      nonce,
      code_challenge: await pkceChallenge(verifier),
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    c.header("Cache-Control", "no-store");
    return c.redirect(`${AUTHORIZE_URL}?${params}`, 302);
  });

  routes.get("/auth/callback", async (c) => {
    const config = enabled(c);
    if (!config) return c.notFound();
    c.header("Cache-Control", "no-store");

    const pending = await verifyValue(
      config.sessionKey,
      "auth",
      getCookie(c, AUTH_COOKIE, "host"),
      nowSeconds(),
    );
    clearCookie(c, AUTH_COOKIE);

    const error = c.req.query("error");
    if (error) {
      const aadsts = entraErrorCode(c.req.query("error_description"));
      return fail(c, classifyEntraError(error, aadsts), aadsts);
    }

    if (
      !pending ||
      typeof pending.state !== "string" ||
      typeof pending.nonce !== "string" ||
      typeof pending.verifier !== "string" ||
      c.req.query("state") !== pending.state
    ) {
      return fail(c, "expired");
    }

    const code = c.req.query("code");
    if (!code) return fail(c, "failed");

    // コードの交換
    let idToken: string;
    try {
      const res = await deps.fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          grant_type: "authorization_code",
          code,
          redirect_uri: config.redirectUri,
          code_verifier: pending.verifier,
          scope: SCOPE,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        id_token?: unknown;
        error?: string;
        error_description?: string;
      };
      if (!res.ok || typeof body.id_token !== "string") {
        const aadsts = entraErrorCode(body.error_description);
        return fail(c, classifyEntraError(body.error, aadsts), aadsts);
      }
      idToken = body.id_token;
    } catch {
      return fail(c, "failed");
    }

    // ID トークンの検証（kid が見つからなければ JWKS を一度だけ取り直す）
    let claims: Awaited<ReturnType<typeof verifyIdToken>>;
    try {
      const options = { clientId: config.clientId, nonce: pending.nonce, now: nowSeconds() };
      try {
        claims = await verifyIdToken(idToken, {
          ...options,
          keys: await deps.jwks({ refresh: false }),
        });
      } catch (e) {
        if (!(e instanceof IdTokenError && e.reason === "unknown_kid")) throw e;
        claims = await verifyIdToken(idToken, {
          ...options,
          keys: await deps.jwks({ refresh: true }),
        });
      }
    } catch {
      return fail(c, "failed");
    }

    // ユーザー（初回だけ作る）とセッション
    const now = nowSeconds();
    try {
      const userId = await deriveUserId(config.userIdKey, claims.tid, claims.oid);
      await deps.users(c.env).ensure(userId, new Date(now * 1000).toISOString());
      setCookie(
        c,
        SESSION_COOKIE,
        await issueSessionToken(config.sessionKey, userId, now),
        cookieOptions(SESSION_TTL_SECONDS),
      );
    } catch {
      return fail(c, "failed");
    }

    // 入学年度・学科・アカウント名をブラウザへ一度だけ渡す（ADR 0015・0016）。サーバーには残さない
    const studentNumber = extractStudentNumber(claims);
    const parts = studentNumber ? parseStudentNumber(studentNumber) : null;
    if (studentNumber && parts) {
      setCookie(
        c,
        HANDOFF_COOKIE,
        await signValue(
          config.sessionKey,
          "handoff",
          {
            entryYear: parts.entryYear,
            department: parts.department,
            accountName: accountNameOf(studentNumber),
          },
          now + HANDOFF_TTL_SECONDS,
        ),
        cookieOptions(HANDOFF_TTL_SECONDS),
      );
    }

    return c.redirect("/", 302);
  });

  routes.post("/auth/handoff", async (c) => {
    const config = enabled(c);
    if (!config) return c.notFound();
    if (!sameOrigin(c, config)) return c.json({ error: "forbidden" }, 403);
    c.header("Cache-Control", "no-store");
    const raw = getCookie(c, HANDOFF_COOKIE, "host");
    if (raw === undefined) return c.body(null, 204);
    clearCookie(c, HANDOFF_COOKIE);
    const data = await verifyValue(config.sessionKey, "handoff", raw, nowSeconds());
    if (!data || typeof data.entryYear !== "number" || typeof data.accountName !== "string") {
      return c.body(null, 204);
    }
    return c.json({
      entryYear: data.entryYear,
      department: data.department ?? null,
      accountName: data.accountName,
    });
  });

  routes.post("/auth/logout", async (c) => {
    const config = enabled(c);
    if (!config) return c.notFound();
    if (!sameOrigin(c, config)) return c.json({ error: "forbidden" }, 403);
    clearCookie(c, SESSION_COOKIE);
    clearCookie(c, HANDOFF_COOKIE);
    c.header("Cache-Control", "no-store");
    return c.body(null, 204);
  });

  return routes;
}
