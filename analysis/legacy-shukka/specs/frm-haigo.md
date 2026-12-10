# 配合情報画面(FrmHaigo)仕様書

- 作成: legacy-analyst(読み取り専用)の報告を、メインセッションが保存。事実のみ。API 案なし。
- 略称(`LegacyShukka/` 相対): `Frm` = `Master/FrmHaigo.cs`、`Db` = `FrmHaigo.Db.cs`、`Des` = `FrmHaigo.Designer.cs`、`Hanei` = `Master/HaigoHanei.cs`(Phase 2 で移行済み `@domain/Master/HaigoHanei`)、`Calc` = `Report/TanniryoCalc.cs`(移行済み)、`GU` = `Common/GamenUtil.cs`、`NC` = `NyuryokuCheck.cs`、`DbI` = `DbInit.cs`。

## 0. 概要
- 配合(`M_HAIGO`)と配合表単位量(`M_HAIGO_TANNI`)を 1 画面で登録・更新・削除する(Frm:7-12)。使用中ビン(`M_BIN.SHIYO_FLG=1`)ごとに単位量と比率を入力 → 「配合表単位量に反映」→「登録」。
- フォーム: タイトル `配合情報`、ClientSize 850x600、Min 660x420、CenterParent、MS UI Gothic 9pt → 実行時 14pt(Frm:66)。MessageBox のタイトルは `配合情報`。メニューの `OpenForm<FrmHaigo>()` から開く。
- 状態変数は `_isShinki` のみ(Frm:40)。true = 新規(配合番号編集可)、false = 一覧の配合を表示中(配合番号は読み取り専用)。「変更あり」の状態はない。

## 1. 項目とレイアウト

### 1.1 入力項目(右ペイン上段、Anchor Top|Right。位置は 9pt 基準)

| コントロール | ラベル | 位置/幅 | MaxLength | TabIndex | IME・配置 |
|---|---|---|---|---|---|
| `txtHaigoNo` | `配合番号（*）` | (430,15) 100 | 10 | 1 | 無効 |
| `txtYosekiWarimashi` | `容積割増（*）` | (640,15) 60 | 5 | 3 | 無効・右寄せ |
| `txtYobikata` | `呼び方（*）` | (430,42) 200 | 30 | 5 | ひらがな |
| `txtYobiKyodo` | `呼び強度（N/mm²）` | (430,69) 50 | 3 | 7 | 無効・右寄せ |
| `txtSlump` | `スランプ（cm）` | (640,69) 50 | 3 | 9 | 無効・右寄せ |
| `txtSaidaiSunpo` | `粗骨材の最大寸法（mm）` | (430,96) 50 | 3 | 11 | 無効・右寄せ |
| `txtSaikotsuzaiRitsu` | `細骨材率（%）` | (640,96) 50 | 5 | 13 | 無効・右寄せ |
| `txtCementShurui` | `セメントの種類` | (430,123) 200 | 30 | 15 | ひらがな |
| `txtBiko` | `備考` | (430,150) 408 | 200 | 17 | ひらがな |

- `（*）` は必須(配合番号・容積割増・呼び方)。既定値は容積割増 `1.015` のみ(Frm:270、DbInitSample:17)。他は空。
- Enabled の切替なし。変わるのは `txtHaigoNo.ReadOnly` のみ(新規/クリア false、選択 true)。AcceptButton・CancelButton・KeyDown・FormClosing の設定なし(Enter で既定ボタンは押されない、閉じる時の確認もない)。

### 1.2 ボタン(Anchor Bottom|Right、高さ 28)
`配合表単位量に反映`(350,560 / 幅130, Tab19) / `新規`(488,560 / 80, Tab20) / `登録`(578,560, Tab21) / `削除`(668,560, Tab22) / `閉じる`(758,560, Tab23: `Close()` のみ、確認なし)。有効条件なし。「複写」「クリア」ボタンはない(クリアは新規が兼ねる)。

### 1.3 単位量グリッド `dgvTanni`(右ペイン下段)
(300,180) 538x368、Anchor Top|Bottom|Right、Tab18。行の追加・削除・リサイズ不可、`EditMode=EditOnEnter`、`CellSelect`、単一選択、行ヘッダー非表示。列 1〜7 は `NotSortable`。

| # | 列名 | 見出し | 編集 | 備考 |
|---|---|---|---|---|
| 1 | colBinNo | ビン番号 | 読取専用(灰) | 右寄せ、幅72 |
| 2 | colBinKigo | 記号 | 読取専用(灰) | 幅48 |
| 3 | colZairyoMei | 材料名 | 読取専用(灰) | Fill、最小110 |
| 4 | colHiritsu | 比率 | **編集可** | 右寄せ、幅50、MaxInputLength 5 |
| 5 | colHaigoRyo | 単位量 | **編集可** | 右寄せ、幅60、MaxInputLength 10 |
| 6 | colHaigoRetsuMei | 配合表の列 | 読取専用(灰) | 幅80 |
| 7 | colTanniRyo | 配合表単位量 | 読取専用(灰) | 右寄せ、幅96 |
| 8 | colZairyoKbn | 材料区分 | 非表示 | 内部値 |
| 9 | colKeiryoKeta | 計量値の小数桁 | 非表示 | 内部値 |

### 1.4 配合一覧 `dgvIchiran`(左ペイン)
(12,15) 276x533、`ReadOnly`、`FullRowSelect`、単一選択、`AutoGenerateColumns=false`、Tab24(最後)。イベント: `CellClick`・`SelectionChanged`。

| 見出し | DataPropertyName | 幅 | 配置・書式 |
|---|---|---|---|
| 配合番号 | HAIGO_NO | 70 | |
| 呼び方 | YOBIKATA | 120 | |
| 呼び強度 | YOBI_KYODO | 70 | 右 |
| スランプ | SLUMP | 60 | 右 |
| 最大寸法 | SAIDAI_SUNPO | 70 | 右 |
| セメントの種類 | CEMENT_SHURUI | 150 | |
| 容積割増 | YOSEKI_WARIMASHI | 70 | 右、書式 `0.000` |
| 備考 | BIKO | Fill(最小50) | |

- 細骨材率は一覧に列がない(SELECT には含み、選択時の入力欄反映に使う。Frm:307)。
- タブ順: 配合番号 → 容積割増 → 呼び方 → 呼び強度 → スランプ → 最大寸法 → 細骨材率 → セメントの種類 → 備考 → 単位量グリッド → 反映 → 新規 → 登録 → 削除 → 閉じる → 配合一覧。入力検査の順序とは異なる。

## 2. 入力検査

### 2.1 配合ヘッダー(`InputCheck`、Frm:315-326。`&&` 連結、最初のエラーで中断)
エラー時は MessageBox(OK・警告)+ 該当欄に Focus・全選択(GU:18-30)。

| 順 | 項目 | 呼び出し | 必須 | 桁・範囲 |
|---|---|---|---|---|
| 1 | 配合番号 | `CheckCode(…,10)` | 必須 | 10 文字以内、`^[0-9A-Za-z\-]+$` |
| 2 | 呼び方 | `CheckMojiretsu(…,true,30)` | 必須 | 30 文字以内 |
| 3 | 呼び強度 | `CheckSuchi(…,false,3,0)` | 任意 | 整数 3 桁以内 |
| 4 | スランプ | 同上 | 任意 | 整数 3 桁以内 |
| 5 | 粗骨材の最大寸法 | 同上 | 任意 | 整数 3 桁以内 |
| 6 | セメントの種類 | `CheckMojiretsu(…,false,30)` | 任意 | 30 文字以内 |
| 7 | 容積割増 | `CheckYosekiWarimashi` | 必須 | 整数 1 桁・小数 3 桁以内、0 より大きい |
| 8 | 細骨材率 | `CheckSaikotsuzaiRitsu` | 任意 | 整数 3 桁・小数 1 桁以内、0〜100(0 以上 100 以下) |
| 9 | 備考 | `CheckMojiretsu(…,false,200)` | 任意 | 200 文字以内 |

- 空欄判定は `IsNullOrWhiteSpace`、桁は Trim 後の長さ(NC:25-34)。数値は `^[0-9]{1,整数桁}(\.[0-9]{1,小数桁})?$`(負数・全角・`5.`・`.5` 不可。小数桁 0 は小数点も不可)(NC:40-46)。

メッセージ(原文):
- 必須空: `{項目名}を入力してください。`
- 文字数超過: `{項目名}は {n} 文字以内で入力してください。`
- コード文字違反: `配合番号は半角英数字とハイフンで入力してください。`
- 整数項目違反: `呼び強度は3 桁以内の整数で入力してください。`(「は」と数字の間は詰め、数字と「桁」の間は空白 1 つ。項目名は 呼び強度/スランプ/粗骨材の最大寸法)
- `容積割増は整数 1 桁、小数 3 桁以内の数値で入力してください。`
- `容積割増は 0 より大きい値を入力してください。`
- `細骨材率は 0〜100 の数値（小数1桁まで）を入力してください。空欄でもかまいません。`

保存形: 呼び強度・スランプ・最大寸法は `int?`、容積割増は decimal、細骨材率は `decimal?`。文字列は Trim。空欄は NULL でなく空文字 `""`(`DbAccess.P`、DbAccess.cs:60-67)。decimal は `ToString(InvariantCulture)` の文字列で保存(小数桁は入力のまま。`3.30` は `"3.30"`)。

### 2.2 新規時の重複(`CheckShinkiJufuku`、Frm:331-341)
`_isShinki` かつ `SELECT COUNT(*) FROM M_HAIGO WHERE HAIGO_NO = @HAIGO_NO` > 0(Db:49)。
```
配合番号 {番号} はすでに登録されています。
その配合を直すときは、一覧から選んでください。
```
フォーカスは `txtHaigoNo`。

### 2.3 単位量グリッドの行検査(`GetGyoError`、Frm:536-560、`CheckMeisai` Frm:518-531)
行 0 から順に、比率 → 単位量。最初のエラーで中断し、`ShowNyuryokuError(this,msg,null)` の後に該当セルへ `FocusCell`(比率エラーは `colHiritsu`、単位量エラーは `colHaigoRyo`)。配合表単位量列は入力不可で検査なし。検査は 反映・登録 ボタン押下時のみ(CellValidating なし)。

- 比率(`IsHiritsuOk`、Frm:565-577): 空欄 OK。値があれば整数 3 桁・小数 1 桁以内かつ 0 < 値 ≤ 100。表示したまま未変更の保存値はその実小数桁まで許す(`GetKyoyoShosuKeta`、GU:229-236)。
  `{材料名}の比率は 0 より大きく 100 以下の数値（小数1桁まで）を入力してください。空欄でもかまいません。`
- 単位量(Frm:548-558): 空欄 OK。値があれば整数 5 桁・小数はそのビンの `KEIRYO_KETA` 桁以内(未変更の保存値は表示桁まで許す)。
  `{材料名}の単位量は{整数 5 桁、小数 {keta} 桁以内の数値 | 5 桁以内の整数}で入力してください。`(keta>0 なら前者、0 なら後者。例 `粗骨材Aの単位量は整数 5 桁、小数 1 桁以内の数値で入力してください。` / `…の単位量は5 桁以内の整数で入力してください。` 文言の桁は常にビンの KEIRYO_KETA)

材料区分内の比率合計 100 は入力時には検査せず、反映時に検査する(3.3)。

## 3. 操作と状態遷移

共通: 例外は末尾で `{利用者向け文言}` + 空行 + `詳細: {ex.Message}`(GU:52-55)。`RunInTransaction` は例外で Rollback して再スロー。

### 3.1 初期表示と新規
- Load → `ShokiHyoji()`(Frm:74-84): `ShowIchiran("")`(選択なし)→ `ClearInput()`。例外: `配合の一覧を読み込めませんでした。`(画面は開いたまま)。Shown: 一覧の選択解除 + `txtHaigoNo.Focus()`。
- `ClearInput`(Frm:260-274): `_isShinki=true`、`txtHaigoNo.ReadOnly=false`、全欄を空、容積割増 `1.015`、`ShowMeisai("")`(使用中ビンの空欄行)。
- 新規ボタン(Frm:110-122): `ClearInput()` + 一覧の選択解除 + Focus。確認なし(入力中は黙って消える)。例外: `単位量の一覧を読み込めませんでした。`
- 遷移: Load・新規・削除成功 → 新規(true)。一覧の行選択・登録成功 → 参照(false)。

### 3.2 一覧からの選択(Frm:93-108,292-310)
`CellClick`(RowIndex>=0)、または `SelectionChanged`(`dgvIchiran.Focused` のときのみ)で `ShowSentakuGyo`。例外: `単位量の一覧を読み込めませんでした。`
- `_isShinki=false`。配合ヘッダーは DB を再読込せず直前の一覧の値を使う。呼び強度・スランプ・最大寸法は `ToStr`(NULL は空)、容積割増は `0.000` 書式、細骨材率は `0.0` 書式(NULL は空)。続けて `ShowMeisai(配合番号)` で単位量を DB から再取得。未保存入力は確認なしで上書き。

### 3.3 「配合表単位量に反映」(Frm:124-151)
1. `dgvTanni.EndEdit()` → `CheckMeisai()`(2.3)→ `KeisanHanei`(Frm:616-630: 行検査を再実行し `HaigoHanei.Hanei(...)`。エラーは `ShowNyuryokuError(this, error, dgvTanni)`)。
2. `GetHaneiKakuninMsg(meisai,kekka)`(Frm:662-679)。メッセージがあり `Confirm`(既定「はい」)で「いいえ」なら中止。
3. `HaneiTekiyo`(Frm:636-645): 先に `TanniryoCalc.YomikomiBin()` で M_BIN を読む(失敗ならグリッド不変)。各行の `配合表単位量` を `SetSuchiCell(結果, 行の KEIRYO_KETA)`(表示桁 = max(KEIRYO_KETA, 実小数桁))で書き、`配合表の列` を再計算。**DB には書かない。比率・単位量セルも変えない。** 例外: `配合表単位量に反映できませんでした。`
4. 計算(`Hanei:55-129`、移行済み): 全ビンの単位量が空 → 全ビン空。材料区分ごと(区分昇順、区分内ビン番号順)に: 比率が全部空欄 → 単位量そのまま / 単位量が全部空欄 → 全ビン空 / 比率の合計(比率のあるビンのみ)が 100 でなければエラー `{区分名}の比率の合計が 100 になっていません（合計 {合計}）。比率を直してください。`(合計は `ToString("0.#")`)。分配: `gokei` = 区分内全ビンの単位量合計(比率のないビンの値も含む)、比率のあるビンを番号順に、最後以外は `Marume.Round(gokei×比率/100, 各ビンの KEIRYO_KETA)`(四捨五入)、最後の比率ビンは `gokei − 割当合計`(丸めない)。比率のないビンの配合表単位量は空。
5. 反映前の確認(`HaigoHanei.GetKakuninGyo`、Hanei:34-48): 表示中の配合表単位量(mae)が NULL でなく、反映結果(ato)が mae と違い、かつ ato が入力した単位量とも違う行が対象。
   `配合表単位量が変わる行があります（{行}、{行}、{行} など）。反映しますか？`
   行 = `{配合表の列名(なければ材料名)} {前}→{後}`、数値は一覧と同じ桁、NULL は `空欄`。先頭 3 件まで、超えるときだけ ` など`(先頭に空白)。区切りは `、`。

### 3.4 「登録」(Frm:153-188)
1. `InputCheck()` かつ `CheckShinkiJufuku()` → `dgvTanni.EndEdit()` → `CheckMeisai()` → `GetInputData()`。
2. `GetTorokuMeisaiRiyu()`(Frm:414-419)が非 null なら `ShowNyuryokuError(this, riyu, btnHanei)`(フォーカスは `btnHanei`)で中止:
   - 現在のグリッド値(ビン番号・比率・単位量・配合表単位量)が表示時点(`_hyojiMeisai`)と同じなら `machigai=null`(反映再検査を省く。前の版の DB から移した配合は HAIGO_RYO を比率で分け直すと TANNI_RYO が変わることがあるため。Frm:410-417)。違えば `GetHaneiMachigaiRiyu`(Db:78-97): 全行で 単位量 と 配合表単位量 がともに NULL なら null(登録可)。それ以外は `Hanei` を再実行し、そのエラー文言を返す。結果の配合表単位量とグリッド値が(decimal 比較で)一致しない行が 1 つでもあれば `配合表単位量に反映してから登録してください。`(Db:12)
   - `machigai ?? GetTorokuFukaRiyu(配合番号, meisai)`(Db:176-193): グリッドの配合表単位量が空で、DB に同じ配合・ビンで `TANNI_RYO IS NOT NULL` の行がある行があり、かつその配合の `T_JISSEKI` が 1 件以上なら:
     ```
     登録済みの配合表単位量を空欄にすると、その単位量は削除されます。
     この配合は出荷実績（{件数} 件）で使われているため、配合表単位量を削除できません。
     （帳票の配合計画値に使います）
     ```
     SQL: `SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO = @BIN_NO AND TANNI_RYO IS NOT NULL` / `SELECT COUNT(*) FROM T_JISSEKI WHERE HAIGO_NO = @HAIGO_NO`(`SaveHaigo` のトランザクション外)
3. `Confirm`(既定「はい」): 新規 `配合番号 {番号} を追加します。よろしいですか？` / 更新 `配合番号 {番号} を更新します。よろしいですか？`(新規か更新かは `_isShinki`)。
4. `TorokuJikko`(Frm:430-436): `SaveHaigo` → `SelectHaigo` → `ShowIchiran(番号)` → `ShowSentakuGyo()`(結果 `_isShinki=false`)。情報 `登録しました。`、例外 `登録できませんでした。`

`SaveHaigo`(Db:111-142、1 トランザクション):
1. `SELECT COUNT(*) FROM M_HAIGO WHERE HAIGO_NO = @HAIGO_NO`
2. `isShinki && 存在` → `InvalidOperationException("配合番号 {番号} はすでに登録されています。")`
3. 存在すれば UPDATE、なければ INSERT(`isShinki=false` で行がなければ INSERT):
   - `UPDATE M_HAIGO SET YOBIKATA = @YOBIKATA, YOBI_KYODO = @YOBI_KYODO, SLUMP = @SLUMP, SAIDAI_SUNPO = @SAIDAI_SUNPO, CEMENT_SHURUI = @CEMENT_SHURUI, YOSEKI_WARIMASHI = @YOSEKI_WARIMASHI, BIKO = @BIKO, SAIKOTSUZAI_RITSU = @SAIKOTSUZAI_RITSU WHERE HAIGO_NO = @HAIGO_NO`
   - `INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU) VALUES (@HAIGO_NO, @YOBIKATA, @YOBI_KYODO, @SLUMP, @SAIDAI_SUNPO, @CEMENT_SHURUI, @YOSEKI_WARIMASHI, @BIKO, @SAIKOTSUZAI_RITSU)`
4. `SaveTanni`(Db:149-169): 先に `DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO IN (SELECT BIN_NO FROM M_BIN WHERE SHIYO_FLG = 0)`。続いてグリッドの各行(使用中ビンのみ)を `DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO = @BIN_NO` してから `INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU) VALUES (@HAIGO_NO, @BIN_NO, @HAIGO_RYO, @TANNI_RYO, @KONGO_HIRITSU)`。`HAIGO_RYO`・`TANNI_RYO`・`KONGO_HIRITSU` の 3 つとも NULL の行は DELETE のみで INSERT しない(比率だけの行は INSERT される)。

### 3.5 「削除」(Frm:190-219)
1. `haigoNo = txtHaigoNo.Text.Trim()`。空または `IsSonzai` が false → `削除する配合を一覧から選んでください。`(`dgvIchiran` に Focus)。`_isShinki` は見ない(新規状態で既存番号を打って削除を押しても進める)。
2. `GetSakujoFukaRiyu`(4 章)が非 null → `ShowNyuryokuError(this, riyu, null)` で中止。
3. `Confirm(…, isDefaultNo:true)`(Frm:441-450):
   ```
   配合番号 {番号} を削除します。
   この配合の配合表単位量（{件数} 件）もいっしょに削除します。   ← 件数>=1 のときだけ
   よろしいですか？
   ```
   件数: `SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO`(Db:71)。
4. `DeleteHaigo`(Db:225-232、1 トランザクション): `DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO` → `DELETE FROM M_HAIGO WHERE HAIGO_NO = @HAIGO_NO`。
5. `ShowIchiran("")` → `ClearInput()` → 情報 `削除しました。`。例外 `削除できませんでした。`
- ガード判定と削除は別接続で、削除内で再確認しない。

### 3.6 一覧の更新と SQL
- `ShowIchiran(sentakuNo)`: `dgvIchiran.DataSource = GetIchiran()` + `SelectIchiranRow(dgvIchiran,"colHaigoNo",sentakuNo)`(見つからなければ選択なし)。更新タイミングは Load・登録後・削除後のみ。
- `SELECT HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU FROM M_HAIGO ORDER BY HAIGO_NO`(Db:41-43)。TEXT 列(容積割増・細骨材率)は decimal 列に変換(DbAccess.cs:230-252)。並びは TEXT 昇順(照合指定なし。`"10"` < `"2"` は推測)。

### 3.7 単位量グリッドの内容
`ShowMeisai(haigoNo)`(Frm:459-468): 行を全消去 → `GetMeisai` の結果を `AddGyo` で 1 行ずつ → `ShowHaigoRetsuMei()` → `_hyojiMeisai = ToHikaku(GetMeisaiData())`。
```sql
SELECT B.BIN_NO, B.BIN_KIGO, B.ZAIRYO_MEI, B.ZAIRYO_KBN, B.KEIRYO_KETA, T.HAIGO_RYO, T.TANNI_RYO, T.KONGO_HIRITSU FROM M_BIN B LEFT JOIN M_HAIGO_TANNI T ON T.BIN_NO = B.BIN_NO AND T.HAIGO_NO = @HAIGO_NO WHERE B.SHIYO_FLG = 1 ORDER BY B.BIN_NO
```
- 行は `SHIYO_FLG=1` のビンのみ、ビン番号昇順(区分ごとのグループ化なし)。新規(`""`)は空欄行。`SHIYO_FLG=0` ビンの行は表示されず、登録時に削除される。
- `AddGyo`(Frm:496-513): 列値 = ビン番号、記号、材料名、比率(小数 1 桁表示)、単位量、配合表の列(空)、配合表単位量、ZAIRYO_KBN、KEIRYO_KETA(NULL は 0)。単位量・配合表単位量は max(KEIRYO_KETA, 保存値の実小数桁)の桁で表示(丸めない。NC:134-137)。表示文字列を `Tag` に残す。
- `配合表の列`(`ShowHaigoRetsuMei`、Frm:474-490): 配合表単位量が空でないビンだけ対象。`TanniryoCalc.GetBinRetsuMei(bins, aruBin)`(区分名 + 丸数字。列が 1 つの区分(セメント・水)は丸数字なし。使用中・区分 1〜6 のビンのみ、区分内ビン番号順に①②③。上限超過は空)。配合表単位量が空のビンは空。更新タイミングは `ShowMeisai` の最後と `HaneiTekiyo` の最後のみ(単位量を編集しても「反映」まで更新されない)。

## 4. 削除ガード・カスケード・整合チェック

| 規則 | 条件と動作 | 文言 | 出典 |
|---|---|---|---|
| RULE-042/107 ガード 1 | `SELECT COUNT(*) FROM T_JISSEKI WHERE HAIGO_NO = @HAIGO_NO` ≥ 1 | `この配合は出荷実績（{件数} 件）で使われているため、削除できません。` | Db:196-211 |
| RULE-042/107 ガード 2 | `SELECT COUNT(*) FROM T_YOTEI WHERE HAIGO_NO = @HAIGO_NO` ≥ 1 | `この配合は出荷予定（{件数} 件）で使われているため、削除できません。` | Db:212-217 |
| RULE-042/107 カスケード | ガードを抜けたら同一トランザクションで M_HAIGO_TANNI → M_HAIGO | 3.5 | Db:225-232 |
| 選択ガード | 配合番号が空または未登録 | `削除する配合を一覧から選んでください。` | Frm:194-199 |
| RULE-043 | 一覧が表示時から変更され `Hanei` の結果とずれる場合は登録不可 | `配合表単位量に反映してから登録してください。`(または Hanei のエラー文言) | Frm:414-419、Db:78-97 |
| 実績ありの単位量削除禁止 | 3.4 の 3 行文言 | | Db:176-193 |

- 実績ガードを先に、予定ガードを後に検査(最初の該当で終了)。判定と削除は別接続で、削除は再検査しない(TOCTOU)。
- RULE-043 カードには「表示時から変更なしなら再検査を省く」分岐の記載がない(Frm:417)。

## 5. 表示ルールのまとめ
- 初期: 一覧は全件・選択なし、入力欄は空(容積割増のみ 1.015)、グリッドは使用中ビンの空欄行、フォーカスは配合番号。
- 選択時: ヘッダー 8 列 + 細骨材率を入力欄へ、単位量は DB から再取得。配合番号は読み取り専用。
- 容積割増は小数 3 桁、細骨材率は小数 1 桁に整形(Frm:306-307)。

## 6. テーブル定義(DI:54-84。小数は TEXT、番号・桁・フラグは INTEGER)
- `M_HAIGO`: HAIGO_NO TEXT NOT NULL PK / YOBIKATA TEXT / YOBI_KYODO INTEGER / SLUMP INTEGER / SAIDAI_SUNPO INTEGER / CEMENT_SHURUI TEXT / YOSEKI_WARIMASHI TEXT / BIKO TEXT / SAIKOTSUZAI_RITSU TEXT(後付け列。DI:162)。他は NULL 可。
- `M_BIN`: BIN_NO INTEGER NOT NULL PK / ZAIRYO_KBN INTEGER NOT NULL / ZAIRYO_MEI TEXT / KEIRYO_KETA INTEGER NOT NULL DEFAULT 0 / SHIYO_FLG INTEGER NOT NULL DEFAULT 1 / BIN_KIGO TEXT(後付け列)。この画面は読み取りのみ。
- `M_HAIGO_TANNI`: HAIGO_NO TEXT NOT NULL, BIN_NO INTEGER NOT NULL(複合 PK)/ HAIGO_RYO TEXT / TANNI_RYO TEXT / KONGO_HIRITSU TEXT(いずれも NULL 可)。
- 関連: `T_YOTEI.HAIGO_NO`、`T_JISSEKI.HAIGO_NO`(TEXT、NULL 可)。どのテーブルにも外部キーなし。

## 未確定
1. 一覧見出しクリックでの並べ替え(列に SortMode 指定なし)。
2. 画面の開き方(メニュー側。common-ui.md ではモーダルと確認済み)。
3. 「複写」・ビン行削除の機構はコード上存在しない。
4. `HaneiMeisai`(Frm:604-613)、`GetHaneiKakuninMsg()`(Frm:653-656)、`GetTorokuMeisaiRiyu` はボタンのハンドラーから直接は呼ばれていない(src 内の他呼び出しなし。登録・反映の経路で使われているものは 3.3・3.4 のとおり)。
5. M_BIN 側の変更(SHIYO_FLG・KEIRYO_KETA・区分)が既存配合へ与える影響。`M_BIN` に存在しないビン番号の `M_HAIGO_TANNI` 行は登録で消えない(サブクエリが M_BIN 上の SHIYO_FLG=0 行のみ対象。Db:153)。
6. 排他: 新規時の存在再確認以外なし。更新の楽観ロックなし。
7. `TorokuJikko` のコミット後に `SelectHaigo` が失敗すると、登録済みなのに `登録できませんでした。` が出る(制御フローからの推論)。
8. 区分 1〜6 以外の使用中ビンは反映計算に含まれるが区分名は空、配合表の列名は出ない(Calc:126)。
9. 14pt 拡大後の実表示は再現できない(寸法は 9pt 基準)。
