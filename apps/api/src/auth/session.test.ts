import { Hono } from "hono";
import { sign } from "hono/jwt";
import { describe, expect, it } from "vitest";
import type { AppEnv } from "../env";
import { base64urlEncode } from "./crypto";
import { issueSessionToken, requireSession } from "./session";
import { deriveUserId } from "./user-id";

const env = {
  AUTH_ENABLED: "true",
  APP_ORIGIN: "https://staging.risyu.pages.dev",
  ENTRA_CLIENT_ID: "client",
  ENTRA_CLIENT_SECRET: "secret",
  SESSION_SIGNING_KEY: "s".repeat(32),
  USER_ID_HMAC_KEY: "u".repeat(32),
};

const app = new Hono<AppEnv>().get("/me", requireSession, (c) =>
  c.json({ userId: c.get("userId") }),
);
const now = () => Math.floor(Date.now() / 1000);
const call = (cookie?: string) =>
  app.request("/me", { headers: cookie ? { Cookie: `__Host-risyu_session=${cookie}` } : {} }, env);

describe("requireSession", () => {
  it("passes the user id through", async () => {
    const res = await call(await issueSessionToken(env.SESSION_SIGNING_KEY, "user-1", now()));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: "user-1" });
  });

  it("returns 401 without a cookie", async () => {
    expect((await call()).status).toBe(401);
  });

  it("returns 401 for a tampered token", async () => {
    const token = await issueSessionToken(env.SESSION_SIGNING_KEY, "user-1", now());
    const [h, , s] = token.split(".");
    const [, p] = (await issueSessionToken(env.SESSION_SIGNING_KEY, "user-2", now())).split(".");
    expect((await call(`${h}.${p}.${s}x`)).status).toBe(401);
    expect((await call(await issueSessionToken("x".repeat(32), "user-1", now()))).status).toBe(401);
  });

  it("returns 401 for an expired token", async () => {
    const expired = await sign(
      { sub: "user-1", iat: now() - 8 * 86400, exp: now() - 86400 },
      env.SESSION_SIGNING_KEY,
      "HS256",
    );
    expect((await call(expired)).status).toBe(401);
  });

  it("returns 401 when login is disabled", async () => {
    const token = await issueSessionToken(env.SESSION_SIGNING_KEY, "user-1", now());
    const res = await app.request(
      "/me",
      { headers: { Cookie: `__Host-risyu_session=${token}` } },
      { ...env, AUTH_ENABLED: "false" },
    );
    expect(res.status).toBe(401);
  });
});

describe("deriveUserId", () => {
  it("is stable per key, tid and oid", async () => {
    const a = await deriveUserId("k".repeat(32), "tid", "oid");
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await deriveUserId("k".repeat(32), "tid", "oid")).toBe(a);
    expect(await deriveUserId("k".repeat(32), "tid", "oid2")).not.toBe(a);
    expect(await deriveUserId("j".repeat(32), "tid", "oid")).not.toBe(a);
  });

  it("matches HMAC-SHA256 of entra:tid:oid", async () => {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("k".repeat(32)),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const mac = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("entra:tid:oid")),
    );
    const expected = base64urlEncode(mac);
    expect(await deriveUserId("k".repeat(32), "tid", "oid")).toBe(expected);
  });
});
