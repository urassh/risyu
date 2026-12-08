import { Hono } from "hono";
import { createD1CourseRepository } from "./courses/repository";
import { courseRoutes, type RepositoryFactory } from "./courses/routes";
import type { AppEnv } from "./env";

export type AppOptions = {
  /** 授業データの取得。テストで差し替える */
  courseRepository?: RepositoryFactory;
};

export function createApp(options: AppOptions = {}) {
  const courseRepository = options.courseRepository ?? ((env) => createD1CourseRepository(env.DB));
  return new Hono<AppEnv>()
    .basePath("/api")
    .get("/health", (c) => c.json({ ok: true }))
    .route("/", courseRoutes(courseRepository));
}

export const app = createApp();

export type App = typeof app;
export type { AppEnv, Bindings } from "./env";
export default app;
