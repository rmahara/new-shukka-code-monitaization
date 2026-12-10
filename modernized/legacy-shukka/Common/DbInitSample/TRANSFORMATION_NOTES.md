# DbInitSample 変換ノート

対象: `legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs`(640 行) → `modernized/legacy-shukka/Common/DbInitSample/`
ルール: RULE-117, RULE-141〜144, RULE-142/166(設定の既定値)

## 同値性の根拠の強さ

- **トレース方式**。レガシー(.NET)は実行していない(手計算のみ・Q3)。期待値は C# のソースから機械的に取り出した値で、.NET の実行結果ではない。
- 期待値と実装データは **別々の2つの読み取り** から作る。
  - テスト側: `tools/extract_expected.py` → `src/test/fixtures/dbInitSample.expected.json`(test-engineer)
  - 実装側: `tools/generate_sample_data.py` → `src/main/data/*.ts`(私)
- 実行した同値ケース: 9 表の全行(M_SETTEI 9 / M_BIN 13 / M_KEIYAKU 6 / M_HAIGO 5 / M_HAIGO_TANNI 39 / T_YOTEI 15 / T_YOTEI_SHIJI 2 / T_JISSEKI 36 / T_DOKAJU 536 = 661 行)の行単位一致(挿入順・保存型)+不変条件。
- テスト: このモジュール 91 件、全体 1225 件、すべて通過。`tsc --noEmit` はエラーなし。

## 対応表

| レガシー | 新 | 内容 |
|---|---|---|
| DbInitSample.cs:34-45 InsertSampleData | `src/main/insertSampleData.ts` | 9 つの挿入を同じ順で呼ぶ |
| :47-68 InsertSettei | `insertMasters.ts` `insertSettei` + `data/settei.ts` | INSERT OR REPLACE(D3) |
| :70-102 InsertBin | `insertMasters.ts` `insertBin` + `data/bin.ts` | |
| :104-123 InsertKeiyaku | `insertMasters.ts` `insertKeiyaku` + `data/keiyaku.ts` | |
| :125-184 InsertHaigo | `insertMasters.ts` `insertHaigo` + `data/haigo.ts` | 容積割増は `YOSEKI_WARIMASHI_SHOKICHI` |
| :190-218 InsertYotei | `insertSchedule.ts` `insertYotei` + `data/yotei.ts` | |
| :224-238 InsertYoteiShiji | `insertSchedule.ts` `insertYoteiShiji` | |
| :244-296 InsertJisseki | `insertSchedule.ts` `insertJisseki` + `data/jisseki.ts` | INSERT … SELECT。D2 |
| :302-620 InsertDokaju1/2 | `insertDokaju.ts` + `data/dokaju.ts` | 66 バッチ → 536 行 |
| :625-639 InsertBatch | `insertDokaju.ts` `insertBatch` | バッチ単位の値は全ビンの行に同じ値 |
| :17 YOSEKI_WARIMASHI_SHOKICHI | DbInit `defaults.ts`(移設済み) | |

## 意図した差異

- **D1 小数は文字列で保存**。C# の decimal は桁を持つ(`3.30m` → "3.30")。`Dec` は桁を持たないので、データは C# リテラルの文字列のまま持つ。"3.3" にならないことをテストで固定した。
- **D2 親の予定がない伝票はエラー**。レガシーは `INSERT … SELECT` が 0 行で黙って何も入れない。実データでは起きない。`changes !== 1` で投げる。テストを追加(`dbInitSample.guards.test.ts`)。
- **D3 M_SETTEI は INSERT OR REPLACE**。レガシーと同じ。createTables が先に入れた KOJO_MEI の既定値もこの値で上書きされる(行の順は REPLACE で後ろへ移る)。
- **D4 トランザクションは呼び出し側**。`insertSampleData(db)` は自分でトランザクションを持たない。`initDatabase` の IMMEDIATE トランザクションの中で呼ぶ。2 回目は M_BIN の主キー重複で投げ、M_SETTEI も含めて巻き戻る。
- **D5 データはコードで生成**。値は `data/*.ts`(生成物・最大 418 行)。手で編集しない。

## 移植しなかったもの

- 旧 DB の移行(DbInitIko / IkoKey)。Q5 の決定による。

## カナリア(テストが壊れ方を検知するか)

| 変更 | 結果 |
|---|---|
| M_SETTEI を INSERT OR IGNORE に | 6 件失敗 |
| `3.30` → `3.3`(M_HAIGO_TANNI A02418 のビン 11) | 4 件失敗(最初の試行はコメント行に当たって無効だった。データ行を直接指定してやり直した) |
| T_JISSEKI の 1 行を削除 | 12 件失敗 |
| バッチの練量 `2.00` → `2.25` | 5 件失敗 |
| D2 のガードを `changes < 0` に弱める(ガードのテスト追加前) | **88 件すべて通過**(検知できなかった。critic MEDIUM-1 で判明) |
| 同上(ガードのテスト追加後) | 2 件失敗 |

## architecture-critic の指摘

HIGH はなし。MEDIUM-1 は適用済み(上記)。残りは未対応の追跡項目:

- MEDIUM-2: T_DOKAJU に親チェックがない。バッチの配合と T_JISSEKI.HAIGO_NO の一致を確認していない(レガシーも同じ。今のデータは不変条件テストで整合を確認済み)。
- LOW-3: `BIN_ORDER[haigoNo]` が "constructor" などでプロトタイプのメンバを返す(キーは生成データのみ。`Object.hasOwn` で防げる)。
- LOW-4: `settei[i]` などの配列が短いと NULL になる。実行時の長さ確認がない(生成器は確認している)。
- LOW-5: 文を毎行 prepare している(初回起動の 1 回だけ。数 ms)。
- LOW-6: 生成器が件数(66 バッチ・536 行など)を確認しない。`gen_settei` に使われない変数がある。
- NIT-7: `data/*.ts` が生成器の出力と一致するかを見るテストがない。

## 確認していないこと

- .NET の実行結果との突き合わせ(実行していない)。
- 画面・帳票での見え方(後続フェーズ)。
- 実際の 2 プロセス同時起動(DbInit の追跡項目)。
