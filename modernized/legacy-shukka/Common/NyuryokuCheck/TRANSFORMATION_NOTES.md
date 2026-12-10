# Common/NyuryokuCheck 変換ノート

- 元: `legacy-shukka/src/LegacyShukka/Common/NyuryokuCheck.cs`(144行)
- 先: `modernized/legacy-shukka/Common/NyuryokuCheck/src/main/`(`whitespace.ts`、`validators.ts`、`convert.ts`、`display.ts`、`index.ts`)
- 規則: RULE-022(表示桁)、RULE-072(桁数)、RULE-073(コード)、RULE-074(時刻)、RULE-075(必須)、RULE-076(数値桁)、RULE-077(日付)
- 同等性の根拠: **トレース方式**。.NET は実行していない。期待値は C# ソースから手で導いた。
  `Trim`・`IsNullOrWhiteSpace`・正規表現・`TryParseExact`・`decimal.Parse`・カスタム書式の .NET の挙動は、ソースとドキュメントに基づく期待値で、実行で確かめたものではない。

## 対応表

| レガシー (NyuryokuCheck.cs) | 移植先 | 内容 |
|---|---|---|
| `string.Trim()` / `IsNullOrWhiteSpace`(暗黙) | `whitespace.ts` `trimNet` / `isHissu` | .NET の空白一覧を明示(D1) |
| `DATE_FORMAT`、`TIME_FORMAT`、`DATE_NEN_MIN/MAX` 13-16, 54-58 | `validators.ts` 定数 | `yyyy-MM-dd`、`HH:mm`、2000、2099 |
| `IsHissu` 24-28 | `isHissu` | RULE-075 |
| `IsKetaNai` 31-34 | `isKetaNai` | RULE-072。trim 後の UTF-16 長 |
| `IsSuchi` 36-52 / `IsSeisu` | `isSuchi` / `isSeisu` | RULE-076。D3 |
| `IsDate` 60-70 | `isDate` | RULE-077。D4 |
| `IsTime` 72-76 / `IsCode` 78-82 | `isTime` / `isCode` | RULE-074 / RULE-073 |
| `ToDecimal(OrNull)` / `ToInt(OrNull)` | `convert.ts` | D5 / D6。戻り値は `Dec` と `number` |
| `KetaFormat` / `GetShosuKeta` / `GetHyojiKeta` / `FormatSuchi` | `display.ts` | RULE-022。D7 |

## 意図した差異

| # | 内容 | 理由 |
|---|---|---|
| D1 | `trim` は JS の `trim()` ではなく、.NET の `Char.IsWhiteSpace` の一覧(U+0009-000D、0020、0085、00A0、1680、2000-200A、2028、2029、202F、205F、3000)で取り除く。U+FEFF・U+200B・U+180E は空白としない | JS の `trim()` は U+FEFF を含み U+0085 を含まない。全角空白が入り得る画面入力で結果が変わらないようにする(ユーザー承認) |
| D3 | `isSuchi` は整数部の桁数が 1 未満、または桁数が整数でないと `RangeError`。小数部が 0 以下は整数のみ | レガシーは `{1,0}` の不正な正規表現で例外。呼び出しは定数なので実際には起きない |
| D4 | `isDate` は ASCII の `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` に合い、暦に実在し、年が 2000〜2099 | `TryParseExact` の非 ASCII 数字などの挙動は未検証。確実な範囲に固定 |
| D5 | `toDecimal` は `^[0-9]+(\.[0-9]+)?$` だけを受け、他は Error | .NET の `AllowDecimalPoint` は `.5`・`5.` も受ける(未検証)。検査済みの値にしか使わない。Settei の D4 と同じ方針 |
| D6 | `toInt` は ASCII の数字だけを受け、int32 を超えると Error | レガシーは FormatException/OverflowException。エラーの型は固定しない |
| D7 | `getShosuKeta` は `Dec#decimalPlaces` で数える(桁あふれしない) | レガシーは decimal を 10 倍する繰り返しで、極端な値で OverflowException になり得る。`Dec` に桁がないので末尾の 0 を数えない点はレガシーと一致 |

## 移植しなかったもの

- なし(144行すべて移植)。メッセージとフォーカス移動は `GamenUtil` の `Check*` で、画面の段階で扱う。

## 固定していないもの

- `formatSuchi` で桁が値の実際の桁より小さいときの丸め方向、負数が丸めで 0 になるときの `-0.00`(.NET のカスタム書式の挙動が未確認)。`getHyojiKeta` を通せば丸めは起きない(RULE-022)。
- D7 の極端な値。
- `SELECT 3.0` 相当(該当なし)。

## 検証結果

- テスト: NyuryokuCheck 203件(レビュー対応で3件追加)。全体 1073件が通り、`tsc --noEmit` もクリーン。
- equivalence cases executed: 203件(トレース方式)。
- カナリア(壊して赤になることの確認):
  - 小数部の桁数を +1 → 2件失敗
  - 年の上限を +1 → 1件失敗
  - 時刻の時の上限を `2[0-4]` → 1件失敗
  - 整数部の数字に全角を許す → 2件失敗
  - `getHyojiKeta` の `Math.max` を `Math.min` → 15件失敗
  - trim から U+3000 を外す → 2件失敗
  - 暦の実在確認を外す → 6件失敗
  - 線形版 `trimNet` から U+3000 を外す → 3件失敗、U+0085 を U+FEFF に差し替える → 4件失敗
  - 正規表現版 `trimNet`(修正前、レビュー M2) → 長い空白列のテスト 1件失敗(二乗時間を再現)
- 作業中のミス: ディレクトリ作成前に `cd` が失敗し、実装ファイルが一時的にリポジトリのルートに書かれた。気づいて `src/main` に移し、ルートに残っていないことを確認した。

## architecture-critic のレビュー結果

HIGH は 0件。

### 適用した

- **M2**: `trimNet` を正規表現から、両端から数える線形の実装に変更した(途中に 10万文字の空白列があると正規表現版は約 3 秒かかった。レガシーの `Trim()` は線形)。`isHissu` も `trimNet` を使う形にした。テスト 3件を追加。

### 未対応(記録のみ)

- **M1(MEDIUM)**: `formatSuchi` は `-0` を 0 にそろえるが、丸めで 0 になる負数(`-0.0004` を桁 3 で `-0.000`)はそろえていない。.NET の挙動が未確認で、入力チェックが負数を拒否するため、DB の負の保存値だけが届く。→ .NET で確認できたら決める。
- **M3(MEDIUM)**: `toDecimal` に範囲(7.9e28 超)と小数 28 桁の丸めのガードがない(.NET は OverflowException と 28 桁への丸め)。`isSuchi` を通せば届かない。→ 公開関数なので、必要なら Marume の `DECIMAL_MAX` を使う。
- L1: `ketaFormat` は本番の呼び出しがない(`formatSuchi` が使っていない)。レガシーにも公開されているので残す。
- L2: `formatSuchi` の丸めモードが暗黙(`Dec` の ROUND_HALF_UP)。FrmDokaju:305・464 は `getHyojiKeta` を通さず固定桁で呼ぶので、保存値の桁が多いと丸められる(レガシーも同じ)。丸め方向の .NET 挙動は未確認。
- L3: `formatSuchi` / `ketaFormat` は `keta` を検証しない(`isSuchi` の `RangeError` と不一致)。
- L4: エラーメッセージが入力をそのまま含む(数値欄のみで使う前提)。
- 呼び出し側の確認: `Trim` を通らない経路はなく、.NET の `$` が末尾の `
` に合う特性は届かない。JS の `$` は末尾だけに合う。`[0-9]`・`\.`・`{1,n}` の挙動は同じ。

## 次のモジュールへ

- DbInit・DbInitSample。M_SETTEI の初期値は Settei の正規値と合わせる。
- 画面の段階: `GamenUtil` の `Check*`(メッセージ・フォーカス移動)が NyuryokuCheck を呼ぶ。
