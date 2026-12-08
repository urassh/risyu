# 01. 授業データ API

## 目的

D1 の授業マスタ（ADR 0009）から、学期ごとの授業データを配信する API を作る。タスク 02・03 の画面はこの API だけを使って授業データを得る。

## 参照

- ADR 0001（技術スタック）、0002（インフラ・キャッシュ）、0007（配信用の形式）、0009（授業マスタ）
- `apps/api/migrations/0001_create_course_master.sql`（テーブル定義）
- `apps/api/src/index.ts`・`env.ts`（Hono アプリ・バインディング `DB`）

## 現状

- API は `GET /api/health` だけ
- D1 には 2026年度後期（`2026-fall`）の横浜キャンパス5学科の授業が入っている（授業 328・コマ 584）
- Drizzle は未導入

## やること

### 1. 配信用の形式を `packages/shared` に定義する

`packages/shared/src/course-catalog.ts` に zod スキーマと型を定義し、`index.ts` から export する。API とブラウザの両方がこのスキーマを使う。

```jsonc
// GET /api/courses/2026-fall のレスポンス
{
  "schemaVersion": 1,
  "term": "2026-fall",
  "version": "5-249641bf9a21db4f", // 最新の course_imports の id と sha256 の先頭16文字
  "courses": [
    {
      "code": "ybz051101",
      "name": "Academic English(2)",   // 「再・」を外した名前
      "isRetake": true,
      "classLabel": null,
      "campus": "yokohama",
      "subjectId": 1,
      "credits": null,                  // subjects.credits（今はすべて null）
      "category": null,                 // subjects.category（今はすべて null）
      "instructors": ["中條 純子"],      // position の順
      "slots": [                        // quarter → day → period の順
        { "quarter": "Q3", "day": "mon", "period": 1, "room": "32B" },
        { "quarter": "Q4", "day": "mon", "period": 1, "room": "32B" }
      ],
      "targets": [
        { "department": "env-creation", "year": 4, "eligibilityNote": "対象[19-15]/18-15:アカデミック・イングリッシュ・セミナー" }
      ],
      "note": null,
      "removedAt": null                 // 取り込み直しで消えた授業。除外せずに返す（ADR 0009・0010）
    }
  ]
}
```

- `quarter`・`day` は既存の `quarterSchema`・`daySchema`、`department` は `departmentSchema`、`campus` は `campusSchema` を使う
- `courses` は講義コードの昇順

```jsonc
// GET /api/terms のレスポンス（学期の一覧。新しい順）
{ "terms": [{ "id": "2026-fall", "year": 2026, "semester": "fall", "version": "5-249641bf9a21db4f" }] }
```

- 授業が1件も取り込まれていない学期（`course_imports` がない学期）は返さない

### 2. D1 へのアクセス

- ADR 0001 に従い Drizzle ORM（`drizzle-orm` の D1 ドライバ）を `apps/api` に導入し、`0001` のテーブルに合わせたスキーマを `apps/api/src/db/schema.ts` に書く
- **マイグレーションは手書きの SQL（`apps/api/migrations`）が正**。drizzle-kit でマイグレーションを生成しない
- 1回のリクエストで N+1 にしない。授業・コマ・担当者・対象を学期単位でまとめて取得し（D1 の batch を使ってよい）、JS で組み立てる

### 3. エンドポイント

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/terms` | 学期の一覧 |
| GET | `/api/courses/:term` | 学期の授業データ |

- `:term` が `termSchema` に合わなければ 400、学期がない・取り込みがなければ 404。エラーは `{ "error": "..." }`
- `ETag` は `"<version>"`。`If-None-Match` が一致すれば 304（本文なし）
- `Cache-Control: public, max-age=300`
- Cache API（`caches.default`）でキャッシュする。キャッシュのキーに `version` を含める（例: `https://cache.risyu.internal/api/courses/2026-fall?v=<version>`）。流れ: `course_imports` から最新の `version` だけを引く（1行）→ キャッシュにあれば返す → なければ組み立ててキャッシュに入れて返す
- `caches` が無い環境（Vitest）でも動くようにする

### 4. テスト

- 組み立て処理（D1 の行 → 配信用の形式）は純粋な関数にし、単体テストを書く（複数のコマ・担当者・対象、`removedAt`、並び順）
- ルートは、データ取得部分を差し替えられるようにして `app.request()` でテストする（400 / 404 / 200 / 304、ETag）
- レスポンスが `courseCatalogSchema` で検証を通ることをテストする

## 受け入れ条件

- [ ] `pnpm check` が通る
- [ ] ローカルで `apps/web` から `pnpm exec wrangler d1 migrations apply DB --local` → `pnpm dev:functions` を実行し、`curl -i localhost:8788/api/courses/2026-fall` で授業が 328 件返る。同じリクエストに `If-None-Match` を付けると 304 になる
- [ ] `curl localhost:8788/api/terms` で `2026-fall` が返る
- [ ] `ybz051101` のコマが Q3・Q4 の月1、`ybz051101` の対象が環創・環経の2件になっている

## 範囲外

- 授業データの取り込み（R2 → D1）、`course-data-*.yml`
- 検索用の正規化（タスク 02 でブラウザ側で行う）
- 認証が必要な API
