# ASSESSMENT — legacy-shukka

- 実施日: 2026-12-08
- 対象: `legacy/legacy-shukka`(→ `D:\_source\_work\hikiai\20261223-ai\legacy-shukka`、junction)
- 計測ツール: `scc 4.1.0`(bin/obj/publish/.git 除外)

## Executive Summary

生コン出荷管理の Windows デスクトップアプリ(C# / .NET 10 WinForms + SQLite)で、約 1.5 万行(コード 10,590 行・53 ファイル)の小規模な単一プロジェクトです。テストはなく、業務ロジックの多くが画面クラスに入っています。ただし SQL はパラメータ化されており、悪用できる脆弱性や資格情報のハードコードは見つかりませんでした(セキュリティ上のリスクは低い)。Web 化は「画面の作り直し + 計算・採番・帳票ロジックの移植」になるため、ロジックを先に仕様化してテストで固定してから作り直す進め方を推奨します。

## System Inventory

| 項目 | 内容 |
|---|---|
| 言語・規模 | C# 53 ファイル / 14,972 行(空白 1,054・コメント 3,328・コード 10,590)、複雑度合計 908 |
| ランタイム | `net10.0-windows`、WinForms |
| 依存 | `Microsoft.Data.Sqlite 10.0.15` のみ(既知の脆弱性なし) |
| ビルド | 単一 csproj + sln、`win-x64.pubxml`(自己完結・単一ファイル発行) |
| データストア | SQLite(`shukka.db`)。9 テーブル。DDL・移行・サンプルデータはコード内(`Common/DbInit*.cs`) |
| 連携 | 外部連携なし。帳票は GDI+ の印刷(納入書は「Microsoft Print to PDF」経由の PDF) |
| テスト | なし |
| 履歴 | git 7 コミット(2026-12-07〜12-08) |

複雑度の高いファイル: `Shukka/FrmDokaju.cs`(703 行・76)、`Report/TanniryoCalc.cs`(615 行・71)、`Master/FrmHaigo.cs`(687 行・66)、`Shukka/FrmYotei.cs`(581 行・49)、`Common/GamenUtil.cs`(40)、`Shukka/FrmJisseki.cs`(39)。

## Architecture at a Glance

図: `ARCHITECTURE.mmd`。パスは `src/LegacyShukka/` からの相対です。

| # | ドメイン | 主なファイル | 役割 |
|---|---|---|---|
| D1 | 起動・メニュー | `Program.cs`、`FrmMenu.cs` | `DbInit.Init()` の後に `FrmMenu` を起動し、7 画面を開く |
| D2 | DB アクセス基盤 | `Common/DbAccess.cs`、`DbHojo.cs` | 接続・パラメータ・Query/Execute |
| D3 | スキーマ初期化・移行 | `Common/DbInit.cs`、`DbInitIko.cs`、`DbInitIkoKey.cs`、`DbInitSample.cs` | DDL、旧版 DB の移行、サンプルデータ |
| D4 | 画面共通部品 | `GamenFont`、`GamenUtil`、`NyuryokuCheck`、`CodeComboRendo`、`ComboList` | フォント、入力検査、コンボ |
| D5 | キー・区分・丸め・設定 | `ShukkaKey.cs`、`ZairyoKbn.cs`、`Marume.cs`、`Settei.cs` | 出荷キー、材料区分、丸め、設定値 |
| D6 | マスタ保守 | `Master/FrmKeiyaku`、`FrmHaigo`、`FrmBin`、`HaigoHanei` | 契約・配合・ビンの 3 画面と配合表への反映計算 |
| D7 | 出荷業務 | `Shukka/FrmYotei`、`FrmJisseki`、`FrmDokaju` | 出荷予定・実績(伝票)・同荷重(バッチ) |
| D8 | 帳票共通 | `Report/ChohyoHojo.cs` | 用紙設定・座標補正・文字描画 |
| D9 | 帳票:納入書 | `Report/Nonyusho*`、`FrmNonyushoPreview` | 納入書の取得・レイアウト・印刷・PDF |
| D10 | 帳票:単位量(配合・誤差)一覧 | `Report/Tanniryo*`、`FrmTanniryoJoken`、`FrmTanniryoPreview` | 条件指定から計算・プレビュー・印刷(最大の計算エンジン) |

結合上の注意:
- マスタ画面(`FrmHaigo`、`FrmBin`)が帳票側の `TanniryoCalc` の静的メソッドを呼びます(`Master/FrmHaigo.cs:476,485,638`、`Master/FrmBin.Db.cs:135`)。ビン列の詰め順の定義が帳票側にあるためです。
- 出荷キー(出荷日+出荷No+枝番[+累計台数])のルールは `Common/ShukkaKey.cs` に集約され、15 ファイルから使われます。
- 構造上の不整合: `T_YOTEI_SHIJI`(出荷指示配合値)は画面からの INSERT/UPDATE が見当たりません(サンプル専用の可能性。`.cs` の grep に基づく)。`ShukkaKey.cs` と `TanniryoModel.cs` はファイル名と型名が一致しません。

## Production Runtime Profile

テレメトリなし(APM・バッチログなし)。

## Technical Debt(上位 10 件)

| # | 内容 | 場所 |
|---|---|---|
| 1 | テストがなく、採番・重複チェックなどの業務ルールが画面クラスに入っている | `Shukka/FrmYotei.cs:415-579`、`FrmDokaju.cs`、`FrmHaigo.cs`、`FrmJisseki.cs` |
| 2 | 複数 PC 同時利用を想定するコメントがあるのに、排他制御がない(`busy_timeout`・`journal_mode` なし、`Pooling=false`)。採番は `MAX+1` | `Common/DbAccess.cs:28-34`、`FrmYotei.cs:461-462,482,509` |
| 3 | 外部キー無効・インデックスなし・小数をすべて TEXT で保存 | `DbAccess.cs:33`、`DbInit.cs:42-149` |
| 4 | 起動のたびに移行コードが走り、毎回データを書き換える処理もある(`schema_version` なし) | `DbInit.cs:151-184`、`DbInitIko.cs:53-58` |
| 5 | 例外処理の重複と、ログを出さない共通ハンドラ | `GamenUtil.cs:54`、`Program.cs:17-21` |
| 6 | 納入書と単位量の印刷ボタン処理がほぼ同一 | `Report/FrmNonyushoPreview.cs:109-134`、`FrmTanniryoPreview.cs:177-202` |
| 7 | PDF 出力が UI スレッドの `Thread.Sleep` ポーリングと、外部プリンター名に依存 | `Report/NonyushoPrint.cs:141-144,233-244` |
| 8 | ハードコードされた設定(工場名初期値、フォント、DB パス、ビン数上限 13、出荷No 上限 999・枝番上限 99) | `DbInit.cs:215`、`GamenFont.cs:12`、`DbAccess.cs:21`、`FrmBin.cs:16`、`ShukkaKey.cs:17,20` |
| 9 | 接続管理が散在し、`Settei` がキャッシュなしで毎回クエリを発行する | `DbAccess.cs:78,128,149`、`Settei.cs:33,114-122` |
| 10 | DataTable/DataRow 中心で型付きモデルが少なく、旧型(REAL/INTEGER)の読み込み互換処理が残る | `DbAccess.cs:207-252` |

非推奨 API(`[Obsolete]`)、TODO/FIXME は見つかりませんでした。コメントは丁寧です。

## Security Findings

| ID | CWE | 重大度 | 場所 | 内容 |
|---|---|---|---|---|
| SEC-001 | CWE-306 / CWE-862 | Medium | `Program.cs:11-38`、`FrmMenu.cs` | ログイン・権限・監査ログがない。マスタ削除などを誰でも実行できる |
| SEC-002 | CWE-311 / CWE-732 | Medium | `Common/DbAccess.cs:21` | DB が平文で exe と同じフォルダにある(顧客名・住所・電話番号を含む) |
| SEC-003 | CWE-89(現状は悪用不可) | Low | `DbInit.cs:273`、`DbInitIko.cs:84-105`、`DbInitIkoKey.cs:62-224` | 識別子(列名・テーブル名)を連結して SQL を組み立てる。値は固定文字列かスキーマ由来 |
| SEC-004 | CWE-20 | Low | `Report/TanniryoCalc.cs:165-172` | 範囲指定の形式検証が呼び出し側任せ(注入はパラメータ化済みで不可) |
| SEC-005 | CWE-209 | Low | `Program.cs:19-20,30` | 例外メッセージと DB の絶対パスを画面に表示する |
| SEC-006 | CWE-73 | Low | `Report/FrmNonyushoPreview.cs:142-187` | PDF 保存先を利用者が選び、保存後に `Process.Start`。`.pdf` 以外は開かない |

- 資格情報の棚卸し: ハードコードされた資格情報は見つかりませんでした。よって `SECRETS.local.md` は作成していません。
- 依存の脆弱性: `Microsoft.Data.Sqlite 10.0.15` に既知の脆弱性なし。
- SQL: 画面入力はすべて `SqliteParameter` で渡されています。

Web 化に際して新たに生じる論点: 認証・認可(SEC-001)、HTTP 経由の入力検証(SEC-004)、エラー詳細の露出(SEC-005)、PDF の保存先制御(SEC-006)。

## Documentation Gaps(上位 5 件)

README は起動・発行手順のみ(21 行)で、業務仕様の文書はありません。新しく入る人に説明が必要な点:

1. 出荷キーの意味と採番(出荷日+出荷No+枝番+累計台数、No 日別採番、予定を親にしたキー、上限 999/99)
2. 単位量(配合・誤差)の計算式、丸め、桁数(設定の桁+1)、合否判定基準(`TanniryoCalc*.cs`、`Marume.cs`、`Settei.cs`)
3. ビン列の詰め順、材料区分、混合比率の扱い(`ZairyoKbn.cs`、`HaigoHanei.cs`、`FrmBin`)
4. `T_YOTEI_SHIJI` の入力経路と、`DbInit*.cs` の旧版移行がまだ必要か
5. 納入書・単位量帳票の座標レイアウトと、PDF 出力が「Microsoft Print to PDF」に依存すること

## Relative Scale

- コード行数: 10.59 KSLOC(scc。コメント・空行を除く)
- COCOMO 指数(`2.94 × KSLOC^1.10`): 約 39
- 他システムとの順位付けにだけ使う相対的な尺度です。工数・期間・費用の見積りではありません。

## Recommended Modernization Pattern

**Rebuild(Rearchitect 寄り)** → 第一候補は `/code-modernization:modernize-reimagine`、代替は `modernize-transform`。

WinForms から Web(TypeScript + SQLite)への移行は、画面技術が変わるため、版上げ(`uplift`)ではなく作り直しになります。規模は小さく依存も少ないので、機能の意図(ルール)を抜き出して Web 向けに再設計するほうが、画面クラスに入ったロジックをそのまま写すより良い結果になると考えます。ただしテストがないため、先に `extract-rules` で計算・採番・丸めのルールを Given/When/Then に落とし、それを新システムのテストにする必要があります。最大のリスクは単位量計算と丸め(D10・D5)と、複数 PC・排他を前提にした採番(D7)の再現性です。`transform` を選ぶ場合は、D10(帳票計算)・D5(キー・丸め)・D7(出荷業務)の順に 1 モジュールずつ移し、各モジュールを検証するのが現実的です。
