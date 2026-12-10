# TRANSFORMATION_NOTES — Master/FrmKeiyaku(契約マスタ)

等価性はトレース基準(.NET は実行しない。期待値はソースの読解と DbInitSample の手計算)。仕様: `analysis/legacy-shukka/specs/frm-keiyaku.md`。

## 構成と対応表

| legacy | target |
|---|---|
| `InputCheck` / `CheckTel`(FrmKeiyaku.cs:217-255) | `src/main/validate.ts` `validateKeiyaku`(定数は `constants.ts`。ブラウザの画面も読む) |
| `GetIchiran` / `IsSonzai` / `SaveKeiyaku` / `DeleteKeiyaku` / `GetSakujoFukaRiyu`(278-346) | `repository.ts` |
| 登録・削除ボタンの確認前までの流れ(90-135) | `service.ts` `kakuninTorokuKeiyaku` / `saveKeiyaku` / `checkSakujoKeiyaku` / `checkShinkiJufuku` |
| 画面(Designer.cs) | `app/keiyaku/KeiyakuScreen.tsx`(項目・ラベル・桁・ボタン・一覧の列は Designer のとおり) |
| API | `app/api/keiyaku/{route,kakunin/route,sakujo-check/route}.ts` → `src/server/handlers/keiyaku.ts`(ロジックは Response から切り離してテスト) |

## 差異と固定した挙動
- 新規で既存コードは、保存時の再検査で `ok:false` を返す(DB は不変)。トランザクション内の throw(KC:302-305)は同期 DB で到達不能なので `it.todo`。
- 削除ガードのエラーは `field: "none"`(レガシーはフォーカス移動なし)。
- レガシーの挙動をそのまま固定(疑問は最終 notes へ): 新規入力状態でも既存コードを打てば削除できる / 契約コードは大小を区別 / 規則外の既存コードは更新できない(更新時も `CheckCode`)/ ガード判定と削除は別トランザクション(API は削除時にガードを再確認するが同じ接続で連続実行)。
- 画面の確認ダイアログ: 登録は既定「はい」、削除は既定「いいえ」(`MessageBox`)。

## 検証
- 契約サービス 166 件 + todo 1、API ハンドラー 8 件。全体型検査クリーン、`next build` 成功。
- 実サーバー(一時 DB、ポート 3111)に curl: 一覧 6 件 → 確認 → 登録 → 重複エラー → 削除ガード(K001 は実績 11 件で不可)→ 削除 → 画面 HTML に見出し。サーバーは停止済み。
- Canary: 施工者名の桁を 51 → 3 failed / 削除ガードの対象表を差し替え → 20 failed / 保存時の Trim をやめる → 4 failed / 更新を常に INSERT → 4 failed / 電話の文字種に英字を許可 → 4 failed。すべて復元。
- **未確認**: 画面の見た目と操作(React 画面は私の環境で目視・操作確認できていない)。ブラウザ上のフォーカス移動・ダイアログの既定ボタン・IME。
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
