# Architecture Decision Records

実装に必要な決定事項だけを書く（選定理由・比較は書かない）。1ファイル = 1テーマ。

| No | タイトル | ステータス |
|---|---|---|
| [0001](0001-tech-stack.md) | 技術スタック | 採用 |
| [0002](0002-infrastructure.md) | インフラ構成 | 一部置き換え（0009・0013） |
| [0003](0003-data-storage.md) | データ保存 | 一部置き換え（0009・0010・0011・0013） |
| [0004](0004-authentication.md) | 認証 | 一部置き換え（0012・0015・0016） |
| [0005](0005-ci-cd.md) | CI/CD | 一部置き換え（0009） |
| [0006](0006-graduation-requirements-login-only.md) | 卒業要件（ログイン限定）と学籍番号からの学部割り当て | 一部置き換え（0013・0015） |
| [0007](0007-course-data-import.md) | 授業データのインポート | 一部置き換え（0009・0013） |
| [0008](0008-end-to-end-encryption.md) | ユーザーデータのエンドツーエンド暗号化 | 一部置き換え（0010） |
| [0009](0009-course-master-in-d1.md) | 授業マスタデータを D1 に保存する | 一部置き換え（0013・0014） |
| [0010](0010-user-data-in-r2-append-only.md) | ユーザーデータを R2 に追記のみで保存する | 一部置き換え（0017・0018） |
| [0011](0011-guest-department-preference.md) | ゲストが選んだ学科を絞り込みの既定としてブラウザに保存する | 採用 |
| [0012](0012-tcu-microsoft-login-confirmed.md) | 都市大 Microsoft ログインの確定（テナントと学籍番号の取り出し） | 一部置き換え（0015・0016） |
| [0013](0013-student-number-department-codes.md) | 学籍番号の学科コードと対応表 | 採用 |
| [0014](0014-course-eligibility-entry-years.md) | 受講対象を入学年度の範囲として読む | 採用 |
| [0015](0015-entry-year-in-browser.md) | 入学年度をブラウザに保存し、授業一覧の絞り込みに使う | 一部置き換え（0016・0018） |
| [0016](0016-account-name-in-browser.md) | アカウント名（g + 学籍番号）をブラウザに表示する | 採用 |
| [0017](0017-course-color-in-timetable.md) | 時間割の授業に背景色を設定できるようにする | 採用 |
| [0018](0018-graduation-requirements-data-and-timetable-credits.md) | 卒業要件データの形と、時間割の単位数の表示 | 提案中・一部置き換え（0019） |
| [0019](0019-unmatched-courses-as-free-elective.md) | 区分を判定できない授業・区分の超過分を自由選択に数える | 提案中・一部置き換え（0022） |
| [0020](0020-earned-credits-total-in-profile.md) | これまでに取った単位の合計を入力し、累計を表示する | 提案中 |
| [0022](0022-hide-free-elective-course-list.md) | 「自由選択に数えた授業」の一覧を出さない | 提案中 |

ステータス: 提案中 / 採用 / 置き換え（置き換えた ADR の番号を書く）

関連: [機能分解](../design/feature-breakdown.md)、[リリース計画](../design/release-plan.md)

## テンプレート

```markdown
# NNNN. タイトル

- ステータス: 提案中

## 決定事項
## 未確定
```
