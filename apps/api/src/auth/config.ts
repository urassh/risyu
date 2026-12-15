import type { Bindings } from "../env";

// 都市大のテナント（ADR 0012）。シークレットではないのでコードの定数にする
export const TCU_TENANT_ID = "46ec3f30-2d4f-4250-82e1-372410d23208";
export const TCU_ISSUER = `https://login.microsoftonline.com/${TCU_TENANT_ID}/v2.0`;
export const AUTHORIZE_URL = `https://login.microsoftonline.com/${TCU_TENANT_ID}/oauth2/v2.0/authorize`;
export const TOKEN_URL = `https://login.microsoftonline.com/${TCU_TENANT_ID}/oauth2/v2.0/token`;
export const JWKS_URL = `https://login.microsoftonline.com/${TCU_TENANT_ID}/discovery/v2.0/keys`;
export const SCOPE = "openid profile email";

export const CALLBACK_PATH = "/api/auth/callback";

export type AuthConfig = {
  clientId: string;
  clientSecret: string;
  sessionKey: string;
  userIdKey: string;
  /** 例: https://staging.risyu.pages.dev（末尾の / なし） */
  origin: string;
  redirectUri: string;
};

const MIN_KEY_LENGTH = 32;

/** 設定が足りないことは isolate ごとに一度だけログに出す（リクエストのたびに出さない） */
let reportedMissing = false;

/**
 * ログインの設定。`AUTH_ENABLED` が "true" で、必要な値がそろっているときだけ返す。
 * そろっていなければ、ログインを使えない（授業・時間割はそのまま使える）。
 */
export function readAuthConfig(env: Partial<Bindings>): AuthConfig | null {
  if (env.AUTH_ENABLED !== "true") return null;

  const missing: string[] = [];
  const origin = normalizeOrigin(env.APP_ORIGIN);
  if (!origin) missing.push("APP_ORIGIN");
  if (!env.ENTRA_CLIENT_ID) missing.push("ENTRA_CLIENT_ID");
  if (!env.ENTRA_CLIENT_SECRET) missing.push("ENTRA_CLIENT_SECRET");
  if ((env.SESSION_SIGNING_KEY?.length ?? 0) < MIN_KEY_LENGTH) missing.push("SESSION_SIGNING_KEY");
  if ((env.USER_ID_HMAC_KEY?.length ?? 0) < MIN_KEY_LENGTH) missing.push("USER_ID_HMAC_KEY");
  if (missing.length > 0 || !origin) {
    // 名前だけを出す。値は出さない
    if (!reportedMissing) {
      reportedMissing = true;
      console.error(`[auth] disabled: missing or invalid ${missing.join(", ")}`);
    }
    return null;
  }

  return {
    clientId: env.ENTRA_CLIENT_ID as string,
    clientSecret: env.ENTRA_CLIENT_SECRET as string,
    sessionKey: env.SESSION_SIGNING_KEY as string,
    userIdKey: env.USER_ID_HMAC_KEY as string,
    origin,
    redirectUri: `${origin}${CALLBACK_PATH}`,
  };
}

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return null;
    return url.origin;
  } catch {
    return null;
  }
}
