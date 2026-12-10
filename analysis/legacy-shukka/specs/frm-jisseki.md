# 出荷実績画面(FrmJisseki)仕様書

- 作成: ソースのみから作成(`legacy-shukka/src/LegacyShukka/` 以下を読み取り専用で参照。.NET は実行していない)。事実のみ。API 案・推測は書かない。曖昧な点は「未確定」に列挙。
- 略称(`LegacyShukka/` 相対): `Frm` = `Shukka/FrmJisseki.cs`、`Db` = `Shukka/FrmJisseki.Db.cs`、`Des` = `Shukka/FrmJisseki.Designer.cs`、`GU` = `Common/GamenUtil.cs`、`NC` = `Common/NyuryokuCheck.cs`、`SK` = `Common/ShukkaKey.cs`、`CR` = `Common/CodeComboRendo.cs`、`CL` = `Common/ComboList.cs`、`DA` = `Common/DbAccess.cs`、`DH` = `Common/DbHojo.cs`、`DI` = `Common/DbInit.cs`、`DS` = `Common/DbInitSample.cs`、`GF` = `Common/GamenFont.cs`、`NP` = `Report/FrmNonyushoPreview.cs`、`Menu` = `FrmMenu.cs`。
- 業務ルール(`analysis/legacy-shukka/BUSINESS_RULES.md`)との対応: RULE-001(伝票No・当日累計台数)、058・101(削除)、059(入力検査)、060(予定必須)、061(製造量>0)、102(納入書)、114(新規/更新)、129(更新範囲)、135(契約・配合は予定のもの)、163(初期の出荷日)。RULE-041 は FrmYotei(予定の削除ガード)のカードで、この画面のコードには出てこない(「実績のある予定は消せない」の相手側。未確定 U-15)。カードとソースの食い違いは未確定に書いた。

## 0. 概要
- 出荷実績 = 伝票(`T_JISSEKI`)。伝票は出荷予定(`T_YOTEI`)の子で、キーは 予定のキー(出荷日 + 出荷No + 枝番)+ 累計台数(その予定の何台目か)(Frm:7-13、SK:82-85)。
- 操作の流れ(Frm:9-13): 出荷日を選ぶ → その日の伝票を発時刻順に一覧 → 行を選んで車番・製造量・発時刻を直す、または「新規」でその日の予定を選んで追加する。
- 「予定からの取り込み」は、新規登録時に `INSERT … SELECT … FROM T_YOTEI` で契約コード・配合番号を予定から写すだけ(Db:123-128)。画面では契約・配合は表示のみで入力不可(Frm:66-73)。予定数量(`T_YOTEI.YOTEI_SURYO`)・開始時刻は一切読まない。
- 配合・契約の参照: 契約と配合のコンボボックス用に `M_KEIYAKU`・`M_HAIGO` の全件を読む(CL:13-27)。一覧に施工者名・現場名を出すため `M_KEIYAKU` を LEFT JOIN(Db:44)。ビン(`M_BIN`)・配合表単位量(`M_HAIGO_TANNI`)はこの画面では参照しない。
- 計算は、累計台数(伝票No)と当日伝票累計台数の採番(MAX + 1)のみ。製造量の合計・予定との突合・単位量の計算はこの画面にない(製造量は「単位量の計算で割る数に使うので 0 は不可」とコメントのみ。Frm:412)。
- フォーム: タイトル `出荷実績`(Des:509)、ClientSize 800x430(Des:474)、MinimumSize 640x420(Des:506)、`CenterParent`(Des:508)、デザイン時フォント MS UI Gothic 9pt(Des:505)→ コンストラクターで `GamenFont.Tekiyo(this)` により 14pt に拡大(Frm:62、GF:15)。MessageBox のタイトルは `出荷実績`(GU:20 ほか `owner.Text`)。
- 開き方: メニューの `btnJisseki_Click` → `OpenForm<FrmJisseki>()` → `new T()` して `ShowDialog(this)`(モーダル)。開く時の例外は `画面を開けませんでした。\n{例外メッセージ}`(Menu:44-47,69-80)。
- AcceptButton・CancelButton の設定なし(Des 全行に該当なし)。FormClosing・KeyDown の処理なし(Frm に該当なし)。「閉じる」は `Close()` のみで確認なし(Frm:222-225)。
- 状態変数(Frm:18-27): `_isHizukeSettei`(出荷日をコードで変えている間 true。日付変更イベントの再表示を抑止)、`_isShinki`(true = 新規入力、false = 一覧の伝票を表示中)、`_sentakuKey`(`DenpyoKey?`。表示中の登録済み伝票のキー。新規は null)。

## 1. 項目とレイアウト

位置は 9pt 基準の Designer 値(Des)。Anchor 指定のないコントロールは Top|Left。

### 1.1 入力項目

| コントロール | ラベル | 位置 / 幅 | MaxLength | IME | TabIndex | 既定・備考 |
|---|---|---|---|---|---|---|
| `dtpShukkaBi`(DateTimePicker) | `出荷日`(`lblHyojiBi`、(20,15)) | (70,12) 110x19 | - | - | 1 | `Format=Short`。ValueChanged あり(Des:87-92)。初期値は 3.1 のとおり。MinDate/MaxDate は設定なし |
| `txtShukkaNo` | `伝票No`(`lblShukkaNo`、(20,225)) | (125,222) 100x19 | 10 | Disable | 5 | **ReadOnly・TabStop=false**(Frm:67-71)。Anchor Bottom\|Left。新規は予定を選ぶと「予定の次の累計台数」の数字、更新は伝票の累計台数の数字(例 `2`) |
| `txtShukkaBi` | `出荷日`(`lblShukkaBi`、(20,252)) | (125,249) 80x19 | 10 | Disable | 7 | **ReadOnly・TabStop=false**。選択中の出荷日(`yyyy-MM-dd`) |
| `txtShaBan` | `車番（*）`(`lblShaBan`、(20,279)) | (125,276) 80x19 | 10 | Disable | 9 | **編集可**。既定 空 |
| `txtSeizoRyo` | `製造量（*）m³`(`lblSeizoRyo`、(20,306)) | (125,303) 60x19、右寄せ | 5 | Disable | 11 | **編集可**。既定 空。更新表示は `0.00` 書式(Frm:381) |
| `txtTojitsuRuikeiDaisu` | `当日伝票累計台数`(`lblTojitsuRuikeiDaisu`、(20,333)) | (125,330) 50x19、右寄せ | 4 | Disable | 13 | **ReadOnly・TabStop=false**。新規は予定を選ぶと「その日の最大 + 1」、更新は伝票の値 |
| `txtHatsuJikoku` | `発時刻（*）`(`lblHatsuJikoku`、(20,360)) | (125,357) 50x19 | 5 | Disable | 15 | **編集可**。既定 空 |
| `cboShukkaNoEdaban`(DropDownList) | `予定（*）`(`lblShukkaNoEdaban`、(245,225)) | (335,222) 260x20 | - | - | 17 | 新規のみ Enabled(3.1)。`SelectionChangeCommitted` あり。選択肢は 4 章の SQL1。補足ラベル `lblYoteiSetsumei` = `（出荷日の予定から選び、契約・配合も予定のもの）`(335,252) |
| `txtKeiyakuCd` | `契約コード`(`lblKeiyaku`、(245,279)) | (335,276) 70x19 | 10 | Disable | 20 | **ReadOnly・TabStop=false**。予定(更新は伝票)の `KEIYAKU_CD` |
| `cboKeiyaku`(DropDownList) | (ラベルなし。`契約コード` の右) | (411,276) 204x20 | - | - | 21 | **Enabled=false**(Frm:72)。表示は `{KEIYAKU_CD}　{GENBA_MEI}`(CL:15-16) |
| `txtHaigoNo` | `配合番号`(`lblHaigo`、(245,306)) | (335,303) 70x19 | 10 | Disable | 23 | **ReadOnly・TabStop=false**。予定(更新は伝票)の `HAIGO_NO` |
| `cboHaigo`(DropDownList) | (ラベルなし。`配合番号` の右) | (411,303) 204x20 | - | - | 24 | **Enabled=false**(Frm:73)。表示は `{HAIGO_NO}　{YOBIKATA}`(CL:25-26) |

- 入力部品は 12 個。ユーザーが値を変えられるのは 5 個(出荷日、新規時の予定、車番、製造量、発時刻)。残り 7 個は読み取り専用か無効。
- `（*）` が付くのは 予定・車番・製造量・発時刻(必須)。
- 契約・配合の欄は、コード欄とコンボを `CodeComboRendo`(CR)で連動させる(Frm:64-65)。値は `SetCode`(コード欄にセット → `Kakutei`: 同じコードの項目を探してコンボを選び、コード欄をマスタ表記に直す。見つからなければコンボ未選択でコード欄の文字は残す。照合は一致を優先し、なければ大文字小文字無視。CR:94-108,155-175)。`Clear` は `SetCode("")`(CR:120-123)。`CheckKeiyaku`/`Check` は **この画面から呼ばれない**(InputCheck に含まれない。Frm:389-395)。
- Tab 順(TabIndex 昇順。TabStop=false の欄は飛ばす): 出荷日 → 一覧(3)→ 車番(9)→ 製造量(11)→ 発時刻(15)→ 予定(17、新規時のみ)→ 新規(25)→ 登録(26)→ 削除(27)→ 閉じる(28)→ 納入書(29)。入力検査の順序(予定 → 車番 → 製造量 → 発時刻)とは、予定が最後になる点が異なる。
- 開いた直後(Shown)は一覧の選択を外し、`cboShukkaNoEdaban` にフォーカス(Frm:92-97)。

### 1.2 ボタン(Anchor Bottom|Right、Size 80x28、y=390)
| ボタン | 位置 x | TabIndex | 動作 |
|---|---|---|---|
| `納入書`(`btnNonyusho`) | 338 | 29 | 3.6 |
| `新規`(`btnShinki`) | 438 | 25 | 3.2 |
| `登録`(`btnToroku`) | 528 | 26 | 3.4 |
| `削除`(`btnSakujo`) | 618 | 27 | 3.5 |
| `閉じる`(`btnTojiru`) | 708 | 28 | `Close()` のみ。確認なし(Frm:222-225) |

- 有効・無効を切り替えるコードはない(常に有効)。「複写」「取消」ボタンはない。

### 1.3 補足ラベル
`lblIchiranSetsumei`(195,15)= `その日の伝票を発時刻順に出します。行を選ぶと下の入力欄で直せます。`(Des:101)。

### 1.4 一覧 `dgvIchiran`
(12,40) 776x172、Anchor 上下左右、Tab 3。`ReadOnly`、追加・削除・行リサイズ不可、`MultiSelect=false`、`FullRowSelect`、行ヘッダー非表示、`AutoGenerateColumns=false`(Frm:63)。イベント: `CellClick`・`SelectionChanged`(Des:105-120)。

| # | 見出し | 列名 | DataPropertyName | 幅 | 配置・書式 |
|---|---|---|---|---|---|
| 1 | 発時刻 | colHatsuJikoku | HATSU_JIKOKU | 60 | |
| 2 | 出荷No | colYoteiBangou | YOTEI_BANGOU(`001-01` 形式) | 60 | |
| 3 | 伝票No | colShukkaNo | DENPYO_NO(= RUIKEI_DAISU の数字) | 60 | 右 |
| 4 | 車番 | colShaBan | SHA_BAN | 50 | |
| 5 | 施工者名 | colSekoshaMei | SEKOSHA_MEI | 110 | |
| 6 | 現場名 | colGenbaMei | GENBA_MEI | Fill(最小 60) | |
| 7 | 配合番号 | colHaigoNo | HAIGO_NO | 70 | |
| 8 | 製造量 | colSeizoRyo | SEIZO_RYO | 60 | 右、書式 `0.00` |
| 9 | 当日伝票累計台数 | colTojitsuRuikeiDaisu | TOJITSU_RUIKEI_DAISU | 120 | 右 |

- 契約コード・出荷日の列はない(契約コードは行の値として持ち、選択時に入力欄へ出す)。SQL 結果の `DENPYO_KEY`(`001-01-02` 形式)は列に結び付けず、Frm 内に参照もない(Db:35 のコメントは「行を探すのに使い、一覧には出さない」)。実際の行探しは `ToKey`(SHUKKA_BI・SHUKKA_NO・EDABAN・RUIKEI_DAISU の 4 列)で行う(Frm:270-282,303-307)。
- 並び: `ORDER BY J.HATSU_JIKOKU, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU`(Db:46)。列見出しクリックでの並べ替えの設定は Des にない(未確定 U-9)。
- `SEIZO_RYO`(TEXT)は `DbAccess.ToSuchiRetsu` で decimal 列に変換して書式 `0.00` を効かせる(Db:39-47、DA:230-252)。

## 2. 入力検査

### 2.1 `InputCheck`(Frm:389-395。`&&` 連結、最初のエラーで中断)
エラー時は `ShowNyuryokuError`: MessageBox(OK・Warning)+ 該当欄に Focus、TextBox なら全選択(GU:18-30)。空欄判定は `IsNullOrWhiteSpace`、桁は Trim 後の長さ(NC:25-34)。

| 順 | 項目 | 呼び出し | 必須 | 条件 | 根拠 |
|---|---|---|---|---|---|
| 1 | 予定(新規のみ。更新は検査なし) | `CheckYotei` | 必須 | 予定コンボの項目数 0、または未選択(SelectedIndex < 0 / SelectedValue が null か空) | Frm:398-410、GU:133-140 |
| 2 | 車番 | `CheckMojiretsu(txtShaBan,"車番",true,10)` | 必須 | 10 文字以内(Trim 後)。使える文字の制限なし | GU:62-73 |
| 3 | 製造量 | `CheckSeizoRyo` | 必須 | 整数 2 桁・小数 2 桁以内(`^[0-9]{1,2}(\.[0-9]{1,2})?$`)、かつ 0 より大きい | Frm:413-424、NC:40-46 |
| 4 | 発時刻 | `CheckTime(txtHatsuJikoku,"発時刻",true)` | 必須 | `^([01][0-9]|2[0-3]):[0-5][0-9]$`(Trim 後。`HH:mm`、00:00〜23:59) | GU:119-130、NC:19,68-71 |

メッセージ(原文):
- 予定なし(新規でコンボが 0 件。フォーカスは `dtpShukkaBi`): `この出荷日の出荷予定がありません。先に「出荷予定」の画面で予定を登録してください。`
- 予定未選択(フォーカスは `cboShukkaNoEdaban`): `予定を選んでください。`
- 車番必須: `車番を入力してください。`
- 車番桁: `車番は 10 文字以内で入力してください。`
- 製造量必須: `製造量を入力してください。`
- 製造量形式(桁・小数・全角・負数・`1.`・`.5` など): `製造量は整数 2 桁、小数 2 桁以内の数値で入力してください。`
- 製造量 0: `製造量は 0 より大きい値を入力してください。`(`0`・`0.00`・`00.0` など)
- 発時刻必須: `発時刻を入力してください。`
- 発時刻形式: `発時刻は HH:mm の形（例: 08:30）で入力してください。`

- 検査項目 4(予定、車番、製造量、発時刻)、メッセージ 9。契約コード・配合番号・当日伝票累計台数・伝票No・出荷日は検査しない(入力不可の欄)。
- 検査しないこと(事実): 製造量と予定数量の比較、発時刻と予定の開始時刻の比較、車番の文字種、同一車番・同一発時刻の重複。
- 保存形(`GetInputData`、Frm:429-439): `ShaBan` = Trim、`SeizoRyo` = `ToDecimal`(Trim、InvariantCulture)、`HatsuJikoku` = Trim。decimal は `ToString(InvariantCulture)` の文字列で保存されるので、入力の小数桁がそのまま残る(`1.5` は `"1.5"`、`01.50` は `"1.50"`。DA:58-69)。空欄は無い(必須)。
- 新規の `Yotei` は `GetSentakuYotei()!`(選択中の予定番号 `001-01` を `YoteiKey.Parse` で出荷日と合わせてキー化。形が違うと null。SK:37-41,152-169)。更新は `_sentakuKey.Yotei`、累計台数は新規 0・更新は表示中の伝票の値(Frm:431-438)。

### 2.2 一覧操作前の検査
| 操作 | 条件 | メッセージ(原文) | フォーカス |
|---|---|---|---|
| 納入書 | 一覧の選択行がない | `納入書を出す伝票を一覧から選んでください。` | `dgvIchiran`(Frm:153-158) |
| 削除 | `_isShinki` が true、または `_sentakuKey` が null、または `IsSonzai` が false | `削除する出荷実績を一覧から選んでください。` | `dgvIchiran`(Frm:196-201) |
| 削除 | 動荷重あり(4.2) | 4.2 の原文 | なし(`ShowNyuryokuError(this, riyu, null)`。Frm:202-207) |

## 3. 操作と状態遷移

共通: 例外は `{利用者向け文言}` + 空行 + `詳細: {ex.Message}`(`ShowException`、GU:52-55)。`RunInTransaction` は例外で Rollback して再スロー(DA:167-181)。確認(`Confirm`)は Question・はい/いいえで、登録系は既定「はい」、削除は既定「いいえ」(GU:42-47)。

### 3.1 開く(Load / Shown)
1. `FrmJisseki_Load` → `ShokiHyoji()`(Frm:80-90,234-239)。例外: `出荷実績の一覧を読み込めませんでした。`(画面は開いたまま)。
2. `ShokiHyoji`: ①契約コンボを `BindCombo(cboKeiyaku, GetKeiyakuList(), "KEIYAKU_CD", "HYOJI")`、②配合コンボを `BindCombo(cboHaigo, GetHaigoList(), "HAIGO_NO", "HYOJI")`(どちらも未選択)、③`ShowShukkaBi(ToHizuke(GetSaishinShukkaBi()) ?? DateTime.Today)`。
   - 初期の出荷日 = `T_JISSEKI` の `MAX(SHUKKA_BI)`(予定は見ない)。実績が 0 件(または日付として読めない値)なら今日(Frm:238、Db:51-54、GU:243-252)。RULE-163 と一致。
3. `ShowShukkaBi(日)` = `ShowIchiran(日, null)` + `ClearInput()`(Frm:244-248)。→ 新規入力の状態。
4. Shown: 一覧の選択解除 + `cboShukkaNoEdaban.Focus()`。

### 3.2 `ShowIchiran(shukkaBi, sentaku)`(Frm:253-267)
1. `_isHizukeSettei=true` で `GamenUtil.SetHizuke(dtpShukkaBi, 日)`(日付は DateTimePicker の MinDate〜MaxDate に収める。GU:261-274)→ false に戻す(finally)。
2. `BindCombo(cboShukkaNoEdaban, GetYoteiList(出荷日), "YOTEI_BANGOU", "HYOJI")`(SQL1。未選択になる)。
3. `dgvIchiran.DataSource = GetIchiran(出荷日)`(SQL2)。
4. `SelectIchiranGyo(sentaku)`: 選択を全解除し、`sentaku` と同じキーの行があればそのセル(`colHatsuJikoku`)を現在セルにして行を選択。`null` か該当なしなら何も選ばない(Frm:270-282)。
- 出荷日は `GetSentakuShukkaBi()` = `dtpShukkaBi.Value` を `yyyy-MM-dd` にした文字列(Frm:285-288、GU:255-258)。
- 予定コンボと一覧の再読込のタイミングは、開く・出荷日変更・登録後・削除後のみ(「新規」ボタンでは再読込しない)。

### 3.3 出荷日の変更と新規入力
- `dtpShukkaBi_ValueChanged`: `_isHizukeSettei` が true なら何もしない。そうでなければ `ShowShukkaBi(dtpShukkaBi.Value.Date)`(= 一覧再読込 + 新規状態)。入力中の値は確認なしで消える。例外: `出荷実績の一覧を読み込めませんでした。`(Frm:99-113)。
- `ClearInput`(Frm:321-335): `_isShinki=true`、`_sentakuKey=null`、`txtShukkaNo=""`、`cboShukkaNoEdaban.SelectedIndex=-1` かつ `Enabled=true`、`txtShukkaBi=選択中の出荷日`、契約・配合 `Clear()`、車番・製造量・当日伝票累計台数・発時刻 `""`。
- 「新規」ボタン: `ShowShinki()`(`ClearInput()` + 一覧の選択解除)→ `cboShukkaNoEdaban.Focus()`。確認なし。DB アクセスなし・try/catch なし(Frm:144-148,312-316)。
- 遷移: Load・出荷日変更・新規・削除成功 → 新規(`_isShinki=true`)。一覧の行選択・登録成功 → 更新(`false`)。

### 3.4 予定を選んだとき(新規のみ。`ChangeYotei`、Frm:132-142,341-355)
`cboShukkaNoEdaban.SelectionChangeCommitted`(ユーザーが選んだときのみ)で呼ばれる。`_isShinki` が false、または `SelectedItem` が `DataRowView` でなければ何もしない。
1. 契約: `_keiyakuRendo.SetCode(予定の KEIYAKU_CD)`、配合: `_haigoRendo.SetCode(予定の HAIGO_NO)`(コンボの行の値。SQL1 の `Y.KEIYAKU_CD`・`Y.HAIGO_NO`)。
2. `yotei = GetSentakuYotei()` が null でなければ:
   - `txtShukkaNo.Text` = `DenpyoKey.Of(yotei, GetNextRuikeiDaisu(yotei)).DenpyoNo`(SQL4 = その予定の `MAX(RUIKEI_DAISU)` + 1 の数字。伝票がなければ 1)
   - `txtTojitsuRuikeiDaisu.Text` = `GetNextTojitsuRuikeiDaisu(yotei.ShukkaBi).ToString()`(SQL5 = その出荷日の `MAX(TOJITSU_RUIKEI_DAISU)` + 1。なければ 1)
3. これは表示用の見込み。実際に振る番号は登録時にトランザクション内で読み直す(3.5。コメント Frm:337-340)。
4. 例外: `予定の情報を読み込めませんでした。`

### 3.5 一覧からの選択(`ShowSentakuGyo`、Frm:115-130,366-384)
- `CellClick`(`RowIndex>=0`)、または `SelectionChanged`(`dgvIchiran.Focused` のときのみ。コメント「キーボードで行を移したときだけ」)から呼ぶ。セルのクリックでは両方が呼ばれ、同じ処理が 2 回走る。
- 選択行が 0 件、または行が `DataRowView` でなければ何もしない。
- `_isShinki=false`、`_sentakuKey=ToKey(行)`。以降、**DB は再読込せず**一覧の行の値を使う:
  - `txtShukkaNo` = 伝票No(累計台数の数字)
  - `cboShukkaNoEdaban` = `SelectCombo(…, 予定番号 "001-01")` 、`Enabled=false`(予定が見つからなければ未選択)
  - `txtShukkaBi` = 伝票の出荷日
  - 契約・配合 = 行の `KEIYAKU_CD`・`HAIGO_NO`(**予定ではなく伝票に写した値**)
  - `txtShaBan` = `SHA_BAN`、`txtSeizoRyo` = `FormatSuchi(値, 2)`(`0.00`)、`txtTojitsuRuikeiDaisu` = `TOJITSU_RUIKEI_DAISU`、`txtHatsuJikoku` = `HATSU_JIKOKU`
- 未保存の入力は確認なしで上書きされる。
- 例外処理は呼び出し側にない(try/catch なし)。

### 3.6 「登録」(Frm:163-190)
1. `InputCheck()`(2.1)が false なら中止。
2. `GetInputData()`。
3. 確認(`Confirm`、既定「はい」)。新規か更新かは `_isShinki` で決める:
   - 新規: `予定 {出荷No-枝番} の伝票を追加します。よろしいですか？`(例 `予定 001-01 の伝票を追加します。よろしいですか？`)
   - 更新: `{Hyoji} を更新します。よろしいですか？`(`Hyoji` = `出荷No {出荷No-枝番} の伝票No {累計台数}`。例 `出荷No 001-01 の伝票No 2 を更新します。よろしいですか？`。SK:97)
   「いいえ」なら中止(何も変えない)。
4. `SaveJisseki(data, _isShinki)`(1 トランザクション。3.8)→ 戻りは登録した伝票のキー。
5. `ShowIchiran(dtpShukkaBi.Value.Date, key)` → `ShowSentakuGyo()`(結果 `_isShinki=false`、その伝票を表示)。
6. 情報: `登録しました（{Hyoji}）。`(例 `登録しました（出荷No 001-01 の伝票No 3）。`)。
7. 例外: `登録できませんでした。`(`InputCheck`・`GetInputData`・確認・保存・再表示のすべてが同じ try 内)。

### 3.7 「削除」(Frm:192-220)
1. `key = _sentakuKey`。`_isShinki`、または `key == null`、または `IsSonzai(key)` が false → `削除する出荷実績を一覧から選んでください。`(`dgvIchiran` に Focus)で中止。
2. `GetSakujoFukaRiyu(key)`(別接続。4.2)が非 null → `ShowNyuryokuError(this, 理由, null)` で中止。
3. `Confirm(…, true)`(既定「いいえ」): `{Hyoji} を削除します。よろしいですか？`(例 `出荷No 001-01 の伝票No 2 を削除します。よろしいですか？`)。
4. `DeleteJisseki(key)`(1 トランザクション。4.3)。
5. `ShowShukkaBi(dtpShukkaBi.Value.Date)`(一覧再読込 + 新規状態)→ 情報 `削除しました。`
6. 例外: `削除できませんでした。`(トランザクション内の再検査で拒否された場合は、詳細に 4.2 の文言が出る)。

### 3.8 保存の中身(`SaveJisseki`、Db:86-130)
`DbAccess.RunInTransaction` の中:
- 更新(`isShinki=false`): `UPDATE`(SQL7)の更新件数が 0 なら `InvalidOperationException`: `{Hyoji}（出荷日 {yyyy-MM-dd}）の伝票がありません。` 更新するのは車番・製造量・発時刻の 3 列のみ(RULE-129)。契約・配合・累計台数・当日伝票累計台数・キーは変えない。
- 新規(`isShinki=true`、`InsertJisseki`): 
  1. 予定の存在確認(SQL8)。なければ `InvalidOperationException`: `出荷日 {yyyy-MM-dd} の予定 {出荷No-枝番} がありません。`
  2. 累計台数 = SQL4 の結果(`?? 1`)。キー = `DenpyoKey.Of(予定, 累計台数)`。
  3. 当日伝票累計台数 = SQL5 の結果(`?? 1`)。
  4. `INSERT … SELECT … FROM T_YOTEI Y WHERE <予定キー>`(SQL9)。契約・配合は予定から写す。
- 1 〜 4 は同じトランザクション。`BeginTransaction()` の引数なし(分離レベル・ロックの明示なし。DA:170)。

## 4. SQL 原文・採番・削除

### 4.1 SQL 一覧(11 本 + 共通のコンボ用 2 本)
定数・ヘルパーを展開した文字列。`@名前` はパラメータ(`DbAccess.P`。`YoteiKey.P` が `@SHUKKA_BI`・`@SHUKKA_NO`・`@EDABAN`、`DenpyoKey.P` がさらに `@RUIKEI_DAISU` を作る。SK:44-52,116-119)。`%03d-%02d` の `printf` は SQLite の関数。

1. 予定コンボ(`GetYoteiList`、Db:20-30。出荷日の予定を出荷No・枝番順)
```sql
SELECT printf('%03d-%02d', Y.SHUKKA_NO, Y.EDABAN) AS YOTEI_BANGOU, printf('%03d-%02d', Y.SHUKKA_NO, Y.EDABAN) || '　' || IFNULL(Y.KEIYAKU_CD, '') || ' ' || IFNULL(K.GENBA_MEI, '') || '　' || IFNULL(Y.HAIGO_NO, '') AS HYOJI, Y.KEIYAKU_CD, Y.HAIGO_NO FROM T_YOTEI Y LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = Y.KEIYAKU_CD WHERE Y.SHUKKA_BI = @SHUKKA_BI ORDER BY Y.SHUKKA_NO, Y.EDABAN
```
   `'　'` は全角空白。表示例 `001-01　K002 見本橋梁補修工事　A05301`。ValueMember = `YOTEI_BANGOU`、DisplayMember = `HYOJI`(Frm:264)。

2. 一覧(`GetIchiran`、Db:37-48)
```sql
SELECT printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU) AS DENPYO_KEY, printf('%03d-%02d', J.SHUKKA_NO, J.EDABAN) AS YOTEI_BANGOU, J.RUIKEI_DAISU AS DENPYO_NO, J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, J.TOJITSU_RUIKEI_DAISU, J.KEIYAKU_CD, K.SEKOSHA_MEI, K.GENBA_MEI, J.HAIGO_NO, J.SHA_BAN, J.SEIZO_RYO, J.HATSU_JIKOKU FROM T_JISSEKI J LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD WHERE J.SHUKKA_BI = @SHUKKA_BI ORDER BY J.HATSU_JIKOKU, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU
```
   施工者名・現場名は表示のたびに契約マスタから引く(伝票には持たない)。契約マスタに無ければ空欄(LEFT JOIN)。

3. 最新の出荷日(`GetSaishinShukkaBi`、Db:51-54)
```sql
SELECT MAX(SHUKKA_BI) FROM T_JISSEKI
```

4. 予定の次の累計台数(`SQL_NEXT_DAISU`、Db:63。画面の見込み用とトランザクション内の両方で使う)
```sql
SELECT IFNULL(MAX(RUIKEI_DAISU), 0) + 1 FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN
```

5. 出荷日の次の当日伝票累計台数(`SQL_NEXT_TOJITSU`、Db:72)
```sql
SELECT IFNULL(MAX(TOJITSU_RUIKEI_DAISU), 0) + 1 FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI
```

6. 伝票の存在確認(`IsSonzai`、Db:75-78。削除前、別接続)
```sql
SELECT COUNT(*) FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU
```

7. 更新(Db:97-99)
```sql
UPDATE T_JISSEKI SET SHA_BAN = @SHA_BAN, SEIZO_RYO = @SEIZO_RYO, HATSU_JIKOKU = @HATSU_JIKOKU WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU
```

8. 予定の存在確認(新規、トランザクション内。Db:117)
```sql
SELECT COUNT(*) FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN
```

9. 追加(予定から写す。Db:123-128。パラメータ: 予定キー 3 つ + `@RUIKEI_DAISU`・`@SHA_BAN`・`@SEIZO_RYO`・`@HATSU_JIKOKU`・`@TOJITSU`)
```sql
INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, @RUIKEI_DAISU, Y.KEIYAKU_CD, Y.HAIGO_NO, @SHA_BAN, @SEIZO_RYO, @HATSU_JIKOKU, @TOJITSU FROM T_YOTEI Y WHERE Y.SHUKKA_BI = @SHUKKA_BI AND Y.SHUKKA_NO = @SHUKKA_NO AND Y.EDABAN = @EDABAN
```

10. 動荷重バッチ数(`GetSakujoFukaRiyu`、Db:144)
```sql
SELECT COUNT(DISTINCT BATCH_NO) FROM T_DOKAJU WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU
```

11. 削除(Db:167)
```sql
DELETE FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU
```

共通(`ComboList`、CL:13-27。画面の Load で 1 回ずつ):
12. 契約: `SELECT KEIYAKU_CD, KEIYAKU_CD || '　' || IFNULL(GENBA_MEI, '') AS HYOJI FROM M_KEIYAKU ORDER BY KEIYAKU_CD`
13. 配合: `SELECT HAIGO_NO, HAIGO_NO || '　' || IFNULL(YOBIKATA, '') AS HYOJI, YOBIKATA, YOSEKI_WARIMASHI FROM M_HAIGO ORDER BY HAIGO_NO`(`YOBIKATA`・`YOSEKI_WARIMASHI` 列はこの画面では使わない)

### 4.2 採番
| 番号 | 振る時点 | 式 | 備考 |
|---|---|---|---|
| 累計台数(= 画面の伝票No、`RUIKEI_DAISU`) | 新規登録のトランザクション内(見込みは予定選択時) | その予定(出荷日 + 出荷No + 枝番)の `IFNULL(MAX(RUIKEI_DAISU),0) + 1` | 予定ごとに 1 から。画面・メッセージには数字だけ(`2`)で出す。キー文字 `001-01-02` は内部用(SK:90-97) |
| 当日伝票累計台数(`TOJITSU_RUIKEI_DAISU`) | 同上 | その出荷日の `IFNULL(MAX(TOJITSU_RUIKEI_DAISU),0) + 1` | 出荷日ごとに 1 から。出荷No・枝番をまたいで続く。入力不可。更新では変えない |

- 削除しても残りは振り直さない(欠番)。最大番号を削除したときだけ、次の登録で同じ番号を振る(Db:155-156 のコメント)。
- 出荷No・枝番の採番は FrmYotei の仕事で、この画面は予定のキーをそのまま使う。

### 4.3 削除ガードと削除(Db:132-169、RULE-101)
- 条件: 同じ伝票キーの `T_DOKAJU` の `COUNT(DISTINCT BATCH_NO)`(SQL10)が 1 以上。
- 理由の原文(2 行。`\n` 区切り。コードどおりの組み立て):
  ```
  "この出荷実績には動荷重（" + {n} + " バッチ）が登録されているため、削除できません。\n" +
  "先に「動荷重（表面水含む）」の画面でバッチを削除してください。"
  ```
  例: `この出荷実績には動荷重（2 バッチ）が登録されているため、削除できません。` 改行 `先に「動荷重（表面水含む）」の画面でバッチを削除してください。`
- ガードは 2 回: 画面側(3.7 の 2、別接続)と、`DeleteJisseki` のトランザクション内(SQL10 を再実行し、非 null なら `InvalidOperationException(理由)`)。その後 SQL11 を実行。削除件数は確認しない(0 件でもエラーにしない)。
- カスケードなし。削除するのは `T_JISSEKI` の 1 行のみ。`T_YOTEI`・`T_DOKAJU`・採番は触らない。

### 4.4 トランザクション境界
| 処理 | 接続・トランザクション |
|---|---|
| 一覧・コンボ・最新日・次の台数(画面の見込み)・存在確認・削除ガード(画面側) | 都度の接続(トランザクションなし。`DbAccess.Query`/`Scalar` が接続を開閉。DA:76-80,147-151) |
| 登録(SQL7、または SQL8 → 4 → 5 → 9) | `RunInTransaction` 1 本 |
| 削除(SQL10 の再検査 → SQL11) | `RunInTransaction` 1 本 |
| 登録後の再表示(`ShowIchiran`)・削除後の再表示 | コミット後の別接続 |

接続は `Pooling=false`、`ForeignKeys=false`(DA:28-35)。外部キー制約はどのテーブルにもない。

## 5. 納入書プレビューを開く入口(帳票の中身は Phase 5 で対象外)
- `btnNonyusho_Click`(Frm:150-161): `GetNonyushoTaishoKey()`(一覧の選択行から `ToKey`。`_sentakuKey` ではなく **一覧の選択行**。Frm:293-300)。null なら 2.2 のメッセージ。あれば `using var frm = new FrmNonyushoPreview(key); frm.ShowDialog(this);`(モーダル)。
- ハンドラーに try/catch なし。
- `FrmNonyushoPreview(DenpyoKey key)` は Load で `NonyushoData.Sakusei(_key)` を組み立て、失敗したら `納入書の作成に失敗しました。\n{ex.Message}`(OK・Error、見出しはプレビューの Text)を出して閉じる(NP:40-70)。
- 未保存の入力(新規入力中で一覧に出ていない伝票)は対象にできない(キーが一覧の行から取れるため)。RULE-102 と一致。

## 6. 表示ルールのまとめ
- 開いた直後: 出荷日 = 実績のある最新日(なければ今日)、その日の予定がコンボ、伝票が一覧(発時刻順)、入力欄は空(出荷日欄 `txtShukkaBi` のみ選択日)、予定コンボ有効・未選択、一覧選択なし、フォーカスは予定コンボ。
- 新規で予定を選ぶと: 契約コード・契約名、配合番号・呼び方、見込みの伝票No、見込みの当日伝票累計台数が出る。車番・製造量・発時刻は空のまま。
- 一覧の行を選ぶと: 予定コンボは無効、伝票の値(契約・配合は伝票に写した値)が出る。製造量は小数 2 桁。
- 登録後は登録した伝票が選択された更新状態。削除後・出荷日変更後は新規状態。

## 7. テーブル定義(DI。小数は TEXT、番号は INTEGER)
- `T_JISSEKI`(DI:111-123): SHUKKA_BI TEXT NOT NULL / SHUKKA_NO INTEGER NOT NULL / EDABAN INTEGER NOT NULL / RUIKEI_DAISU INTEGER NOT NULL / KEIYAKU_CD TEXT / HAIGO_NO TEXT / SHA_BAN TEXT / SEIZO_RYO TEXT / HATSU_JIKOKU TEXT / TOJITSU_RUIKEI_DAISU INTEGER / `PRIMARY KEY (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU)`。`TOJITSU_RUIKEI_DAISU` は後付け列(DI:182。前の版の DB は起動時に `IkoTojitsuRuikeiDaisu` で空欄に番号を振る。DI:192-212)。
- `T_YOTEI`(DI:87-97): SHUKKA_BI / SHUKKA_NO / EDABAN(複合 PK)、KEIYAKU_CD TEXT、HAIGO_NO TEXT、YOTEI_SURYO TEXT、KAISHI_JIKOKU TEXT、BIKO TEXT。この画面は読み取りのみ(キー・契約・配合・M_KEIYAKU との結合のみ使う)。
- `T_DOKAJU`(DI:128-142): 主キー `(SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO)`。この画面はバッチ数の COUNT のみ。
- `M_KEIYAKU`(DI:45-52): KEIYAKU_CD TEXT NOT NULL PK / SEKOSHA_MEI / GENBA_MEI / GENBA_JUSHO / TEL / BIKO(いずれも TEXT)。読み取りのみ。
- `M_HAIGO`(DI:54-64): HAIGO_NO TEXT NOT NULL PK / YOBIKATA TEXT ほか。コンボ用に読み取りのみ。
- どのテーブルにも外部キーはない。`T_JISSEKI.KEIYAKU_CD`・`HAIGO_NO` は NULL 可で、予定の値のコピー(伝票側の値は予定・マスタの後の変更に追随しない)。

## 8. サンプルデータ(DS:244-296。新規 DB 作成時のみ。すべて架空)
- `T_JISSEKI` は 5 日分 36 件: 2026-12-01 = 7、12-02 = 7、12-03 = 7、12-04 = 8、12-07 = 7(DS:246-284)。契約・配合は `T_YOTEI` から `INSERT … SELECT` で写す(DS:288-294。画面の SQL9 と同形)。当日伝票累計台数は日ごとに発時刻順の 1 からの連番(サンプルの並びどおり)。
- 初期の出荷日は `MAX(SHUKKA_BI)` = 2026-12-07。その日の一覧(発時刻順。DS:277-283 と予定 DS:206-208、契約 DS:108-113):

| 発時刻 | 出荷No | 伝票No | 車番 | 施工者名 | 現場名 | 配合番号 | 製造量 | 当日伝票累計台数 |
|---|---|---|---|---|---|---|---|---|
| 08:30 | 001-01 | 1 | 615 | 見本工務店 | 見本橋梁補修工事 | A05301 | 3.00 | 1 |
| 09:00 | 002-01 | 1 | 208 | 架空建設株式会社 | 架空小学校体育館改築工事 | A02418 | 4.00 | 2 |
| 09:10 | 001-01 | 2 | 889 | 見本工務店 | 見本橋梁補修工事 | A05301 | 3.00 | 3 |
| 09:30 | 002-01 | 2 | 263 | 架空建設株式会社 | 架空小学校体育館改築工事 | A02418 | 3.75 | 4 |
| 10:00 | 003-01 | 1 | 157 | 見本ハウス株式会社 | 見本町集合住宅新築工事 | A01808 | 4.00 | 5 |
| 10:15 | 002-01 | 3 | 540 | 架空建設株式会社 | 架空小学校体育館改築工事 | A02418 | 2.00 | 6 |
| 10:30 | 003-01 | 2 | 702 | 見本ハウス株式会社 | 見本町集合住宅新築工事 | A01808 | 3.50 | 7 |

- 12/01 の予定 001-01 は伝票 2 件(伝票No 1、2)、001-02 は 3 件(1〜3)、002-01 は 2 件(DS:248-254)。同一契約・別配合の予定 001-01 / 001-02(K001)がある。
- サンプルの `T_DOKAJU`(`InsertBatch` の伝票キーは 36 通り)は 36 件の伝票すべてに現れる(DS:302-620)。サンプルの伝票は、どれも動荷重ありの削除ガードに当たる(例: 12/01 の 001-01 伝票No 1 は 2 バッチ。DS:306-313)。
- 新規登録の予定番号の例: 12/07 の予定 001-01 に新規登録すると累計台数は 3、当日伝票累計台数は 8(SQL4・SQL5 を上のデータに適用した結果)。

## 未確定
1. RULE-001 のレビュー記録(`RULE_REVIEWS.md`)に「排他されていないが、複数人で登録する想定ではないので許容」とあるが、ソースは採番をトランザクション内で読み直しており(Db:111-113 のコメントも他 PC を想定)、カード本文の「登録時の採番は未読」とは食い違う。実際の同時登録時の挙動(`BeginTransaction()` に分離指定なし。DA:170)は SQLite の既定動作に依存し、ソースだけでは確定できない。重複を避けるための再試行・明示的なロックのコードはない。
2. 予定コンボの表示(`HYOJI`)・予定の契約と配合の表示は予定選択時点の値。登録は `INSERT … SELECT` で登録時点の予定の値を写す(SQL9)。選択と登録の間に予定が変わった場合、画面表示と保存値が異なりうる。予定が消えた場合は `出荷日 … の予定 … がありません。`。
3. 予定コンボは、開く・出荷日変更・登録後・削除後にしか再読込しない(新規ボタンでは再読込なし)。他の PC や別画面で予定が増減しても反映されない。
4. 伝票の契約・配合は予定のコピーで、予定・マスタの後の変更は追随しない。契約コードがマスタに無い伝票は、契約コンボ未選択・コード欄に文字だけ残り、一覧の施工者名・現場名は空欄になる。この状態を検査・警告するコードはない(`CodeComboRendo.Check` は未使用)。
5. 一覧の列見出しクリックでの並べ替え: Des に `SortMode` の指定なし(未指定の既定の挙動は未確認)。FrmHaigo の未確定 1 と同じ。
6. `dgvIchiran.DataSource` を設定した直後に先頭行が自動で選択されるか、その際に `SelectionChanged` → `ShowSentakuGyo` が走るか(`Focused` 条件があるため通常は走らない)は、実行しないと確認できない。コードは `SelectIchiranGyo` で全解除してから目的の行だけを選ぶ。
7. `GetInputData` は `GetSentakuYotei()!` と null 許容を無視している。`CheckCombo` を通った後に `YoteiKey.Parse` が null を返す(予定番号が `数字-数字` の形でない)経路はコード上ありうるが、`YOTEI_BANGOU` は `printf('%03d-%02d', …)` で作るため通常は起きない。起きた場合は例外が `登録できませんでした。` で表示される。
8. 発時刻・製造量に対する業務上の制約(予定の開始時刻・予定数量との比較、同一車番の重複)がないのは、意図か未実装かが不明。製造量の上限は 99.99(整数 2 桁)。
9. 当日伝票累計台数の割り当て順は登録順(SQL5 = 最大 + 1)で、発時刻を後から直しても振り直さない。サンプルデータ(DS:246)と移行処理(DI:188-196 は発時刻順)は発時刻順に振っているため、画面で登録した伝票を発時刻順の一覧に並べると番号が単調にならないことがある。どちらを正とするかは未確定。
10. 出荷日の初期値は `T_JISSEKI` のみから決める(予定だけの日は対象外)。RULE-163 のカードの疑問(予定も見るか)の答えはソースでは「伝票のみ」。
11. 納入書は一覧の選択行を対象にする(`_sentakuKey` ではない)。一覧で行を選んだだけでなく、未保存の入力値(車番など)を直している最中でも、プレビューは DB の保存値で作られる(入力欄の値は渡さない)。納入書の内容・印刷は対象外(Phase 5)。
12. 画面を閉じるときの未保存確認、出荷日変更・新規・行選択による入力の破棄の確認はいずれもない(意図か不明)。
13. 登録成功後、`ShowSentakuGyo` が選択行を見つけられなかった場合(コード上は同じ出荷日の一覧に必ず含まれるはず)でも `登録しました（…）。` が出て、画面は新規状態のまま残る。
14. 14pt 拡大後の実際の見た目・各コントロールの位置は再現できない(寸法は 9pt 基準)。`txtShukkaNo`・`txtShukkaBi` の MaxLength(10)は読み取り専用のため実質無効。
15. 予定の削除(FrmYotei、RULE-041)が伝票の有無を確認するのに対し、この画面の登録時は「予定が存在する」ことのみを確認する。予定削除と伝票登録が同時に起きた場合の整合は、この画面のコードだけでは確定できない(外部キーなし)。
16. `DenpyoKey.Parse`・`DENPYO_KEY` 列はこの画面のコードでは使われていない(Db:35 のコメントは「行を探すのに使う」だが、実際の行探しは `ToKey` の 4 列比較)。コメントと実装の差。
