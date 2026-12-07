# 0001. 技術スタック

- ステータス: 採用

| 項目 | 採用 |
|---|---|
| 言語 | TypeScript（全パッケージ） |
| モノレポ | pnpm workspaces |
| Web | React + Vite（静的 SPA） |
| UI | shadcn/ui |
| API | Hono（Pages Functions 上で動かす。0002） |
| DB アクセス | Drizzle ORM（D1） |
| バリデーション | zod |
| 授業検索 | クライアント側のあいまい検索（Fuse.js 等） |
| 暗号 | Web Crypto API（0008） |
| テスト | Vitest（単体）、Playwright（E2E） |
| Lint / Format | Biome |

## ディレクトリ構成

```
apps/
  web/          React SPA。functions/ に Pages Functions の入口（apps/api の Hono アプリを読み込む）
  api/          Hono アプリ本体
packages/
  shared/       型・zod スキーマ（インポート形式含む）・卒業要件の判定・学籍番号の分解・暗号処理
  course-data/  入手元ごとの変換スクリプト（→ インポート形式）、配信用 JSON の生成
data/
  import/       インポートファイル（0007）
```

## ルール

- 卒業要件の判定・学籍番号の分解はブラウザで実行する（`packages/shared`）。サーバーで実行しない
