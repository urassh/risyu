import { TCU_ISSUER, TCU_TENANT_ID } from "./config";
import { base64urlDecode, decodeJson } from "./crypto";

// ID トークンの検証（タスク 04 の 3）。鍵と時刻を引数で受け取る純粋な関数。

export type Jwk = JsonWebKey & { kid?: string };

export type VerifiedIdToken = {
  oid: string;
  tid: string;
  /** 学籍番号の取り出しにだけ使う。保存しない・ログに出さない */
  preferred_username?: unknown;
  email?: unknown;
};

/** 検証の失敗。`reason` はテスト用で、ログには出さない */
export class IdTokenError extends Error {
  constructor(readonly reason: string) {
    super(`id token rejected: ${reason}`);
  }
}

const CLOCK_SKEW_SECONDS = 5 * 60;

export type VerifyIdTokenOptions = {
  keys: Jwk[];
  clientId: string;
  nonce: string;
  /** 秒 */
  now: number;
};

export async function verifyIdToken(
  token: string,
  { keys, clientId, nonce, now }: VerifyIdTokenOptions,
): Promise<VerifiedIdToken> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new IdTokenError("format");
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  let signature: Uint8Array;
  try {
    header = asRecord(decodeJson(headerPart));
    payload = asRecord(decodeJson(payloadPart));
    signature = base64urlDecode(signaturePart);
  } catch {
    throw new IdTokenError("format");
  }

  if (header.alg !== "RS256") throw new IdTokenError("alg");
  const jwk = keys.find((key) => key.kid === header.kid && key.kty === "RSA");
  if (typeof header.kid !== "string" || !jwk) throw new IdTokenError("unknown_kid");

  let valid = false;
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      signature,
      new TextEncoder().encode(`${headerPart}.${payloadPart}`),
    );
  } catch {
    valid = false;
  }
  if (!valid) throw new IdTokenError("signature");

  if (payload.iss !== TCU_ISSUER) throw new IdTokenError("iss");
  if (payload.tid !== TCU_TENANT_ID) throw new IdTokenError("tid");
  const aud = payload.aud;
  if (!(aud === clientId || (Array.isArray(aud) && aud.includes(clientId)))) {
    throw new IdTokenError("aud");
  }
  if (typeof payload.exp !== "number" || now > payload.exp + CLOCK_SKEW_SECONDS) {
    throw new IdTokenError("exp");
  }
  if (payload.nbf !== undefined) {
    if (typeof payload.nbf !== "number" || now + CLOCK_SKEW_SECONDS < payload.nbf) {
      throw new IdTokenError("nbf");
    }
  }
  if (typeof payload.nonce !== "string" || payload.nonce !== nonce) {
    throw new IdTokenError("nonce");
  }
  if (typeof payload.oid !== "string" || payload.oid === "") throw new IdTokenError("oid");

  return {
    oid: payload.oid,
    tid: payload.tid,
    preferred_username: payload.preferred_username,
    email: payload.email,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("not an object");
  }
  return value as Record<string, unknown>;
}
