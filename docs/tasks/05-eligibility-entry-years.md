# 05. 受講対象の構造化と入学年度での絞り込み

## 目的

時間割表の受講対象（`対象[A-B]` など）を入学年度の範囲として D1 に持ち、配信する（ADR 0014）。
ログインした学生には、入学年度の範囲に入らない授業を一覧に出さないようにする（ADR 0015）。「何の授業が取れるかわからない」を減らす。

## 参照

- **ADR 0014**（受講対象の意味・テーブル・配信・一覧での使い方）、**0015**（入学年度の保存の形）
- ADR 0009（授業マスタ・取り込み・子テーブルの入れ直し・配信のキャッシュ）、0005（マイグレーションは後方互換・既存を書き換えない）、0011（学科の保存）
- `packages/shared/src/course-catalog.ts`（配信の形式）、`department.ts`（学科と学部の対応）
- `apps/api/src/courses/`（`repository.ts`・`assemble.ts`・`routes.ts`）、`apps/api/src/db/schema.ts`
- `apps/web/src/features/courses/`（`storage.ts`・`filter.ts`・`course-detail-dialog.tsx`）、`apps/web/src/features/timetable/components/slot-courses-dialog.tsx`

## 前提

- タスク 01〜04 がマージ済み（タスク 04 で `risyu:preferences:entry-year` と、その zod スキーマができている）
- 受講対象の原文は `course_targets.eligibility_note` に入っている（2026年度後期・横浜キャンパスの5学科。マイグレーション `0002`〜`0006`）
- 元資料の書き方は ADR 0014 の表のとおり。原文の例は `apps/api/migrations/0002`〜`0006` の `eligibility_note` を参照する

## やること

### 1. 受講対象を読む関数（`packages/shared`）

- `parseEligibility(note: string | null)` を作る。戻り値は次の形

```ts
type ParsedEligibility = {
  /** 学部の指定がなければ faculties は null */
  ranges: { from: number; to: number; faculties: Faculty[] | null }[];
  aliases: { from: number; to: number; subjectName: string }[];
  /** 読めなかった部分（原文のまま）。全部読めたら null */
  unparsed: string | null;
};
```

- 年度は 2 桁を `2000 + 2桁` にする。`from ≤ to` になるように並べる（原文は新しい年度が先: `対象[25-20]` → `{ from: 2020, to: 2025 }`）
- 学部名（`理工学部`・`建築都市デザイン学部`・`情報工学部`・`都市生活学部`・`人間科学部`・`環境学部`・`メディア情報学部`・`デザイン・データ科学部`）を `facultySchema` の値に対応付ける。対応しない学部名（`工学部`・`知識工学部` など）は `unparsed` に入れ、その学部は `faculties` に入れない
- 原文は PDF の折り返しで改行が入っていることがある。空白・改行を取り除いてから読む
- 学科への展開: `expandToDepartment(parsed, department)` で、その学科に当てはまる範囲（`faculties` が null か、学科の学部を含むもの）と読み替えだけを返す。学科の学部は `department.ts` の対応を使う
- 単体テスト（少なくとも次の原文）

| 原文 | 期待 |
|---|---|
| `対象[26-26]` | 2026〜2026 |
| `対象[25-20]` | 2020〜2025 |
| `対象[19-16]/18-16:文学で学ぶ英語` | 範囲 2016〜2019、読み替え 2016〜2018「文学で学ぶ英語」 |
| `対象[26-16]/19-16:法と市民（憲法を含む）` | 範囲 2016〜2026、読み替え 2016〜2019「法と市民（憲法を含む）」 |
| `対象[25-15]/24-23:グローバル化と環境　22以前：食糧問題と環境` | 範囲 2015〜2025、読み替え 2023〜2024「グローバル化と環境」、`unparsed` に `22以前：食糧問題と環境` |
| `対象[26-25:理工学部+人間科学部+環境学部,26-15:情報工学部]` | 2025〜2026（3学部）と 2015〜2026（情報工学部）。環境創生学科に展開すると 2025〜2026 だけ |
| `対象[26-15:理工学部+…+工学部+知識工学部]` | 対応する学部だけ。`工学部`・`知識工学部` は `unparsed` |
| `null`・空文字・`対象外` など | 範囲なし（対象不明） |

### 2. テーブル（マイグレーション）

- 次の空き番号でマイグレーションを足す（タスク 04 の `0007` の後）。テーブルは ADR 0014 のとおり

```sql
CREATE TABLE course_target_entry_years (
  course_id INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  department_code TEXT NOT NULL REFERENCES departments (code),
  entry_year_from INTEGER NOT NULL,
  entry_year_to INTEGER NOT NULL,
  CHECK (entry_year_from <= entry_year_to),
  PRIMARY KEY (course_id, department_code, entry_year_from, entry_year_to)
);
-- course_target_aliases も同様（subject_name TEXT NOT NULL を足し、主キーに含める）
```

- `apps/api/src/db/schema.ts` に drizzle の定義を足す
- 既存の 2026年度後期の分を入れるマイグレーションを、もう 1 本足す
  - 中身は、`course_targets` の `eligibility_note` を 1 の関数で読み、学科に展開した INSERT
  - **`course_id` は数値で書かない**。`(SELECT id FROM courses WHERE term_id = '2026-fall' AND code = '…')` で引く（staging と production で `id` が違う。`0002`〜`0006` と同じ書き方）
  - SQL はスクリプト（例: `apps/api/scripts/generate-eligibility-backfill.ts`）で生成し、スクリプトもコミットする。入力は `0002`〜`0006` を適用したローカルの D1（`wrangler d1 execute --local --json`）など、再現できるものにする。手で書かない
  - 読めなかった原文は、PR の本文に一覧で出す

### 3. 配信（`/api/courses/:term`）

- `catalogTargetSchema` に `entryYears`・`aliases` を足す（ADR 0014 の形。`from ≤ to`）
- `courseCatalogSchema` の `schemaVersion` を `2` にする
- `repository.ts` で新しいテーブルも同じ `batch` で読み、`assemble.ts` で学科ごとの `targets` に入れる
- **ETag と Cache API のキーに `schemaVersion` を含める**。授業データの版（`course_imports`）が同じでも形式が変わるので、古い形式のキャッシュや 304 を返さないようにする
- 単体テスト: 組み立て（範囲あり・読み替えあり・対象不明）、ETag が `schemaVersion` で変わること

### 4. ブラウザの保存

- `apps/web/src/features/courses/storage.ts` の保存キーを `risyu:courses:v2` にする。`risyu:courses:v1:*` は読み込み時に消す（ADR 0014 の「v1 は捨てて取り直す」）

### 5. 入学年度での絞り込み（一覧）

- 入学年度は `risyu:preferences:entry-year` から読む（タスク 04・ADR 0015）。無い・読めないとき（ゲストを含む）は、この絞り込みをしない
- 判定は純粋な関数にし、単体テストを書く
  - 学科を選んでいるときは、選んでいる学科の `targets` だけで判定する。選んでいないときは、すべての `targets` で判定する
  - 判定に使う `targets` のどれかで、`entryYears` に入学年度が入っていれば出す
  - 判定に使う `targets` のどれかで `entryYears` が空（対象不明）なら出す
  - それ以外は出さない
- 使う場所: 授業を探す（`/`）の一覧、時間割の「この時間の授業」
- 時間割に入れている授業は、範囲外でも時間割から消さない。「この時間の授業」でも、入れている授業は一覧に残す
- 一覧の件数の近くに「20xx年度入学の対象外の授業 N 件を表示していません」と出す（N が 0 なら出さない）
- 入学年度は URL のクエリに入れない（ADR 0015）。絞り込みの状態を URL に持たせる既存の仕組み（`filter.ts`）とは別に扱う

### 6. 授業の詳細

- `aliases` があれば、学科ごとに「20xx〜20xx年度入学は『科目名』として扱う」と出す
- 入学年度が分かっていて、その年度に当てはまる読み替えがあれば強調する

## 受け入れ条件

- [ ] `pnpm check` が通る
- [ ] `parseEligibility`・`expandToDepartment` の単体テスト（上の表）が通る
- [ ] マイグレーションをローカルの D1 に `0001` から順に適用でき、`course_target_entry_years` の行が `course_targets` の行数とほぼ同じ数だけできる（読めなかったものは PR に一覧）
- [ ] `/api/courses/2026-fall` の授業の `targets` に `entryYears`・`aliases` が入り、`schemaVersion` が 2
- [ ] 例: `ybz051101`（再・Academic English(2)）の環境経営システム学科の `entryYears` が 2016〜2019、読み替えが 2016〜2018「アカデミック・イングリッシュ・セミナー」
- [ ] localStorage に入学年度 2026 を入れると、2年生以上向けの授業（例: `yba051101` Academic English(2a)、`対象[25-20]`）が授業を探すの一覧から消え、「対象外 N 件」が出る。入学年度を消すと戻る
- [ ] 入学年度 2026 で、時間割に入れていた範囲外の授業が時間割から消えない
- [ ] ゲスト（入学年度なし）では一覧が変わらない
- [ ] v1 の授業データが localStorage に残っていても、v2 を取り直して表示できる
- [ ] スマートフォン幅（375px）で崩れない

## 範囲外

- インポート形式（ADR 0007）への受講対象の追加と、取り込みのワークフロー（`course-data-check.yml`・`course-data-publish.yml`）。作るときに 1 の関数で同じテーブルを作ることを、そのタスクに書く
- 範囲外の授業も出す切り替え（「対象外も表示」。ADR 0014 の未確定）
- 編入・転学科の学生への対応（ADR 0015。後日別に検討）
- 備考の「学籍番号下一桁…が受講可」による割り当て
- 卒業要件での読み替えの利用（C1〜C4）
