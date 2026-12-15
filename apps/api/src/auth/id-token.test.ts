import { beforeAll, describe, expect, it } from "vitest";
import { IdTokenError, type Jwk, verifyIdToken } from "./id-token";
import { CLIENT_ID, createSigningKey, idTokenClaims, NOW, signJwt } from "./test-helpers";

let key: Awaited<ReturnType<typeof createSigningKey>>;
let other: Awaited<ReturnType<typeof createSigningKey>>;

beforeAll(async () => {
  key = await createSigningKey("kid-1");
  other = await createSigningKey("kid-1");
});

const options = (keys?: Jwk[]) => ({
  keys: keys ?? [key.jwk],
  clientId: CLIENT_ID,
  nonce: "test-nonce",
  now: NOW,
});

async function token(
  overrides: Record<string, unknown> = {},
  header: Record<string, unknown> = {},
) {
  return signJwt(
    key.privateKey,
    { alg: "RS256", kid: "kid-1", typ: "JWT", ...header },
    idTokenClaims(overrides),
  );
}

async function reason(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof IdTokenError) return e.reason;
    throw e;
  }
  return "accepted";
}

describe("verifyIdToken", () => {
  it("accepts a valid token", async () => {
    const claims = await verifyIdToken(await token(), options());
    expect(claims.oid).toBe(idTokenClaims().oid);
    expect(claims.preferred_username).toBe("g2342001@tcu.ac.jp");
  });

  it("allows 5 minutes of clock skew", async () => {
    expect(await reason(verifyIdToken(await token({ exp: NOW - 299 }), options()))).toBe(
      "accepted",
    );
    expect(await reason(verifyIdToken(await token({ nbf: NOW + 299 }), options()))).toBe(
      "accepted",
    );
  });

  it("rejects a wrong signature", async () => {
    const forged = await signJwt(other.privateKey, { alg: "RS256", kid: "kid-1" }, idTokenClaims());
    expect(await reason(verifyIdToken(forged, options()))).toBe("signature");
  });

  it("rejects a tampered payload", async () => {
    const [h, , s] = (await token()).split(".");
    const [, p] = (await token({ oid: "someone-else" })).split(".");
    expect(await reason(verifyIdToken(`${h}.${p}.${s}`, options()))).toBe("signature");
  });

  it("rejects a wrong iss", async () => {
    const t = await token({ iss: "https://login.microsoftonline.com/other/v2.0" });
    expect(await reason(verifyIdToken(t, options()))).toBe("iss");
  });

  it("rejects a wrong tid", async () => {
    const t = await token({ tid: "00000000-0000-0000-0000-000000000000" });
    expect(await reason(verifyIdToken(t, options()))).toBe("tid");
  });

  it("rejects a wrong aud", async () => {
    expect(await reason(verifyIdToken(await token({ aud: "other" }), options()))).toBe("aud");
  });

  it("rejects an expired token", async () => {
    expect(await reason(verifyIdToken(await token({ exp: NOW - 301 }), options()))).toBe("exp");
    expect(await reason(verifyIdToken(await token({ exp: undefined }), options()))).toBe("exp");
  });

  it("rejects a token not yet valid", async () => {
    expect(await reason(verifyIdToken(await token({ nbf: NOW + 301 }), options()))).toBe("nbf");
  });

  it("rejects a wrong nonce", async () => {
    expect(await reason(verifyIdToken(await token({ nonce: "other" }), options()))).toBe("nonce");
    expect(await reason(verifyIdToken(await token({ nonce: undefined }), options()))).toBe("nonce");
  });

  it("rejects a token without oid", async () => {
    expect(await reason(verifyIdToken(await token({ oid: undefined }), options()))).toBe("oid");
    expect(await reason(verifyIdToken(await token({ oid: "" }), options()))).toBe("oid");
  });

  it("rejects algorithms other than RS256", async () => {
    for (const alg of ["HS256", "none", "RS384", "PS256"]) {
      expect(await reason(verifyIdToken(await token({}, { alg }), options()))).toBe("alg");
    }
  });

  it("rejects an unknown kid", async () => {
    expect(await reason(verifyIdToken(await token({}, { kid: "kid-2" }), options()))).toBe(
      "unknown_kid",
    );
  });

  it("rejects malformed tokens", async () => {
    expect(await reason(verifyIdToken("a.b", options()))).toBe("format");
    expect(await reason(verifyIdToken("!!.??.**", options()))).toBe("format");
  });
});
