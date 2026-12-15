import { TCU_ISSUER, TCU_TENANT_ID } from "./config";
import { base64urlEncode } from "./crypto";
import type { Jwk } from "./id-token";

// テスト用の鍵・JWKS・ID トークン（本物の Entra には繋がない）

export const CLIENT_ID = "11111111-2222-3333-4444-555555555555";
export const OID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
export const NOW = Math.floor(Date.now() / 1000); // 秒。セッションの検証（hono/jwt）は実際の時刻を使うので合わせる

export async function createSigningKey(kid = "test-kid") {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const publicJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  const jwk: Jwk = { kty: "RSA", n: publicJwk.n, e: publicJwk.e, kid, use: "sig" } as Jwk;
  return { privateKey: pair.privateKey, jwk, kid };
}

const json = (value: unknown) => base64urlEncode(new TextEncoder().encode(JSON.stringify(value)));

export async function signJwt(
  privateKey: CryptoKey,
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
): Promise<string> {
  const input = `${json(header)}.${json(payload)}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(input),
  );
  return `${input}.${base64urlEncode(new Uint8Array(signature))}`;
}

export function idTokenClaims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: TCU_ISSUER,
    tid: TCU_TENANT_ID,
    aud: CLIENT_ID,
    iat: NOW - 10,
    nbf: NOW - 10,
    exp: NOW + 3600,
    nonce: "test-nonce",
    oid: OID,
    preferred_username: "g2342001@tcu.ac.jp",
    email: "g2342001@tcu.ac.jp",
    name: "g2342001",
    ...overrides,
  };
}
