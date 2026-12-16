import { type RequirementsBundle, requirementsBundleSchema } from "@risyu/shared";
import { describe, expect, it, vi } from "vitest";
import { issueSessionToken } from "../auth/session";
import { createApp } from "../index";
import { requirementFiles, requirementsBundle } from "./data";

const env = {
  AUTH_ENABLED: "true",
  APP_ORIGIN: "https://staging.risyu.pages.dev",
  ENTRA_CLIENT_ID: "client",
  ENTRA_CLIENT_SECRET: "secret",
  SESSION_SIGNING_KEY: "s".repeat(32),
  USER_ID_HMAC_KEY: "u".repeat(32),
};

async function sessionCookie(): Promise<string> {
  const token = await issueSessionToken(
    env.SESSION_SIGNING_KEY,
    "user-1",
    Math.floor(Date.now() / 1000),
  );
  return `__Host-risyu_session=${token}`;
}

function setup(load: () => RequirementsBundle = requirementsBundle) {
  const spy = vi.fn(load);
  const app = createApp({ requirements: spy });
  const call = (headers: Record<string, string> = {}) =>
    app.request("/api/requirements", { headers }, env);
  return { call, spy };
}

describe("GET /api/requirements", () => {
  it("returns 401 without a session", async () => {
    const { call, spy } = setup();
    const res = await call();
    expect(res.status).toBe(401);
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns 401 with a tampered session", async () => {
    const { call } = setup();
    const res = await call({ Cookie: `${await sessionCookie()}x` });
    expect(res.status).toBe(401);
  });

  it("returns every requirements file with ETag and private caching", async () => {
    const { call } = setup();
    const res = await call({ Cookie: await sessionCookie() });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-cache");
    expect(res.headers.get("ETag")).toMatch(/^"[0-9a-f]{64}"$/);
    const body = requirementsBundleSchema.parse(await res.json());
    expect(body.requirements.map((r) => `${r.department}/${r.entryYear}.json`)).toEqual(
      Object.keys(requirementFiles),
    );
    expect(body.requirements.map((r) => `${r.department}/${r.entryYear}`)).toContain(
      "information-systems/2023",
    );
  });

  it("returns 304 when If-None-Match matches and builds the body only once", async () => {
    const { call, spy } = setup();
    const cookie = await sessionCookie();
    const first = await call({ Cookie: cookie });
    const etag = first.headers.get("ETag") ?? "";
    const second = await call({ Cookie: cookie, "If-None-Match": etag });
    expect(second.status).toBe(304);
    expect(second.headers.get("ETag")).toBe(etag);
    expect(await second.text()).toBe("");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("returns 200 when If-None-Match is stale", async () => {
    const { call } = setup();
    const res = await call({
      Cookie: await sessionCookie(),
      "If-None-Match": `"${"0".repeat(64)}"`,
    });
    expect(res.status).toBe(200);
  });

  it("changes the ETag when the data changes", async () => {
    const cookie = await sessionCookie();
    const a = await setup().call({ Cookie: cookie });
    const b = await setup(() => ({ schemaVersion: 1, requirements: [] })).call({ Cookie: cookie });
    expect(a.headers.get("ETag")).not.toBe(b.headers.get("ETag"));
  });
});
