# TRANSFORMATION_NOTES — Shukka/FrmYotei(出荷予定)

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/frm-yotei.md`。テスト: `src/test/`(承認済み・変更なし)。

## 対応表

| legacy | target |
|---|---|
| `InputCheck` / `CheckJufuku` / `CheckYoteiSuryo`(FrmYotei.cs:329-371)、`CodeComboRendo.Check`(契約・配合) | `src/main/validate.ts` |
| `GetIchiran` / `GetShukkaBiList` / `IsSonzai` / `GetJufukuKey` / `GetFuriKey` / `SaveYotei`(追加)/ `UpdateYotei` / `GetSakujoFukaRiyu` / `DeleteYotei`(cs:398-579) | `repository.ts` |
| `GetShokiHyojiBi` / `ShowHizukeList` の選び方(cs:190-196, 228-232) | `hyojiBi.ts` |
| `GetInputData` / `GetTorokuKakunin` / 登録・削除ボタンの確認前までの流れ(cs:113-164, 376-388, 485-490) | `service.ts`、`convert.ts`(予定数量の文字) |
| 入力欄の桁・ラベル・数量の桁(cs:17-21、Designer) | `constants.ts`(DB を import しない) |
| 画面(Designer.cs、Load / Shown / CellClick / SelectionChanged / SelectionChangeCommitted) | `app/yotei/YoteiScreen.tsx`(+ `page.tsx`) |
| API | `app/api/yotei/{route,kakunin,sakujo-check}` → `src/server/handlers/yotei.ts` |

## 差異と固定した挙動
- `saveYotei` は確認ボタンと同じ検査(7 段)を再実行する(レガシーの `SaveYotei` に再検査はない。API 用)。追加のトランザクション内の重複再検査(cs:510-514。文言は 2 行目なし)は書いたが、接続が 1 本なので到達不能でテストにしていない。
- 小数の保存形: decimal.js は桁を持たないので文字の小数桁で `toFixed`(`convert.ts`。FrmHaigo の convert.ts と同じ扱い)。`"007.50"`→`"7.50"`、`"7"`→`"7"`。一覧・入力欄に出す数量は `formatSuchi(.., 2)`(`"7"`→`"7.00"`)。
- 備考の空欄は `""`(NULL にしない)。契約・配合は Trim + マスタの表記(完全一致 → 大文字小文字無視)で保存・重複検索する。
- 採番は `getFuriKey`(計算だけ)を追加のトランザクションの中で呼ぶ。上限 999 / 99 は例外(文言原文)。空き番は埋めない(最大 + 1。U-3)。
- 追加・更新・削除の失敗(桁あふれ、更新対象なし、削除ガードの再検査)は `{ok:false}` ではなく例外。ハンドラーが 500(`登録できませんでした。` / `削除できませんでした。` + 空行 + `詳細: …`)にする。
- 削除は T_JISSEKI のみを見る(T_DOKAJU は見ない。U-7)。予定と T_YOTEI_SHIJI を同じトランザクションで消す。
- 初期表示日の「今日」はサーバーの日付(`localToday`。レガシーは PC の `DateTime.Today`。U-11)。`listYotei` は日付のプルダウンの中身・選ぶ日・その日の一覧・契約と配合のコンボを 1 回で返す(画面の読み込みを 1 往復にするため。レガシーにない API 形)。
- 更新時、ハンドラーは出荷日・契約・配合を DB の行の値に置き換えてから検査・保存する(画面では読み取り専用で、行の値が出ているため。クライアントの値を信用しない)。行がなければそのまま通し、保存が「予定がありません」の例外にする(cs:527-541)。
- 削除の API は `bi` / `no` / `eda`。3 つとも無ければ未選択として「一覧から選んでください」(cs:140-146)、一部だけ・数字でないものは 400。
- 画面: 確認ダイアログの既定は登録 = はい、削除 = いいえ。重複エラーのフォーカスは配合番号。契約・配合のコード欄は離れたときにマスタの表記へ直し(Kakutei)、コンボを選ぶとコード欄にコードが入る。日付プルダウンの変更・新規は確認なしで入力を捨てる(U-13)。備考の IME は `imeMode: active`(Hiragana の近似。ブラウザによっては効かない)。一覧の列幅は Designer の px 値を使わず、自動幅。
- 一覧は行クリックのみで選ぶ(キーボードでの行移動 SelectionChanged は未実装)。

## 未確認でテストにしていない点
- `it.todo` / skip は無い(テスト README: 全て手計算の期待値)。
- 同時実行(複数 PC が同じ日に追加・更新・削除した場合。U-2 / U-8)、追加のトランザクション内の重複再検査(上記)。
- 日付の桁不足 `2026-1-1` の扱い: `isDate`(NyuryokuCheck)の挙動に依存し、本画面のテストでは固定していない(`yyyy-MM-dd` 形式の不正の例にも入れていない)。
- 4 桁以上の小数の丸め(数量は検査で 2 桁までなので、一覧の `formatSuchi` は 2 桁超の保存値を想定しない)。
- 一覧の見出しクリックの並べ替え(U-9)、ブラウザ側の `MaxLength` と備考 200 文字検査の関係(U-10。サービスは強制する)、サロゲートペアの外字(U-14。UTF-16 コード単位で数える)。
- MessageBox・フォーカス・Load / Shown・閉じるボタンは画面層でテストなし。

## RULE-013 の根拠(カードの未確定「次の出荷No・枝番はどこで振り、999 / 99 の上限を見ているか」)
- どこで: `SaveYotei`(cs:498-524)の追加側。`RunInTransaction` の中で `GetJufukuKey`(重複再検査)→ `GetFuriKey`(採番)→ INSERT の順(cs:506-523)。確認ダイアログの文言は番号を出さず、登録後に番号を知らせる(cs:481-484, 128)。
- 上限: `GetFuriKey`(cs:448-479)が `no > YoteiKey.SHUKKA_NO_MAX`(999。新しい契約のとき)/ `edaban > EDABAN_MAX`(99)で `InvalidOperationException`。文言は原文のまま(`FrmYotei.cs` を参照)。同じ契約が 999 番を使っているときは枝番の採番なので上限に引っかからない。
- 採番: 同じ出荷日・契約があれば `MIN(SHUKKA_NO)` でその出荷No の枝番 = `MAX(EDABAN)+1`、なければ日の `MAX(SHUKKA_NO)+1` で枝番 1(U-3 / U-5)。テスト: `numbering.test.ts`。
- 確度はカードの Medium のまま変えない(同時実行は未確認 U-2)。

## 検証
- 特性テスト 298 件 + API ハンドラー 7 件 = 305 件 pass(`npx vitest run modernized/legacy-shukka/Shukka/FrmYotei src/server/handlers/yotei`)。`npx tsc --noEmit` クリーン。
- Canary(1 つずつ壊して赤を確認、すべて復元して 305 件 pass を再確認):
  1. 採番 `MAX(SHUKKA_NO)+1` → `+2`: 42 件 failed(3 ファイル)
  2. 削除ガード `jisseki > 0` → `> 1`: 3 件 failed
  3. 数量の整数桁 3(上限 999.99)→ 4(1000 まで通る): 16 件 failed
  4. 重複検査を新規時に省く: 12 件 failed(3 ファイル)
  5. 削除で T_YOTEI_SHIJI を消さない: 3 件 failed(2 ファイル)
- 実サーバー curl 確認: 未実施(メインが後で実施)。
- **未確認**: 画面の見た目と操作(コンボ連動、フォーカス移動、ダイアログの既定ボタン、IME)。`next build` は並行作業中のため未実行。

## architecture-critic(Phase 3)の指摘への対応

| # | 指摘 | 対応 |
|---|---|---|
| H1 | クライアントが送るマスタ由来の値を信用しない | **適用**: 契約・配合の文字はサーバーがマスタと突き合わせて表記を直す。更新時の出荷日・契約・配合は DB の行の値に置換(`reconcileInput`)。キーの形が不正なら 400。テスト追加 |
| H2 | 削除のガード判定と DELETE が別トランザクション | **適用**: `sakujoYotei` で `runInImmediateTransaction` に 判定 + 削除 を 1 本化。`deleteYotei` もトランザクション内でガードを再検査 |
| M1/M2/M6 | 500 本文の詳細、認証・CSRF なし、route のテスト | 手本と同様に記録のみ(ローカル専用前提) |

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
