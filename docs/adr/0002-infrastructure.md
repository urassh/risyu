# 0002. インフラ構成

- ステータス: 採用（授業データの保存先・配信は 0009、学部コード対応表は 0013 で置き換え）

```
risyu.urassh.dev ──CNAME (Vercel DNS)──▶ Cloudflare Pages
                                            ├─ 静的ファイル（SPA）
                                            └─ Pages Functions（/api/*, Hono）
                                                 ├─▶ R2 … 授業データ・卒業要件データ・学部コード対応表（JSON）
                                                 ├─▶ D1 … ログインユーザーのデータ（暗号文のみ。0008）
                                                 └─▶ Microsoft Entra ID（OIDC。0004）
```

## 決定事項

- Hono アプリは `apps/web/functions/api/[[route]].ts` から読み込む
- API はステートレス。セッションは署名付き Cookie（0004）。サーバー側にセッションを持たない
- 授業データは `/api/courses/:term` で R2 から返す。`Cache-Control`（短め）+ `ETag` を付け、Cache API でもキャッシュする
- Web・API・データはすべて `risyu.urassh.dev` の同一オリジン。CORS 設定は不要
- 独立した Workers、R2 の独自ドメイン公開、`r2.dev` は使わない（`urassh.dev` の DNS が Vercel にあるため）

## 環境

| 環境 | Pages 環境 | URL | D1 / R2 |
|---|---|---|---|
| preview | Preview（PR ブランチ） | `<hash>.<project>.pages.dev` | staging 用 |
| staging | Preview（`staging` ブランチ） | `staging.<project>.pages.dev` | staging 用 |
| production | Production（`main`） | `risyu.urassh.dev` | production 用 |

D1 / R2 のバインディングとシークレットは Production / Preview ごとに設定する。

## 未確定

- エラー監視の導入。導入する場合はリクエストの本文・個人を推測できる情報を送らない（0008）
