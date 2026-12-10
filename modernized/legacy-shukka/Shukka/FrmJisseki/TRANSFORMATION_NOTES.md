# TRANSFORMATION_NOTES — Shukka/FrmJisseki(出荷実績)

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/frm-jisseki.md`。承認済みの特性テスト(`src/test/`、298 件)は変更していない。

## 対応表

| legacy | target |
|---|---|
| 定数 `KETA_*`・Designer の MaxLength・ラベル(FrmJisseki.cs:30-34、Designer:257,277,319) | `src/main/constants.ts`(DB を import しない) |
| `InputCheck` の車番・製造量・発時刻 / `CheckSeizoRyo`(cs:389-395,412-424) | `validate.ts` の `validateJissekiInput` |
| `CheckYotei`(cs:397-410) | `validate.ts` の `checkYotei` |
| `GetYoteiList` / `GetIchiran` / `GetSaishinShukkaBi` / `ShokiHyoji` の日付 / `GetNext*` / `IsSonzai` / `GetSakujoFukaRiyu` / `DeleteJisseki` / `SaveJisseki` の SQL(Db) | `repository.ts` |
| `btnToroku_Click` の確認前まで・保存 / `btnSakujo_Click` の確認前まで / `ChangeYotei`(cs:132-190,192-220,341-355) | `service.ts` |
| 画面(Designer) | `app/jisseki/JissekiScreen.tsx`(+ `page.tsx`) |
| API | `app/api/jisseki/{route(GET 一覧・POST 登録・DELETE 削除),kakunin,sakujo-check,yotei,yotei/preview}` → `src/server/handlers/jisseki.ts` |
| 納入書ボタン(cs:150-161) | 画面のボタンから `/nonyusho?denpyo=<出荷日>_<001-01-02>` へ遷移するだけ(帳票ページは Phase 5。未実装) |

## 差異と固定した挙動
- `saveJisseki` は登録ボタンと同じ順(予定 → 車番 → 製造量 → 発時刻)で再検査する(レガシーの `SaveJisseki` に再検査はない。API 用)。
- 登録は `runInImmediateTransaction`(BEGIN IMMEDIATE)。レガシーは `BeginTransaction()` の既定(分離指定なし)。番号を読んでから書くので、先に書き込みロックを取って同時登録を直列にする(読み取り後の昇格による SQLITE_BUSY を避ける)。番号はトランザクション内で読み直す(ソース準拠)。削除も同じ。
- 小数の保存形: Dec は桁を持たないので文字の小数桁で `toFixed`。`"01.50"`→`"1.50"`、`"3"`→`"3"`(FrmHaigo の convert.ts と同じ扱い。DbAccess の既知差異 D2)。
- `checkYotei` は予定コンボの項目数の代わりに `T_YOTEI` のその日の件数を数える。`changeYotei` は契約・配合をコンボの行の代わりに `T_YOTEI` から読む(コンボが新しいうちは同じ)。予定がなければ `changeYotei` は例外(レガシーはコンボの値を出す。到達はコンボが古いときだけ)。
- 予定番号が `数字-数字` の形でないときは、確認・登録・見込みとも例外(レガシーは `GetSentakuYotei()!` の null 参照例外)。
- 画面は契約・配合の名前を、`GET /api/jisseki` が返す契約・配合のコンボ一覧(Load の `BindCombo` 相当)から、コードで引いて出す。見つからなければ名前は空(`CodeComboRendo` の「見つからなければコード欄の文字だけ残す」と同じ)。
- 削除チェックは、クライアントが `no`(伝票キー)を送らない・読めない・DB にない場合を、レガシーの「新規状態 / `_sentakuKey == null` / `IsSonzai` が false」と同じ「削除する出荷実績を一覧から選んでください。」にまとめる(新規状態のとき画面はキーを送らない)。
- 削除ハンドラーは、判定(`checkSakujoJisseki`)と削除(`deleteJisseki` のガード再確認 + DELETE)を `runInImmediateTransaction` 1 本にした(Phase 3 批評 H2)。動荷重を足されて 2 回目のガードに当たると 500「削除できませんでした。」+ `詳細: {ガード文}`(レガシーと同じ)。
- クライアントの値は信用しない(H1): 登録で受けるのは「新規 = 出荷日 + 予定番号」か「更新 = 伝票のキー」と 3 入力だけ。契約・配合・伝票No・当日累計は受けず、サーバーが DB(予定)から決める。出荷日の形・キーの整数は 400。存在しない予定・伝票は例外 → 500。
- 画面の状態(`isShinki`・選んだキー・日付)はクライアントが持ち、サーバーには渡された値で処理させる(新規/更新の取り違えは、更新は「その伝票がなければ例外」、新規は「予定がなければ例外」で止まる)。
- 画面: 一覧の行クリックで更新状態(キーボードの行移動での選択は未対応)。出荷日の変更・新規・削除成功は入力を確認なしで消す(U-12)。確認ダイアログの既定は登録 = はい、削除 = いいえ。納入書は一覧で選んだ行(`_sentakuKey` と同じ行)が対象。出荷日は `<input type="date">`(DateTimePicker の代わり。MinDate/MaxDate なし)。IME は全欄 disabled。
- 開いたときは 1 回だけ読む(MessageBox の api は開閉のたびに作り直されるので、読み込み関数を effect の依存にすると、ダイアログを開くたびに入力が消える。`useRef` で固定)。

## 未確認(テストにしていない点)
- **同時実行**: 2 つの接続が同時に登録したときの番号の衝突・待ち(ソースは番号をトランザクション内で読み直す。SQLite のロック挙動はソースだけでは決められない)。ここでは IMMEDIATE で直列にしたが、並行テストはしていない。
- **RULE-001 のレビュー記録との食い違い**: `RULE_REVIEWS` は「排他されていない(複数人で登録する想定ではないので許容)」、カード本文は「登録時の採番は未読」だが、ソースは採番をトランザクション内で読み直している(Db:111-113)。テスト・実装はソースに従った。
- **当日累計は登録順**: 採番は登録順(`MAX+1`)で、サンプルの当日累計は発時刻順の連番。発時刻を後から直しても振り直さないので、一覧(発時刻順)と累計の並びは一致しなくなる(numbering.test に固定済みの挙動。業務上の意図は未確認)。
- `it.todo`: テストに `it.todo` は含まれていない(grep 済み)。未決の挙動はテストの README の「review questions」側に置かれている。
- `FrmNonyushoPreview`(RULE-102)・帳票ページ `/nonyusho` は Phase 5。リンク先は未実装でリンク切れ。
- 予定コンボの再読込のタイミング(開く・日付変更・登録後・削除後のみ)はレガシーどおり。他 PC での予定の増減は反映されない(spec 未確定 3)。

## 検証
- `npx vitest run modernized/legacy-shukka/Shukka/FrmJisseki src/server/handlers/jisseki`: 305 件 pass(サービス 298 + ハンドラー 7)。`npx tsc --noEmit`: FrmJisseki 関連のエラーなし(他画面の未実装ファイル起因のエラーは並行作業中のもの)。
- Canary(1 つずつ壊して確認し、すべて元に戻して 305 件 pass を再確認):

| # | 壊し方 | 結果 |
|---|---|---|
| 1 | 伝票No 採番の `MAX+1` を `+2` | 62 failed(numbering 36 / save 20 / sakujo 4 / handler 2) |
| 2 | 当日累計の採番を出荷日ごとから予定ごと(予定キーで絞る)に | 30 failed(numbering 23 / sakujo 4 / handler 2 / save 1) |
| 3 | 削除の 2 回目のガード(動荷重ありの拒否)を外す | 38 failed(sakujo) |
| 4 | 製造量の 0 チェックを外す | 11 failed(validate 8 / save 2 / handler 1) |
| 5 | 更新で契約・配合を予定から書き換える | 1 failed(save の「更新は予定の変更を引き継がない」) |

- 実サーバー(curl): **未実施(メインが後で実施)**。
- **未確認**: 画面の見た目と操作(行選択・フォーカス移動・ダイアログの既定ボタン・日付入力・納入書遷移)。

## architecture-critic(Phase 4 ⑥Yotei ⑦Jisseki ⑧Dokaju をまとめて 1 回)

| # | 指摘 | 対応 |
|---|---|---|
| Phase 3 の H1/H2 | クライアント値の突き合わせ・判定+削除の 1 トランザクション | 3 画面とも遵守を確認 |
| HIGH-1 | 予定の新規登録(採番 RULE-013)が deferred トランザクションで、同時登録の一方が SQLITE_BUSY で失敗 | **適用**: `FrmYotei/repository.ts` の `insertYotei`/`updateYotei`/`deleteYotei` を `runInImmediateTransaction` に変更 |
| HIGH-2 | 表面水率の読み取り専用(骨材以外)がサーバーで強制されない | **適用**: `handlers/dokaju.ts` の `reconcileRows` で読み取り専用ビンは DB の表示値を使う。ハンドラーテスト追加(カナリアで赤を確認) |
| M2(一部) | MessageBox が先のダイアログを握りつぶす | **適用**: `open` で開いている Promise を先に解決 |
| M1 | 動荷重の更新が存在しないバッチを復活させる | 未対応(記録)。レガシーの SaveBatch も DELETE→INSERT のため挙動は同じ。差異として扱わず現状維持 |
| M2(残り) | 二重送信の防止なし | 未対応(記録)。画面操作は未確認のため、UAT で確認 |
| M3 | 実績の不正な予定番号が 500 | 未対応(記録)。画面からは到達しない |
| M4/M5 | 業務エラーも 500・内部例外文を返す / Origin・Content-Type 検査なし | 未対応(記録)。Phase 3 の M1/M2 と同じ(ローカル利用前提) |
| M6/M7/M8 | 古い応答の上書き、3 画面の同形コード、競合テスト | 未対応(記録) |
| LOW | useEffect の流儀の不統一、関数形の setState、ローカル `count` 再定義 | 記録のみ |
