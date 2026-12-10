# TRANSFORMATION_NOTES — Master/HaigoHanei

対象: `legacy/legacy-shukka/src/LegacyShukka/Master/HaigoHanei.cs`(130 行) → `src/main/{types,hanei,getKakuninGyo,index}.ts`

等価性の根拠は**トレース基準**(.NET は実行していない。期待値は C# を手で読んで導出、または DbInitSample.cs から独立パーサで抽出)。

## 対応表

| legacy | target | 関連ルール |
|---|---|---|
| `HaneiNyuryoku/HaneiKekka/HaneiHenko` record (18–24) | `types.ts` | — |
| `Hanei` 全ビン空欄 (57–61) | `hanei.ts` `hanei` 冒頭 | RULE-003 |
| `Hanei` 区分ごと昇順・ビン番号順・入力順で返却 (64–75) | `hanei.ts` `hanei` / `sortedBy` | RULE-003 |
| `HaneiKbn` 比率なし区分はコピー (82–89) | `haneiKbn` 先頭 | RULE-003 |
| `HaneiKbn` 全空欄は null、合計は見ない (92–99) | `haneiKbn` 2 番目 | RULE-003 |
| 比率合計≠100 のエラー文 (101–106) | `haneiKbn` / `formatOneDecimal` | RULE-003 |
| 配分: 非最終ビンは丸め、最終ビンは合計−割当済(未丸め) (109–123) | `haneiKbn` | RULE-003 |
| `GetKakuninGyo` (34–48) | `getKakuninGyo.ts` | RULE-043 |

## 設計上の判断

- `Hanei` の `out` 引数＋文字列戻りは、判別共用体 `HaneiResult`(`ok: true/false`)にした。
- 短い配列: `hyojiTanniRyo` は常に先に読むので短ければ常に RangeError。`nyuryoku` は C# と同じく必要になったときだけ読み、読んだときだけ RangeError(C# 準拠、ユーザー承認済み)。
- 重複 binNo: C# の Dictionary 上書きと同じく、同一区分内は後勝ち、区分をまたぐと大きい区分が勝つ(テストで固定)。
- 入力は変更しない(凍結した入力でテスト)。

## 移行しなかったもの

なし(130 行すべて移植)。

## 固定していないもの(.NET 側の挙動を確認できないため)

- `"0.#"` 書式の同値タイ(x.x5)、負の合計、-0。実装は `round(合計, 1)` の四捨五入(0 から遠い方向)＋末尾 0 除去。
- 比率が 100.04 などのとき "100" と表示される点は固定済み(丸めの確実なケースのみ)。

## 検証結果

- `equivalence cases executed: 39`(DbInitSample 由来 5 配合・39 ビン、独立パーサ `tools/extract_expected.py`)
- テスト 79 件(ガード 34 / 分配 15 / getKakuninGyo 17 / ゴールデンマスター 13)。全体 1311 件通過、`tsc --noEmit` クリーン。
- 参照実装(リポジトリ外)での変異テスト 8 種はすべて検出(テスト作成時)。

## カナリア(実装に対して実施)

| 変更 | 結果 |
|---|---|
| 最終ビンも丸める | `Canary: last bin rounded → 3 tests failed` |
| 合計 100 チェックを省略 | `Canary: skip sum check → 20 tests failed` |
| getKakuninGyo の「入力値とも違う」条件を削除 | `Canary: drop typed-value condition → 5 tests failed` |

すべて元に戻して 79/79 を確認済み。

## 次のモジュールへの引き継ぎ

- 呼び出し元(FrmHaigo)は Phase 3 以降。現段階では純関数のみ。
- 確認ダイアログ文言・DB 読み書きはこのモジュールの範囲外。

## architecture-critic レビュー(HIGH なし。コード変更なし)

| # | 重大度 | 内容 | 扱い |
|---|---|---|---|
| 1 | MEDIUM | `formatOneDecimal` が業務の `round` に依存 | 確認済み: `Marume.round` は常に `ROUND_HALF_UP`(業務丸め区分は無い)。依存しても書式はずれない。レビュアーは Marume を読んでいない |
| 2 | MEDIUM | Dec の精度が C# decimal と同じか未確認 | 確認済み: `Dec` は precision 28、`ROUND_HALF_UP`(Marume/decimal.ts)。20 桁超入力の境界テストは未作成(フォローアップ) |
| 3 | MEDIUM | getKakuninGyo が 3 本の並列配列に位置依存。遅延 RangeError | C# 準拠でユーザー承認済みのため維持。呼び出し側(Phase 3)で長さを揃える。変更するなら承認を取り直す |
| 4 | LOW | `as Dec` / `as HaneiKekka` の断定 | フォローアップ(flatMap で型を絞る) |
| 5 | LOW | `haneiKbn` の独自ユニオンとマージが過剰気味 | フォローアップ(1 回ソート＋共有 Map に単純化可) |
| 6–8 | LOW | forEach 内の再代入、`new Dec(0)` の散在、-0 の `toFixed` | フォローアップ。-0 は .NET 側未確認のまま |
| 9–12 | NIT | `same` の命名、mae/ato の JSDoc、変異テストの成果物パス記録 | フォローアップ |
