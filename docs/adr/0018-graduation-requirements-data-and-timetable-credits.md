# 0018. 卒業要件データの形と、時間割の単位数の表示

- ステータス: 提案中・一部置き換え（0019。判定できない授業・自由選択の表示）（0010 の「`profile` の中身の形は卒業要件の機能に取りかかるときに決める」、0015 の未確定「`profile` vault との関係」を置き換え）

調べた元資料: [卒業要件の調査](../research/graduation-requirements.md)（横浜キャンパス5学科、2022〜2026年度入学）

## 決定事項: 時間割の単位数の表示（ログイン限定）

- 時間割の画面に、表示中の半期（1Q・2Q / 3Q・4Q）に入れた授業の**単位数の合計**と、**科目区分ごとの単位数**を表示する
- ログインユーザーだけの機能にする（0006）。ゲストの時間割には表示せず、「ログインすると単位数を表示できる」という一行とログインへの導線だけを出す
- 計算はブラウザで行う（`packages/shared` の純粋な関数）。結果をサーバーに送らない・保存しない
- 授業の単位数と区分は、**本人の学科・入学年度の卒業要件データ**から引く。時間割表から作った授業マスタ（0009）の `subjects.credits`・`category` は空のことが多く、区分は学科・入学年度で変わるため（例: 統計学基礎は環境創生学科では専門基礎の必修、デザイン・データ科学科では専門基礎の選択必修）

表示する内容:

| 項目 | 内容 |
|---|---|
| 合計 | 半期に入れた授業の単位数の合計。2Q にまたがる授業は1回だけ数える（同じ学期・講義コードをまとめる） |
| 区分ごと | 区分（例: 外国語科目・専門基礎科目）ごとの単位数。下位の区分（学科基盤科目・学科専門科目）も分けて出す。卒業要件の最低単位を参考として並べる（例: 専門基礎 6 単位 / 卒業要件 34 単位） |
| 必修・選択必修 | 時間割に入っている必修（○）・選択必修（△）の授業に印を付ける |
| 判定できない授業 | 本人の卒業要件データに見つからない授業は、区分の合計に入れず別に並べる。単位数が分かれば表示する |

- 授業と卒業要件データの科目は、**科目名**で照合する。照合の前に正規化する（NFKC、空白の除去、括弧の統一。例: `ＬＡＮ環境演習` と `LAN環境演習`）
- 受講対象に「入学年度によって別の科目名として扱う」指定（0014 の `aliases`）があり、本人の入学年度が当てはまるときは、その科目名で照合する
- 取得済み単位（C2）ができたら、区分ごとに「取得済み＋時間割 / 卒業要件」の形にする。それまでは時間割の分だけを出す
- 自由選択（区分の超過分）・算入の上限・数理・データサイエンスの判定は、取得済み単位と合わせないと意味がないので、卒業要件の判定（C3）で行う。この表示では行わない

## 決定事項: 学科・入学年度（`profile` vault）

どの卒業要件データを使うかは、`profile` vault（0010）の学科・入学年度で決める。

```json
{ "schemaVersion": 1, "department": "social-media", "entryYear": 2026 }
```

- スキーマは `packages/shared` の zod を正とする。`department` は `departmentSchema` の値
- ログインしたときに `profile` vault がまだなければ、ログイン時に受け取った入学年度・学科（0015）で作る。学科が `null` のときは、単位数の欄で学科を選ばせる
- 設定画面で学科・入学年度を直せる（編入・転学科・留年など。0006）。授業一覧の絞り込みに使う入学年度（0015、localStorage）とは別の値で、互いに書き換えない
- 取得済み単位（C2）は、取りかかるときに `profile` に足す

### vault ができるまでの置き場所

暗号化（0008）と vault（0010）はまだ無い。それまでは同じ形を localStorage に置く。

- キー: `risyu:profile`。中身は上の形と同じ（スキーマも同じものを使う）
- ログイン時の受け渡し（0015 の `POST /api/auth/handoff`）で入学年度・学科を受け取ったとき、`risyu:profile` が無ければ作る。あれば上書きしない（ユーザーが直した値を残す）
- 学科が `null` のときは、単位数の欄で学科を選ばせて保存する
- ログアウトで消す（0015 の入学年度と同じ。共用の端末に残さない）
- サーバーに送らない
- vault ができたら、`risyu:profile` の値で `profile` vault を作り、localStorage からは消す（そのときのタスクで行う）

## 決定事項: 卒業要件データの形

インポート形式は `data/import/requirements/<dept>/<year>.json`（0007）。`<dept>` は `departmentSchema` の値、`<year>` は入学年度。スキーマは `packages/shared` の zod を正とする。

```json
{
  "schemaVersion": 1,
  "department": "social-media",
  "entryYear": 2026,
  "source": {
    "title": "2026年度 学修要覧 メディア情報学部",
    "url": "https://www.asc.tcu.ac.jp/wp-content/uploads/2026/04/36f4e4062d15fd6e4875f8e78bec3bd6.pdf",
    "sha256": "…"
  },
  "totalCredits": 124,
  "freeElectiveCredits": 12,
  "categories": [
    { "id": "foreign-language", "name": "外国語科目", "parent": "基礎科目", "minCredits": 8, "requiredCredits": 4 },
    { "id": "physical-education", "name": "体育科目", "parent": "基礎科目", "minCredits": 1 },
    { "id": "liberal-arts", "name": "教養科目", "parent": "基礎科目", "minCredits": 10 },
    { "id": "specialized-basic", "name": "専門基礎科目", "minCredits": 33, "requiredCredits": 15 },
    {
      "id": "specialized", "name": "専門科目", "minCredits": 60, "requiredCredits": 10,
      "subcategories": [
        { "id": "department-foundation", "name": "学科基盤科目" },
        { "id": "department-specialized", "name": "学科専門科目" }
      ]
    }
  ],
  "electiveGroups": [
    { "id": "pe", "name": "体育科目 選択必修", "category": "physical-education", "minCredits": 1 },
    { "id": "sm-1", "name": "△1", "category": "specialized", "minCredits": 4 },
    { "id": "sm-2", "name": "△2", "category": "specialized", "minCredits": 4 }
  ],
  "courses": [
    { "name": "Communication Skills(1)", "numbering": "FL-111", "credits": 1, "category": "foreign-language", "type": "required", "grade": 1 },
    { "name": "基礎体育(1a)", "numbering": "PE-111", "credits": 0.5, "category": "physical-education", "type": "elective-required", "group": "pe", "grade": 1 },
    { "name": "統計学基礎", "numbering": "SM-121", "credits": 2, "category": "specialized-basic", "type": "required", "tags": ["MS"], "grade": 1 },
    { "name": "応用統計", "numbering": "SM-123", "credits": 2, "category": "specialized", "subcategory": "department-foundation", "type": "elective-required", "group": "sm-1", "tags": ["MS"], "grade": 2 },
    { "name": "事例研究(1)", "numbering": "SM-310", "credits": 2, "category": "specialized", "subcategory": "department-specialized", "type": "required", "grade": 3 }
  ],
  "tagRules": [
    { "name": "数理・データサイエンスプログラム", "tags": ["MS", "DS"], "minCredits": 4, "including": [{ "tags": ["DS"], "minCredits": 1 }] }
  ],
  "caps": [
    { "names": ["特別講義"], "maxCredits": 4 },
    { "names": ["教養ゼミナール"], "maxCredits": 4 },
    { "names": ["教養特別講義"], "maxCredits": 6 }
  ],
  "milestones": [
    { "name": "3年次に進級", "minCredits": 66, "minMonthsEnrolled": 24, "requiredCourses": [] },
    { "name": "卒業研究に着手", "minCredits": 100, "minMonthsEnrolled": 36, "requiredCourses": ["事例研究(1)", "事例研究(2)"] }
  ]
}
```

| フィールド | 内容 |
|---|---|
| `categories` | 区分。`minCredits` は区分の最低単位。`parent` は表示のまとまり（基礎科目など）で、単位の条件は持たない。`subcategories` は単位の条件を持たない下位の区分（専門科目の 60 単位は学科基盤＋学科専門の合計） |
| `requiredCredits` | 教育課程表の「○必修科目 n 単位を含む」の値。`courses` の必修の合計と一致するかを CI で確かめるために持つ（判定には `courses` を使う） |
| `electiveGroups` | 選択必修（△）のまとまり。1つの区分に複数あってよい（社会メディア学科の △1・△2）。`minCredits` はそのまとまりから取る単位 |
| `courses` | 本人の入学年度の教育課程表に載っている科目すべて（選択科目も含む）。`type` は `required` / `elective-required` / `elective`。`elective-required` は `group` が必須 |
| `credits` | 単位数。0.5 単位があるので小数を許す |
| `tags` | `MS`（数理科学分野）・`DS`（データサイエンス分野） |
| `grade` | 配当年次。C3 の「今期必要な必修」に使う |
| `numbering` | 科目ナンバリング（例: `SM-121`）。照合には使わない（時間割表にないため）。元資料との突き合わせ用 |
| `countsToGraduation` | 卒業要件に算入されない科目だけ `false` を入れる（例: デザイン・データ科学部の「ひらめき・こと・もの・くらし・ひと」づくり基礎プログラムの科目） |
| `tagRules` | 区分とは別の、タグの単位の合計の条件 |
| `caps` | 卒業要件に算入できる単位の上限。`names` は科目名の前方一致（「教養特別講義(…)」のように副題が付くため） |
| `milestones` | 進級・着手の条件。卒業要件そのものではないので、判定（C3）では別に表示する |

- 基礎科目（外国語・体育・教養）のように学部の全学科で同じ科目も、学科ごとのファイルにそのまま入れる。ファイル1つで判定できるようにするため
- 入学年度で同じ内容になる年度（2023〜2026年度など）も、年度ごとにファイルを分ける。選択科目の一覧や上限が年度で変わるため
- 学修要覧の PDF はリポジトリに入れない。`source` に URL と sha256 を残す

## 取り込みと配信

- 授業データと同じく GitHub Actions で検証する（0007）。追加する整合性チェック:
  - `categories` の `minCredits` の合計 ＋ `freeElectiveCredits` ＝ `totalCredits`
  - 区分ごとに、`courses` の必修の単位の合計 ＝ `requiredCredits`
  - `courses` の `category`・`subcategory`・`group` が定義されている。`elective-required` に `group` がある
  - `electiveGroups` の科目の単位の合計 ≧ `minCredits`
  - 正規化した科目名がファイルの中で重複しない
- 授業マスタと違い D1 には入れない（授業レビューなどを関連付けないため）。マージ後に全学科・全年度を1つの配信用 JSON にまとめて R2 に置き、`/api/requirements` から返す（セッション必須。0006）
- `ETag` に配信用 JSON の sha256 を使う。ブラウザは HTTP キャッシュ（`Cache-Control: private`）だけで持ち、localStorage には保存しない

### 取り込みのワークフローができるまで

授業データの取り込み（0007・0009 の `course-data-publish.yml`）もまだ無い。それまでは次のようにする。

- 整合性チェックは `packages/shared` の関数にし、`data/import/requirements/**` を読む単体テストで行う（`pnpm check` で CI に乗る）
- 配信用の JSON はビルド時に API に組み込み、`/api/requirements` から返す。R2 は使わない
- 取り込みのワークフローを作るときに、R2 に置く形に移す。API の応答の形は変えない
- データは 1 学科・2026 年度入学から作る（リリース計画の「まず対象学科を1つに絞る」）。最初は社会メディア学科（選択必修のグループが2つあり、形を一通り試せるため）

## 未確定

- 時間割表の科目名と教育課程表の科目名がずれるもの（例: 時間割表の `Reading and Writing(2)` と教育課程表の `(2a)`・`(2b)`）。データを作りながら、正規化か別名の表で吸収する
- 同じ学部の他学科・他学部の授業の扱い（環境学部は他学科の専門基礎・専門を各 6 単位まで同じ区分に算入、他学部は自由選択）。今回は「判定できない授業」として出す
- 2021 年度以前の入学者のデータを作るか（調査メモの「残っていること」）
