// 認証で使う小さな暗号の道具（WebCrypto のみ）

const encoder = new TextEncoder();

export function base64urlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64urlDecode(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("invalid base64url");
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export function decodeJson(text: string): unknown {
  return JSON.parse(new TextDecoder().decode(base64urlDecode(text)));
}

/** 32 バイトの乱数（state・nonce・PKCE の verifier） */
export function randomToken(): string {
  return base64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
}

/** PKCE の code_challenge（S256） */
export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(verifier));
  return base64urlEncode(new Uint8Array(digest));
}

function hmacKey(secret: string, usages: ("sign" | "verify")[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages,
  );
}

export async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await hmacKey(secret, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/**
 * 署名付きの値（一時 Cookie の中身）。`base64url(JSON).base64url(HMAC)`。
 * `purpose` を入れて、別の用途の Cookie に差し替えられないようにする。期限は値の中に持つ（秒）。
 */
export async function signValue(
  secret: string,
  purpose: string,
  data: Record<string, unknown>,
  expiresAt: number,
): Promise<string> {
  const body = base64urlEncode(
    encoder.encode(JSON.stringify({ ...data, p: purpose, exp: expiresAt })),
  );
  return `${body}.${base64urlEncode(await hmacSha256(secret, body))}`;
}

/** 署名・用途・期限を確かめて中身を返す。だめなら null */
export async function verifyValue(
  secret: string,
  purpose: string,
  value: string | undefined,
  now: number,
): Promise<Record<string, unknown> | null> {
  if (!value) return null;
  const [body, signature, extra] = value.split(".");
  if (!body || !signature || extra !== undefined) return null;
  try {
    const key = await hmacKey(secret, ["verify"]);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      base64urlDecode(signature),
      encoder.encode(body),
    );
    if (!ok) return null;
    const data = decodeJson(body);
    if (typeof data !== "object" || data === null) return null;
    const record = data as Record<string, unknown>;
    if (record.p !== purpose) return null;
    if (typeof record.exp !== "number" || record.exp <= now) return null;
    return record;
  } catch {
    return null;
  }
}
