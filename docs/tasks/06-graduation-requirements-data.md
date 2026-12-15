# 06. 卒業要件データ（社会メディア学科・2026年度入学）と API

## 目的

卒業要件データの形（ADR 0018）を `packages/shared` のスキーマにし、最初の1ファイル（社会メディア学科・2026年度入学）を作る。
ログインユーザーだけが `/api/requirements` で受け取れるようにする。タスク 07（時間割の単位数の表示）と、後の卒業要件の判定（C3）の土台にする。

## 参照

- **ADR 0018**（卒業要件データの形、取り込みのワークフローができるまでの扱い）、**0006**（ログイン限定、全学科・全年度をまとめて返す）
- ADR 0007（インポート形式の置き場所）
- `docs/research/graduation-requirements.md`（社会メディア学科の区分・必修・選択必修、出典の URL）
- `packages/shared/src/department.ts`（`departmentSchema`）、`course-import.ts`（インポート形式のスキーマの書き方）
- `apps/api/src/auth/session.ts`（`requireSession`）、`apps/api/src/courses/routes.ts`（ETag・キャッシュの書き方）

## 前提

- タスク 01〜05 がマージ済み（ログインとセッションがある）
- 暗号化・vault（ADR 0008・0010）と、授業データの取り込みのワークフローはまだ無い。このタスクでも作らない（ADR 0018 の「取り込みのワークフローができるまで」）

## やること

### 1. スキーマ（`packages/shared`）

- `requirementsSchema`（zod）を作る。フィールドは ADR 0018 の例と表のとおり
  - `credits` は 0.5 刻みの小数を許す
  - `type` は `required` / `elective-required` / `elective`
  - `tags` は `MS` / `DS`
  - `countsToGraduation` は省略時 `true`
- JSON Schema の自動生成が既存の仕組みにあれば、同じように生成する

### 2. 整合性チェック（`packages/shared`）

- `checkRequirements(data)` を純粋な関数で作る。問題の一覧（どのフィールドの何が合わないか）を返す
  - `categories` の `minCredits` の合計 ＋ `freeElectiveCredits` ＝ `totalCredits`
  - 区分ごとに、`courses` の必修（`required`）の単位の合計 ＝ `requiredCredits`（`requiredCredits` がある区分だけ）
  - `courses` の `category`・`subcategory`・`group` が定義されている。`elective-required` には `group` がある。`group` の区分と科目の区分が同じ
  - `electiveGroups` ごとに、科目の単位の合計 ≧ `minCredits`
  - 正規化した科目名がファイルの中で重複しない
- 科目名の正規化 `normalizeSubjectName(name)` もここに作る（NFKC、空白の除去、括弧の統一）。タスク 07 の照合でも使う
- 単体テスト: 正しいデータで問題なし、各チェックが外れたデータでそれぞれ問題が出る、正規化（`ＬＡＮ環境演習` → `LAN環境演習`、全角括弧・全角空白）

### 3. データ（`data/import/requirements/social-media/2026.json`）

- 出典: 2026年度 学修要覧 メディア情報学部（URL は調査メモ。sha256 は PDF をダウンロードして計算する）
- `courses` には、社会メディア学科の教育課程表（専門基礎科目・専門科目）と、メディア情報学部の基礎科目（外国語・体育・教養）の教育課程表に載っている**すべての科目**を入れる（選択科目も含む）
  - 区分（専門基礎・学科基盤・学科専門）は表の縦書きの見出しで決まる。PDF から機械的に取り出すと見出しと行が対応しないので、区分ごとの必修の合計（専門基礎 15、専門 10）・△1・△2 の科目で突き合わせる
  - 必修の記号は「○」と「〇」が混ざっている。どちらも必修
  - 「（他学科履修不可）」などの備考は入れない
  - 卒業要件に算入されない科目があれば `countsToGraduation: false`
- `tagRules`（数理・データサイエンス 4 単位、うち DS 1 単位）、`caps`（特別講義 4・教養ゼミナール 4・教養特別講義 6）、`milestones`（3年次に進級: 66 単位・24 か月、卒業研究に着手: 事例研究(1)(2) を含む 100 単位・36 か月）を入れる
- `data/import/requirements/**` の全ファイルをスキーマと `checkRequirements` で検証する単体テストを書く（`pnpm check` で CI に乗る）。ファイル名の学科・年度と中身の `department`・`entryYear` が一致することも確かめる

### 4. API（`GET /api/requirements`）

- `requireSession` を付ける。未ログインは 401
- `data/import/requirements/**` の全ファイルをビルド時に組み込み、`{ schemaVersion: 1, requirements: [...] }` の形でまとめて返す（全学科・全年度。ブラウザで絞り込む。ADR 0006）
- `ETag` は配信する JSON の sha256。`If-None-Match` が一致すれば 304
- `Cache-Control: private, no-cache`（共有キャッシュに置かない。毎回 ETag で確かめる）
- R2・D1 は使わない
- テスト: 未ログインで 401、ログインで 200 と ETag、`If-None-Match` で 304、応答がスキーマで読める

### 5. ブラウザの取得（`apps/web`）

- `features/requirements/` に、`/api/requirements` を取得してスキーマで読む関数と hook を作る。ログイン中だけ呼ぶ
- 取得したデータは React の状態（メモリ）だけに持つ。localStorage に保存しない
- 画面はこのタスクでは作らない（タスク 07）

## 受け入れ条件

- [ ] `pnpm check` が通る
- [ ] `checkRequirements`・`normalizeSubjectName` の単体テストが通る
- [ ] `data/import/requirements/social-media/2026.json` がスキーマと整合性チェックを通る。専門基礎の必修 15 単位、専門の必修 10 単位、△1 から 4 単位・△2 から 4 単位が入っている
- [ ] 教育課程表から入れた科目数を PR の本文に書く（区分ごとの件数）。元資料と突き合わせた方法も書く
- [ ] `/api/requirements` が未ログインで 401、ログインで全ファイル分を返す
- [ ] D1 のマイグレーション・R2 に変更がない

## 範囲外

- 他の学科・年度のデータ（後のタスク）
- R2 に置く取り込みのワークフロー（ADR 0007・0009 のワークフローを作るときに一緒に行う）
- 画面（タスク 07）、卒業要件の判定（C3）
