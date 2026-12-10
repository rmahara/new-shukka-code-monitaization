# Common/DbInit 変換ノート

- 元: `legacy-shukka/src/LegacyShukka/Common/DbInit.cs`(276行)
- 先: `modernized/legacy-shukka/Common/DbInit/src/main/`(`schema.ts`、`createTables.ts`、`initDatabase.ts`、`index.ts`)
- 規則: RULE-117(起動時の DB 作成。新規のときだけサンプルを入れる。全か無か。**判定を D6 で読み替え**)、RULE-139(スキーマの主キーと保存規約)、RULE-166(工場名の既定値)
- 同等性の根拠: **トレース方式**。.NET は実行していない。期待値は C# ソースから手で導いた。

## 対応表

| レガシー (DbInit.cs) | 移植先 | 内容 |
|---|---|---|
| `Init` 13-36 | `initDatabase.ts` `initDatabase(dbPath, insertSampleData)` | RULE-117。D1・D3・D4・D6・D7 |
| `YOSEKI_WARIMASHI_SHOKICHI`(DbInitSample.cs:17) | `defaults.ts` | `Dec` の 1.015。配合の画面(FrmHaigo)も使うので、サンプルに依存しないようここに置く(レビュー HIGH-4) |
| `CreateSql` 42-149 | `schema.ts` `CREATE_TABLE_SQL` | RULE-139。9 テーブルの `CREATE TABLE IF NOT EXISTS` |
| `CreateTables` 151-184 のうち現行定義の作成 | `createTables.ts` `createTables(db)` | 何度呼んでも壊れない |
| `AddSetteiIfNashi` 221-226、`KOJO_MEI_SHOKICHI` 215 | `createTables.ts` | RULE-166。`INSERT OR IGNORE` |

## 意図した差異

| # | 内容 | 理由 |
|---|---|---|
| D1 | `initDatabase` は終わったら接続を閉じる | レガシーは呼び出しごとに接続を開いて閉じる。接続を持ち続けるのはアプリ側の役割 |
| D3 | DB ファイルの親ディレクトリがなければ作る | DbAccess レビュー M7 への対応(ユーザー承認)。`:memory:` ではファイルを扱わない |
| D4 | サンプル投入は関数を引数で受ける | DbInit が 640 行のサンプルに依存しない(ユーザー承認)。アプリ起動側が DbInitSample とつなぐ |
| D5 | (DbAccess 由来)接続は `foreign_keys = OFF` | DbAccess の D5 |
| D6 | 「新しい DB」は「ファイルがない」ではなく「ユーザーのテーブルが 1 つもない」で、書き込みロックを取ったトランザクションの中で判定する。失敗しても DB ファイルは削除しない(空の DB が残り、次の起動でサンプルが入る)。サイズ 0 のファイルも新しい DB | レビュー HIGH-1(ユーザー承認)。レガシーのファイルの有無の判定では、複数のプロセスが同時に初回起動すると、負けた側が勝った側の完成済み DB を消す(レビュアーが再現)。RULE-117 の「DB ファイルがなければ」を「テーブルがなければ」に読み替える |
| D7 | トランザクションは `BEGIN IMMEDIATE`(`DbAccess` の `runInImmediateTransaction`)。他の書き込みがあれば busy タイムアウト(5 秒)まで待つ | レビュー HIGH-3。通常のトランザクションは、読んだ後の書き込みへの切り替えで、待たずに即 `SQLITE_BUSY` になる(7 ms で失敗を再現)。レガシーも遅延だったはずだが、複数ワーカーで起動するのは Web 版で新しく生じる |
| D8 | 後始末(接続を閉じる)の失敗は握りつぶし、元のエラーを隠さない | レビュー HIGH-2。ファイル削除をやめたので `rmSync` の失敗の経路は消えた |

## 移植しなかったもの(ユーザー決定: 旧版 DB の移行は移植しない)

- 列を足す処理 `AddRetsuIfNashi`(T_DOKAJU の KEIRYO_JIKOKU・RUIKEI_BATCH_NO、M_HAIGO の SAIKOTSUZAI_RITSU、M_BIN の BIN_KIGO、M_HAIGO_TANNI の HAIGO_RYO、T_JISSEKI の TOJITSU_RUIKEI_DAISU): RULE-131。現行の定義ではすべて最初から入っている。
- `IkoBatchNo`(RULE-018)、`IkoBinKigo`(RULE-037)、`IkoTojitsuRuikeiDaisu`(RULE-017)、HAIGO_RYO の初期値設定(RULE-016)。
- `IkoKey`、`IkoSuchiText` の呼び出し(`DbInitIkoKey.cs`・`DbInitIko.cs` も Q5 で移植しない)。RULE-019〜021、068、069、118、119、140 は旧版 DB の移行なので対象外。

## 固定していないもの

- 新規ファイルで `createTables` 自体が失敗するケース(きれいに失敗させる方法がなく、失敗時の削除はサンプル投入の失敗で確認した)。

## 検証結果

- テスト: DbInit 61件。全体 1134件が通り、`tsc --noEmit` もクリーン。
- equivalence cases executed: 61件(トレース方式)。
- カナリア(壊して赤になることの確認。D6 に合わせて作り直した):
  - 新しいかをファイルの有無で判定する(修正前の方式) → 4件失敗
  - 既存 DB でもサンプルを入れる → 3件失敗
  - 通常(遅延)のトランザクションにする(HIGH-3 の修正前) → 1件失敗
  - T_YOTEI の主キーから EDABAN を外す → 3件失敗
  - 工場名を `INSERT OR REPLACE` にする → 5件失敗
  - 終わっても接続を閉じない → 20件失敗
  - `YOSEKI_WARIMASHI_SHOKICHI` を number にする → 1件失敗
- 修正前(D6 の前)の実装では、失敗時にファイルを消さないカナリアが 5件、トランザクションなしのカナリアが 2件失敗していた。
- 同時起動の競合(HIGH-1)は、実際に 2 プロセスを動かす統合テストは置いていない(レビュアーが別スクリプトで再現した)。D6 は「判定がトランザクション内」であることをテーブルの有無のテスト(サイズ 0 のファイル、他が先にテーブルを作った DB)で固定した。

## architecture-critic のレビュー結果

DDL は 9 テーブルすべて、機械的な突き合わせでレガシーと同一(列名・順序・型・NOT NULL・DEFAULT・主キー)。

### 適用した(HIGH 4件)

- **HIGH-1**: 新しい DB の判定をテーブルの有無に変更し、失敗時のファイル削除をやめた(D6、ユーザー承認)。MEDIUM-1(サイズ 0 のファイル)も同時に解消した。
- **HIGH-2**: 後始末の失敗が元のエラーを隠さないようにした(D8)。
- **HIGH-3**: `DbAccess` に `runInImmediateTransaction` を追加し、`initDatabase` で使う(D7)。`runInTransaction` と同じ検査(async の body の拒否など)を共通化した。
- **HIGH-4**: `YOSEKI_WARIMASHI_SHOKICHI` を `Dec` で `defaults.ts` に置いた。

### 未対応(記録のみ)

- **MEDIUM-2(起動の契約)**: レガシーは Program.cs:24-33 で、失敗すると DB のパスと `ex.Message` をダイアログに出して終了する(RULE-123)。`initDatabase` の呼び出し側(Next.js の起動処理。`instrumentation.ts` など)で、サーバープロセスごとに 1 回呼び、失敗したらパスを含めて即座に落とす。→ アプリの起動処理を作る段階で対応(Phase 1 の最後)。
- **MEDIUM-3**: 同時起動の統合テストなし(上記)。
- **LOW-1**: `openDatabase` の `pragma` が例外を出すと接続が漏れる。実際には起きにくい。
- **LOW-2**: 失敗時の `-wal` / `-journal` の扱い。ファイルを消さなくなったので該当しない。WAL にする場合は別途検討。
- **LOW-3**: 失敗しても作ったディレクトリは消さない(無害)。
- **Nit**: `schema.ts` のコメントはレガシーから一部省いた。`createTables`・`CREATE_TABLE_SQL` の公開はテスト用。

## 次のモジュールへ

- **DbInitSample(640行)**: `insertSampleData(db: Db): void` を提供する(`initDatabase` の第 2 引数)。容積割増は `defaults.ts` の `YOSEKI_WARIMASHI_SHOKICHI`、工場名は `KOJO_MEI_SHOKICHI` を使う。サンプルの `M_SETTEI` は `INSERT OR REPLACE`(`createTables` が先に足した KOJO_MEI も上書きする)。
- **アプリの起動処理**: `initDatabase(resolveDbPath(), insertSampleData)` を、サーバープロセスごとに 1 回呼ぶ。失敗はパス付きで即終了(MEDIUM-2)。
