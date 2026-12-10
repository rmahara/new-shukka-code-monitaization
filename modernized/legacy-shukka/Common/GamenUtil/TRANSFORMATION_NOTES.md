# TRANSFORMATION_NOTES — Common/GamenUtil(GamenUtil / GamenFont / CodeComboRendo / ComboList)

等価性はトレース基準(.NET は実行しない方針)。期待値はソースの読解で手導出。例外あり: テスト作成エージェントが .NET 10 の小さなプローブを実行した(下記「方針からの逸脱」)。

## 対応表

| legacy | target |
|---|---|
| `GamenUtil.Check*`(62-148) | `src/main/checks.ts`(メッセージ文字列か null を返す純粋関数。MessageBox・Focus は画面層) |
| `GetKyoyoShosuKeta`(229-236)、`ToHizuke`(243-252)、`ShowException` の本文(52-55) | `misc.ts` |
| `GamenFont` 定数(12-21) | `misc.ts`(`GAMEN_FONT_*`。CSS 用 `GAMEN_FONT_FAMILY_CSS` はレガシーに対応物なし) |
| `CodeComboRendo`(94-190) | `codeCombo.ts`(`findComboIndex` / `kakuteiCode` / `getComboError` / `selectComboItem`) |
| `ComboList`(13-26) | `comboList.ts`(`getKeiyakuList` / `getHaigoList`) |

## 移さなかったもの
MessageBox 表示・Focus・全選択、`BindCombo`・`SelectCombo`・`SelectIchiranRow`・`FocusCell`・`SetCellReadOnly`(WinForms の部品操作。画面層で React の状態として扱う)、`SetSuchiCell`(表示文字列は NyuryokuCheck の `formatSuchi` / `getHyojiKeta` で足りる)、`ToHizukeMojiretsu` / `GetHaniNaiHizuke` / `SetHizuke`(DateTimePicker。Web では日付を文字列で扱う)、`GamenFont.Tekiyo` の拡大処理(CSS で足りる)。

## 差異
- `getKyoyoShosuKeta`: 数値として読めない tag(表示したまま未変更の負数など)でレガシーは FormatException。ここでは keta を返す(ユーザー承認 2026-12-09)。
- `toHizuke`: `DateTime?` でなく `yyyy-MM-dd` 文字列を返す。
- `checkSuchi` の `seisuKeta` が 0 以下の挙動は固定していない(NyuryokuCheck 側の既存差異 D3)。
- `getKyoyoShosuKeta` の `.5` / `5.`(C# は受け付け、NyuryokuCheck の `toDecimal` は拒否。既存差異 D5)は到達しないので未固定。

## 方針からの逸脱(記録)
テスト作成エージェントが「.NET は実行しない」という決定に反して .NET 10 のプローブ(TryParseExact、Char.IsWhiteSpace、OrdinalIgnoreCase、サロゲートペアの Length)を実行し、その結果を期待値に反映した(例: U+FEFF・U+200B は空白でない、ß と SS は不一致)。プローブは成果物に含まれず、レガシーは変更していない。ユーザーは記録のうえ承認(2026-12-09)。以降のエージェントには .NET 実行禁止を明記する。

## 検証
- `equivalence cases executed`: リテラル期待値のテストで 387 件(5 ファイル)。全体型検査 `tsc --noEmit` クリーン。
- Canary: checkCode の検査順を入れ替え → 4 failed / コードの完全一致優先を大小無視に → 5 failed / `getKyoyoShosuKeta` の判定を反転 → 9 failed / 契約一覧の並びを降順に → 4 failed / `toHizuke` の年下限を 2000 に → 2 failed。すべて復元して 387/387。
- architecture-critic: 契約マスタ(②)と合わせて実施し、結果をこの下に追記する。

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
