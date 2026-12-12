# 0009. 授業マスタデータを D1 に保存する

- ステータス: 採用（0002・0003・0005・0007 のうち、授業データの保存先・取り込み・配信に関する部分を置き換え）。未確定のうち、受講対象の構造化は 0014、学部コード対応表との統合は 0013 で置き換え

## 決定事項

- 授業データの正は D1 に置く。授業レビュー（E3）など、後から授業にひも付くテーブルを外部キーで結べるようにするため
- インポートファイルの受け口は R2。インポート形式・PR での検証・差分コメント（0007）は変えない
- 授業データは公開情報なので平文で保存する（0008 の暗号化の対象はユーザーデータだけ）
- ユーザー関連のテーブル（`users`・`key_envelopes`・`shares`・`vault_heads`。0008・0010）と同じ D1 データベースに置き、テーブル名で区別する（授業データは `terms` `subjects` `courses*` `departments` `course_imports`）
- 配信用の形式、ブラウザへの保存、オフラインでの利用（0003）は変えない

## 取り込み（`course-data-publish.yml`）

1. `data/import/courses/<term>.json` を R2 の `imports/courses/<term>/<sha256>.json` に置く（受け口。過去の取り込みファイルも残す）
2. R2 に置いたファイルから SQL を生成し、`wrangler d1 execute --remote --file` で D1 に反映する（staging → 承認 → production）
3. `course_imports` に学期・R2 のキー・ハッシュ・取り込み日時を記録する

- 学期ごとの全件スナップショットとして反映する。`(term_id, code)` で upsert し、`courses.id` を変えない
- スナップショットにない授業は削除せず、`removed_at` を入れる（関連データの参照を壊さない）
- 子テーブル（コマ・担当者・対象）は、授業ごとにいったん削除してから入れ直す
- テーブル定義の変更は通常のマイグレーション（`apps/api/migrations`。0005）で行う

## 配信

- `/api/courses/:term` は、D1 から学期の授業をまとめて取り出し、配信用の形式に組み立てて返す
- ETag には、その学期の最新の `course_imports` の `id` と `sha256` を使う（同じ元資料から複数回取り込むことがあるため）。キャッシュのキーにも含め、Cache API でキャッシュする。授業テーブルを読むのはキャッシュが無いときだけにする

## テーブル

| テーブル | 1行の単位 | 主な列 |
|---|---|---|
| `terms` | 学期 | `id`（`2026-fall`）, `year`, `semester` |
| `departments` | 学科 | `code`, `faculty`, `campus`, `name`, `short_name`（時間割表の略称。例: 環創） |
| `subjects` | 科目（学期をまたいで同じもの） | `id`, `name`, `credits`（NULL 可）, `category`（NULL 可） |
| `courses` | 開講授業（講義コード） | `id`, `term_id`, `code`, `subject_id`, `campus`, `name`, `is_retake`, `class_label`, `note`, `removed_at`。`UNIQUE(term_id, code)` |
| `course_slots` | 授業 × Q × 曜限 | `course_id`, `quarter`, `day`, `period`, `room`。後期の「月1」は Q3・Q4 の2行にする |
| `course_instructors` | 授業 × 担当者 | `course_id`, `position`, `name` |
| `course_targets` | 授業 × 学科 × 学年 | `course_id`, `department_code`, `year`, `eligibility_note`（受講対象/再履修者科目名の原文）。時間割表の「学科」「年」の組み合わせ。共通授業でも受講対象は学科ごとに違う（例: 環創 `対象[25-15]`、環経 `対象[25-16]`） |
| `course_imports` | 取り込み1回 | `id`, `term_id`, `source`（`r2` / `migration`）, `r2_key`（R2 から取り込んだときだけ）, `sha256`, `imported_at` |

- 時間割表の1行は1コマなので、講義コードで1つの `courses` にまとめる。教室はコマごとに違うことがあるため `course_slots` に持たせる
- `campus` は `yokohama` / `setagaya`
- キャンパス・学部・学科の値は `packages/shared` の enum（`campusSchema`・`facultySchema`・`departmentSchema`）を正とする。インポート形式の `targetDepartments` もこの enum で検証する
- `departments` の行は enum からマイグレーションで作る。学科を追加するときは、enum とマイグレーションを同じ PR で変える
- 学科を廃止・改組しても、在籍している学生がいる間は enum の値を消さない
- 時間割表の略称（例: 環創）は `departments.short_name` に持つ。横浜キャンパスは 環創・環経・社メ・情シ・デ科
- 最初のデータ（2026年度後期・横浜キャンパスの5学科、後集中を除く）はマイグレーション `0002`〜`0006` で入れた（学科ごとに1ファイル。共通授業は最初に出た学科で作り、後の学科では対象を追加する）。通年の授業は Q3・Q4 として入れた。以降の授業データはインポート（0007）で入れる
- 学期をまたいで残したい情報（レビューなど）は `subjects` に、学期ごとの情報は `courses` にひも付ける

## 未確定

- 科目（`subjects`）を同じものと判定する方法。時間割表には科目 ID がない（講義コードの一部が科目を表しているのか、正規化した科目名で照合するのか）
- 講義コードが、年度をまたいでも同じ授業で同じ値になるか
- 受講対象（例: `対象[19-15]/18-15:…`）の構造化。0006 の学籍番号（入学年度2桁 + 学部コード2桁）と同じ体系であれば、入学年度と学部コードで絞り込める
- `departments` を 0006 の学部コード対応表と統合するか（対応表はログイン限定で配信している）
- 世田谷キャンパスの各学科の時間割表での略称
- 集中講義（曜限のない授業）の Q の持ち方（今は `course_slots` にしか Q がない）
