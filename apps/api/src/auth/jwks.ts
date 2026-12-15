import { JWKS_URL } from "./config";
import type { Jwk } from "./id-token";

/** 都市大のテナントの JWKS。`refresh` で取り直す（kid が見つからないとき一度だけ） */
export type JwksProvider = (options: { refresh: boolean }) => Promise<Jwk[]>;

const TTL_MS = 6 * 60 * 60 * 1000;

/**
 * メモリ（isolate ごと）に数時間キャッシュする。Cloudflare のエッジのキャッシュも使う（cf.cacheTtl）。
 * 取り直しのときはどちらも使わない。
 */
export function createJwksProvider(fetchFn: typeof fetch = fetch): JwksProvider {
  let cached: { keys: Jwk[]; at: number } | null = null;
  return async ({ refresh }) => {
    if (!refresh && cached && Date.now() - cached.at < TTL_MS) return cached.keys;
    const init: RequestInit & { cf?: Record<string, unknown> } = refresh
      ? { cache: "no-store" }
      : { cf: { cacheTtl: TTL_MS / 1000, cacheEverything: true } };
    const res = await fetchFn(JWKS_URL, init);
    if (!res.ok) throw new Error(`jwks ${res.status}`);
    const body = (await res.json()) as { keys?: unknown };
    const keys = Array.isArray(body.keys) ? (body.keys as Jwk[]) : [];
    cached = { keys, at: Date.now() };
    return keys;
  };
}
