# Modernization Brief — legacy-shukka(生コン出荷管理)

- 作成日: 2026-12-08
- 移行先スタック: TypeScript(Node.js)+ SQLite の Web システム(`npm install` と起動コマンドだけで動く)
- 入力ファイルの更新時刻: `ASSESSMENT.md` 13:29 / `topology.json` 13:30 / `PREFLIGHT.md` 13:26 / `BUSINESS_RULES.md` 14:14 / `RULE_REVIEWS.json` 14:27(すべて 2026-12-08)
- `INTENT.md`・`DELTA_CATALOG.md`: なし(版上げではなく別技術への作り直しなので、DELTA_CATALOG は不要)

> **このブリーフは仮説です。** Phase 1 がパイロットで、そこで分かること(見落としていた依存、順序の入れ替え、環境の事実)で、このブリーフが修正されるのは想定どおりです。パイロット後の再生成は通常の手順です。
> **実行を操作するには、このファイルを編集してください。** 書き換えた基準は守られますが、チャットでの発言は基準になりません。

## 1. Objective

C# / .NET 10 WinForms + SQLite のデスクトップアプリ「生コン出荷管理」(コード 10,590 行・43 モジュール、テストなし)を、Windows 11 の PC に Node.js と git だけが入っていれば動く Web システム(TypeScript + SQLite)へ作り直す。計算(単位量・表面水補正・丸め・合否判定)と採番・削除ガードなどの業務ルールは、レガシーと同じ結果にする。テストがなく、計算ロジックが画面クラスに入っているため、先にルールを仕様(188 件、うち P0 は 17 件)にしてテストで固定してから作り直す。

## 2. Target Architecture

### 2.1 方針(要承認)

- **パターン**: Rebuild(別技術への作り直し)。**実行コマンドは `transform`**(1 モジュール単位の書き換え + テスト)にする。アセスメントは `reimagine` を第一候補にしたが、対象が 1 つのモノリスで規模が小さく、機能を変えずに移すのが目的なので、`transform` を勧める(Open Question 2)。
- **構成**: 1 プロセスの Web アプリ。ブラウザ → サーバー(API)→ SQLite ファイル。計算・採番・丸めは、画面から独立した純粋な TypeScript の関数(ドメイン層)に置き、単体テストで固定する。
- **Web フレームワークは未決定**(Open Question 1)。推奨は Next.js(画面と API を 1 つの `npm install` で持てるため)。ここでは Next.js を仮定して図と表を書く。

### 2.2 C4 Container

```mermaid
C4Container
  title legacy-shukka 移行後(Web システム)
  Person(user, "出荷係 / 品質管理 / 導入担当", "Windows 11 のブラウザを使う")
  System_Boundary(app, "出荷管理 Web システム(Node.js 1 プロセス)") {
    Container(ui, "画面(React)", "TypeScript", "メニュー、契約・配合・ビン、出荷予定・実績・同荷重、納入書・単位量帳票の条件指定とプレビュー")
    Container(api, "API", "TypeScript(Next.js route handlers)", "入力検査、業務サービス、採番、削除ガード")
    Container(domain, "ドメイン層", "TypeScript(純粋関数)", "丸め、単位量計算、表面水補正、合否判定、キー、配合反映")
    Container(pdf, "帳票生成", "TypeScript + PDF ライブラリ", "納入書・単位量一覧の PDF(日本語フォント)")
    ContainerDb(db, "shukka.db", "SQLite", "9 テーブル。初回起動で作成しサンプルデータを投入")
  }
  Rel(user, ui, "操作", "HTTP(localhost)")
  Rel(ui, api, "JSON", "HTTP")
  Rel(api, domain, "呼び出し")
  Rel(api, pdf, "帳票要求")
  Rel(api, db, "読み書き", "SQL(パラメータ化)")
  Rel(pdf, db, "読み取り")
```

### 2.3 レガシー → 移行先の対応

| レガシー(ドメイン) | 移行先 |
|---|---|
| D1 `Program`、`FrmMenu` | アプリのエントリ(初回起動で DB 作成)と、トップのメニュー画面 |
| D2 `DbAccess`、`DbHojo` | DB アクセス層(SQLite、パラメータ必須。小数は TEXT のまま扱うか決める) |
| D3 `DbInit`、`DbInitSample`(`DbInitIko`、`DbInitIkoKey`) | スキーマ作成とサンプルデータ投入。旧版 DB の移行コード(`Iko*`)は移植しない(Open Question 5) |
| D4 `GamenFont`、`GamenUtil`、`NyuryokuCheck`、`CodeComboRendo`、`ComboList` | 共通 UI 部品(コード入力 + 一覧選択のコンボ)と、入力検査関数 |
| D5 `ShukkaKey`、`ZairyoKbn`、`Marume`、`Settei` | ドメイン層(キー、材料区分、四捨五入、設定値の読み書き) |
| D6 `FrmKeiyaku`、`FrmHaigo`、`FrmBin`、`HaigoHanei` | 契約・配合・ビンの 3 画面と API、配合反映の純粋関数 |
| D7 `FrmYotei`、`FrmJisseki`、`FrmDokaju` | 出荷予定・実績(伝票)・同荷重の 3 画面と API |
| D8 `ChohyoHojo` | 帳票共通(用紙・座標・文字描画) |
| D9 `Nonyusho*`、`FrmNonyushoPreview` | 納入書の生成(PDF)とプレビュー画面 |
| D10 `Tanniryo*`、`FrmTanniryoJoken`、`FrmTanniryoPreview` | 単位量一覧の条件画面、計算(ドメイン層)、プレビュー、PDF |
| SQLite `shukka.db`(9 テーブル) | 同じ論理スキーマの SQLite(`M_KEIYAKU`、`M_HAIGO`、`M_HAIGO_TANNI`、`M_BIN`、`M_SETTEI`、`T_YOTEI`、`T_YOTEI_SHIJI`、`T_JISSEKI`、`T_DOKAJU`) |

### 2.4 確認用の一覧(実装前の確認事項)

**画面(レガシー 7 画面 + 2 プレビュー)**

| 区分 | 画面 | 移行先 |
|---|---|---|
| メニュー | `FrmMenu` | メニュー(トップ) |
| マスタ | `FrmKeiyaku`(契約)、`FrmHaigo`(配合 + 配合表単位量)、`FrmBin`(ビン) | 同名の 3 画面 |
| 出荷 | `FrmYotei`(出荷予定)、`FrmJisseki`(実績・伝票)、`FrmDokaju`(同荷重) | 同名の 3 画面 |
| 帳票 | `FrmTanniryoJoken`(条件)→`FrmTanniryoPreview`、`FrmNonyushoPreview`(実績画面から) | 条件画面 + プレビュー 2 つ |

**テーブル(9)**: マスタ 5(`M_KEIYAKU`、`M_HAIGO`、`M_HAIGO_TANNI`、`M_BIN`、`M_SETTEI`)、トランザクション 4(`T_YOTEI`、`T_YOTEI_SHIJI`、`T_JISSEKI`、`T_DOKAJU`)。

**計算**(P0): 丸め(RULE-002)、配合比率の配分(RULE-003)、納入書の累計量・水セメント比・水結合材比(RULE-004〜006)、表面水補正の順算・逆算(RULE-007〜010)、単位量〔A〕〔B〕と合否判定(RULE-011〜012)。ほかに採番(RULE-001)と削除ガード(RULE-041・042・044・107)、配合反映の整合チェック(RULE-043)。

**帳票(2)**: 納入書(A5。1 伝票ごと)、単位量(配合・誤差)一覧(条件指定で出力)。

### 2.5 Target versions

調べた日: 2026-12-08。Node.js と Next.js は Web 検索の結果(公式ページの本文は開けなかった)。npm の版はレジストリの `npm view`。

| Component | Version | Support ends | Checked(source, date) | Status |
|---|---|---|---|---|
| Node.js(採用: 必須) | 24(Active LTS) | 2028-04-30(iojs/LTS の記録。変更の可能性あり) | nodejs.org の Releases、github.com/iojs/LTS(検索結果)、2026-12-08 | supported |
| Node.js(この PC の現行) | 22.18.0(Maintenance LTS) | 未確認 | nodejs.org の Releases で「Maintenance LTS」とだけ確認。終了日は取得できず | unverified(終了日は nodejs.org/about/releases で要確認) |
| TypeScript | 7.0.2(npm の `latest`) | none published | npm レジストリ、2026-12-08。公式の 7.0 正式告知は検索で確認できず | supported(版は Next.js・vitest との互換を Phase 1 で確認) |
| Next.js(採用する場合) | 16.5.1(npm の `latest`) | 2027-10-21(複数の二次サイトの値。nextjs.org/support-policy で要確認) | npm レジストリ + 検索結果、2026-12-08 | supported |
| React | 19.3.1(npm の `latest`) | none published | npm レジストリ、2026-12-08 | supported |
| SQLite ドライバ | better-sqlite3 13.2.0(`engines.node >= 22`) | none published | npm レジストリ、2026-12-08 | supported |
| テスト | vitest 5.1.2 | none published | npm レジストリ、2026-12-08 | supported |
| PDF 生成 | pdfkit 0.21.0 | none published | npm レジストリ、2026-12-08 | supported |
| 入力検証 | zod 4.6.7 | none published | npm レジストリ、2026-12-08 | supported |

Node.js は 24 LTS を必須にすると決定した(Open Question 3)。この PC の Node は 22.18.0 のため、ここでの開発・テストは 22.18.0 で行い、`engines` の警告が出る(better-sqlite3 は Node 22 以上で動く)。24 での確認は未実施として、最終ノートに記録する。

## 3. Phased Sequence

順序は、依存が少なく危険が小さいものから先(strangler fig)。ただし、マスタ画面が帳票側の `TanniryoCalc` の静的メソッド(ビン数上限・ビン列の詰め順)を呼ぶ逆向き依存があるため、**計算エンジンをマスタ画面より前**に置く。

```mermaid
flowchart LR
  P1["Phase 1 基盤(パイロット)<br/>DB・キー・丸め・設定"] --> P2["Phase 2 計算エンジン<br/>単位量計算・配合反映"]
  P2 --> P3["Phase 3 アプリ殻とマスタ<br/>メニュー・契約・配合・ビン"]
  P3 --> P4["Phase 4 出荷業務<br/>予定・実績・同荷重"]
  P4 --> P5["Phase 5 帳票<br/>納入書・単位量一覧"]
```

Phase 1 のパイロットは、`Common/Marume`(RULE-002)から始める。最も単純で、以降のすべての計算が使うため、そこでテスト基盤・レガシーとの突き合わせの手順が確立できる。

#### Phase 1 — 基盤(パイロット)
Command: /code-modernization:modernize-transform
Modules: Common/Marume, Common/ShukkaKey, Common/ZairyoKbn, Common/Settei, Common/NyuryokuCheck, Common/DbAccess, Common/DbHojo, Common/DbInit, Common/DbInitSample, Common/DbInitIko, Common/DbInitIkoKey
Scale: M
Risk: Medium; (1) 小数を TEXT で持つ仕様と SQLite の比較・並べ替えの食い違い(`CAST ... AS NUMERIC` が必須)→ ドメイン層で `decimal` 相当の扱い(整数化または文字列演算)を決め、テストで固定する。(2) サンプルデータの再現漏れ → `DbInitSample.cs` を行単位で突き合わせる。
Entry criteria:
- [x] 本ブリーフの承認(Approval Block)が済んでいる
- [x] Open Question 1〜3(フレームワーク、Node の版、突き合わせ方法)が決まっている
- [x] 最初の 1 件(パイロット)に `Common/Marume`(RULE-002)が選ばれている
- [x] `legacy/legacy-shukka` の内容を変更していない(読み取りのみ)
Exit criteria:
- [x] RULE-002(丸め)と RULE-001(採番)、`ShukkaKey` のキー規則のテストが通る
- [x] 初回起動で DB とサンプルデータが作られ、レガシーの `DbInitSample.cs` と件数・主要な値が一致する
- [x] `Iko*`(旧版移行)の扱いが Open Question 5 の決定どおりになっている
- [x] `npm install` と起動コマンドだけで起動する(空のメニューまで)

#### Phase 2 — 計算エンジン
Command: /code-modernization:modernize-transform
Modules: Report/TanniryoCalc, Report/TanniryoCalc.Inji, Report/TanniryoCalc.Junsan, Report/TanniryoModel, Master/HaigoHanei
Scale: L
Risk: High; (1) 順算・逆算・表面水補正・合否判定の式と丸めの順序の取り違え → 各ルールの Given/When/Then と手計算例をそのままテストにし、`TanniryoCalc.cs` を行単位で突き合わせる。(2) 空欄(null)と 0 の区別、境界値(合否は両端を含む) → null/0/境界のケースを必ずテストに入れる。
Entry criteria:
- [x] Phase 1 の Exit criteria がすべて満たされている
- [x] P0 ルール RULE-003、007〜012 の確認(RULE_REVIEWS.json で `confirmed`)が済んでいる
- [x] 突き合わせ方法(Open Question 3)で使うサンプル入力が用意されている(DbInitSample の 36 伝票。各モジュールの tools/extract_expected.py が独立に抽出)
Exit criteria:
- [x] RULE-003、007、008、009、010、011、012 のテストがすべて通る(手計算例と一致)
- [x] 逆算・順算の組み合わせでの往復テスト(例: 設定値 → 実測 → 配合値)が追加されている(Report/TanniryoCalc/src/test/keisanRoundTrip.test.ts)
- [x] 計算は画面・DB に依存しない純粋関数として呼べる(keisan / hanei は DB・UI を import しない。DB 読み込みは別モジュール TanniryoYomikomi)

#### Phase 3 — アプリ殻とマスタ
Command: /code-modernization:modernize-transform
Modules: Program, FrmMenu, Common/GamenFont, Common/GamenUtil, Common/CodeComboRendo, Common/ComboList, Master/FrmKeiyaku, Master/FrmBin, Master/FrmBin.Db, Master/FrmHaigo, Master/FrmHaigo.Db
Scale: L
Risk: Medium; (1) 配合画面(`FrmHaigo.cs` 1,237 行)の入力・反映・登録の状態遷移の取りこぼし → RULE-043(登録時の整合チェック)と RULE-003 を API のテストで固定する。(2) 画面の入力制約(最大桁数など)は `Designer.cs` にあり、ルール抽出の対象外 → Designer を読んで検証ルールに起こす。
Entry criteria:
- [x] Phase 2 の Exit criteria がすべて満たされている
- [x] 画面一覧(§2.4)が承認されている(全体計画の承認 2026-12-09 に含まれる)
- [x] `*.Designer.cs` の入力制約(`MaxLength` など)を読む手順が決まっている(画面ごとに legacy-analyst が Designer.cs から入力項目・MaxLength・既定値を抜き出して `analysis/legacy-shukka/specs/` に書き、各モジュールの計画で検証ルールにする)
Exit criteria:
- [x] RULE-042、043、044、107(削除ガード・整合チェック)のテストが通る
- [x] 契約・配合・ビンの登録・更新・削除が API 経由で動く(実サーバーに curl で確認済み)
- [x] メニューから 3 マスタ画面が開く(リンクとページのビルド・HTTP 応答は確認。ブラウザでの操作は未確認)

#### Phase 4 — 出荷業務
Command: /code-modernization:modernize-transform
Modules: Shukka/FrmYotei, Shukka/FrmJisseki, Shukka/FrmJisseki.Db, Shukka/FrmDokaju, Shukka/FrmDokaju.Db
Scale: XL
Risk: High; (1) 採番と複数行のトランザクション(`FrmYotei` の予定登録、削除時の実績チェック)→ RULE-001、RULE-041 をテストで固定。レガシーは排他制御なし(許容と確認済み)。(2) 同荷重(`FrmDokaju.cs` 1,188 行)の複雑な入力・計算 → ルールカードごとにテストを書く。
Entry criteria:
- [x] Phase 3 の Exit criteria がすべて満たされている
- [x] Open Question 9(`T_YOTEI_SHIJI` の入力経路)が決まっている(画面入力なしのまま移す。全体計画の承認に含む)
Exit criteria:
- [x] RULE-001(採番)、RULE-041(実績がある予定は削除不可)のテストが通る
- [x] 予定 → 実績 → 同荷重の一連の入力が、画面から最後まで通る(API は実サーバーで確認、画面の操作はブラウザで未確認)
- [x] 実績画面から納入書のプレビューを開く入口がある(帳票は Phase 5。リンク先 `/nonyusho` は Phase 5 で作る)

#### Phase 5 — 帳票と仕上げ
Command: /code-modernization:modernize-transform
Modules: Report/ChohyoHojo, Report/NonyushoData, Report/NonyushoLayout, Report/NonyushoPrint, Report/FrmNonyushoPreview, Report/FrmTanniryoJoken, Report/TanniryoJokenCheck, Report/FrmTanniryoPreview, Report/TanniryoPrint, Report/TanniryoPrint.Hyo, Report/TanniryoLayout
Scale: L
Risk: High; (1) PDF の見た目(座標・日本語フォント)の再現。私の環境では見た目を目で確認できない → 座標・文字列の中間表現をテストで固定し、見た目は人が UAT で確認する(Open Question 6)。(2) RULE-004〜006(累計量・水セメント比・水結合材比)の桁・丸め → 手計算例をテストにする。
Entry criteria:
- [x] Phase 4 の Exit criteria がすべて満たされている
- [x] 帳票の作り方(Open Question 6)が決まっている(pdfkit。全体計画の承認に含む)
Exit criteria:
- [x] RULE-004、005、006 のテストが通る (全体 4826 件通過。2026-12-09 確認)
- [x] 納入書と単位量一覧の PDF が生成され、レイアウトの中間表現のテストが通る (実サーバーで PDF 取得 200・%PDF。見た目は PNG 化して目視。ブラウザ表示は未確認)
- [x] 起動用のバッチファイル(ASCII のみ・CRLF)ができている (`start-shukka.bat`: 非 ASCII 0 件・CRLF を確認)
- [ ] `docs/phase2-notes.md` に、確認できたことと、確認できていないこと(PDF の見た目、画面操作)が書かれている

## 4. Business Walkthroughs

| ペルソナ | 何が起きるか | レガシーのモジュール | 置き換える Phase |
|---|---|---|---|
| 出荷係 | **出荷の受付から納入書まで**: 起動 → 契約・配合を選んで出荷予定を登録 → 実績(伝票)を入力 → 同荷重を入力 → 納入書をプレビューして印刷・PDF 保存 | `Program`、`FrmMenu`、`FrmYotei`、`ComboList`、`ShukkaKey`、`FrmJisseki`、`FrmDokaju`、`Nonyusho*` | Phase 3(起動・メニュー)、4(予定・実績・同荷重)、5(納入書) |
| 品質管理担当 | **配合を整えて単位量一覧を出す**: ビン設定 → 配合を登録し配合表単位量へ反映 → 一覧の条件指定 → 計算・プレビュー → 印刷 | `FrmBin`、`ZairyoKbn`、`FrmHaigo`、`HaigoHanei`、`FrmTanniryoJoken`、`TanniryoCalc`、`Marume`、`Settei`、`TanniryoPrint`、`TanniryoLayout` | Phase 1(区分・丸め・設定)、2(計算・反映)、3(ビン・配合)、5(一覧の画面・印刷) |
| 導入担当 | **初回起動で使える状態にする**: 起動すると DB とサンプルデータが自動で作られ、メニューが開く | `Program`、`DbAccess`、`DbInit`、`DbInitIko`、`DbInitIkoKey`、`DbInitSample` | Phase 1 |

## 5. Behavior Contract

P0 ルール 17 件。移行後の各 Phase が出荷される前に、レガシーと同じ結果であることをテストで示す必要がある。出典は `BUSINESS_RULES.md`(各カードの `file:line`)。

| ルール | 内容 | 確度 | 人の確認 | Phase |
|---|---|---|---|---|
| RULE-001 | 伝票No・日別累計台数の採番(最大+1。排他なしは許容) | Medium | confirmed | 4 |
| RULE-002 | 四捨五入(0 から離れる向き) | High | — | 1 |
| RULE-003 | 配合比率による単位量の配分(最後のビンが残りを受ける) | Medium | confirmed | 2 |
| RULE-004 | 納入書の累計出荷量 | High | — | 5 |
| RULE-005 | 水セメント比 | High | — | 5 |
| RULE-006 | 水結合材比 | High | — | 5 |
| RULE-007 | 順算の表面水補正(骨材と水) | Medium | confirmed | 2 |
| RULE-008 | 実測重量からの逆算 | Medium | confirmed | 2 |
| RULE-009 | 逆算値のバッチ容量加重平均 | High | — | 2 |
| RULE-010 | 順算: 計画値から設定値へ | Medium | confirmed | 2 |
| RULE-011 | 単位量〔A〕〔B〕の計算 | High | — | 2 |
| RULE-012 | 〔B〕と〔A〕の差と合否判定(丸めた差、両端を含む) | Medium | confirmed | 2 |
| RULE-041 | 実績がある予定は削除不可 | High | — | 4 |
| RULE-042 | 配合削除のガードとカスケード | High | — | 3 |
| RULE-043 | 登録時の「単位量へ反映」整合チェック | Medium | confirmed | 3 |
| RULE-044 | 契約が使用中なら削除不可 | High | — | 3 |
| RULE-107 | 配合(mix)削除のガードとカスケード | High | — | 3 |

- 確度が High 未満だった 7 件は、すべて人が `confirmed` にした。ブロッカーは残っていない。
- 「確認」が `—` の 10 件は、確度 High(別のエージェントが引用行を検証済み)。人は個別には見ていない。
- P0 以外(P1・P2)で SME 確認が要るものが 54 件ある。方針は Open Question 8。

## 6. Validation Strategy

.NET SDK が無い前提で、レガシーを動かさずに検証する(Open Question 3 で変えられる)。

| Phase | 方法 |
|---|---|
| 1 基盤 | 特性テスト(丸め・キー・採番)、サンプルデータとの突き合わせ(`DbInitSample.cs` と件数・値) |
| 2 計算エンジン | **ルールカードの Given/When/Then と手計算例をそのままテスト化**、境界・null・0 のケース、プロパティテスト(往復、合計が保たれるなど) |
| 3 マスタ | API のテスト(削除ガード、整合チェック)、画面の手動 UAT |
| 4 出荷業務 | API のテスト(採番、削除ガード)、一連の入力の手動 UAT |
| 5 帳票 | レイアウト中間表現のテスト(座標・文字列)、計算値のテスト、**PDF の見た目は人が UAT で確認** |

テストの数は最終ノートに記録する。計算ロジックのカバレッジは 80% 以上を目標にする。

## 7. Open Questions

実装に入る前に、あなたが決めること。

- [x] **1. Web フレームワーク**: 推奨は Next.js(画面 + API を 1 つで持てる)。代替は、軽量なサーバー(Fastify など)+ Vite の画面。どちらにするか
  - 決定(2026-12-08): Next.js
- [x] **2. 実行コマンド**: 全 Phase を `transform`(推奨。モジュール単位の書き換え + テスト)にするか、`reimagine`(新アーキテクチャを 2 回の承認付きで組む)にするか
  - 決定(2026-12-08): 全 Phase を `transform`
- [x] **3. 検証方法と Node の版**: (a) 依頼どおり手計算とサンプルデータで突き合わせる(推奨は継続)か、この PC にある .NET 10 SDK で、scratch にコピーしたレガシーの計算部分を実行して突き合わせるか(`legacy-shukka/` は変更しない)。(b) Node は 24 LTS を必須にするか、この PC にある 22.18.0 以上を許すか(22 の終了日は未確認)
  - 決定(2026-12-08): (a) 手計算とサンプルデータでの突き合わせのみ(.NET では実行しない)。(b) Node.js は 24 LTS を必須にする(この PC は 22.18.0 のため、ビルド時に版の警告が出る。後述)
- [x] **4. `publish/shukka.db` の扱い**: レガシーが出力したサンプル DB が `legacy-shukka/publish/` にある。依頼は「仕様はソースコードだけから」なので、読まずに `DbInitSample.cs` だけを正とするか、突き合わせ用に使ってよいか
  - 決定(2026-12-08): `publish/shukka.db` は突き合わせに使ってよい(変更はしない)
- [x] **5. 旧版 DB の移行コード(`DbInitIko`、`DbInitIkoKey`)**: 新システムは新規 DB から始めるため、移植しない方針(推奨)でよいか
  - 決定(2026-12-08): 推奨どおり。`DbInitIko`・`DbInitIkoKey` は移植しない
- [x] **6. 帳票(PDF)の作り方**: サーバー側で PDF ライブラリ(pdfkit)+ Windows の日本語フォントで、レガシーの座標を再現する(推奨)か、ブラウザの印刷(HTML/CSS)にするか。見た目の合否は、人の目で確認が必要
  - 決定(2026-12-08): 推奨どおり。pdfkit + Windows の日本語フォントでレガシーの座標を再現。見た目は人が確認
- [x] **7. 認証と公開範囲**: レガシーには認証がない(SEC-001)。新システムも認証なし、`localhost` のみで待ち受ける(推奨)でよいか。複数 PC から使う想定があるか
  - 決定(2026-12-08): 推奨どおり。認証なし、localhost のみで待ち受ける
- [x] **8. P1・P2 の SME 確認事項 54 件**: 個別に聞かず、コードの挙動を仕様とし、疑問点は `docs/phase2-notes.md` に残す方針(推奨)でよいか
  - 決定(2026-12-08): 推奨どおり。コードの挙動を仕様とし、疑問は `docs/phase2-notes.md` に残す
- [x] **9. `T_YOTEI_SHIJI`(出荷指示配合値)**: 画面からの入力経路がなく、サンプル投入と削除、計算での読み取りだけ。移行後も同じにする(推奨)か、入力画面を追加するか
  - 決定(2026-12-08): 推奨どおり。移行後も同じ(入力画面は足さない)
- [x] **10. 小数の扱い**: レガシーは小数を TEXT で保存している。移行後も TEXT のまま(推奨。値の同一性が保てる)か、整数化などにするか
  - 決定(2026-12-08): 推奨どおり。TEXT のまま保存する

## 8. Approval Block

```
Approved by: ユーザー(対話の確認ダイアログで回答)  Date: 2026-12-08
Approval covers: Full plan
(Phase 1: 2026-12-08 / Phases 2 に続く Phase 3〜5 の一括承認: 2026-12-09、ユーザーが確認ダイアログで「Phase 3〜5 を一括で承認して進める」と回答)
```
