# 単位量計量印字記録(単位量一覧)の条件指定画面・プレビュー・印刷 仕様書

- 作成: ソース(`legacy-shukka/src/LegacyShukka/`)の読み取りのみ。.NET は実行していない。事実のみ。API 案・推測なし。曖昧な点は末尾「未確定」に列挙。
- 略称(`LegacyShukka/` 相対、`Report/` は省略): `Jok` = `FrmTanniryoJoken.cs`、`JokDes` = `FrmTanniryoJoken.Designer.cs`、`Chk` = `TanniryoJokenCheck.cs`、`Pre` = `FrmTanniryoPreview.cs`、`PreDes` = `FrmTanniryoPreview.Designer.cs`、`Prt` = `TanniryoPrint.cs`、`Hyo` = `TanniryoPrint.Hyo.cs`、`Lay` = `TanniryoLayout.cs`、`Hojo` = `Report/ChohyoHojo.cs`(描画補助。対象外だが呼び出されるため読んだ)、`Mdl` = `TanniryoModel.cs`、`Inji` = `TanniryoCalc.Inji.cs`、`Calc` = `TanniryoCalc.cs`、`GU` = `Common/GamenUtil.cs`、`GF` = `Common/GamenFont.cs`、`NC` = `Common/NyuryokuCheck.cs`、`Sett` = `Common/Settei.cs`、`DbA` = `Common/DbAccess.cs`、`DbI` = `Common/DbInit.cs`、`DbS` = `Common/DbInitSample.cs`、`Key` = `Common/ShukkaKey.cs`。
- 単位: 画面の位置・サイズはピクセル(デザイナー 9pt 基準。実行時は 14pt に拡大)。帳票の座標・寸法は 1/100 インチ(PrintDocument の既定単位)、文字はポイント。
- 計算本体(`TanniryoCalc*.cs`、`TanniryoModel.cs`)は TypeScript に移行済み(`modernized/legacy-shukka/Report/{TanniryoCalc,TanniryoInji,TanniryoModel,TanniryoYomikomi}`)。本書は「どの関数をどの引数で呼ぶか」と、印字される文字列・桁の規則だけを書き、計算式は書かない。

## 0. 概要

- 流れ: 出力条件画面(`FrmTanniryoJoken`)で出荷日・出荷No・合否判定基準・差の桁を指定 →「プレビュー」→ 設定保存 → 対象の伝票(`DenpyoKey`)一覧を取得 → モーダルでプレビュー画面(`FrmTanniryoPreview`)を開く → プレビュー画面が全伝票を計算して `TanniryoPrint`(PrintDocument)で A4 縦に描く。印刷はプレビュー画面の「印刷」から(印刷ダイアログ → `PrintDocument.Print()`)。
- **PDF 保存の機能・保存ファイル名の規則は、対象 8 ファイルにも呼び出す共通部にも存在しない**(2 章、未確定 1)。`PrintDocument.DocumentName` が `単位量計量印字記録`(Prt:65)なのが、ファイル名に関わる唯一の値。
- 計算・印字行生成の呼び出し(移行済み): `TanniryoCalc.GetDenpyoList(DateTime from, DateTime to, string? noFrom, string? noTo)`(Jok:108)、`TanniryoCalc.Sakusei(DenpyoKey)`(Pre:70)、`TanniryoKekka.ToInjiGyo()`(Prt:86)、`TanniryoKekka.HyojiRetsu` / `.KetsugoHani` / `.BatchJikoku` / `.Header` / `.Keikoku`、`TanniryoCalc.KEISAN_SHIKI`、`TanniryoCalc.FormatSuchi(decimal?, int)`(Prt:226-227)。TS 側の対応: `getDenpyoList(db,…)`(TanniryoYomikomi/denpyoList.ts)、`sakusei(db, key)`(yomikomi `sakusei`)、`makeInjiGyo(kekka)`、`KEISAN_SHIKI`、`formatSuchi(value, keta)`。

---

## 1. 条件指定画面(FrmTanniryoJoken)

### 1.1 フォーム

- タイトル(Text): `単位量計量印字記録 出力条件`(MessageBox のタイトルも同じ `Text`)。
- ClientSize 460x360(9pt 基準)、`FormBorderStyle=FixedDialog`、MaximizeBox=false、MinimizeBox=false、`StartPosition=CenterParent`、Font `MS UI Gothic` 9pt(charset 128)→ コンストラクターで `GamenFont.Tekiyo(this)` により 14pt(`GamenFont.FONT_SIZE`)にし、`AutoScaleMode.Font` で部品を拡大。Load 時に作業領域に収める(GF:`OsameruSagyoRyoiki`)。
- `CancelButton = btnClose`(Esc で閉じる)。`AcceptButton` なし(Enter で「プレビュー」は押されない)。
- IME: どのコントロールにも `ImeMode` の指定なし(既定)。TextBox の KeyDown・Validating・FormClosing の設定なし。
- 状態変数: `_txtKijun`(TextBox 6 個の配列。添字 0 = 材料区分 1 セメント … 5 = 区分 6 混和剤)のみ。「変更あり」等の状態なし。

### 1.2 入力項目(位置は 9pt 基準。すべて親フォーム直下、または `grpKijun` 内の相対座標)

| コントロール | ラベル(原文) | 位置(x,y) | サイズ(幅x高) | MaxLength | 配置 | TabIndex | 既定値 |
|---|---|---|---|---|---|---|---|
| `dtpShukkaBiFrom`(DateTimePicker, Format=Short) | `出荷日`(`lblShukkaBi` (20,24) 41x12 Tab0) | (100,20) | 120x19 | - | - | 1 | 出荷実績の最小日(1.3) |
| `dtpShukkaBiTo`(同) | `～`(`lblKara1` (228,24) 17x12 Tab2) | (252,20) | 120x19 | - | - | 3 | 出荷実績の最大日(1.3) |
| `txtShukkaNoFrom` | `出荷No`(`lblShukkaNo` (20,56) 41x12 Tab4) | (100,52) | 120x19 | 9 | 左 | 5 | 空 |
| `txtShukkaNoTo` | `～`(`lblKara2` (228,56) 17x12 Tab6) | (252,52) | 120x19 | 9 | 左 | 7 | 空 |
| `chkKijunInji`(CheckBox, AutoSize) | `合否判定基準を印字する` | (22,102) | 150x16 | - | - | 9 | チェックあり(Checked=true) |
| `txtKijun1` | `セメント`(`lblKijun1` (16,28) 47x12 Tab0)、後ろに `%`(`lblPct1` (154,28) 11x12 Tab2) | (90,24) | 60x19 | 6 | 右 | 1 | M_SETTEI `HANTEI_KIJUN_1`(1.3) |
| `txtKijun2` | `混和材`(`lblKijun2` (16,58) 41x12 Tab3)、`%`(`lblPct2` (154,58) 11x12 Tab5) | (90,54) | 60x19 | 6 | 右 | 4 | `HANTEI_KIJUN_2` |
| `txtKijun3` | `水`(`lblKijun3` (16,88) 17x12 Tab6)、`%`(`lblPct3` (154,88) 11x12 Tab8) | (90,84) | 60x19 | 6 | 右 | 7 | `HANTEI_KIJUN_3` |
| `txtKijun4` | `細骨材`(`lblKijun4` (216,28) 41x12 Tab9)、`%`(`lblPct4` (354,28) 11x12 Tab11) | (290,24) | 60x19 | 6 | 右 | 10 | `HANTEI_KIJUN_4` |
| `txtKijun5` | `粗骨材`(`lblKijun5` (216,58) 41x12 Tab12)、`%`(`lblPct5` (354,58) 11x12 Tab14) | (290,54) | 60x19 | 6 | 右 | 13 | `HANTEI_KIJUN_5` |
| `txtKijun6` | `混和剤`(`lblKijun6` (216,88) 41x12 Tab15)、`%`(`lblPct6` (354,88) 11x12 Tab17) | (290,84) | 60x19 | 6 | 右 | 16 | `HANTEI_KIJUN_6` |
| `txtGosaKeta` | `差の小数桁`(`lblGosaKeta` (16,120) 65x12 Tab18)、後ろに `（0～2）`(`lblGosaKetaHani` (126,120) 53x12 Tab20) | (90,116) | 30x19 | 1 | 右 | 19 | M_SETTEI `GOSA_INJI_KETA`(既定 0) |

- 上表の `txtKijun*`・`txtGosaKeta` と各ラベルは `grpKijun`(GroupBox、Text `合否判定基準（±%）`、位置 (20,130)、サイズ 420x170、TabIndex 10、TabStop=false)の子。座標は GroupBox 内の相対値。
- その他のラベル: `lblShukkaNoSetsumei`(位置 (100,76)、サイズ 329x12、Tab8、ForeColor=GrayText、Text `001、001-01、001-01-02 の形（空欄のときは条件にしません）`)、`lblKijunSetsumei`(`grpKijun` 内 (16,146)、281x12、Tab21、GrayText、Text `「プレビュー」を押したときに設定として保存します`)。ラベルはすべて AutoSize=true。
- 日付ピッカーの MinDate/MaxDate は指定なし(.NET 既定)。表示形式は `Short`(OS の短い日付形式)。
- `grpKijun` 内のタブ順: 材料区分 1,2,3 の入力欄(Tab 1,4,7) → 4,5,6(Tab 10,13,16) → 差の桁(Tab 19)。親フォームのタブ順: 日付 From(1) → To(3) → 出荷No From(5) → To(7) → チェック(9) → `grpKijun`(10) → プレビュー(11) → 閉じる(12)。ラベルは `TabStop` の対象外だが TabIndex 値は上表のとおり。

### 1.3 ボタン

| コントロール | 原文ラベル | 位置 | サイズ | TabIndex | 動作 |
|---|---|---|---|---|---|
| `btnPreview` | `プレビュー` | (250,316) | 90x28 | 11 | 1.5 |
| `btnClose` | `閉じる` | (350,316) | 90x28 | 12 | `Close()` のみ(確認なし)。CancelButton |

有効・無効の切り替えなし(常に押せる)。

### 1.4 初期表示(`FrmTanniryoJoken_Load` → `ShokiHyoji()`、Jok:30-62)

2 つの処理を別々の try で実行し、失敗したメッセージを溜め、Load で 1 件ずつ `MessageBox.Show(msg, Text, OK, Error)`。

1. `SetShokiShukkaBi`(Jok:68-81): SQL(1)を実行。行があれば `GamenUtil.ToHizuke(BI_MIN)` / `(BI_MAX)`(`yyyy-MM-dd` の厳密パース、失敗は null)、null なら今日。行がない・両方 NULL なら今日~今日。値は `GamenUtil.GetHaniNaiHizuke(dtp, 日付)` で DateTimePicker の MinDate~MaxDate に収めて設定。
   - 失敗時メッセージ: `出荷日の初期表示に失敗しました。\n` + ex.Message
2. `HyojiSettei`(Jok:84-92): `i = 0..5` で `Settei.GetHanteiKijun(i + 1)` を `ToString("0.############", InvariantCulture)` で `_txtKijun[i]` に、`Settei.GosaInjiKeta.ToString(InvariantCulture)` を `txtGosaKeta` に設定。キーが無い・数値でない場合は基準 0(→ `0`)、差の桁 0。
   - 失敗時メッセージ: `合否判定基準と差の桁の表示に失敗しました。\n` + ex.Message
- 1 が失敗しても 2 は実行する。フォーカスの明示指定なし(TabIndex 最小の入力欄 = `dtpShukkaBiFrom` が初期フォーカスになるかは .NET 既定動作で、ソースに指定なし)。

### 1.5 「プレビュー」(`btnPreview_Click`、Jok:98-123)

1. `CheckNyuryoku(out kijun[], out gosaKeta)`(1.6)が false なら中止(保存もしない)。
2. try:
   1. `HozonSettei(kijun, gosaKeta)`(1.7): M_SETTEI に保存。
   2. `TanniryoCalc.GetDenpyoList(dtpShukkaBiFrom.Value.Date, dtpShukkaBiTo.Value.Date, txtShukkaNoFrom.Text, txtShukkaNoTo.Text)`。出荷No は Trim 前の生の文字列を渡す(関数側で空白のみ→ null、Trim)。
   3. 件数 0 なら `MessageBox.Show("条件に合う出荷実績がありません。", Text, OK, Information)` して終了(設定は保存済み)。
   4. `using var frm = new FrmTanniryoPreview(denpyoList, chkKijunInji.Checked); frm.ShowDialog(this);`
3. catch (Exception ex): `MessageBox.Show("プレビューの準備に失敗しました。\n" + ex.Message, Text, OK, Error)`。
- プレビュー画面が閉じたあと、条件画面は何も更新しない(開いたまま、入力値そのまま)。

#### プレビューへ渡す値

| 引数 | 値 |
|---|---|
| `denpyoList`(`IReadOnlyList<DenpyoKey>`) | `GetDenpyoList` の結果(出荷日・出荷No・枝番・累計台数の昇順。`DenpyoKey(ShukkaBi: string "yyyy-MM-dd", ShukkaNo: int, Edaban: int, RuikeiDaisu: int)`)。1 件以上 |
| `isKijunInji`(bool) | `chkKijunInji.Checked` |

渡さないもの: 設定した基準値・差の桁(プレビュー側が `Sakusei` の中で M_SETTEI から再読込する)、会社名(プレビュー側が `Settei.KaishaMei` で読む)。

### 1.6 入力検査(`CheckNyuryoku`、Jok:140-168。この順、最初のエラーで中断)

エラーは `ShowError(msg, ctl)`: `MessageBox.Show(msg, Text, OK, **Warning**)` → `ctl.Focus()` → false。全選択はしない。

| 順 | 検査 | 呼び出し | エラーメッセージ(原文) | フォーカス |
|---|---|---|---|---|
| 1 | 出荷日の範囲 | `TanniryoJokenCheck.CheckShukkaBi(dtpFrom.Value, dtpTo.Value)`。`from.Date > to.Date` ならエラー(同日は可) | `出荷日の開始が終了より後になっています。` | `dtpShukkaBiFrom` |
| 2a | 出荷No の形(From → To の順に、空白でない方だけ Trim して検査) | `TanniryoJokenCheck.CheckShukkaNo(from, to)`。正規表現 `^[0-9]{3}(-[0-9]{2,3}){0,2}$` に合わなければエラー | `出荷No は 001、001-01、001-01-02 の形（出荷No、出荷No-枝番、出荷No-枝番-伝票No）で入力してください。` | `txtShukkaNoFrom`(To の誤りでも From に移る) |
| 2b | 出荷No の前後 | 両方入力(空白でない)のときだけ。Trim 後の短い方の長さ `n` までを `string.CompareOrdinal(開始, 0, 終了, 0, n)` で比べ、開始が大きければエラー(例: 開始 `002-01`・終了 `002` は n=3 で等しいのでエラーにしない) | `出荷No の開始が終了より後になっています。` | `txtShukkaNoFrom` |
| 3 | 合否判定基準 ×6(セメント、混和材、水、細骨材、粗骨材、混和剤の順) | `TanniryoJokenCheck.TryParseKijun(text, out kijun[i])`。空白のみは不可。`NumberStyles.AllowDecimalPoint | AllowLeadingWhite | AllowTrailingWhite`、InvariantCulture の `decimal.TryParse` で、値 ≥ 0 | `合否判定基準（` + 項目名 + `）は 0 以上の数値を入力してください。` 項目名(`KIJUN_MEI`): `セメント` `混和材` `水` `細骨材` `粗骨材` `混和剤` | 該当 `txtKijun{i+1}` |
| 4 | 差の小数桁 | `TanniryoJokenCheck.TryParseGosaKeta(text, out keta)`。`NumberStyles.AllowLeadingWhite | AllowTrailingWhite` の `int.TryParse`(符号不可)、`0 ≤ 値 ≤ 2`(`GOSA_KETA_MIN=0`、`GOSA_KETA_MAX=2`) | `差の小数桁は 0～2 の整数を入力してください。`(`～` は全角 U+FF5E) | `txtGosaKeta` |

- 数値の形の細部: 基準は `1.`・`.5` も `TryParse` 上は通る(小数点のみ許可、符号・桁区切り・指数は不可)。検査 3・4 は空欄をエラーにする(検査 2 は空欄を許す)。
- 出荷日は DateTimePicker なので書式エラーはない。

### 1.7 設定保存(`HozonSettei`、Jok:179-186)

`Settei.SetHanteiKijun(i + 1, kijun[i])`(i = 0..5)→ `Settei.SetValue("GOSA_INJI_KETA", gosaKeta.ToString(InvariantCulture))`。1 回ずつ別の接続・別のトランザクションで UPSERT(7 回。まとめたトランザクションはない)。基準値は `decimal.ToString(InvariantCulture)` で保存(入力の小数桁のまま。`1.50` → `"1.50"`)。キーは `HANTEI_KIJUN_1`〜`HANTEI_KIJUN_6`。

### 1.8 状態遷移

- 画面を開く → Load(1.4) → 入力可能(状態は 1 つ)。
- 「プレビュー」: 検査失敗 → 同画面(フォーカス移動)/ 検査成功 → 設定保存 → 0 件: 情報メッセージ → 同画面 / 1 件以上: プレビューを ShowDialog(モーダル、閉じると同画面に戻る)/ 例外: エラーメッセージ → 同画面。
- 「閉じる」または Esc → 画面終了。

### 1.9 SQL 原文(この画面が直接・間接に発行するもの)

| # | 発行元 | SQL 原文 |
|---|---|---|
| J1 | `SetShokiShukkaBi`(Jok:70) | `SELECT MIN(SHUKKA_BI) AS BI_MIN, MAX(SHUKKA_BI) AS BI_MAX FROM T_JISSEKI` |
| J2 | `Settei.GetString`(Sett:`GetHanteiKijun`×6 + `GosaInjiKeta`×1 = 初期表示で 7 回) | `SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @SETTEI_KEY` |
| J3 | `Settei.SetValue`(保存で 7 回) | `INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@SETTEI_KEY, @SETTEI_CHI) ON CONFLICT(SETTEI_KEY) DO UPDATE SET SETTEI_CHI = excluded.SETTEI_CHI` |
| J4 | `TanniryoCalc.GetDenpyoList`(Calc:163-181) | `SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU FROM (  SELECT J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU) AS DENPYO_KEY  FROM T_JISSEKI J WHERE J.SHUKKA_BI BETWEEN @BI_FROM AND @BI_TO) WHERE (@NO_FROM IS NULL OR substr(DENPYO_KEY, 1, length(@NO_FROM)) >= @NO_FROM) AND (@NO_TO IS NULL OR substr(DENPYO_KEY, 1, length(@NO_TO)) <= @NO_TO) ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU` |

- J4 のパラメータ: `@BI_FROM`・`@BI_TO` は `yyyy-MM-dd`(InvariantCulture)、`@NO_FROM`・`@NO_TO` は `IsNullOrWhiteSpace` なら NULL、そうでなければ Trim 値。`DenpyoKey.BangouSql("J")` は `printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU)`(Key)。
- 接続: `DbAccess` は呼び出しごとに接続を開き(`Pooling=false`、`ForeignKeys=false`、`ReadWriteCreate`)閉じる。DB ファイルは既定で exe と同じフォルダの `shukka.db`。

### 1.10 例外メッセージ(まとめ)

| 場所 | 文言(原文) | アイコン |
|---|---|---|
| Load 出荷日 | `出荷日の初期表示に失敗しました。\n{ex.Message}` | Error |
| Load 設定 | `合否判定基準と差の桁の表示に失敗しました。\n{ex.Message}` | Error |
| プレビュー 0 件 | `条件に合う出荷実績がありません。` | Information |
| プレビュー例外 | `プレビューの準備に失敗しました。\n{ex.Message}` | Error |
| 検査エラー | 1.6 | Warning |

---

## 2. プレビュー画面(FrmTanniryoPreview)

### 2.1 フォームとコントロール

- タイトル: `単位量計量印字記録 プレビュー`。ClientSize 1000x700(9pt 基準)、**WindowState=Maximized**、MinimumSize 660x300、`StartPosition=CenterParent`、Font `MS UI Gothic` 9pt → `GamenFont.Tekiyo` で 14pt。`CancelButton = btnClose`(Esc で閉じる)。`AcceptButton` なし。FormBorderStyle は指定なし(既定の Sizable)。
- コンストラクター(引数 2 つ): `denpyoList` が null なら `ArgumentNullException`。`cmbBairitsu` に 6 項目を追加し `SelectedIndex = 0`、`HyojiPage()`(0 / 0 表示)、`Shown` を購読。デザイナー用の引数なしコンストラクターは `(空配列, true)`。
- 保持: `_denpyoList`、`_isKijunInji`、`_print`(`TanniryoPrint?`)、`_keikoku`(警告文 or null)。

| コントロール | 種類 | 位置(x,y) | サイズ | Dock | TabIndex | 備考 |
|---|---|---|---|---|---|---|
| `pnlTool` | Panel | (0,0) | 1000x40 | Top | 0 | ツールバー。子は下の 7 個 |
| `ppcPreview` | PrintPreviewControl | (0,40) | 1000x660 | Fill | 1 | `AutoZoom=true`、`UseAntiAlias=true`、`StartPageChanged` 購読 |
| `lblBairitsu` | Label(AutoSize) | (12,14) | 41x12 | - | 0 | Text `拡大率` |
| `cmbBairitsu` | ComboBox(`DropDownList`) | (60,10) | 100x20 | - | 1 | 項目は 2.2 |
| `btnMae` | Button | (180,6) | 80x28 | - | 2 | Text `前ページ` |
| `lblPage` | Label | (264,6) | 70x28 | - | 3 | Text 初期 `0 / 0`、TextAlign=MiddleCenter(AutoSize なし) |
| `btnTsugi` | Button | (338,6) | 80x28 | - | 4 | Text `次ページ` |
| `btnInsatsu` | Button | (450,6) | 80x28 | - | 5 | Text `印刷` |
| `btnClose` | Button | (536,6) | 80x28 | - | 6 | Text `閉じる` |

(`pnlTool`・`ppcPreview` の TabIndex は親フォーム直下での順。)

### 2.2 拡大率(`cmbBairitsu`、Pre:14-22,122-139)

項目(表示 → 倍率): `全体表示` → 0(AutoZoom)、`50%` → 0.5、`75%` → 0.75、`100%` → 1、`150%` → 1.5、`200%` → 2。初期選択は `全体表示`。
`SelectedIndexChanged`: 範囲外の添字は無視。倍率 ≤ 0 なら `ppcPreview.AutoZoom = true`。そうでなければ `AutoZoom = false` かつ `Zoom = 倍率`。

### 2.3 ページ送りと表示(Pre:141-171)

- `btnMae_Click`: `StartPage > 0` なら `StartPage--`。`btnTsugi_Click`: `StartPage < PageSu - 1` なら `StartPage++`。`PageSu` は `_print?.PageSu ?? 0`。
- `ppcPreview_StartPageChanged` → `HyojiPage()`。
- `HyojiPage()`: `genzai = (PageSu == 0) ? 0 : Math.Min(StartPage, PageSu - 1) + 1`。`lblPage.Text = genzai + " / " + PageSu`(例 `1 / 3`)。`btnMae.Enabled = genzai > 1`、`btnTsugi.Enabled = genzai < PageSu`、`btnInsatsu.Enabled = PageSu > 0`。
- 1 ページずつ表示(PrintPreviewControl の Rows/Columns は既定のまま、指定なし)。

### 2.4 表示の準備(`FrmTanniryoPreview_Load`、Pre:65-82)

try:
1. `kekkaList = _denpyoList.Select(TanniryoCalc.Sakusei).ToList()` — 全伝票を先に計算(プレビュー描画中に DB 例外を出さないため)。伝票ごとに SQL P1〜P6(2.8)が走る。
2. `_keikoku = GetKeikokuMessage(kekkaList)`(2.5)。
3. `_print = new TanniryoPrint(kekkaList, Settei.KaishaMei, _isKijunInji)`(`Settei.KaishaMei` = M_SETTEI `KAISHA_MEI`)。
4. `ppcPreview.Document = _print.Document; ppcPreview.StartPage = 0; HyojiPage()`。

catch (Exception ex): `MessageBox.Show("帳票の作成に失敗しました。\n" + ex.Message, Text, OK, Error)` → `Close()`(画面を閉じて条件画面へ戻る)。計算が 1 件でも失敗すると全体が出ない。

### 2.5 警告(`Shown`、Pre:85-109)

`_keikoku != null` なら `MessageBox.Show(this, _keikoku, Text, OK, **Warning**)`(プレビューは開いたまま)。
`GetKeikokuMessage`: 各結果の `Keikoku`(`IReadOnlyList<string>`)の各 `msg` を 1 行 `{Header.ShukkaBi} 出荷No {Header.ShukkaNo} の伝票No {Header.DenpyoNo}: {msg}`(`ShukkaBi` は `yyyy-MM-dd` のまま)にし、1 件もなければ null。あれば全文:

```
動荷重に値があるのに帳票に出していないビンがあります。そのビンの値は、計・〔A〕〔B〕・判定にも入れていません。

{行}\n{行}…
```

(先頭文の後に空行、行は `\n` 区切り。)

### 2.6 印刷(`btnInsatsu_Click`、Pre:177-202)

- `_print == null` または `PageSu == 0` なら何もしない。
- `new PrintDialog { Document = _print.Document, UseEXDialog = true, AllowSomePages = false, AllowSelection = false }` → `ShowDialog(this)` が OK 以外なら中止 → `_print.Document.Print()`(全ページ。範囲指定・選択印刷は不可)。
- 捕捉する例外: `InvalidPrinterException` / `Win32Exception` / `InvalidOperationException` のみ。`MessageBox.Show("印刷できませんでした。\n" + ex.Message, Text, OK, Error)`。他の例外は捕捉しない。
- 印刷時の用紙・向き: `QueryPageSettings` で毎ページ `Landscape=false`、`ChohyoHojo.SetYoshi(e.PageSettings, PaperKind.A4)`(プリンターの用紙一覧に A4 があればそれを選ぶ。なければ変更しない。プリンターが無い場合の `InvalidPrinterException` は握りつぶす)。部数・プリンター選択は PrintDialog 任せ。

### 2.7 閉じる

- `btnClose_Click` → `Close()`(確認なし)。
- `FormClosed`: `ppcPreview.Document = null; _print?.Dispose(); _print = null`(`Dispose` は 3 イベントの購読解除と `PrintDocument.Dispose()`)。

### 2.8 PDF 保存・保存ファイル名

- 該当する機能・ボタン・ダイアログ・コードは対象ファイルにない(`SaveFileDialog`、PDF 出力、ファイル書き出しの呼び出しなし)。規則を書くべき保存ファイル名は存在しない。
- 唯一のファイル名に関わる値: `PrintDocument.DocumentName = "単位量計量印字記録"`(Prt:65)。プリンタードライバー側(例: PDF 仮想プリンター)がこれを既定のファイル名に使うかはドライバー依存でソースから分からない(未確定 1)。

### 2.9 プレビューが発行する SQL(`Sakusei(DenpyoKey)` = 伝票ごとに 1 回ずつ。移行済みの読み込み部。呼び出し形のみ)

| # | 発行元 | SQL 原文 |
|---|---|---|
| P1 | `YomikomiHeader`(Calc:`YomikomiHeader`) | `SELECT J.SHUKKA_BI, K.SEKOSHA_MEI, K.GENBA_MEI, J.HAIGO_NO, H.YOBIKATA, J.SHA_BAN, J.SEIZO_RYO, J.RUIKEI_DAISU, J.HATSU_JIKOKU, H.YOSEKI_WARIMASHI FROM T_JISSEKI J LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD LEFT JOIN M_HAIGO H ON H.HAIGO_NO = J.HAIGO_NO WHERE J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN AND J.RUIKEI_DAISU = @RUIKEI_DAISU`(行がなければ `InvalidOperationException("出荷日 {日} の出荷No {No-枝番} の伝票No {n} の出荷実績がありません。")`) |
| P2 | `YomikomiShukkaShiji` | `SELECT BIN_NO, SHIJI_RYO FROM T_YOTEI_SHIJI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND SHIJI_RYO IS NOT NULL` |
| P3 | `YomikomiBin` | `SELECT BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO FROM M_BIN ORDER BY BIN_NO` |
| P4 | `YomikomiHaigoTanni` | `SELECT BIN_NO, TANNI_RYO FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO ORDER BY BIN_NO` |
| P5 | `YomikomiDokaju` | `SELECT BATCH_NO, BIN_NO, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU, KEIRYO_JIKOKU FROM T_DOKAJU WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU ORDER BY BATCH_NO, BIN_NO` |
| P6 | `Settei.GetHanteiKijunAll`(6 回)+ `Settei.GosaInjiKeta`(1 回)+ 画面で `Settei.KaishaMei`(1 回) | J2 と同じ SQL(`SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @SETTEI_KEY`) |

条件画面 J1〜J4 + プレビュー P1〜P5 で、**重複を除いた SQL は 9 本**(J2 と P6 は同一)。

### 2.10 例外メッセージ(まとめ)

| 場所 | 文言(原文) | アイコン | 後処理 |
|---|---|---|---|
| Load(計算・準備) | `帳票の作成に失敗しました。\n{ex.Message}` | Error | `Close()` |
| Shown(警告あり) | 2.5 の全文 | Warning | 開いたまま |
| 印刷 | `印刷できませんでした。\n{ex.Message}` | Error | 開いたまま |

---

## 3. 印刷レイアウト(TanniryoLayout / TanniryoPrint / TanniryoPrint.Hyo)

### 3.1 用紙・単位・フォント・線

| 項目 | 値 | 出典 |
|---|---|---|
| 用紙 | A4 縦。幅 `A4_TATE_HABA` = 827、高さ `A4_TATE_TAKASA` = 1169(1/100 インチ)。`Landscape=false`(DefaultPageSettings と QueryPageSettings の両方)。`PaperKind.A4` を選ぶ | Lay:35-37、Prt:66,110-111 |
| 単位 | 1/100 インチ(PrintDocument の Graphics 既定)。文字は `GraphicsUnit.Point` | Prt:141 |
| 余白 | 左右 `YOHAKU_YOKO` = 40、上下 `YOHAKU_TATE` = 35。`Naka` = (kami.Left+40, kami.Top+35) 〜 (kami.Right−40, kami.Bottom−35) | Lay:39-41,183 |
| 実際の描画領域 | `DrawPage` は `e.PageBounds`(実際の用紙)から `Naka` を作る。A4 のとき `Naka` = 左 40、上 35、右 787、下 1134、幅 747、高さ 1099 | Prt:125,157 |
| 原点補正 | プリンター出力時のみ `TranslateTransform(-HardMarginX, -HardMarginY)`(プレビューは補正なし) | Hojo:`HoseiGenten` |
| フォント名 | `MS Gothic`(等幅)。すべて `FontStyle.Regular`、ただし「不合格」のセルだけ `Bold` | Prt:14,306-319 |
| タイトル文字 | 14pt(`TITLE_FONT_SIZE`)。`TITLE` = `単位量計量印字記録`、2 ページ目以降の同一伝票は `単位量計量印字記録（つづき）`(`TSUZUKI` = `（つづき）`) | Lay:48、Prt:17,27 |
| ヘッダー・ページ・会社名 | 9pt(`HEADER_FONT_SIZE`) | Lay:50 |
| 表の文字(本文) | 標準 8pt(`HONBUN_FONT_SIZE`)。実際は `HonbunFontSize = Max(5, 8 × Min(tateBairitsu, yokoBairitsu))`。下限 5pt(`HONBUN_FONT_SIZE_MIN`) | Lay:52-54,222 |
| 列見出し(材料名・ビン記号) | `RetsuMidashiFontSize = 8 × yokoBairitsu(見出し文字列, retsuHaba)`(下限なし。1 以下) | Lay:215 |
| 計算式の説明 | 7pt(`SHIKI_FONT_SIZE`) | Lay:95 |
| 外枠・列見出しの下の線 | 太さ `WAKU_HABA` = 1.2、黒、実線 | Prt:20 |
| ブロックの区切り・欄の区切り | 太さ `SEN_HABA` = 0.6、黒、実線 | Prt:22 |
| ブロック内の行の区切り | 太さ `TENSEN_HABA` = 0.4、黒、`DashPattern = {2, 2}`(ペン幅の倍数単位) | Prt:24、Hyo:94 |
| 不合格を囲む枠 | 太さ `FUGOKAKU_WAKU_HABA` = 1、黒、文字との間 `FUGOKAKU_WAKU_SUKIMA` = 1.5 | Hyo:11-13 |
| 文字色 | 黒(`Brushes.Black`)。塗りつぶし・背景色・画像なし | Hojo |

### 3.2 寸法定数(1/100 インチ。`TanniryoLayout`)

| 定数 | 値 | 意味 |
|---|---|---|
| `TITLE_TAKASA` | 36 | タイトルの帯(タイトル・ページ・会社名)の高さ |
| `HEADER_GYO_TAKASA` | 16 | ヘッダー 1 行の高さ |
| `HEADER_GYO_SU` | 4 | ヘッダー行数 |
| `HEADER_ATO_SUKIMA` | 6 | ヘッダーと表の間 |
| `MIDASHI_TAKASA` | 30 | 列見出しの高さ(材料名とビン記号の 2 段、各 15) |
| `GYO_TAKASA` | 13.5 | 表の 1 行の標準の高さ |
| `TATE_BAIRITSU_MIN` | 0.8 | 縦倍率の下限 |
| `ZAIRYO_HABA` | 160 | 材料(行の見出し)欄の幅 |
| `TANNI_HABA` | 34 | 単位欄の幅 |
| `BATCH_HABA` | 18 | バッチ欄の幅 |
| `RETSU_HABA_MAX` | 72 | 材料列の幅の上限 |
| `SERU_YOHAKU` | 3 | セルの左右の余白 |
| `SHIKI_GYO_TAKASA` | 11 | 計算式の説明 1 行の高さ |
| `SHIKI_MIDASHI_TAKASA` | 14 | 見出し「計算式」の高さ |
| `SHIKI_ATO_SUKIMA` | 8 | 表と計算式の間 |
| `SHIKI_RETSU_SU` | 2 | 計算式の説明の段数 |
| `HEADER_KOMOKU_HABA`(Prt:249) | 56 | ヘッダーの項目名の幅 |
| 許容誤差(`MakeGyoIchi` の `GOSA`) | 0.01 | ページ送り判定 |
| 許容誤差(`MakeShiki`) | 0.01 | 計算式が入るかの判定 |

### 3.3 紙面の並びと領域(A4。`Keisan` で計算。`Naka` = L 40, T 35, R 787, B 1134)

| 領域 | x | y | 幅 | 高さ | 備考 |
|---|---|---|---|---|---|
| `TitleRect` | 40 | 35 | 747 | 36 | タイトル(全体中央)、ページ(上半分)、会社名(下半分) |
| `HeaderRect` | 40 | 71 | 747 | 64(16×4) | 下端 135 |
| `MidashiRect` | 40 | 141(= 135 + 6) | `HyoRight − 40` | 30 | 下端 171。右端 = `HyoRight` |
| 表の行領域 | 40 | 171 〜(`HyoBottom`) | `HyoRight − 40` | 可変 | 1 ページの下限は `Naka.Bottom` = 1134 |
| 計算式 `ShikiRect` | 40 | 表の最後の下端 + 8、入らなければ次ページの `MidashiRect.Top`(141) | 747 | 14 + `ceil(式の数/2)` × 11 | 3.9 |

- `TanniX` = `Naka.Left + 160` = 200、`BatchX` = `Naka.Left + 160 + 34` = 234、`retsuLeft` = `Naka.Left + 160 + 34 + 18` = 252。
- 材料列の幅 `RetsuHaba`: 印字列数 `N` = 0 なら 72、それ以外は `Min(72, (Naka.Right − 252) / N)`。全列同じ幅。`RetsuX[i] = 252 + RetsuHaba × i`、`HyoRight = 252 + RetsuHaba × N`。N = 9 のとき `RetsuHaba` = 59.444…(535/9)、N ≤ 7 のとき 72(7 列で 535/7=76.4 → 72)。
- 縦倍率: `aki = Naka.Bottom − MidashiRect.Bottom`(= 963)、`hitsuyo = 行数 × 13.5`、`tateBairitsu = (hitsuyo ≤ aki) ? 1 : Max(0.8, aki / hitsuyo)`。行の高さ = `13.5 × tateBairitsu`。
- 横倍率 `YokoBairitsu(文字列群, retsuHaba)`: 使える幅 `retsuHaba − 6`、最大の見積り幅 `saidai` = 各文字列の `SuiteiHaba(文字, 8pt)` の最大。`saidai ≤ 幅` または `saidai ≤ 0` なら 1、それ以外は `幅 / saidai`。`SuiteiHaba` = `文字数(ASCII 0x20〜0x7E と半角カナ U+FF61〜U+FF9F は 0.5、それ以外 1) × fontSize / 72 × 100`。本文用は全行の全 `Atai` 文字列、列見出し用は全列の `Midashi` と `BinKigo`。

### 3.4 ヘッダー(`DrawHeader`、Prt:208-259。`GetHeaderKomoku`)

`GetHeaderKomoku(hidari, migi, gyo)` の矩形: x = `40 + 747 × hidari`、y = `71 + 16 × gyo`、幅 = `747 × (migi − hidari)`、高さ 16。項目名は左 56 幅の矩形、値はその右(`meiRect.Right` 〜 `r.Right − 3`)。どちらも `DrawMoji`(1 行、縦中央、Near=左寄せ、フォント 9pt、最小サイズ 5pt。3.8)。

| 行 | 項目名(原文。空白を含む) | 値 | hidari〜migi | 項目矩形 x, y, 幅, 高さ | 項目名の矩形 | 値の矩形 |
|---|---|---|---|---|---|---|
| 0 | `出荷日付` | `Header.ShukkaBi`(`yyyy-MM-dd` なら `yyyy/MM/dd` に変換、それ以外はそのまま) | 0〜0.25 | 40, 71, 186.75, 16 | 40, 71, 56, 16 | 96, 71, 127.75, 16 |
| 0 | `施工者名` | `SekoshaMei` | 0.25〜0.75 | 226.75, 71, 373.5, 16 | 226.75, 71, 56, 16 | 282.75, 71, 314.5, 16 |
| 0 | `配合番号` | `HaigoNo` | 0.75〜1 | 600.25, 71, 186.75, 16 | 600.25, 71, 56, 16 | 656.25, 71, 127.75, 16 |
| 1 | `出荷No` | `ShukkaNo`(`出荷No-枝番`。例 `001-01`) | 0〜0.25 | 40, 87, 186.75, 16 | 40, 87, 56, 16 | 96, 87, 127.75, 16 |
| 1 | `現 場 名`(全角スペースではなく半角スペース 1 つずつ) | `GenbaMei` | 0.25〜0.75 | 226.75, 87, 373.5, 16 | 226.75, 87, 56, 16 | 282.75, 87, 314.5, 16 |
| 1 | `呼 び 方` | `Yobikata` | 0.75〜1 | 600.25, 87, 186.75, 16 | 600.25, 87, 56, 16 | 656.25, 87, 127.75, 16 |
| 2 | `伝票No` | `DenpyoNo`(累計台数の数字。累計台数なしは空) | 0〜0.25 | 40, 103, 186.75, 16 | 40, 103, 56, 16 | 96, 103, 127.75, 16 |
| 2 | `車    番`(半角スペース 4 つ) | `ShaBan` | 0.25〜0.5 | 226.75, 103, 186.75, 16 | 226.75, 103, 56, 16 | 282.75, 103, 127.75, 16 |
| 2 | `製 造 量` | `TanniryoCalc.FormatSuchi(SeizoRyo, 2)`(小数 2 桁。null は空) | 0.5〜0.75 | 413.5, 103, 186.75, 16 | 413.5, 103, 56, 16 | 469.5, 103, 127.75, 16 |
| 2 | `容積割増` | `FormatSuchi(YosekiWarimashi, 3)`(小数 3 桁) | 0.75〜1 | 600.25, 103, 186.75, 16 | 600.25, 103, 56, 16 | 656.25, 103, 127.75, 16 |
| 3 | `発 時 刻` | `HatsuJikoku` | 0.25〜0.5 | 226.75, 119, 186.75, 16 | 226.75, 119, 56, 16 | 282.75, 119, 127.75, 16 |
| 3 | `時    刻`(半角スペース 4 つ) | `string.Join("  ", BatchJikoku)`(バッチごとの計量時刻を半角スペース 2 つで連結) | 0.5〜1 | 413.5, 119, 373.5, 16 | 413.5, 119, 56, 16 | 469.5, 119, 314.5, 16 |

(上の座標は `Naka` = 40/787(A4)で計算。ヘッダー行 3 の左端(0〜0.25)は項目なし。)

### 3.5 タイトルとページ(`DrawTitle`、Prt:196-206)

| 要素 | 矩形(x, y, 幅, 高さ) | 文字列 | フォント | 配置 |
|---|---|---|---|---|
| タイトル | 40, 35, 747, 36 | `単位量計量印字記録`(同一伝票の 2 ページ目以降は `単位量計量印字記録（つづき）`) | 14pt | 中央(Center)、縦中央 |
| ページ | 40, 35, 747, 18(`TitleRect.Height / 2`) | `P. ` + 通し番号(`InvariantCulture`) | 9pt | 右寄せ(Far) |
| 会社名 | 40, 53, 747, 18 | `Settei.KaishaMei`(M_SETTEI `KAISHA_MEI`。null は空) | 9pt | 右寄せ(Far) |

通し番号は 1 から始まり、全伝票を通して 1 ページごとに +1。「つづき」は `kekkaPage > 0`(伝票内の 2 ページ目以降)。

### 3.6 列(印字する材料列)

- 帳票は 15 の列位置(材料 13 + 細骨材計 + 粗骨材計)を内部に持つ(`TanniryoCalc.RETSU_SU` = 15。細骨材計 = 7、粗骨材計 = 11)が、**印字するのは `HyojiRetsu` = 使用中(`Shiyo`)で計(`IsKei`)でない列だけ**。1 伝票で最大 13 列(区分ごとの列数上限: セメント 1、混和材 2、水 1、細骨材 3、粗骨材 3、混和剤 3)。計の 2 列と使わない列は紙面に列として出ない(3.9 の結合セルで計の値だけ出る)。
- 列の並び = 15 列の位置順(セメント → 混和材①② → 水 → 細骨材①②③ → 粗骨材①②③ → 混和剤①②③。使わない列は詰める)。
- 列見出し 2 段(`DrawRetsuMidashi`、Prt:264-277): 上段 `TanniryoRetsuJoho.Midashi`(例 `細骨材①`、`セメント`、`水`、`混和剤①`)、下段 `BinKigo`(例 `S1`)。フォント = 列見出しフォント(3.1)、中央寄せ、`minSize = 0`(幅に入るまで縮める)。
  - 矩形(列 `i`): 上段 `(RetsuX[i]+3, MidashiRect.Top, RetsuHaba−6, 15)`、下段 `(RetsuX[i]+3, MidashiRect.Top+15, RetsuHaba−6, 15)`(`GetRetsuMidashiSeru`、高さ = `MidashiRect.Height / 2`)。
- 左 3 欄の見出し: `材料`(矩形 x=40, y=141, 幅 160(= `TanniX − 40`), 高さ 30、中央、本文フォント、`minSize` 既定 5)、`単位`(200, 141, 34, 30、中央、`minSize` 0)、`ﾊﾞｯﾁ`(半角カナ。234, 141, 18(= `RetsuX[0] − 234`)、30、中央、`minSize` 0)。`RetsuX` が空のときのバッチ欄の右端は `HyoRight`。

### 3.7 行(表の行)

- 印字行 = `kekka.ToInjiGyo()` から、`isKijunInji = false` のとき種別 `HanteiKijun` の行を除いたもの(`TanniryoPrint.GetInjiGyo`)。行の種別・見出し・単位は 3.10。
- ブロック(`MakeBlockNo`): 隣り合う行の `BlockKey(種別)` が同じなら同じブロック。`BlockKey` は `HanteiKijun`・`Hantei` を `Sa` と同一視する。結果として、バッチごとの同種の行は 1 ブロック、`Sa`・`HanteiKijun`・`Hantei`(印字するとき)の 3 行が 1 ブロック。それ以外の行は 1 行 1 ブロック(`HaigoKeikakuChi`、`ShukkaShijiChi`、`TanniA`、`KeiryoKei`、`TanniB`、`GyakusanHaigoChi`)。
- ページ分割(`MakeGyoIchi`): 上端 = `MidashiRect.Bottom`(171)、下端 = `Naka.Bottom`(1134)、行の高さ = `13.5 × tateBairitsu`。ブロックを順に置く:
  1. `y > top` かつ `y + ブロックの行数 × 高さ > bottom + 0.01` なら、そこまでを 1 ページとして確定(`HyoBottom` に `y` を追加)し、次ページの `top` から置く(ブロックは分割しない)。
  2. 1 ページに入らないほど大きいブロックは、行ごとに `y > top` かつ `y + 高さ > bottom + 0.01` を見て、ページの下端まで置いてから次ページに続ける(ブロックの途中で分割)。
  3. 最後に行があれば最終ページの `y` を `HyoBottom` に追加。行がなければ `HyoBottom = [MidashiRect.Bottom]`。
  - 各行の位置: `TanniryoGyoIchi(GyoNo, BlockNo, BlockNaiNo, PageNo, Top, Takasa)`、`Bottom = Top + Takasa`。
- 伝票のページ数: `HyoPageSu = Max(1, HyoBottom の数)`、`PageSu = Max(HyoPageSu, ShikiPageNo + 1)`。

### 3.8 行内の描画(`DrawHyo`、Hyo:23-41)と文字描画(`DrawMoji`)

その伝票の `kekkaPage` ページ目に属する行(`PageNo == kekkaPage`)を順に処理。行 `n` ごとに(`n` はそのページ内の添字)次の順で描く:

| 順 | 要素 | 矩形(x, y, 幅, 高さ。y = 行の Top、高さ = 行の高さ) | 文字列 | 配置 | `minSize` |
|---|---|---|---|---|---|
| 1 | 大見出し(条件あり) | `GetZairyoSeru`: `(43, Top, 154, 高さ)`(= `Naka.Left+3`、幅 `160−6`) | `Daimidashi` | 左寄せ(Near) | 5(本文フォント) |
| 2 | 小見出し | 同上の矩形 | `Shomidashi`(容量変更行の `(練量m3)`。ない行は空で何も描かない) | 右寄せ(Far) | 5 |
| 3 | 単位 | `GetTanniSeru`: `(201.5, Top, 31, 高さ)`(= `TanniX + 1.5`、幅 `34 − 3`) | `Tanni`(`kg/m3`、`kg`、`%`、なし) | 中央 | 0 |
| 4 | バッチ | `GetBatchSeru`: `(235.5, Top, 15, 高さ)`(= `BatchX + 1.5`、幅 `18 − 3`) | `BatchNo`(`InvariantCulture`。バッチ行以外は null=空) | 右寄せ(Far) | 5 |
| 5 | 材料列の値 | 3.9 | `Atai[i]` | 3.9 | 5(本文フォント) |

- 大見出しを描く条件: `n == 0`(ページ先頭の行)、または前の行(同ページ)の `Daimidashi` と異なる、または `BlockNaiNo == 0`(ブロックの先頭行)。同じブロックの 2 バッチ目以降は同じ大見出しなので描かない。`Shomidashi`・単位・バッチは全行に描く。
- 本文フォントは `HonbunFontSize`(3.1)。

**`DrawMoji`(Hojo:15-35)の規則**:
- 文字列が null/空、または矩形の幅 ≤ 0 なら何も描かず 0 を返す。
- 書式: `StringFormat.GenericTypographic` の複製、`Alignment` = 指定、`LineAlignment = Center`(縦中央)、`FormatFlags |= NoWrap`(折り返さない)。
- 幅 `Hakaru` = `g.MeasureString(moji, font, PointF.Empty, GenericTypographic).Width`。矩形幅以内なら指定フォントのまま描く。
- 超えるとき: `size = Max(minSize, 元のpt × 矩形幅 / 文字の幅)`。同じフォントファミリー・スタイルで `size` pt に縮めて同じ矩形に描く(`省略記号(…)` は使わない。`minSize` に達してもなお幅を超える場合の切り詰め・はみ出しは、`DrawString` の書式既定に従い、ソースに明示的な切り詰めはない。未確定 5)。
- 戻り値 = 書いた文字の幅(縮めたとき `Min(矩形幅, 縮めた後の幅)`)。
- `Prt` の `DrawMoji` は `minSize` 省略時に `HONBUN_FONT_SIZE_MIN` = 5 を渡す。

### 3.9 材料列の値(`DrawAtai`、Hyo:47-68)

各行の `Atai[i]`(`i` = 印字する列の添字、`i < Atai.Count` かつ `i < RetsuX.Count`)について:
- 結合範囲 `k`(`TanniryoKetsugo(Kaishi, Su, KeiRetsu)`): `行.IsKetsugo` のとき `Kaishi ≤ i < Kaishi + Su` を満たす範囲(なければ null)。`k != null` かつ `k.Kaishi != i` の列は描かない(結合範囲の 2 列目以降)。
- 矩形: 結合範囲の先頭列 → `GetKetsugoSeru`: `(RetsuX[Kaishi]+3, Top, RetsuHaba × Su − 6, 高さ)`。通常 → `GetSeru`: `(RetsuX[i]+3, Top, RetsuHaba − 6, 高さ)`。
- 配置: 結合セルは中央(Center)、通常は右寄せ(Far)。`minSize` 5、本文フォント。
- 行種別が `Hantei` で値が `不合格`: 太字(`HonbunBold`)で描き、枠(`DrawFugokakuWaku`)を重ねる。枠の矩形: 高さ `h = Min(セル高さ, HonbunBold.GetHeight(g)) + 1.5`、幅 `= 書いた幅 + 3`、y = `セルTop + (セル高さ − h) / 2`、x = 中央寄せなら `セルLeft + (セル幅 − 書いた幅) / 2 − 1.5`、右寄せなら `セルRight − 書いた幅 − 1.5`。`g.DrawRectangle(黒 1pt, x, y, 幅, h)`(枠は塗らない)。`合格` や空は通常フォント。
- 結合する行(`IsKetsugo=true`): `TanniA`、`TanniB`、`Sa`、`HanteiKijun`、`Hantei`。骨材(細骨材・粗骨材)の列は、範囲の最初の列に計の列の値が入り、他の列は null。非骨材の列はその列自身の値(結合しない)。
- `Atai` の文字列(印字用): 整数・小数は `FormatSuchi(値, 桁)` = 四捨五入(0 から遠ざかる方向)して `F{桁}` 形式(桁区切りなし)。桁の規則(`Inji` のコメントと呼び出しによる。式は書かない):
  - 配合計画値・出荷指示配合値・丸め・設定値・計量値・計量値計・逆算の丸め・逆算した配合値: 列ごとの `KeiryoKeta`(M_BIN.KEIRYO_KETA)桁。
  - 設定値単位量・設定値の単位量〔A〕・運搬車 1 台平均単位量〔B〕: `KeiryoKeta + 1` 桁(`TANNI_KETA_TSUIKA` = 1)。結合した骨材セルの値の桁は計の列(`KeiRetsu`)の `KeiryoKeta + 1`。
  - 表面水補正(%): 1 桁(`HYOMENSUI_KETA`)。途中の値(容積保証・表面水補正値・表面水補正・容量変更・逆算の容量変更・表面水補正値・表面水補正・容積保証): 4 桁(`TOCHU_KETA`)。
  - 差: `Header.GosaInjiKeta` の桁(0〜2)、`FormatSa`: 正は `+` + 値 + `%`、0 と負は 値 + `%`(例 `+1%`、`0%`、`-1%`)。
  - 合否判定基準: `±` + `0.############` 書式 + `%`(例 `±1%`、`±2.5%`)。`FormatKijun`。合否判定: `合格` / `不合格`(判定なしは空)。
  - 値がない所は null(空欄で何も描かない)。

### 3.10 印字行の種別・見出し・単位(`ToInjiGyo` の結果。上から順。`MakeInjiGyo`)

「B」はバッチごとに 1 行(`BatchNo` あり。行数 = バッチ数)、「結」は骨材を区分ごとに結合する行。

| 種別(`TanniryoGyoShubetsu`) | 大見出し(`Daimidashi`、原文) | 小見出し | 単位 | B | 結 |
|---|---|---|---|---|---|
| `HaigoKeikakuChi` | `c 配合計画値〔単位量〕` | - | `kg/m3` | | |
| `ShukkaShijiChi` | `d 出荷指示配合値` | - | `kg/m3` | | |
| `YosekiHosho` | `e 容積保証（1.015）`(容積割増あり: `容積保証（` + `FormatSuchi(YosekiWarimashi,3)` + `）`。なければ `e 容積保証`) | - | `kg/m3` | B | |
| `Marume` | `f 丸め` | - | `kg/m3` | B | |
| `HyomensuiRitsu` | `g 表面水補正（%）` | - | `%` | B | |
| `HyomensuiHoseiChi` | `h 表面水補正値` | - | `kg/m3` | B | |
| `HyomensuiHosei` | `i 表面水補正` | - | `kg/m3` | B | |
| `YoryoHenko` | `j 容量変更` | `(練量m3)`(`"(" + FormatSuchi(練量,2) + "m3)"`。練量なしは空) | `kg` | B | |
| `SetteiChi` | `k 設定値` | - | `kg` | B | |
| `SetteiTanni` | `m 設定値単位量` | - | `kg/m3` | B | |
| `TanniA` | `設定値の単位量〔A〕` | - | `kg/m3` | | 結 |
| `KeiryoChi` | `n 計量値` | - | `kg` | B | |
| `KeiryoKei` | `p 運搬車1台分計量値計` | - | `kg` | | |
| `TanniB` | `運搬車1台平均単位量〔B〕` | - | `kg/m3` | | 結 |
| `Sa` | `差（B－A）÷A×100` | - | (空) | | 結 |
| `HanteiKijun`(「印字する」オフなら行ごと省く) | `合否判定基準` | - | (空) | | 結 |
| `Hantei` | `合否判定` | - | (空) | | 結 |
| `GyakuYoryoHenko` | `q 容量変更` | - | `kg/m3` | B | |
| `GyakuHyomensuiHoseiChi` | `r 表面水補正値` | - | `kg/m3` | B | |
| `GyakuHyomensuiHosei` | `s 表面水補正` | - | `kg/m3` | B | |
| `GyakuMarume` | `t 丸め` | - | `kg/m3` | B | |
| `GyakuYosekiHosho` | `u 容積保証（1.015）`(`e` と同じ規則) | - | `kg/m3` | B | |
| `GyakuMarume2` | `v 丸め` | - | `kg/m3` | B | |
| `GyakusanHaigoChi` | `w 逆算した配合値〔単位量〕` | - | `kg/m3` | | |

- 見出しの `c`〜`w`(`l`・`o` を使わない)は 3.14 の計算式説明の記号と対応。
- 「B」の行は、バッチ番号の昇順に、バッチ数だけ同じ見出しで並ぶ(`HyomensuiRitsu` の `BatchNo` の集合を使う)。`ToInjiGyo` 内の判定の中身は移行済みのため本書では扱わない。

### 3.11 罫線(`DrawKeisen`、Hyo:85-128)

描画順: 文字(タイトル → ヘッダー → 列見出し → 表の行の文字)の**あと**に罫線を描く(下の 3.13)。`kekkaPage` ページ目で、`left = Naka.Left`(40)、`right = HyoRight`、`top = MidashiRect.Top`(141)、`bottom = HyoBottom[Min(kekkaPage, HyoBottom.Count − 1)]`。

1. 行の区切り(ページ内の隣り合う行 `n` と `n+1` の間。y = 行 `n` の `Bottom`、x は `left` 〜 `right`):
   - 次の行の種別が `TanniA` または `GyakuYoryoHenko` で、かつ現在の行の種別と違う → **太線(1.2、実線)**。(判定・逆算の最初の行の上だけ。順算と判定の境は `TanniA` の上)
   - それ以外で次の行の `BlockNo` が違う → **細線(0.6、実線)**。
   - それ以外(同じブロック内) → **点線(0.4、`{2,2}`)**。
2. 縦線(細線 0.6): `x` = `TanniX`、`BatchX`、`RetsuX[0]`(`RetsuX` が空なら `right`)の 3 本を `top` 〜 `bottom` まで引く。
3. 材料列の区切り(`i = 1 .. RetsuX.Count−1`、`x = RetsuX[i]`): 列見出しの範囲(`top` 〜 `MidashiRect.Bottom`)に細線 0.6。さらにページ内の各行(`Top` 〜 `Bottom`)に細線 0.6。ただし、その行が結合行(`IsKetsugo`)で `Kaishi < i < Kaishi + Su` の結合範囲があれば、その行ではこの縦線を引かない(結合範囲の内側)。
4. 列見出しの下: `(left, MidashiRect.Bottom)` 〜 `(right, MidashiRect.Bottom)` に**太線 1.2**。
5. 外枠: `DrawRectangle(太線 1.2, left, top, right − left, bottom − top)`。

### 3.12 計算式の説明(`DrawShiki`、Prt:179-193、`Lay.MakeShiki`)

- 置く位置: `shikiSu = TanniryoCalc.KEISAN_SHIKI.Count`(22。呼び出しは `Keisan(kami, gyo, retsu, 22)`)。`gyoSu = ceil(shikiSu / 2)` = 11、`takasa = 14 + gyoSu × 11` = 135、`top = 最後の表の下端(HyoBottom の最後。行なしなら MidashiRect.Bottom) + 8`。`top + takasa ≤ Naka.Bottom + 0.01` なら表の最終ページ(`HyoPageSu − 1`)の `(Naka.Left, top, Naka.Width, takasa)` に置く。入らなければ次ページ(`ShikiPageNo = HyoPageSu`)の `MidashiRect.Top`(141)から `(Naka.Left, 141, Naka.Width, takasa)` に置く(このページには表を描かない: `kekkaPage < HyoPageSu` の判定)。
- 描画: 見出し `計算式`(矩形 `(r.Left, r.Top, r.Width, 14)`、7pt、左寄せ、`minSize` 既定 5)。各説明 `i`(0 始まり): 列 `c = i / gyoSu`(整数除算。0 または 1)、行 `r = i % gyoSu`、`haba = r.Width / 2`、矩形 `x = r.Left + haba × c + 3`、`y = r.Top + 14 + 11 × r`、幅 `haba − 6`、高さ 11、7pt、左寄せ、`minSize` 5。**上から順に 1 列目を埋め、その後 2 列目**(`i` 0〜10 が左、11〜21 が右)。
- 印字文字列(`KEISAN_SHIKI` の 22 本。固定文言。原文):

  | i | 文字列 |
  |---|---|
  | 0 | `c 配合計画値：配合情報の単位量` |
  | 1 | `d 出荷指示配合値：出荷予定の指示（ない材料は c）` |
  | 2 | `e 容積保証 ＝ d × 容積割増` |
  | 3 | `f 丸め ＝ e を計量値の桁に四捨五入` |
  | 4 | `g 表面水補正（%）：骨材の表面水率` |
  | 5 | `h 表面水補正値 ＝ f × g ÷ 100（水は骨材の h の計×−1）` |
  | 6 | `i 表面水補正 ＝ f ＋ h` |
  | 7 | `j 容量変更 ＝ i（空欄の材料は f）× 練量` |
  | 8 | `k 設定値 ＝ j を四捨五入` |
  | 9 | `m 設定値単位量 ＝ k ÷ 練量 ÷ 容積割増` |
  | 10 | `〔A〕＝ 動荷重の設定値の計 ÷ 製造量 ÷ 容積割増` |
  | 11 | `n 計量値：動荷重の計量値` |
  | 12 | `p 計量値計 ＝ n の計` |
  | 13 | `〔B〕＝ p ÷ 製造量 ÷ 容積割増` |
  | 14 | `差 ＝（B − A）÷ A × 100（骨材は区分の計）` |
  | 15 | `q 容量変更 ＝ n ÷ 練量` |
  | 16 | `r 表面水補正値 ＝ q ÷（1＋g÷100）− q（水は骨材の r の計×−1）` |
  | 17 | `s 表面水補正 ＝ q ＋ r` |
  | 18 | `t 丸め ＝ s（空欄の材料は q）を四捨五入` |
  | 19 | `u 容積保証 ＝ t ÷ 容積割増` |
  | 20 | `v 丸め ＝ u を四捨五入` |
  | 21 | `w 逆算した配合値 ＝ v を練量で重み付けした平均を四捨五入` |

  (上記は印字される固定文言の転記であり、計算の実装仕様ではない。計算は移行済みの TS の `KEISAN_SHIKI` / 各関数を正とする。)
- 計算式のページ(`kekkaPage == ShikiPageNo`)のときだけ描く。計算式のページは表の最終ページと同じか、その次(説明だけのページ)。説明だけのページでも、タイトル(`（つづき）`付き)・ヘッダーは描く。

### 3.13 1 ページの描画順(`DrawPage`、Prt:150-174)

1. `GetInjiGyo` で印字行、`kekka.HyojiRetsu` で列、`TanniryoLayout.Keisan(kami=PageBounds, 行, 列, 22)`、`FontSet`(Title 14pt、Header 9pt、Shiki 7pt、Honbun と HonbunBold は `HonbunFontSize`、Midashi は `RetsuMidashiFontSize`)。
2. `DrawTitle`(タイトル → ページ → 会社名)。
3. `DrawHeader`(上の表の順に 12 項目。各項目は項目名 → 値)。
4. `kekkaPage < HyoPageSu` なら: `DrawRetsuMidashi`(`材料` → `単位` → `ﾊﾞｯﾁ` → 各列の上段・下段) → `DrawHyo`(行ごとに 大見出し → 小見出し → 単位 → バッチ → 材料列の値) → `DrawKeisen`(行の区切り → 縦線 → 列見出しの下 → 外枠)。
5. `kekkaPage == ShikiPageNo` なら `DrawShiki`。
- 戻り値は `layout.PageSu`(その伝票のページ数)。`Document_PrintPage` はこれで次ページに進むかを決める。

### 3.14 ページ送り(`Document_PrintPage`、Prt:114-134)

- `BeginPrint`: `_kekkaIndex = 0`、`_kekkaPage = 0`、`_pageNo = 1`。`_kekkaList.Count == 0` なら `e.Cancel = true`(プレビュー・印刷のたびに先頭から)。
- 1 ページ描くごとに `_pageNo++`、`_kekkaPage++`。`_kekkaPage >= その伝票のページ数` で次の伝票(`_kekkaIndex++`、`_kekkaPage = 0`)。`e.HasMorePages = _kekkaIndex < _kekkaList.Count`。
- 全ページ数(`PageSu`、プレビュー画面のページ表示に使う): 各伝票を `TanniryoLayout.KeisanA4(行, 列, 22).PageSu`(A4 縦 827x1169 で計算)したものの合計。
- 1 伝票 = 1 ページ以上。伝票ごとに改ページ(次の伝票は必ず新しいページ)。

### 3.15 折り返し・省略・桁揃えの規則(まとめ)

| 対象 | 折り返し | 省略 | 縮小 | 揃え |
|---|---|---|---|---|
| 全文字 | しない(`NoWrap`、1 行) | しない(`…` なし) | 矩形幅を超えるとき、`Max(minSize, 元pt × 幅/文字幅)` pt に縮める | 縦は常に中央 |
| タイトル | - | - | `minSize` 5 | 中央 |
| ページ `P. n`、会社名 | - | - | 5 | 右 |
| ヘッダー項目名・値 | - | - | 5 | 左 |
| `材料`・大見出し・小見出し(右) | - | - | 5 | 大見出し左 / 小見出し右 |
| `単位`・単位欄 | - | - | 0(欄の幅に入るまで) | 中央 |
| バッチ欄 | - | - | 5 | 右 |
| 列見出し(上下 2 段) | - | - | 0(欄の幅に入るまで)。フォントはあらかじめ `横倍率` で縮小 | 中央 |
| 材料列の値 | - | - | 5 | 通常は右(桁を右端で揃える)、結合セルは中央 |
| 計算式 | - | - | 5 | 左 |

---

## 4. 数え上げ例(サンプルデータ 1 件)

### 4.1 条件

- DB: `DbInitSample` の新規作成サンプル(M_SETTEI: `KAISHA_MEI` = `架空生コンクリート株式会社`、`HANTEI_KIJUN_1..6` = 1, 2, 1, 3, 3, 3、`GOSA_INJI_KETA` = 0)。
- 条件画面の入力: 出荷日 `2026/12/01` 〜 `2026/12/01`、出荷No From `001-01`・To `001-01`、「合否判定基準を印字する」オン(既定)。→ J4 の `DENPYO_KEY` の先頭 6 文字(`substr(…, 1, 6)`)が `001-01` の 2026-12-01 の伝票 = `001-01-01`(累計台数 1)と `001-01-02`(同 2)の **2 伝票**(サンプルの出荷実績 2026-12-01: 001-01-01、001-01-02、001-02-01、001-02-02、002-01-01、001-02-03、002-01-02 の 7 件から)。プレビューの `PageSu` 表示は `1 / 2`。
- 以下、伝票 `001-01-01`(配合 `A04163` `普通 21-15-20 N`、`SHA_BAN` 318、`SEIZO_RYO` 3.75、`HATSU_JIKOKU` 08:20、動荷重 2 バッチ、ビン 8, 7, 4, 5, 6, 1, 2, 11, 12)で数える。`001-01-02` も同じ配合・ビン・2 バッチなので同じ行数・列数(`DbS` の `InsertDokaju1`)。
- 列・行の件数は上記ソース(`DbS` と `Calc`/`Inji` の構造)からの読み取りで数えたもの。計算を実行して確認したものではない(未確定 7)。

### 4.2 列数

M_BIN サンプル(`DbS:InsertBin`): 1 G1 砕石2005(区分 5)、2 G2(5)、3 G3(5)、4 S1 陸砂(4)、5 S2 砕砂(4)、6 S3 山砂(4)、7 W1 上水道水(3、桁 1)、8 C1 普通ポルトランド(1)、9 F1(2)、10 F2(2)、11 AE1 AE減水剤(6、桁 2)、12 AE2 AE剤(6、桁 2)、13 AE3(6、桁 2)。`KEIRYO_KETA`: 水 1、混和剤 2、他 0。
`A04163` の配合表単位量(ビン 8, 7, 4, 5, 6, 1, 2, 11, 12)の列は、区分内をビン番号順に詰める:

| 印字列 `i` | 15 列の位置 | ビン | 見出し(上段) | ビン記号(下段) | `KeiryoKeta` |
|---|---|---|---|---|---|
| 0 | 0 | 8 | `セメント` | `C1` | 0 |
| 1 | 3 | 7 | `水` | `W1` | 1 |
| 2 | 4 | 4 | `細骨材①` | `S1` | 0 |
| 3 | 5 | 5 | `細骨材②` | `S2` | 0 |
| 4 | 6 | 6 | `細骨材③` | `S3` | 0 |
| 5 | 8 | 1 | `粗骨材①` | `G1` | 0 |
| 6 | 9 | 2 | `粗骨材②` | `G2` | 0 |
| 7 | 12 | 11 | `混和剤①` | `AE1` | 2 |
| 8 | 13 | 12 | `混和剤②` | `AE2` | 2 |

→ **印字列 9**(`RetsuHaba` = Min(72, 535/9 = 59.444…) = 59.4444…)。結合範囲(`MakeKetsugoHani`): 細骨材 `Kaishi=2, Su=3`(計の列 7)、粗骨材 `Kaishi=5, Su=2`(計の列 11)。細骨材・粗骨材とも `Kaishi < i < Kaishi+Su` の列(`i` = 3, 4 と 6)の縦線は結合行では引かない。

列の座標(`RetsuX[i]`、セルの矩形 x = `RetsuX[i] + 3`、幅 `RetsuHaba − 6` = 53.4444…):

| i | RetsuX | セルの x | 備考 |
|---|---|---|---|
| 0 | 252 | 255 | |
| 1 | 311.4444… | 314.4444… | |
| 2 | 370.8888… | 373.8888… | 細骨材の結合セルの x、結合幅 = 59.4444×3 − 6 = 172.3333… |
| 3 | 430.3333… | 433.3333… | |
| 4 | 489.7777… | 492.7777… | |
| 5 | 549.2222… | 552.2222… | 粗骨材の結合セルの x、結合幅 = 59.4444×2 − 6 = 112.8888… |
| 6 | 608.6666… | 611.6666… | |
| 7 | 668.1111… | 671.1111… | |
| 8 | 727.5555… | 730.5555… | `HyoRight` = 787 |

`横倍率`: 列セル幅 53.44 以内に収まる(最長の見積り幅は `細骨材①` = 4 字 × 8/72×100 = 44.44)ので 1。列見出しフォント 8pt、本文 8pt(`縦倍率` 1)。

### 4.3 行数

バッチ数 = 2(`T_DOKAJU` の `BATCH_NO` 1, 2)。

- 順算: `c`(1)+ `d`(1)+ `e`〜`m` の 8 種 × 2 = 16 → 18 行
- 判定: `〔A〕`(1)+ `n`(2)+ `p`(1)+ `〔B〕`(1)+ `差`(1)+ `合否判定基準`(1)+ `合否判定`(1) → 8 行
- 逆算: `q`〜`v` の 6 種 × 2 = 12 + `w`(1) → 13 行
- 合計 **39 行**(「合否判定基準を印字する」オフなら 38 行)。ブロック数 22(0〜21)。

行の座標(上端 `Top` = 171 + 13.5 × 行番号、高さ 13.5。縦倍率 1: `hitsuyo` 39×13.5 = 526.5 ≤ `aki` 963):

| 行 | ブロック | 内位置 | 種別 | 見出し | 単位 | バッチ | Top | Bottom |
|---|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | HaigoKeikakuChi | c 配合計画値〔単位量〕 | kg/m3 | - | 171 | 184.5 |
| 1 | 1 | 0 | ShukkaShijiChi | d 出荷指示配合値 | kg/m3 | - | 184.5 | 198 |
| 2 | 2 | 0 | YosekiHosho | e 容積保証（1.015） | kg/m3 | 1 | 198 | 211.5 |
| 3 | 2 | 1 | YosekiHosho | (同上。見出しは描かない) | kg/m3 | 2 | 211.5 | 225 |
| 4 | 3 | 0 | Marume | f 丸め | kg/m3 | 1 | 225 | 238.5 |
| 5 | 3 | 1 | Marume | | kg/m3 | 2 | 238.5 | 252 |
| 6 | 4 | 0 | HyomensuiRitsu | g 表面水補正（%） | % | 1 | 252 | 265.5 |
| 7 | 4 | 1 | HyomensuiRitsu | | % | 2 | 265.5 | 279 |
| 8 | 5 | 0 | HyomensuiHoseiChi | h 表面水補正値 | kg/m3 | 1 | 279 | 292.5 |
| 9 | 5 | 1 | HyomensuiHoseiChi | | kg/m3 | 2 | 292.5 | 306 |
| 10 | 6 | 0 | HyomensuiHosei | i 表面水補正 | kg/m3 | 1 | 306 | 319.5 |
| 11 | 6 | 1 | HyomensuiHosei | | kg/m3 | 2 | 319.5 | 333 |
| 12 | 7 | 0 | YoryoHenko | j 容量変更 `(2.00m3)` / 2 行目 `(1.75m3)` | kg | 1 | 333 | 346.5 |
| 13 | 7 | 1 | YoryoHenko | | kg | 2 | 346.5 | 360 |
| 14 | 8 | 0 | SetteiChi | k 設定値 | kg | 1 | 360 | 373.5 |
| 15 | 8 | 1 | SetteiChi | | kg | 2 | 373.5 | 387 |
| 16 | 9 | 0 | SetteiTanni | m 設定値単位量 | kg/m3 | 1 | 387 | 400.5 |
| 17 | 9 | 1 | SetteiTanni | | kg/m3 | 2 | 400.5 | 414 |
| 18 | 10 | 0 | TanniA | 設定値の単位量〔A〕 | kg/m3 | - | 414 | 427.5 |
| 19 | 11 | 0 | KeiryoChi | n 計量値 | kg | 1 | 427.5 | 441 |
| 20 | 11 | 1 | KeiryoChi | | kg | 2 | 441 | 454.5 |
| 21 | 12 | 0 | KeiryoKei | p 運搬車1台分計量値計 | kg | - | 454.5 | 468 |
| 22 | 13 | 0 | TanniB | 運搬車1台平均単位量〔B〕 | kg/m3 | - | 468 | 481.5 |
| 23 | 14 | 0 | Sa | 差（B－A）÷A×100 | | - | 481.5 | 495 |
| 24 | 14 | 1 | HanteiKijun | 合否判定基準 | | - | 495 | 508.5 |
| 25 | 14 | 2 | Hantei | 合否判定 | | - | 508.5 | 522 |
| 26 | 15 | 0 | GyakuYoryoHenko | q 容量変更 | kg/m3 | 1 | 522 | 535.5 |
| 27 | 15 | 1 | GyakuYoryoHenko | | kg/m3 | 2 | 535.5 | 549 |
| 28 | 16 | 0 | GyakuHyomensuiHoseiChi | r 表面水補正値 | kg/m3 | 1 | 549 | 562.5 |
| 29 | 16 | 1 | GyakuHyomensuiHoseiChi | | kg/m3 | 2 | 562.5 | 576 |
| 30 | 17 | 0 | GyakuHyomensuiHosei | s 表面水補正 | kg/m3 | 1 | 576 | 589.5 |
| 31 | 17 | 1 | GyakuHyomensuiHosei | | kg/m3 | 2 | 589.5 | 603 |
| 32 | 18 | 0 | GyakuMarume | t 丸め | kg/m3 | 1 | 603 | 616.5 |
| 33 | 18 | 1 | GyakuMarume | | kg/m3 | 2 | 616.5 | 630 |
| 34 | 19 | 0 | GyakuYosekiHosho | u 容積保証（1.015） | kg/m3 | 1 | 630 | 643.5 |
| 35 | 19 | 1 | GyakuYosekiHosho | | kg/m3 | 2 | 643.5 | 657 |
| 36 | 20 | 0 | GyakuMarume2 | v 丸め | kg/m3 | 1 | 657 | 670.5 |
| 37 | 20 | 1 | GyakuMarume2 | | kg/m3 | 2 | 670.5 | 684 |
| 38 | 21 | 0 | GyakusanHaigoChi | w 逆算した配合値〔単位量〕 | kg/m3 | - | 684 | 697.5 |

(「容量変更」行の小見出し `(2.00m3)` `(1.75m3)` は `NERI_RYO` 2.00、1.75 の `FormatSuchi(…,2)`。容積割増 1.015 は M_HAIGO の `YOSEKI_WARIMASHI`。)

- 罫線: 太線 1.2 は行 18 の上(y = 414、`TanniA` の上)と行 26 の上(y = 522、`GyakuYoryoHenko` の上)の 2 本。細線 0.6 はそれ以外のブロックの切れ目(y = 184.5、198、225、252、279、306、333、360、387、427.5、454.5、468、481.5、…のうち同一ブロック内でない所)。点線 0.4 は同一ブロック内の行間: y = 211.5、238.5、265.5、292.5、319.5、346.5、373.5、400.5(行 2〜17 の 2 行ブロック)、441、495、508.5、535.5、562.5、589.5、616.5、643.5、670.5。列見出しの下の太線 y = 171。外枠(1.2): 左 40、上 141、幅 747、高さ 556.5(= 697.5 − 141)。右端 787。
- 縦線(0.6): x = 200、234、252(上 141 〜 下 697.5)。`RetsuX[1..8]` の縦線は列見出し(141〜171)と各行。結合行(行 18、22、23、24、25)では `i` = 3, 4(細骨材の内側)と `i` = 6(粗骨材の内側)の縦線を引かない。`i` = 2 と `i` = 5 の縦線(結合範囲の左端)は引く。
- ページ: 表の下端 697.5 +8 = 705.5 に計算式(高さ 135、下端 840.5 ≤ 1134 + 0.01)が入るため、**1 伝票 = 1 ページ**(`HyoPageSu` = 1、`ShikiPageNo` = 0、`PageSu` = 1)。2 伝票でプレビューは `1 / 2`、`2 / 2`(`P. 1`、`P. 2`)。
- 計算式: `ShikiRect` = (40, 705.5, 747, 135)。見出し `計算式`(40, 705.5, 747, 14)、説明 `i` 0〜10 の x = 40 + 3 = 43、y = 705.5 + 14 + 11×i = 719.5 + 11×i(719.5 〜 829.5)、幅 367.5、高さ 11。説明 `i` 11〜21 の x = 40 + 373.5 + 3 = 416.5、y = 719.5 + 11×(i − 11)。
- 数え上げの結果: **1 伝票 = 1 ページ、表は 39 行 × 印字列 9 列(+ 左 3 欄 = 材料・単位・バッチ)**。値セルの最大数は、結合しない 34 行 × 9 列 = 306 + 結合する 5 行(行 18、22、23、24、25)× 6(セメント、水、細骨材の結合セル、粗骨材の結合セル、混和剤①②)= 30、計 336 個(空欄のセルは描かない)。

---

## 未確定

1. **PDF 保存・保存ファイル名の規則**: 依頼では含めるよう指定されたが、対象 8 ファイルにも共通部にも PDF 保存機能・ファイル名生成はない。印刷はプリンターの `PrintDocument.Print()` のみ。PDF 仮想プリンター使用時のファイル名はドライバー依存で、ソースから確定できない(`DocumentName` = `単位量計量印字記録` のみが関わる)。
2. **「13 ビン固定の帳票列」との差**: ソースの列位置は 15(材料 13 + 細骨材計 7 + 粗骨材計 11)だが、紙面に印字するのは使用中の材料列のみ(最大 13 列、計の 2 列は印字しない。計の値は結合セル内に出る)。列幅は印字列数で 72 以下に等分される(例 9 列 = 59.444…、13 列 = 41.15…)。「13 列固定幅」ではない。依頼文の「13 ビン固定」はこの意味(材料列の上限)と解釈したが、確認が必要。BUSINESS_RULES.md の RULE-155 も同趣旨(15 列、使用列のみ)。
3. **画面の実表示サイズ**: 全画面が 14pt に拡大(`GamenFont.Tekiyo`)されるため、1・2 章の座標は 9pt 基準の設計値。14pt 後の実ピクセル(倍率 ≒ 14/9 だが `AutoScaleDimensions` 6x12 からの実測倍率)は実行しないと分からない。初期フォーカスも指定がなく .NET 既定。
4. **印字ページ数と実ページの不一致の可能性**: ページ数(`PageSu` 表示)は A4 縦(827x1169)で計算するが、描画は実際の `e.PageBounds` で計算する。プリンターに A4 がなく用紙を変えられない場合、ページ数の表示と実際のページ数がずれる可能性(ソースに対処なし)。
5. **文字がはみ出す場合**: `minSize` に達してもなお幅を超える文字列の扱い。`NoWrap` で 1 行、省略記号なし。`GenericTypographic` の既定で矩形外にはみ出すか切られるかは、ソースに明示の指定がなく、実描画未確認。
6. **BUSINESS_RULES.md との差**: RULE-186 は大見出しを「前の行と違うとき、またはページ・ブロックの先頭」と書く。ソース(Hyo:32)は `n == 0`(ページ内の最初)・前の行と違う・`BlockNaiNo == 0` の 3 条件で、内容は一致。RULE-031 は「行の高さと文字を縮める」と書き、ソースは文字の縮小が `Min(縦倍率, 横倍率)` なので縦倍率だけでなく横倍率の影響もある(3.1)。RULE-030 は列幅の上限 72・等分を書くが、その例は 5 列(幅 72、右端 612)で本書 9 列の例と矛盾しない。食い違いはソースを優先した。
7. **数え上げ例は計算を実行していない**: 行数・列数は `Inji`/`Calc` の構造とサンプルデータの読み取りで数えた。動荷重にないビンの「追加列(`tsuikaBinNos`)」、区分の列数超過(`AfureBinNo`)、使用外ビンの影響はサンプル伝票では発生しない(動荷重のビン 8, 7, 4, 5, 6, 1, 2, 11, 12 はすべて `A04163` の配合ビンと同じ)。
8. **設定保存の途中失敗**: `HozonSettei` は 7 回の個別 UPSERT でトランザクションがない。途中で例外が出ると一部の設定だけ更新される(例外は `プレビューの準備に失敗しました。` で表示)。設定の保存は、出荷実績 0 件のときも行われる。
9. **出荷No の正規表現のコメントとの差**: `IsShukkaNoKatachi` のコメントは「数字 3 桁、続けて `-` と数字 2 桁(100 以上は 3 桁)を 2 つまで」だが、正規表現は `-` の後が 2 または 3 桁の任意の数字(`-00`、`-150` も可)。ソースの正規表現を正とした。
10. **ヘッダー `時刻` の長さ**: バッチ数が多い場合 `BatchJikoku` を半角スペース 2 つで連結した文字列が 314.5 幅(9pt、全部半角 `HH:mm` 5 文字 = 5×0.5×9/72×100 = 31.25 幅/件 + 区切り)に入らないと、`minSize` 5pt まで縮む。バッチが約 9〜10 件を超える伝票の挙動は未検証。
11. **TanniryoCalc.Sakusei の例外**: 伝票が `T_JISSEKI` にない場合 `InvalidOperationException` を投げる(`出荷日 … の伝票No … の出荷実績がありません。`)が、一覧を取得した直後のため通常は発生しない(取得と計算の間の削除は未対応)。発生時は `帳票の作成に失敗しました。` で画面が閉じる。
12. **`Shown` と `Close()` の関係**: `Load` で例外 → `Close()` した場合に `Shown`(警告表示)が呼ばれるかは .NET の動作に依存する。(`_keikoku` は計算が全部成功した後でないと設定されないため、`Load` で例外なら null のまま。)
