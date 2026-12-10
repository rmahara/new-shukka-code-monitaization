# Common/DbAccess 変換ノート

- 元: `legacy-shukka/Common/DbAccess.cs`(Microsoft.Data.Sqlite)
- 先: `modernized/legacy-shukka/Common/DbAccess/src/main/`(better-sqlite3 13.2.0 / TypeScript)
- 同等性の根拠: **トレース方式**。.NET は実行していない。「.NET はこう動く」はソースとドキュメントに基づく期待値で、実行で確かめたものではない。
- 参照した規則: RULE-036(移植しない)、RULE-062、RULE-066、RULE-116、RULE-138 ほか

## 対応表

| レガシー (DbAccess.cs) | 移植先 | 内容 |
|---|---|---|
| 接続文字列・DB の場所 | `dbPath.ts` `resolveDbPath` | `SHUKKA_DB_PATH` があればそれ、なければ `<cwd>/data/shukka.db`(D3) |
| 接続を開く | `openDatabase.ts` `openDatabase` | `foreign_keys = OFF` を明示(D5) |
| `P` (58-69) | `sqlParam.ts` `toSqlParam(s)` | RULE-066。D1・D2・D7・D8 |
| `Query` (76-108) | `sql.ts` `query` | 全行を返す。同名列は X, X1, X2…(GetRetsuMei 相当) |
| `Execute` | `sql.ts` `execute` | 影響行数 |
| `Scalar` | `sql.ts` `scalar` | 行なし = `undefined`、NULL = `null`(D4) |
| `RunInTransaction` (167-181) | `sql.ts` `runInTransaction` | RULE-116。D6・D9 |
| `ToStr` / `ToDecimal` / `ToInt` | `convert.ts` | 読み出し値の変換。RULE-062 |
| M_SETTEI の読み書き | `setteiStore.ts` `createSetteiStore` | Settei の `SetteiStore` を SQLite で実装。upsert は `ON CONFLICT DO UPDATE` |

## 意図した差異

| # | 内容 | 理由 |
|---|---|---|
| D1 | 小数の `number`・NaN・Inf は TypeError。小数は `Dec` で渡す | JS は 5 と 5.0 を区別できない。レガシーも double/float を拒否 |
| D2 | `Dec` は桁を持たず `3.30` が `"3.3"` で保存される | decimal.js の仕様。桁を保ちたい箇所は文字列(`toFixed(2)`)で渡す |
| D3 | DB は `data/shukka.db`(環境変数で変更可) | ユーザー承認(Q: DB の場所) |
| D4 | `scalar` は「行なし」と「NULL」を区別する | レガシーは区別が曖昧 |
| D5 | `foreign_keys = OFF` | better-sqlite3 は既定で ON。レガシーは OFF(Microsoft.Data.Sqlite 既定) |
| D6 | `(cn, tran)` ではなく同じ `db` を body に渡す | better-sqlite3 は接続単位でトランザクションを持つ |
| D7 | `Dec` の NaN・Inf は保存拒否(TypeError) | 不正値が TEXT 列に入るのを防ぐ |
| D8 | 安全な整数の `number` は `bigint` にして渡す(`-0` は 0) | レビュー H1。better-sqlite3 は number を REAL で束縛し、TEXT 列に `'5.0'` と入る |
| D10 | `runInImmediateTransaction`(`BEGIN IMMEDIATE`)を追加。DbInit のレビュー HIGH-3 で、遅延トランザクションは読んだ後の書き込みで待たずに SQLITE_BUSY になるため。D9 の検査は両方で共通 | 複数プロセスの同時起動で、読んでから書く処理に使う |
| D9 | `runInTransaction` の body に async 関数・Promise を返す関数を渡すと TypeError | レビュー H3。await 後の書込みがトランザクション外で自動コミットされる |

入れ子の `runInTransaction` は SAVEPOINT になる(レガシーは別接続でロック待ちになった)。改善側の差異として記録する。

## 移植しなかったもの

- `ToSuchiRetsu`(RULE-036): ユーザー判断「移植しない」。
- `DataTable`: `query` が `Row[]`(`Record<string, unknown>`)を返すので不要。
- `DbHojo`: 次のモジュールで扱う。

## 検証結果

- テスト: DbAccess 218件(全体 808件、全通過)。`tsc --noEmit` クリーン。
- equivalence cases executed: DbAccess のテスト 218件(トレース方式。比較対象は C# ソースから手で導いた期待値)。
- カナリア(壊して赤になることの確認):
  - FK を ON のまま → 4件失敗
  - `toInt` を half-even でなく四捨五入 → 3件失敗
  - upsert を `INSERT OR REPLACE` → 1件失敗
  - トランザクションなし → 6件失敗
  - 列名の重複解消なし → 3件失敗
  - `toDecimal` の 15桁丸めなし → 2件失敗
  - 小数の number を通す → 9件失敗
  - 行なしを null で返す → 1件失敗
  - Dec を `toString` で保存 → 2件失敗
  - Settei ストアが文字列化しない → 3件失敗
  - 空白文字列を null にしない → 3件失敗
  - レビュー H1 の修正前(整数 number をそのまま渡す) → 7件失敗
  - レビュー H3 の修正前(async 拒否なし) → 1件失敗(1行が残る)
- テスト作成時の修正: vitest は `it.each` の表に bigint を置けない(`big()` で包む)。`ISNULL` は SQLite の予約語(別名を `V_IS_NULL` に)。

## architecture-critic のレビュー結果

### 適用した (HIGH)

- **H1**: 整数 number を bigint にして渡す(D8)。TEXT 列の往復テストを追加。
- **H3**: async の body を拒否(D9)。型でも `Promise` を返す関数を弾く。

### 未対応・未検証として残す

- **H2 (HIGH, 未検証)**: Node 24 は未検証(PC は 22.18.0)。better-sqlite3 は caret 範囲(`^13.2.0`)。`@types/better-sqlite3@9.6.0` は実行時の 13.x と版が合わず、`sql.ts` の `as` で通している。→ Node 24 での全テスト実行と、better-sqlite3 の版固定を最終段で行う。
- M1: `toDecimal(number)` の丸めモードが暗黙(Marume の HALF_UP)。-0 が負のゼロの Dec になる。1e-30 のように桁が 28 を超える値は .NET で 0 になる可能性(未確認)。安全な整数は厳密に返すが、.NET の REAL は 15桁に切られる(JS では見分けられない)。
- M2: `toInt` の誤りは FormatException/OverflowException の区別なしの汎用 Error。
- M3: `toDecimal(string)` は .NET より厳しい(`.5`、`5.`、`1,000`、末尾符号を拒否)。Settei の `parseDecimal` と文法が二重。→ 実データ(M_SETTEI など)で確認し、一箇所にまとめる。
- M4: `query` の列順。`Object.fromEntries` は整数風の列名(`"1"`)を先頭に並べ替える。`DataTable` の列名重複解消は大小文字を区別しない(.NET は区別しない)。→ 画面で列順に依存する箇所が出たら `{columns, rows}` 形式を検討。
- M5: 2^53 を超える INTEGER は number で読むと丸まる(`safeIntegers` 未使用)。→ 出荷の連番・数量はこの範囲に入らない想定。DB 初期化時に検査するかを決める。
- M6: 依存の向き(`convert.ts` → Settei の `parseInt32`、`setteiStore.ts` → Settei の型)。→ `parseInt32` を Marume 側へ移す案。循環はなし。
- M7: `data/` ディレクトリは自動作成しない(DbInit で作る)。`process.cwd()` は Next.js で当てにならない。ハンドルを `globalThis` に持たず、HMR で毎回開く。`serverExternalPackages: ["better-sqlite3"]` を `next.config` に明示する。busy_timeout(better-sqlite3 既定 5 秒)と journal モードを決める。→ いずれも Web アプリを組む段階で対応。
- LOW: boolean・Date・Buffer は TypeError(L1)。キーに `@` を付けると Missing named parameter(L2)。`toStr` の指数表記が .NET と異なる(L3)。`Row` の型キャストが呼び出し側に出る(L7)。

## 次のモジュールへ

- DbHojo(Count/Exists)は `scalar` の返り値(number または `undefined`)を前提に作る。
- DbInit は `data/` の作成と `foreign_keys = OFF` 前提のスキーマ作成を担う。
- ShukkaKey の SQL 述語ヘルパ(MEDIUM 4)はデータ層で一本化し、`printf('%03d-%02d')` と `formatBangou` の一致を確認する。
