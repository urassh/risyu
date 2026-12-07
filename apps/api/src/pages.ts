import { handle } from "hono/cloudflare-pages";
import { app } from "./index";

// apps/web/functions/api/[[route]].ts から読み込む（ADR 0002）
export const onRequest = handle(app);
