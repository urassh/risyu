# 04. 都市大 Microsoft ログイン

## 目的

都市大の Microsoft アカウントでログイン・ログアウトでき、API でログイン中のユーザーを判別できるようにする（機能分解の D1）。
このタスクは、同期（D2・D3）と暗号鍵（D5・D6）の土台。ログインしても、まだサーバーにユーザーデータは保存しない。

## 参照

- ADR 0004（認証。セッション・ユーザー ID）、**0012（テナント・アプリの登録・クレーム・学籍番号の取り出し）**、**0013（学籍番号の分解）**、**0015（入学年度・学科のブラウザへの受け渡しと保存）**
- ADR 0002（Pages Functions・環境）、0005（シークレット・デプロイ）、0008（守るべきルール・`users` テーブル）
- `docs/research/tcu-microsoft-login.md`、`tools/entra-login-test/`（実機で確かめたときのページ。PKCE の流れの参考）
- `apps/api/src/index.ts`・`env.ts`（Hono アプリとバインディング）

## 前提

- タスク 01〜03 と ADR 0012 の PR がマージ済み
- 都市大のテナント ID は `46ec3f30-2d4f-4250-82e1-372410d23208`（ADR 0012）
- アプリの登録（運営の Entra テナント。「複数の Entra ID テナント」、個人用アカウントは含めない）は運営が行う。実装エージェントは手順を PR に書く
  - staging 用: リダイレクト URI `https://staging.<project>.pages.dev/api/auth/callback` と `http://localhost:8788/api/auth/callback`
  - production 用: `https://risyu.urassh.dev/api/auth/callback`
  - プラットフォームは「Web」（サーバーでコードを交換し、クライアント シークレットを使う）
- **production ではログインの UI を出さない**（下の「公開の切り替え」）。大学への確認（ADR 0012 の未確定）と、暗号化・同期（ADR 0008。サーバーにデータを置く最初のリリースから入れる）が済むまで

## やること

### 1. 設定・シークレット

| 名前 | 種類 | 内容 |
|---|---|---|
| `AUTH_ENABLED` | 変数（`wrangler.jsonc`） | `"true"` のときだけログインを使える。Preview（staging・PR）は `"true"`、production は `"false"` |
| `ENTRA_CLIENT_ID` | 変数（`wrangler.jsonc`） | 環境ごとのアプリのクライアント ID |
| `ENTRA_CLIENT_SECRET` | シークレット | 環境ごと（`wrangler pages secret put`。ADR 0005） |
| `SESSION_SIGNING_KEY` | シークレット | セッションの署名鍵（32 バイト以上のランダム値） |
| `USER_ID_HMAC_KEY` | シークレット | ユーザー ID を作る鍵（32 バイト以上）。**一度決めたら変えない**（変えると全員が別ユーザーになる） |

- `Bindings` 型（`apps/api/src/env.ts`）に足す
- ローカル開発用に `apps/web/.dev.vars.example` を置く（値は空）。`.dev.vars` は `.gitignore` に入れる
- 都市大のテナント ID・issuer はコードの定数（ADR 0012）。クライアント ID も秘密ではない（ブラウザの URL に出る）ので `wrangler.jsonc` に置いてよい
- 秘密の値（`ENTRA_CLIENT_SECRET`・`SESSION_SIGNING_KEY`・`USER_ID_HMAC_KEY`）は Git・PR・ログに出さない

運営の作業として、PR の本文に次の手順を書く（実装エージェントは値を作らない・扱わない）。

- **`USER_ID_HMAC_KEY` の控え**: Pages のシークレットは登録後に読み出せない。作った値をパスワード管理ツールなどに控えてから登録する。なくす・変えると全員のユーザー ID が変わり、保存した暗号文（ADR 0010）と対応が取れなくなる
- **`ENTRA_CLIENT_SECRET` の期限**: 最長 2 年で切れ、切れるとログインできなくなる。期限をカレンダーに入れる。更新は「新しいシークレットを作る → Pages のシークレットを差し替える → 動作を確かめる → 古いシークレットを消す」の順
- `SESSION_SIGNING_KEY` は変えてよい（変えると全員がログアウトされるだけ）
- アプリの登録には、実機の確認で作った `risyu login test`（SPA・`localhost:5500`）を使わない。staging 用・production 用を「Web」で新しく登録する

### 2. ログインの流れ（`apps/api/src/auth/`）

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/auth/login` | state・nonce・PKCE の verifier を作り、一時 Cookie に入れて、都市大のテナントの authorize エンドポイントへリダイレクトする |
| GET | `/api/auth/callback` | 一時 Cookie を検証・削除 → コードを交換 → ID トークンを検証 → ユーザーを作る（初回）→ セッション Cookie を発行 → `/` へリダイレクト |
| GET | `/api/auth/session` | `{ enabled: boolean, authenticated: boolean }` を返す。`Cache-Control: no-store` |
| POST | `/api/auth/logout` | セッション Cookie を消して 204 |

- authorize のパラメータ: `response_type=code`、`response_mode=query`、`scope=openid profile email`、`code_challenge_method=S256`、`prompt=select_account`。リダイレクト URI は環境の origin + `/api/auth/callback`（リクエストのホストからではなく、設定から決める。Host ヘッダーを信用しない）
- 一時 Cookie: `__Host-risyu_auth`、`HttpOnly; Secure; SameSite=Lax; Path=/`、10 分。中身（state・nonce・verifier）は `SESSION_SIGNING_KEY` で署名する
- コードの交換: token エンドポイントに `client_secret` と `code_verifier` を付けて POST
- `AUTH_ENABLED` が `"true"` でなければ、`/api/auth/*`（`session` を除く）は 404

### 3. ID トークンの検証

次のすべてを満たさなければ拒否する。純粋な関数（鍵と時刻を引数で受け取る）にし、単体テストを書く。

- 署名: 都市大のテナントの JWKS（`https://login.microsoftonline.com/<テナント ID>/discovery/v2.0/keys`）。`kid` で鍵を選ぶ。JWKS は Cache API などで数時間キャッシュし、`kid` が見つからなければ一度だけ取り直す。`alg` は `RS256` のみ
- `iss` と `tid` が ADR 0012 の固定値と一致する
- `aud` が `ENTRA_CLIENT_ID`
- `exp`・`nbf`（ずれは 5 分まで許す）
- `nonce` が一時 Cookie の値と一致する
- `oid` がある

JWT・JWKS の処理は Hono の JWT ユーティリティか `jose` を使う。依存を足した場合は PR に書く。

### 4. ユーザー ID・`users` テーブル

- ユーザー ID: `HMAC-SHA256(USER_ID_HMAC_KEY, "entra:" + tid + ":" + oid)` を base64url にしたもの（ADR 0004 の「`oid` のハッシュ」）。純粋な関数にし、単体テストを書く
- マイグレーション `apps/api/migrations/0007_create_users.sql`: `users (id TEXT PRIMARY KEY, created_at TEXT NOT NULL)`（ADR 0008）。`0001`〜`0006` は書き換えない
- 初回ログインで `INSERT OR IGNORE`。名前・メールアドレス・学籍番号は保存しない（ADR 0004・0012）

### 5. 入学年度・学科の受け渡し（ADR 0015）

- `packages/shared` に純粋な関数を2つ置き、単体テストを書く
  - `preferred_username`・`email` から学籍番号7桁を取り出す（ADR 0012 の正規表現と順番）。テスト: 正しい形、大文字、別ドメイン、`@g.tcu.ac.jp`、6桁・8桁、`preferred_username` がなく `email` だけある場合
  - 学籍番号を入学年度（西暦4桁）と学科に分解する（ADR 0013 の対応表）。テスト: 対応表の5学科、表にない学科コード（`department: null`）、7桁でない・数字以外
- callback で上の2つを呼び、入学年度と学科を一時 Cookie `__Host-risyu_handoff`（`HttpOnly; Secure; SameSite=Lax; Path=/`、2 分、`SESSION_SIGNING_KEY` で署名）に入れる。学籍番号が取り出せなければ作らない
- `POST /api/auth/handoff`: 一時 Cookie を検証して `{ entryYear, department }` を返し、Cookie を消す。Cookie がなければ 204。`Cache-Control: no-store`。`Origin` の確認は 6 と同じ
- ブラウザ: ログイン後に `/api/auth/session` が `authenticated: true` なら一度 `POST /api/auth/handoff` を呼び、ADR 0015 の形で localStorage に保存する（`manual` の入学年度は上書きしない、学科は保存済みが空のときだけ入れる）
- 保存の形（`risyu:preferences:entry-year`）の zod スキーマを `packages/shared` に置く
- ログアウトで `source: "login"` の入学年度を消す
- 学籍番号・入学年度・学科は、セッション・D1・ログ・URL に入れない

### 6. セッション

- Cookie: `__Host-risyu_session`、`HttpOnly; Secure; SameSite=Lax; Path=/`、7 日（ADR 0004）。中身は HS256 の JWT（`sub` = ユーザー ID、`iat`、`exp`）。サーバーにセッションを持たない
- Hono のミドルウェア `requireSession` を作る（後のタスクの vault API で使う）。検証できなければ 401。`c.get("userId")` でユーザー ID を取れるようにする
- `POST /api/auth/logout` など状態を変える POST は、`Origin` ヘッダーが自分の origin でなければ 403

### 7. エラーの扱い

- callback で失敗したら `/?login_error=<コード>` へリダイレクトする。コードは次だけ（個人を推測できる情報を入れない）

| コード | 条件 |
|---|---|
| `cancelled` | `error=access_denied`（ユーザーが同意を拒否・キャンセル） |
| `consent_required` | `AADSTS65001`・`AADSTS90094` など、管理者の承認が必要 |
| `expired` | 一時 Cookie がない・期限切れ・state が合わない |
| `failed` | それ以外（トークンの交換・検証の失敗を含む） |

- ログには、上のコードと Entra のエラーコード（`AADSTSxxxx`）だけを出す。コード・トークン・`oid`・`preferred_username`・`email`・Cookie の値は出さない（ADR 0008）

### 8. 画面

- ヘッダーの右端に、`/api/auth/session` の結果に応じて表示する
  - `enabled: false`: 何も出さない
  - 未ログイン: 「ログイン」ボタン（`/api/auth/login` へ遷移）。押す前に「都市大の Microsoft アカウントでログインします」と分かるようにする
  - ログイン中: 「ログイン中」の表示と「ログアウト」
- `login_error` があれば、内容に合った日本語のメッセージを一度だけ出し、URL から消す。`consent_required` には「大学の設定でログインできない状態です」と出す
- ログインしても、時間割はこれまでどおり localStorage に保存する（同期は後のタスク）。ログイン中の表示の近くに「時間割はまだこの端末にだけ保存されます」と出す
- スマートフォン幅（375px）で崩れない

### 9. 公開の切り替え

- production の `AUTH_ENABLED` は `"false"` のままにする。`true` にするのは、大学への確認と暗号化・同期のタスクが終わってから（別の PR）
- PR のプレビュー（URL が毎回変わる）はリダイレクト URI を登録できないので、ログインの確認は staging とローカルで行う。プレビューでは「ログイン」を押すと Entra のエラーになる。`AUTH_ENABLED` をプレビューだけ切れない場合は、そのことを PR に書く

## 受け入れ条件

- [ ] `pnpm check` が通る
- [ ] ID トークンの検証の単体テスト: 正しいトークンは通り、署名違い・`iss` 違い・`tid` 違い・`aud` 違い・期限切れ・`nonce` 違い・`oid` なし・`alg` が `RS256` 以外は拒否される（テスト用の鍵と JWKS をテスト内で作る）
- [ ] callback の単体テスト（token エンドポイントと JWKS は差し替え）: 成功で `users` に1行でき、セッション Cookie が `HttpOnly; Secure; SameSite=Lax` で付く。2回目のログインで行が増えない
- [ ] state 違い・一時 Cookie なしで `/?login_error=expired` にリダイレクトされる
- [ ] `requireSession` が、Cookie なし・改ざん・期限切れで 401 を返す
- [ ] `AUTH_ENABLED=false` で `/api/auth/login` が 404、`/api/auth/session` が `{ enabled: false, authenticated: false }`
- [ ] 学籍番号の取り出しと分解の単体テストが通る
- [ ] `POST /api/auth/handoff` の単体テスト: 一時 Cookie があれば入学年度・学科を返して Cookie を消す。2回目は 204。署名違いは 204
- [ ] ログイン後、localStorage の `risyu:preferences:entry-year` に `source: "login"` の入学年度が入る。`manual` の値は上書きされない。ログアウトで消える
- [ ] ログに、トークン・コード・`oid`・メールアドレス・学籍番号・入学年度・学科が出ない（ログを出す箇所をテストで確認するか、PR で該当箇所を示す）
- [ ] staging かローカル（`pnpm dev:functions`）で、本物の都市大アカウントでログイン → 再読み込みしてもログイン中 → ログアウトできる（PR に手順と結果を書く。学籍番号などは伏せる）

## 範囲外

- 入学年度での授業一覧の絞り込みと、入学年度を選ぶ画面（ADR 0014・0015。別のタスク）
- 卒業要件の学部・学科・入学年度の設定（C1・ADR 0006）
- 暗号鍵の設定（D5・D6）、vault API と同期（D2・D3）、アカウント削除（D4）
- 代わりのマジックリンク（ADR 0012 で実装しないと決めた）
- production でのログインの公開
- 利用規約・プライバシーポリシー
