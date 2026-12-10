# TRANSFORMATION_NOTES — Master/FrmHaigo(配合情報)

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/frm-haigo.md`。反映の計算は移行済みの `Master/HaigoHanei` を使う。

## 対応表

| legacy | target |
|---|---|
| `InputCheck` / `CheckYosekiWarimashi` / `CheckSaikotsuzaiRitsu` / `CheckShinkiJufuku`(FrmHaigo.cs:315-341) | `src/main/validate.ts` |
| `CheckMeisai` / `GetGyoError` / `GetMeisai` / `KeisanHanei` / `HaneiTekiyo` / 確認文言(cs:518-679、Db:17-33) | `meisai.ts` |
| `GetTorokuMeisaiRiyu` / `GetHaneiMachigaiRiyu` / `GetTorokuFukaRiyu`(cs:414-419、Db:78-97,176-193) | `torokuCheck.ts` |
| `GetIchiran` / `SaveHaigo` / `SaveTanni` / `GetSakujoFukaRiyu` / `DeleteHaigo`(Db) | `repository.ts` |
| 登録・削除ボタンの確認前までの流れ(cs:153-219) | `service.ts` |
| 画面(Designer.cs) | `app/haigo/HaigoScreen.tsx` |
| API | `app/api/haigo/{route,meisai,hanei,kakunin,sakujo-check}` → `src/server/handlers/haigo.ts` |

## 差異と固定した挙動
- `saveHaigo` は登録ボタンと同じ順(入力 → 重複 → 行 → 反映整合)で再検査する(レガシーの `SaveHaigo` に再検査はない。API 用)。トランザクション内の重複例外は到達不能。
- 小数の保存形: decimal.js は桁を持たないので文字の小数桁で `toFixed`。`"050.5"`→`"50.5"`、`"55.0"`→`"55.0"`(`decimal.Parse` 後の `ToString` に合わせる。DbAccess の既知差異 D2 と同じ扱い)。
- 整数 3 項目(呼び強度・スランプ・最大寸法)の空欄は NULL、文字列項目の空欄は `""`(ソース準拠)。
- 「反映」で確認が出たとき、サーバーは結果を返し、画面が「いいえ」なら捨てる。`hyoji`(表示時の文字列)は反映しても更新しない(レガシーの `_hyojiMeisai` と同じ)。
- 容積割増の初期値 `1.015` は画面側の定数(`app/haigo/HaigoScreen.tsx`)。
- フォーカス: 行・反映エラーは一覧の最初のセルへ(レガシーは該当セル。行番号を API が返さないため差異)。
- 未確認のままテストにしていない点: 一覧の容積割増に 4 桁以上の小数がある場合の丸め、配合表単位量セルの不正文字列、未使用コード(`HaneiMeisai` と引数なしの `GetHaneiKakuninMsg`)。
- 一覧の並びは TEXT 昇順(照合指定なし)のまま。

## 承認済みテストの修正(1 回)
実装時に 10 件が落ち、テスト側の矛盾と判断。ユーザー承認のうえ、拒否側のケースに `hyoji` を「変更済み(空)」と明示、空配列は `toMatchObject`、型エラー 1 件を修正(期待する挙動は不変)。

## 検証
- 配合サービス 393 件 pass、API ハンドラー 6 件。型検査クリーン、`next build` 成功。
- Canary(実装担当が実施): 確認の先頭 3 件→4 件で +2 failed / RULE-043 の再検査省略分岐を削除で +6 / 削除ガードの順序入替で +9 / SaveTanni で使用外ビンの行を消さない +1 / 容積割増「0 より大きい」→「0 以上」で +7。すべて復元。
- 実サーバー(一時 DB、ポート 3111、停止済み)に curl: 一覧 → 空明細 → 確認 → 登録 → 削除ガード確認 → 削除。
- **未確認**: 画面の見た目と操作(セル編集・フォーカス移動・ダイアログ)。RULE-043 カードに省略分岐の記載がない件。

## architecture-critic(Phase 3 ①GamenUtil ②FrmKeiyaku ③FrmBin ④FrmHaigo と Web 層をまとめて 1 回)

| # | 指摘 | 対応 |
|---|---|---|
| H1 | 配合の明細行の binNo/区分/桁をクライアントの値のまま信用(孤児行を保存できる) | **適用**: `src/server/handlers/haigo.ts` `reconcileRows` で DB の使用中ビンと突き合わせ、不一致は 400、記号・材料名・区分・桁は DB の値で上書き。テスト追加 |
| H2 | 削除のガード判定と DELETE が別トランザクション(TOCTOU) | **適用**: 契約・ビン・配合の `sakujo*` ハンドラーで `runInImmediateTransaction` に 1 本化(判定+削除)。保存側は既存の再検査+トランザクション内の存在確認で据え置き |
| M1 | 500 の本文に例外詳細(テーブル名など)が出る | 未対応(記録)。レガシーの `ShowException`(`詳細: …`)に合わせた仕様で、ローカル利用が前提。LAN に出す場合は伏せる |
| M2 | 認証・Origin 検査・Content-Type 検査なし(CSRF) | 未対応(記録)。ローカル専用前提を README に明記する |
| M3/M4/L2 | ルート・ハンドラー・3 画面の同形コード、相対パスの domain 定数 import、パーサーの不統一 | 未対応(記録)。画面 7 本が出揃ってから共通化を判断する |
| M5 | `getKyoyoShosuKeta` の差異の承認記録 | GamenUtil の notes に差異として記録済み |
| M6 | HTTP レベル(route)のテスト、500 本文のテストの穴 | 未対応(記録)。実サーバーへの curl で代替 |
| L1 | `FrmKeiyaku/src/main/always`(カナリアの redirect 事故の迷子ファイル) | **削除**(未追跡) |
| L3-L6 | コメントの誤り、WAL/busy_timeout 確認、未使用定数、リポジトリの同形 | 記録のみ |
