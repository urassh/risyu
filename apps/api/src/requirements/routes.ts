import type { RequirementsBundle } from "@risyu/shared";
import { Hono } from "hono";
import { requireSession } from "../auth/session";
import { matchesETag } from "../courses/routes";
import type { AppEnv } from "../env";

// 卒業要件データ（ADR 0006・0018）。ログイン必須。全学科・全年度をまとめて返し、ブラウザで絞り込む。
// 共有キャッシュに置かない（private）。毎回 ETag で確かめる（no-cache）。

const CACHE_CONTROL = "private, no-cache";

type Encoded = { body: string; etag: string };

async function encode(bundle: RequirementsBundle): Promise<Encoded> {
  const body = JSON.stringify(bundle);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { body, etag: `"${hex}"` };
}

export function requirementRoutes(load: () => RequirementsBundle) {
  // データはビルド時に決まるので、isolate ごとに一度だけ組み立てる
  let encoded: Promise<Encoded> | undefined;
  const routes = new Hono<AppEnv>();

  routes.get("/requirements", requireSession, async (c) => {
    encoded ??= encode(load());
    const { body, etag } = await encoded;
    if (matchesETag(c.req.header("If-None-Match"), etag)) {
      return c.body(null, 304, { ETag: etag, "Cache-Control": CACHE_CONTROL });
    }
    return c.body(body, 200, {
      "Content-Type": "application/json; charset=UTF-8",
      ETag: etag,
      "Cache-Control": CACHE_CONTROL,
    });
  });

  return routes;
}
