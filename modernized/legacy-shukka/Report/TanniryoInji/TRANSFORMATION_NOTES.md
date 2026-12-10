# TRANSFORMATION_NOTES — Report/TanniryoInji

対象: `legacy/legacy-shukka/src/LegacyShukka/Report/TanniryoCalc.Inji.cs`(262 行) → `src/main/{format,ketsugo,injiGyo,keisanShiki,index}.ts`
等価性の根拠は**トレース基準**(.NET は未実行)。ゴールデンマスターの印字行は、C# を読み解いて Python(Decimal)で再実装した**別実装**の出力で、.NET の実行結果ではない。Keisan の期待値は TanniryoCalc の fixture(同じく別実装)を入力データとして読む(Calc の TS 実装には依存しない)。

## 対応表

| legacy | target |
|---|---|
| `KEISAN_SHIKI` 22 行 (23-47) | `keisanShiki.ts`(C# のソースから機械的に生成。手で写していない) |
| `MakeKetsugoHani` (53-66) | `ketsugo.ts` `makeKetsugoHani` |
| `FormatSuchi` / `FormatSa` / `FormatKijun` / `FormatGohi` / `FormatNormal` (75-129) | `format.ts` |
| `MakeInjiGyo` と `InjiGyoSakusei` (138-261) | `injiGyo.ts` `makeInjiGyo`(クラス `InjiGyoSakusei` を内部で使用) |
| `TanniryoKekka.ToInjiGyo` / `KetsugoHani` | `makeInjiGyo` / `makeKetsugoHani`(Model にメソッドを持たせない) |

## 設計上の判断

- Calc には依存しない(Model ← Calc ← Inji ではなく、Inji は Model と Common のみに依存)。`zeroSeiki` は小さいので Inji 側に持つ。
- `FormatNormal` は C# の書式 `"0.############"`(小数 12 桁まで、0 から遠い向きの丸め)を `toDecimalPlaces(12, ROUND_HALF_UP).toFixed()` で表現した。
- `Of(gyo, batch)`(C# の `First`)は、バッチがなければ例外。

## レガシーどおりに固定した挙動(ユーザー承認済み)

1. `formatSa` の符号は丸める前の値で判定する(差 0.4・0 桁は「+0%」、-0.4 は「0%」)。
2. 〔A〕〔B〕などの結合行の桁は、計の列自身の `keiryoKeta + 1`。
3. `formatKijun` に負の値を渡すと「±-1%」。
4. `SetteiChi`(動荷重の設定値)は印字しない。
5. バッチ番号が欠けていると例外。

## 固定していないもの

`formatKijun` の 13 桁以上の丸め、`keta` 28 の出力、`ArgumentNullException` 相当。

## 検証結果

- テスト 214 件(formatSuchi 47 / formatSa 23 / formatKijun・Gohi 26 / KEISAN_SHIKI 25 / makeKetsugoHani 10 / makeInjiGyo 40 / サンプル 43)。`equivalence cases executed: 36`(36 伝票・1314 行)。全体テストと `tsc --noEmit` は通過。
- 変異テスト 40 種はすべて検出(テスト作成時。参照実装で実施)。
- カナリア(実装に対して): 差の「0 にも + を付ける」→ 44 failed / 途中の値の桁 4→3 → 42 failed / 結合位置を範囲の末尾へ → 44 failed / `FormatNormal` の桁 12→3 → 1 failed。
- **同値変異の記録:** `zeroSeiki`(-0 → 0)を外しても 214/214 のまま。decimal.js の `toFixed` は -0 を「-0」でなく「0」と出すため、この実装では観測できない同値変異(`round(-0.4, 0)` の符号は負のままだが、文字列化で消える)。C# の `ZeroSeiki` に対応する防御として残している。

## architecture-critic

結果は下の節に記録する。

| # | 重大度 | 内容 | 扱い |
|---|---|---|---|
| — | HIGH | なし(日本語リテラル・行順・結合位置は C# と機械的に突き合わせて一致) | — |
| 2 | MEDIUM | 区分定数 4/5 の再定義 | **対応済み**: `ZAIRYO_KBN` を import |
| 1 | MEDIUM | `?? null` が範囲外の添字を空欄にする(C# は例外) | 未対応(フォローアップ)。TanniryoKekka が 15 列で作られる前提(keisan の出力)では起きない。外部から作る場合は呼び出し側の責任 |
| 3 | MEDIUM | `as string` | フォローアップ |
| 4–7 | LOW | zeroSeiki の順序、クラスから関数へ、ソートの重複、引数オブジェクト化 | フォローアップ |
| 8–13 | NIT | 命名(`of`、`keta`、`k`)、keta 検証、公開面の絞り込み | フォローアップ |
| — | 範囲外 | Dec の精度 | Marume で `precision: 28` と確認済み(レビュアーは未読) |
