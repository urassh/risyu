import { base64urlEncode, hmacSha256 } from "./crypto";

/**
 * ユーザー ID（ADR 0004 の「oid のハッシュ」）。
 * HMAC-SHA256(USER_ID_HMAC_KEY, "entra:" + tid + ":" + oid) の base64url。鍵を変えると全員が別ユーザーになる。
 */
export async function deriveUserId(key: string, tid: string, oid: string): Promise<string> {
  return base64urlEncode(await hmacSha256(key, `entra:${tid}:${oid}`));
}
