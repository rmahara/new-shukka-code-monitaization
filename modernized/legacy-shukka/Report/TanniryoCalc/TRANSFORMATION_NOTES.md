# TRANSFORMATION_NOTES — Report/TanniryoCalc

対象: `TanniryoCalc.cs`(列割当・Keisan・警告・〔A〕〔B〕・差と合否)と `TanniryoCalc.Junsan.cs`(順算・逆算)。DB 読み込み(150-313 行)は TanniryoYomikomi、印字(`.Inji.cs`)は TanniryoInji で扱う。
等価性の根拠は**トレース基準**(.NET は未実行)。ゴールデンマスターの期待値は、C# を読み解いて Python(Decimal、prec 28、0 から遠い向きの四捨五入)で再実装した**別実装**の出力で、.NET の実行結果ではない。

## 対応表

| legacy | target |
|---|---|
| `KBN_RETSU` / `RETSU_MEI` / `GetRetsuMei` / `GetBinSuMax` / `GetBinRetsu` / `GetBinRetsuMei` (TanniryoCalc.cs:46-149) | `src/main/columns.ts` |
| `MakeRetsu` / `MakeKeiRetsu` (445-474) | `columns.ts` `makeRetsu` |
| `MakeKeikoku` と 3 種の警告文 (398-443) | `keikoku.ts` |
| `MakeBatchGyo` / `Neri` (476-493, Junsan:46-50) | `batchGyo.ts` |
| `Junsan` / `HyomensuiHosei` / `HoseiChi` (Junsan:38-135) | `junsan.ts` |
| `Gyakusan` / `GyakuHyomensuiHosei` / `GyakusanHaigo` (Junsan:141-232) | `gyakusan.ts` |
| `Warukazu` / `TanniRyo` / `KubunGoukei` / `Kyoyosa` (507-588) | `hantei.ts` |
| `Keisan` 本体 / `Goukei` / `HaigoTanni` / `BatchJikoku` (319-405, 495-608) | `keisan.ts` |
| decimal? の演算・`ZeroSeiki` | `decNull.ts` |

## 設計上の判断

- C# の `decimal?` の null 伝播は `decNull.ts` の `mul/div/sub/sumOrNull` で表した。
- C# は結果を可変配列に詰めてから record に入れるが、TS は戻り値の型を `readonly` にした(組み立て中の局所配列だけ可変)。
- `GetRetsuMei` の範囲外は `RangeError`(C# は IndexOutOfRangeException)。
- 計算順序(`(B−A)/A*100`、`s*h/100` など)は C# の演算順のまま。

## レガシーどおりに固定した、意図が不明な挙動(ユーザー承認済み)

1. M_BIN に同じビン番号が重複すると、`GetBinRetsu` は使用中で区分が有効な最初の行、`MakeRetsu` と警告は全行の最初の行を使う。列は割り当てられるのに「使用中でない列」になり、未使用警告も出る。
2. あふれ警告は動荷重に行が無くても配合側のあふれビンなら出る(コメントの「動荷重に値があるのに」とずれる)。
3. 使用中で区分が不正なビンは、列にも警告にも出ず黙って落ちる。
4. 配合計画値が空で指示値だけあるビンが動荷重の値で列に入ると、指示値だけが残る。

## 固定していないもの(.NET 側を確認できない)

除算の 29 桁目以降(C# decimal 28〜29 桁 / Dec 28 桁)、オーバーフロー、`GosaInjiKeta` が負または 28 超のときの挙動。

## 検証結果

- テスト 243 件(getRetsuMei 31 / getBinRetsu 30 / keisan 138 / サンプル 44)。`equivalence cases executed: 36`(サンプル 36 伝票・66 バッチ)。全体テストと `tsc --noEmit` は通過。
- サンプルのコメントにある「不合格 4 伝票」「セメントちょうど +1% で合格」が Python 再実装の結果と一致。
- 変異テスト 58 種はすべて検出(テスト作成時。参照実装で実施)。
- カナリア(実装に対して): 合否 `<=`→`<` → 15 failed / 〔A〕〔B〕の `+1` 桁を落とす → 45 failed / 順算の水の補正の符号反転 → 44 failed / 加重平均を件数割りに → 47 failed / 配合のビンを昇順にしない → 4 failed。すべて復元して 243/243。

## architecture-critic レビュー(TanniryoModel と合同)と対応

| # | 重大度 | 内容 | 扱い |
|---|---|---|---|
| H1 | HIGH | 逆算の 0 除算(表面水率 -100%)で C# は DivideByZeroException、decimal.js は Infinity/NaN | **対応済み**: `decNull.divDec` が 0 除算で `RangeError`。TDD で `keisanDivideByZero.test.ts`(2 件)を先に書いて赤→緑。カナリア(ガードを外す)→ 1 failed。全除算を `divDec` 経由に |
| M1 | MEDIUM | `binRetsu.get(...) as number` の断定 | **一部対応**: `colOf`(欠落で throw)に置換(batchGyo/keisan)。`columns.ts` の `as` はフォローアップ |
| M4 | MEDIUM | 依存の向き(`hoseiChi`、`hasAtai`) | **対応済み**: `hoseiChi` を decNull へ、`hasAtai` を batchGyo へ |
| L2 | LOW | 未使用の `mul` | **対応済み**(削除) |
| M2 | MEDIUM | Dec 28 桁と C# decimal の丸め境界差 | 未確認のまま(.NET 未実行)。notes の「固定していないもの」 |
| M3 | MEDIUM | `junsan()` 54 行、`gyakusan()` 53 行 | フォローアップ(バッチ単位の関数へ分割) |
| L1/L3 | LOW | 述語・`withAtai` の重複、ループ内の `keisanRetsu` 再計算 | フォローアップ |
| NIT | NIT | `Values`/`Batches` を export、`ruikeiDaisu` の整数検証は Yomikomi の境界で | フォローアップ |

Model ← Calc の一方向は維持。Calc → Inji は Inji 実装時に確認する。
