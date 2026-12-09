import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("#root not found");

// 戻る・進むのスクロール位置はアプリで決める（一覧のページ送りで先頭を表示する）
history.scrollRestoration = "manual";

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// オフラインでもアプリを開けるようにする（public/sw.js）。開発中は登録しない
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // 登録できなくてもオンラインでは使える
    });
  });
}
