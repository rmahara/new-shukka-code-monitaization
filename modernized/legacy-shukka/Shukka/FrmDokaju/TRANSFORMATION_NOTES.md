# TRANSFORMATION_NOTES — Shukka/FrmDokaju(動荷重(表面水含む))

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/frm-dokaju.md`。テスト: `src/test/`(承認済み・変更していない)。

## 対応表

| legacy | target |
|---|---|
| `CheckBatch` / `CheckBangou` / V1(FrmDokaju.cs:199,484-517)、`CheckBatchNoJufuku` / `CheckRuikeiBatchNoJufuku`(cs:522-562) | `src/main/validate.ts` |
| `CheckMeisai` / `GetGyoError` / `GetChiError` / `GetHyomensuiError`(cs:567-650)、`ShowMeisai`(cs:449-477)、`GetMeisai` 行の表示 | `meisai.ts` |
| `GetShukkaList` / `GetBatchIchiran` / `GetMeisai` / `GetNeriRyo` / 次番号 / `IsBatchSonzai` / `GetRuikeiShiyoDenpyoNo` / `SaveBatch` / `CheckBatchBangou` / `DeleteBatch`(Db.cs) | `repository.ts` |
| `ShokiHyoji` / `ShowShukkaBi` / `ShowBatch` / `ShowShinkiBatch` / `ChangeShinkiShukka` / `ClearBatch`(cs:252-442) | `hyoji.ts`(状態 A/B/C の入力欄の値を返す) |
| `Toroku` の確認前まで / `GetBatchData` / `GetMeisaiData` / `Sakujo`(cs:197-243,667-701) | `service.ts` |
| 小数の保存形(`decimal.Parse` → `ToString`) | `convert.ts` |
| Designer の MaxLength・桁・メッセージ・状態ごとの入力欄のロック | `constants.ts`(DB を import しない) |
| 画面(Designer.cs) | `app/dokaju/DokajuScreen.tsx` |
| API | `app/api/dokaju/{route,batch,shinki,denpyo,kakunin,sakujo-check}` → `src/server/handlers/dokaju.ts` |

## 差異と固定した挙動
- **登録ハンドラーは確認検査(`kakuninTorokuDokaju`)を必ず通してから保存**する。`saveDokaju` 自体はレガシーどおり V1〜V21 を再実行しない(トランザクション内の伝票・番号の再検査だけ)。検査と保存は 1 つの `runInImmediateTransaction`。
- **削除は判定(`checkSakujoDokaju`)+削除を `runInImmediateTransaction` で 1 本**(Phase 3 批評 H2)。`deleteDokaju` 自体は単一 DELETE・ガードなし(レガシー DeleteBatch と同じ)。
- **H1**: 明細の行はクライアントの値を信用しない。ビン番号の集合を、画面がそのバッチに出す行(新規 = 使用中ビン、更新 = 使用中 + 登録済み)と突き合わせ、不一致・重複は 400。記号・材料名・区分・桁・`hyoji`(変更したかの比較用)は DB の値で上書きし、入力のセル 3 つだけを使う(偽の `hyoji` で小数桁の許容を回避できない)。
- U-4: M_BIN にないビンの行は画面に出ないので、「表示したまま保存」すると消える。`saveDokaju` 単体は M_BIN を見ずに保存できる(テストで固定)。
- U-1 / U-2: 丸めた表示値(表面水率 1 桁・練量 2 桁)がそのまま保存される。
- U-7 / U-5: T_JISSEKI にない伝票のバッチ(孤児)は一覧に出ない(内部結合)が、次番号の最大には効き、削除の存在判定(T_DOKAJU のみ)は通る。
- U-9: 骨材以外のビンの表面水率は読み取り専用だが、保存値は表示し、そのまま保存する。
- U-10: 状態 A でも計量時刻・練量の入力欄は編集可(ClearBatch が触らない)。U-8: 新規で伝票を選び直すとバッチ数を上書き。U-16: 一覧の先頭のキーが読めないと状態 A。U-6: 日付変更・行選択・新規で入力途中の値は確認なしに捨てる。
- 小数の保存形: decimal.js は桁を持たないので文字の小数桁で `toFixed`(`"0614"`→`"614"`、`"614.0"`→`"614.0"`)。FrmHaigo の `convert.ts` と同じ扱い(DbAccess の差異 D2)。
- 不正なコンボ値(キーが読めない)が登録経路に来たとき、レガシーは NullReferenceException。ここでは `kakuninTorokuDokaju` が `denpyoKey` のエラー(「伝票Noを選んでください。」)を返し、`saveDokaju` は例外にする(画面からは到達しない)。
- 登録後の読み直しに失敗したときも、画面は「登録できませんでした。」+詳細を出す(U-3 のレガシー挙動のまま)。
- 画面: 出荷日は `<input type="date">`(DateTimePicker の MinDate/MaxDate は未設定のレガシーと違い、ブラウザ依存)。

## 未確認(`it.todo`・テストにしていない)
- 中間値の丸め(U-1/U-2 の厳密な中間点。.NET のカスタム書式の丸めモードはソースにない。decimal.js は ROUND_HALF_UP)。
- 最新の実績日が DateTimePicker の範囲外のときの扱い(RULE-163。フレームワーク挙動)。
- 不正なコンボ値が登録経路に来た場合の挙動(上記)。
- U-3(登録後の読み直し失敗)の画面の見た目。
- RULE-113 / RULE-112 / RULE-163 のカードとの食い違い(RULE_REVIEWS.json に FrmDokaju のルールの判定なし)。カードは「一覧から選んだ行」が条件だが、実装(ソース)は入力欄の値で判定する(U-5)。ソースを優先した。

## 承認済みテストの誤り(変更せず報告)
`checkMeisai.test.ts` の 7 件が、同じ入力に矛盾した期待を持つため通らない(実装はレガシー `GetKyoyoShosuKeta` どおり)。
- 失敗: V14-V15 の it.each の `valid=false` 3 件(bin 4 '12.5' / bin 7 '12.34' / bin 11 '1.234')、V16-V17 の 3 件(bin 4 '12.5' / bin 7 '1.25' / bin 11 '1.234')、C5 の「keiryo has its own tag」1 件。
- 原因: `grid()` / `mk()` は `hyoji` を既定で入力文字と同じにする(README: 「same texts = unchanged」)。レガシーは tag 非空かつ text 一致なら許容桁を `max(KEIRYO_KETA, 実小数桁)` にするので、`setteiChi: "12.5"`(hyoji 既定 "12.5")は合格するはず。同じ入力(bin 4、設定値 "12.5"、hyoji "12.5")を C5 の「unchanged 1-decimal value ... is accepted」(L504)は null と期待し、it.each(L463)はエラーと期待している。両立しない。
- 修正案(テスト側): 拒否側のケースに `hyoji: { setteiChi: "" }` / `hyoji: { keiryoChi: "" }`(新しく打った値)を明示する。

## 検証
- 特性テスト 322 件(3 todo)のうち 312 pass(7 failed は上記のテストの矛盾)。API ハンドラー 9 件 pass。型検査クリーン。
- Canary(1 つずつ壊して赤を確認し、復元して再確認。基準は 7 failed): (1) 次の当日累計番号の最大 + 1 → + 0 で 28 failed / (2) 練量の桁 2 → 1 で 60 failed / (3) 表示桁 max(ビン桁, 実小数桁) → ビン桁のみで 8 failed / (4) 登録の全行削除を省くと 15 failed / (5) 削除の存在判定を T_DOKAJU → T_JISSEKI で 47 failed。すべて復元し 7 failed に戻ることを確認。
- 実サーバー curl: **未実施(メインが後で実施)**。
- **画面は未確認**(見た目、セル編集、フォーカス移動、ダイアログの既定ボタン)。

## 承認済みテストの修正(1 回)
実装時に `checkMeisai.test.ts` の 7 件が落ち、テスト側の矛盾と判断(`grid()` の既定 `hyoji` が入力と同じ=「表示したまま未変更」で、レガシーの `GetKyoyoShosuKeta` どおり表示桁まで許可されるため、同じ入力を合格と不合格の両方で期待していた)。ユーザー承認のうえ、拒否側のケースに `hyoji` を「変更済み(空)」と明示した。期待する挙動は不変。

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
