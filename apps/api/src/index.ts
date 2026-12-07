import { Hono } from "hono";

// Pages Functions への組み込みと R2 / D1 のバインディングは Cloudflare のセットアップで追加する（ADR 0002）
export const app = new Hono().basePath("/api");

app.get("/health", (c) => c.json({ ok: true }));

export type App = typeof app;
export default app;
