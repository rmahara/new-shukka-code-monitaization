# TRANSFORMATION_NOTES — Master/FrmBin(計量ビンマスタ)

等価性はトレース基準(.NET は実行しない。期待値はソースの読解と DbInitSample の手計算)。仕様: `analysis/legacy-shukka/specs/frm-bin.md`。

## 対応表

| legacy | target |
|---|---|
| `InputCheck` / `CheckBinNo` / `CheckBinKigo` / `CheckKeta`(FrmBin.cs:232-304)、`IsBinKigoOk`(Db:33) | `src/main/validate.ts` `validateBin`(定数は `constants.ts`。ブラウザの画面も読む) |
| `CheckShinkiJufuku`(cs:280-290) | `validate.ts` `checkShinkiJufuku` |
| `GetIchiran` / `IsSonzai` / `IsBinKigoJufuku` / `SaveBin` / `GetKetaGenshoKakunin` / `GetKbnJogenError` / `GetSakujoFukaRiyu` / `DeleteBin`(Db:54-179) | `repository.ts` |
| 登録・削除ボタンの確認前までの流れ(cs:84-156) | `service.ts` `kakuninTorokuBin` / `saveBin` / `checkSakujoBin` |
| 画面(Designer.cs) | `app/bin/BinScreen.tsx` |
| API | `app/api/bin/{route,kakunin/route,sakujo-check/route}.ts` → `src/server/handlers/bin.ts` |

## 差異と固定した挙動
- `saveBin` は検査・重複・上限を再実行する(レガシーの保存は再検査なし。API は外部入力を直接受けるため)。トランザクション内の重複例外(Db:91-94)は到達不能で `it.todo`。
- `getKbnJogenError` / `getKetaGenshoKakunin` の公開形は入力文字列(`BinInput`)を受ける。内部の `*Of` は検査済みの値(`BinData`)用。
- レガシーの挙動をそのまま固定(疑問は最終 notes へ): 新規入力状態でも既存番号で削除できる / 使用中ビンの使用解除・区分変更・小数桁減少は止めない(小数桁減少のみ警告) / `T_YOTEI_SHIJI` は削除ガード対象外 / 上限は他ビンの数 ≥ 上限(使用フラグ 0 も数える)で、既存データが上限超過だとその区分は更新もできない(U-7)。
- 確認ダイアログの既定ボタンは `isDefaultNo`(警告ありの登録=いいえ)を画面が使う。削除は常に「いいえ」。

## 検証
- ビンサービス 301 件 + todo 1、API ハンドラー 6 件。型検査クリーン、`next build` 成功。
- Canary: 上限判定 `<` → `<=` で 18 failed / ビン記号重複の UPPER を外す 5 failed / 削除ガードの順序入替 34 failed / 警告の使用中判定を外す 4 failed / 範囲上限 13 → 14 で 8 failed。すべて復元し 301 pass。
- サンプル手計算(テストに導出を記載): M_HAIGO_TANNI の使用件数合計 39、T_DOKAJU 合計 536、削除できるのはビン 10 と 13 のみ。
- **未確認**: 画面の見た目と操作(React 画面は目視・操作していない)。実データで区分内ビン数が上限を超えていないか。
- architecture-critic は下記のとおり実施。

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
