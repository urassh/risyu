import { Hono } from "hono";
import { createJwksProvider } from "./auth/jwks";
import { type AuthDeps, authRoutes } from "./auth/routes";
import { createD1UserRepository } from "./auth/users";
import { createD1CourseRepository } from "./courses/repository";
import { courseRoutes, type RepositoryFactory } from "./courses/routes";
import type { AppEnv } from "./env";
import { requirementsBundle } from "./requirements/data";
import { requirementRoutes } from "./requirements/routes";

export type AppOptions = {
  /** 授業データの取得。テストで差し替える */
  courseRepository?: RepositoryFactory;
  /** ログイン（token エンドポイント・JWKS・users・時刻）。テストで差し替える */
  auth?: Partial<AuthDeps>;
  /** 卒業要件データ。テストで差し替える */
  requirements?: typeof requirementsBundle;
};

export function createApp(options: AppOptions = {}) {
  const courseRepository = options.courseRepository ?? ((env) => createD1CourseRepository(env.DB));
  const fetchFn = options.auth?.fetch ?? ((input, init) => fetch(input, init));
  const auth: AuthDeps = {
    fetch: fetchFn,
    jwks: options.auth?.jwks ?? createJwksProvider(fetchFn),
    users: options.auth?.users ?? ((env) => createD1UserRepository(env.DB)),
    now: options.auth?.now ?? Date.now,
  };
  // 授業・時間割の API はログインなしで使える。ログインが必要なのは /api/auth/* の一部と /api/requirements（ADR 0006）
  return new Hono<AppEnv>()
    .basePath("/api")
    .get("/health", (c) => c.json({ ok: true }))
    .route("/", courseRoutes(courseRepository))
    .route("/", authRoutes(auth))
    .route("/", requirementRoutes(options.requirements ?? requirementsBundle));
}

export const app = createApp();

export type App = typeof app;
export { requireSession } from "./auth/session";
export type { AppEnv, Bindings } from "./env";
export default app;
