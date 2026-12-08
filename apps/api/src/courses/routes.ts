import { termSchema } from "@risyu/shared";
import { Hono } from "hono";
import type { AppEnv, Bindings } from "../env";
import { assembleCatalog } from "./assemble";
import type { CourseRepository } from "./repository";

export type RepositoryFactory = (env: Bindings) => CourseRepository;

const CACHE_CONTROL = "public, max-age=300";
const CACHE_ORIGIN = "https://cache.risyu.internal";

/** If-None-Match（カンマ区切り・弱い比較）が ETag に一致するか */
export function matchesETag(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  return ifNoneMatch
    .split(",")
    .map((value) => value.trim().replace(/^W\//, ""))
    .some((value) => value === "*" || value === etag);
}

/** Cache API（caches.default）。無い環境（Vitest など）では undefined */
function defaultCache(): Cache | undefined {
  return typeof caches === "undefined"
    ? undefined
    : (caches as CacheStorage & { default: Cache }).default;
}

export function courseRoutes(repository: RepositoryFactory) {
  const routes = new Hono<AppEnv>();

  routes.get("/terms", async (c) => {
    const terms = await repository(c.env).listTerms();
    c.header("Cache-Control", CACHE_CONTROL);
    return c.json({ terms });
  });

  routes.get("/courses/:term", async (c) => {
    const term = c.req.param("term");
    if (!termSchema.safeParse(term).success) {
      return c.json({ error: "学期の形式が正しくありません（例: 2026-fall）" }, 400);
    }

    const repo = repository(c.env);
    const version = await repo.latestVersion(term);
    if (!version) {
      return c.json({ error: "学期の授業データがありません" }, 404);
    }

    const etag = `"${version}"`;
    if (matchesETag(c.req.header("If-None-Match"), etag)) {
      return c.body(null, 304, { ETag: etag, "Cache-Control": CACHE_CONTROL });
    }

    const cache = defaultCache();
    const cacheKey = new Request(`${CACHE_ORIGIN}/api/courses/${term}?v=${version}`);
    const cached = await cache?.match(cacheKey);
    if (cached) return cached;

    const catalog = assembleCatalog(term, version, await repo.loadCourseRows(term));
    const response = new Response(JSON.stringify(catalog), {
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        ETag: etag,
        "Cache-Control": CACHE_CONTROL,
      },
    });
    if (cache) {
      const put = cache.put(cacheKey, response.clone());
      try {
        c.executionCtx.waitUntil(put);
      } catch {
        await put;
      }
    }
    return response;
  });

  return routes;
}
