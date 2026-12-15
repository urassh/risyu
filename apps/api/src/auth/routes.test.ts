import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../index";
import { AUTHORIZE_URL, TOKEN_URL } from "./config";
import { signValue } from "./crypto";
import { CLIENT_ID, createSigningKey, idTokenClaims, NOW, OID, signJwt } from "./test-helpers";
import type { UserRepository } from "./users";

const ORIGIN = "https://staging.risyu.pages.dev";
const env = {
  AUTH_ENABLED: "true",
  APP_ORIGIN: ORIGIN,
  ENTRA_CLIENT_ID: CLIENT_ID,
  ENTRA_CLIENT_SECRET: "client-secret-value",
  SESSION_SIGNING_KEY: "s".repeat(40),
  USER_ID_HMAC_KEY: "u".repeat(40),
};

let key: Awaited<ReturnType<typeof createSigningKey>>;
beforeAll(async () => {
  key = await createSigningKey("kid-1");
});

/** 出たログをすべて集める（個人を推測できる情報が出ていないかを確かめる） */
let logs: string[] = [];
beforeEach(() => {
  logs = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
  }
});
afterEach(() => {
  vi.restoreAllMocks();
});

type Setup = { claims?: Record<string, unknown>; tokenResponse?: Response; jwksKeys?: unknown[][] };

function setup({ claims = {}, tokenResponse, jwksKeys }: Setup = {}) {
  const rows = new Set<string>();
  const users: UserRepository = {
    ensure: vi.fn(async (id: string) => {
      rows.add(id);
    }),
  };
  let lastNonce = "";
  let tokenRequest: URLSearchParams | undefined;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    expect(String(input)).toBe(TOKEN_URL);
    tokenRequest = new URLSearchParams(String(init?.body));
    if (tokenResponse) return tokenResponse;
    const idToken = await signJwt(
      key.privateKey,
      { alg: "RS256", kid: "kid-1" },
      idTokenClaims({ nonce: lastNonce, ...claims }),
    );
    return Response.json({ id_token: idToken, token_type: "Bearer" });
  });
  const jwksQueue = [...(jwksKeys ?? [])];
  const jwks = vi.fn(async () => (jwksQueue.shift() ?? [key.jwk]) as never);
  const app = createApp({
    courseRepository: () => {
      throw new Error("not used");
    },
    auth: { fetch: fetchMock as typeof fetch, jwks, users: () => users, now: () => NOW * 1000 },
  });

  const cookies = new Map<string, string>();
  const cookieHeader = () => [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  const remember = (res: Response) => {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const [name, ...rest] = (pair ?? "").split("=");
      const value = rest.join("=");
      if (!name) continue;
      if (value === "" || /Max-Age=0/i.test(line)) cookies.delete(name);
      else cookies.set(name, value);
    }
    return res;
  };
  const request = async (path: string, init: RequestInit = {}, overrideEnv = env) =>
    remember(
      await app.request(
        path,
        { ...init, headers: { Cookie: cookieHeader(), ...(init.headers ?? {}) } },
        overrideEnv,
      ),
    );

  /** /login → Entra（省略）→ /callback */
  const login = async (state?: string) => {
    const res = await request("/api/auth/login");
    const location = new URL(res.headers.get("Location") ?? "");
    lastNonce = location.searchParams.get("nonce") ?? "";
    return request(
      `/api/auth/callback?code=the-code&state=${state ?? location.searchParams.get("state")}`,
    );
  };

  return {
    app,
    request,
    login,
    cookies,
    rows,
    users,
    jwks,
    fetchMock,
    tokenRequest: () => tokenRequest,
    setNonce: (n: string) => {
      lastNonce = n;
    },
  };
}

describe("GET /api/auth/login", () => {
  it("redirects to the TCU tenant with PKCE and sets the temporary cookie", async () => {
    const { request } = setup();
    const res = await request("/api/auth/login");
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("Location") ?? "");
    expect(`${location.origin}${location.pathname}`).toBe(AUTHORIZE_URL);
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      client_id: CLIENT_ID,
      response_type: "code",
      response_mode: "query",
      scope: "openid profile email",
      code_challenge_method: "S256",
      prompt: "select_account",
      redirect_uri: `${ORIGIN}/api/auth/callback`,
    });
    for (const name of ["state", "nonce", "code_challenge"]) {
      expect(location.searchParams.get(name)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("__Host-risyu_auth="));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=600/);
  });

  it("ignores the Host header for the redirect URI", async () => {
    const { app } = setup();
    const res = await app.request(
      "https://evil.example.com/api/auth/login",
      { headers: { Host: "evil.example.com" } },
      env,
    );
    const location = new URL(res.headers.get("Location") ?? "");
    expect(location.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback`);
  });
});

describe("GET /api/auth/callback", () => {
  it("creates the user, sets the session cookie and redirects to /", async () => {
    const t = setup();
    const res = await t.login();
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/");
    expect(t.rows.size).toBe(1);

    const session = res.headers.getSetCookie().find((c) => c.startsWith("__Host-risyu_session="));
    expect(session).toMatch(/HttpOnly/);
    expect(session).toMatch(/Secure/);
    expect(session).toMatch(/SameSite=Lax/);
    expect(session).toMatch(/Max-Age=604800/);
    expect(t.cookies.has("__Host-risyu_auth")).toBe(false);

    // コードの交換に client_secret と code_verifier を付ける
    const body = t.tokenRequest();
    expect(body?.get("client_secret")).toBe(env.ENTRA_CLIENT_SECRET);
    expect(body?.get("code_verifier")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(body?.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback`);
    expect(body?.get("grant_type")).toBe("authorization_code");

    const status = await t.request("/api/auth/session");
    expect(status.headers.get("Cache-Control")).toBe("no-store");
    expect(await status.json()).toEqual({ enabled: true, authenticated: true });
  });

  it("does not add a row on the second login", async () => {
    const t = setup();
    await t.login();
    const [first] = t.rows;
    await t.login();
    expect(t.rows.size).toBe(1);
    expect([...t.rows][0]).toBe(first);
    expect(t.users.ensure).toHaveBeenCalledTimes(2);
  });

  it("redirects with expired when the state does not match", async () => {
    const t = setup();
    const res = await t.login("wrong-state");
    expect(res.headers.get("Location")).toBe("/?login_error=expired");
    expect(t.fetchMock).not.toHaveBeenCalled();
  });

  it("redirects with expired without the temporary cookie", async () => {
    const t = setup();
    const res = await t.request("/api/auth/callback?code=c&state=s");
    expect(res.headers.get("Location")).toBe("/?login_error=expired");
  });

  it("redirects with expired when the temporary cookie has expired", async () => {
    const t = setup();
    const stale = await signValue(
      env.SESSION_SIGNING_KEY,
      "auth",
      { state: "s", nonce: "n", verifier: "v" },
      NOW - 1,
    );
    const res = await t.request("/api/auth/callback?code=c&state=s", {
      headers: { Cookie: `__Host-risyu_auth=${stale}` },
    });
    expect(res.headers.get("Location")).toBe("/?login_error=expired");
  });

  it("maps Entra errors", async () => {
    const t = setup();
    const cancelled = await t.request(
      "/api/auth/callback?error=access_denied&error_description=AADSTS65004%3A+User+declined",
    );
    expect(cancelled.headers.get("Location")).toBe("/?login_error=cancelled");
    const consent = await t.request(
      "/api/auth/callback?error=access_denied&error_description=AADSTS65001%3A+consent",
    );
    expect(consent.headers.get("Location")).toBe("/?login_error=consent_required");
    const other = await t.request("/api/auth/callback?error=server_error");
    expect(other.headers.get("Location")).toBe("/?login_error=failed");
  });

  it("fails when the token exchange fails", async () => {
    const t = setup({
      tokenResponse: Response.json(
        { error: "invalid_grant", error_description: "AADSTS70008: expired code" },
        { status: 400 },
      ),
    });
    const res = await t.login();
    expect(res.headers.get("Location")).toBe("/?login_error=failed");
    expect(t.rows.size).toBe(0);
    expect(logs.join("\n")).toContain("AADSTS70008");
  });

  it("fails when the ID token is invalid", async () => {
    const t = setup({ claims: { tid: "00000000-0000-0000-0000-000000000000" } });
    const res = await t.login();
    expect(res.headers.get("Location")).toBe("/?login_error=failed");
    expect(t.rows.size).toBe(0);
    expect(t.cookies.has("__Host-risyu_session")).toBe(false);
  });

  it("refetches the JWKS once when the kid is unknown", async () => {
    const t = setup({ jwksKeys: [[]] });
    const res = await t.login();
    expect(res.headers.get("Location")).toBe("/");
    expect(t.jwks).toHaveBeenNthCalledWith(1, { refresh: false });
    expect(t.jwks).toHaveBeenNthCalledWith(2, { refresh: true });
  });

  it("does not set the handoff cookie without a student number", async () => {
    const t = setup({ claims: { preferred_username: "staff@tcu.ac.jp", email: undefined } });
    const res = await t.login();
    expect(res.headers.get("Location")).toBe("/");
    expect(t.cookies.has("__Host-risyu_handoff")).toBe(false);
    expect(t.cookies.has("__Host-risyu_session")).toBe(true);
  });
});

describe("POST /api/auth/handoff", () => {
  const post = (t: ReturnType<typeof setup>, origin = ORIGIN) =>
    t.request("/api/auth/handoff", { method: "POST", headers: { Origin: origin } });

  it("returns the entry year and department once", async () => {
    const t = setup();
    await t.login();
    const handoff = [...t.cookies].find(([k]) => k === "__Host-risyu_handoff");
    expect(handoff).toBeDefined();

    const first = await post(t);
    expect(first.status).toBe(200);
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    expect(await first.json()).toEqual({
      entryYear: 2023,
      department: "information-systems",
      accountName: "g2342001",
    });

    const second = await post(t);
    expect(second.status).toBe(204);
  });

  it("returns department null when the code is not in the table", async () => {
    const t = setup({ claims: { preferred_username: "g2311001@tcu.ac.jp" } });
    await t.login();
    expect(await (await post(t)).json()).toEqual({
      entryYear: 2023,
      department: null,
      accountName: "g2311001",
    });
  });

  it("returns 204 for a bad signature", async () => {
    const t = setup();
    const forged = await signValue(
      "x".repeat(40),
      "handoff",
      { entryYear: 2023, department: null },
      NOW + 60,
    );
    const res = await t.request("/api/auth/handoff", {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: `__Host-risyu_handoff=${forged}` },
    });
    expect(res.status).toBe(204);
  });

  it("does not accept the auth cookie as a handoff cookie", async () => {
    const t = setup();
    const other = await signValue(env.SESSION_SIGNING_KEY, "auth", { entryYear: 2023 }, NOW + 60);
    const res = await t.request("/api/auth/handoff", {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: `__Host-risyu_handoff=${other}` },
    });
    expect(res.status).toBe(204);
  });

  it("returns 403 for another origin", async () => {
    const t = setup();
    await t.login();
    expect((await post(t, "https://evil.example.com")).status).toBe(403);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the session", async () => {
    const t = setup();
    await t.login();
    const res = await t.request("/api/auth/logout", {
      method: "POST",
      headers: { Origin: ORIGIN },
    });
    expect(res.status).toBe(204);
    expect(t.cookies.has("__Host-risyu_session")).toBe(false);
    const status = await t.request("/api/auth/session");
    expect(await status.json()).toEqual({ enabled: true, authenticated: false });
  });

  it("returns 403 without our Origin", async () => {
    const t = setup();
    await t.login();
    expect((await t.request("/api/auth/logout", { method: "POST" })).status).toBe(403);
    expect(
      (
        await t.request("/api/auth/logout", {
          method: "POST",
          headers: { Origin: "https://evil.example.com" },
        })
      ).status,
    ).toBe(403);
    expect(t.cookies.has("__Host-risyu_session")).toBe(true);
  });
});

describe("AUTH_ENABLED", () => {
  const disabled = { ...env, AUTH_ENABLED: "false" };

  it("returns 404 for login, callback, handoff and logout when disabled", async () => {
    const t = setup();
    expect((await t.request("/api/auth/login", {}, disabled)).status).toBe(404);
    expect((await t.request("/api/auth/callback?code=c&state=s", {}, disabled)).status).toBe(404);
    const post = { method: "POST", headers: { Origin: ORIGIN } };
    expect((await t.request("/api/auth/handoff", post, disabled)).status).toBe(404);
    expect((await t.request("/api/auth/logout", post, disabled)).status).toBe(404);
  });

  it("reports enabled: false from /api/auth/session", async () => {
    const t = setup();
    const res = await t.request("/api/auth/session", {}, disabled);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: false, authenticated: false });
  });

  it("is disabled when a secret is missing", async () => {
    const t = setup();
    const res = await t.request("/api/auth/session", {}, { ...env, USER_ID_HMAC_KEY: "" });
    expect(await res.json()).toEqual({ enabled: false, authenticated: false });
    expect(logs.join("\n")).toContain("USER_ID_HMAC_KEY");
  });
});

describe("logging", () => {
  it("does not log tokens, codes, oid, addresses or the student number", async () => {
    const t = setup({ claims: { tid: "00000000-0000-0000-0000-000000000000" } }); // 検証で失敗させる
    await t.login();
    const t2 = setup({
      tokenResponse: Response.json(
        { error: "invalid_grant", error_description: `AADSTS70008: code the-code for ${OID}` },
        { status: 400 },
      ),
    });
    await t2.login();
    const output = logs.join("\n");
    expect(logs.length).toBeGreaterThan(0);
    for (const secret of [
      "the-code",
      OID,
      "g2342001",
      "2342001",
      "tcu.ac.jp",
      "2023",
      "information-systems",
      env.ENTRA_CLIENT_SECRET,
      env.SESSION_SIGNING_KEY,
      "eyJ", // JWT
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});
