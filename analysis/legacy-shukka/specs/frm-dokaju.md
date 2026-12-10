# FrmDokaju(動荷重(表面水含む))画面 仕様書

- 対象: `Shukka/FrmDokaju.cs`(703行)、`FrmDokaju.Db.cs`(221行)、`FrmDokaju.Designer.cs`(548行)。以下の行番号は `LegacyShukka/` 以下の相対パス。
- 補助: `Common/GamenUtil.cs`(GU)、`NyuryokuCheck.cs`(NC)、`Marume.cs`、`ZairyoKbn.cs`、`DbAccess.cs`(DA)、`DbHojo.cs`、`DbInit.cs`(DI)、`DbInitSample.cs`(DIS)、`ShukkaKey.cs`(SK。伝票キー)、`GamenFont.cs`、`Report/TanniryoCalc*.cs`(動荷重・表面水を使う箇所のみ)。業務ルール: RULE-033/034/055/056/057/099/100/112/113/128/134/162/188。
- 作成: ソースだけから作成(.NET は実行していない)。事実のみ。API 案なし。曖昧な点は「未確定」節に列挙。
- 略記: D = `FrmDokaju.cs`、DD = `FrmDokaju.Db.cs`、DG = `FrmDokaju.Designer.cs`、FJ = `Shukka/FrmJisseki.Db.cs`、TC = `Report/TanniryoCalc.cs`、TJ = `Report/TanniryoCalc.Junsan.cs`
- `ComboList.cs`・`CodeComboRendo.cs` はこの画面から呼ばれていない(FrmJisseki 用)。この画面のコンボは `GamenUtil.BindCombo` と `GetShukkaList`(DD:19-31)で作る。

## 1. 画面の目的と項目

### 1.1 目的
- 出荷日を選ぶ → その日に製造したバッチを計量時刻順に一覧(左) → 行を選んで直す、または「新規」でバッチを追加する(右)(D:6-13)。
- 1 バッチ = 伝票(出荷実績)の 1 回の練り。ビンごとの「設定値・計量値・表面水率」を持つ。バッチ単位の値(当日累計バッチ数・計量時刻・練量)は、同じバッチのすべてのビン行に同じ値で保存する(DI:124-127、DD:157-163)。
- 番号は 2 つ(D:8-12)。
  - 当日累計バッチ数 `RUIKEI_BATCH_NO`: その出荷日の製造順の通し番号(1～999)。伝票や予定をまたいで続き、同じ出荷日の中で重複させない。
  - バッチ数 `BATCH_NO`: その伝票の中の番号(1～99。2 バッチ練りなら 1、2)。同じ伝票の中で重複させない。
- 伝票は「出荷No-枝番　伝票No n」で選ぶ。コンボの値はキーの文字 `001-01-02`(出荷No-枝番-累計台数)(SK:90-91、DD:22)。「伝票No」は累計台数の数字(SK:93-94)。
- メニュー `btnDokaju_Click` から `OpenForm<FrmDokaju>()`(`ShowDialog` モーダル)で開く(FrmMenu.cs:49-52,69-75)。

### 1.2 フォーム
- Name `FrmDokaju`、Text `動荷重（表面水含む）`(DG:497-499)。ClientSize 950x430、MinimumSize 660x420、`CenterParent`(DG:473,496,498)。デザイン時フォント `MS UI Gothic` 9pt。実行時は `GamenFont.Tekiyo(this)` で 14pt に拡大(D:78、GamenFont.cs:15,38)。
- AcceptButton / CancelButton 未設定。MessageBox のタイトルはフォームの Text(GU:20)。
- コンストラクターで `dgvBatch.AutoGenerateColumns = false`(D:79)。

### 1.3 入力項目(デザイン時の座標。実行時は 14pt に拡大)

| コントロール | 種類 | ラベル | 位置 | 幅 | MaxLength | IME | TabIndex | 備考 |
|---|---|---|---|---|---|---|---|---|
| `dtpShukkaBi` | DateTimePicker(Short) | `出荷日`(`lblShukkaBi` (20,15)) | (70,12) | 110 | | | 1 | ValueChanged で一覧再表示(D:98-112)。MinDate/MaxDate はデザイナー未設定 |
| `cboShukkaNo` | ComboBox(DropDownList) | `伝票No（*）`(`lblShukkaNo` (508,43)) | (586,40) | 352 | | | 5 | Anchor Top|Right。値 `DENPYO_KEY`、表示 `HYOJI`(D:272)。`SelectionChangeCommitted` で伝票情報更新(D:114-124) |
| `lblShukkaJoho` | Label | (表示専用) | (586,67) | | | | 6 | `配合 {HAIGO_NO}　製造量 {製造量 小数2桁} m³`(D:298-306。区切りは全角空白) |
| `txtRuikeiBatchNo` | TextBox(右寄せ) | `当日累計バッチ数（*）`(508,92) | (642,89) | 40 | 3 | Disable | 8 | |
| `txtBatchNo` | TextBox(右寄せ) | `バッチ数（*）`(698,92) | (784,89) | 40 | 2 | Disable | 10 | |
| `txtKeiryoJikoku` | TextBox | `計量時刻（*）`(508,119) | (642,116) | 50 | 5 | Disable | 12 | 右寄せなし |
| `txtNeriRyo` | TextBox(右寄せ) | `練量（*）m³`(698,119) | (784,116) | 60 | 5 | Disable | 14 | |
| `lblBatchIchiran` | Label | `その日に製造したバッチを計量時刻順に出します。行を選ぶと右で直せます。` | (195,15) | | | | 2 | |
| `lblSetsumei` | Label | `表面水率は骨材だけ。空欄のビンは登録しません。` | (508,144) | | | | 15 | |

- 右側の入力欄は Anchor Top|Right。TabIndex は 0 `lblShukkaBi`、1 `dtpShukkaBi`、2 `lblBatchIchiran`、3 `dgvBatch`、4 `lblShukkaNo`、5 `cboShukkaNo`、6 `lblShukkaJoho`、7 `lblRuikeiBatchNo`、8 `txtRuikeiBatchNo`、9 `lblBatchNo`、10 `txtBatchNo`、11 `lblKeiryoJikoku`、12 `txtKeiryoJikoku`、13 `lblNeriRyo`、14 `txtNeriRyo`、15 `lblSetsumei`、16 `dgvMeisai`、17 `btnShinki`、18 `btnToroku`、19 `btnSakujo`、20 `btnTojiru`(DG)。
- 画面上の入力順(左→右・上→下)は 当日累計バッチ数 → バッチ数 → 計量時刻 → 練量(Tab 順もこの順)。
- 入力項目数: ヘッダー 6(出荷日・伝票No・当日累計バッチ数・バッチ数・計量時刻・練量)+ビン行の 3 列(設定値・計量値・表面水率)= 9 項目。表示専用: 配合・製造量ラベル、ビン・記号・材料名の各列。

### 1.4 ボタン(Size 80x28、y=390、Anchor Bottom|Right)
`新規`(x=603, Tab17)/ `登録`(688, Tab18)/ `削除`(773, Tab19)/ `閉じる`(858, Tab20: `Close()` のみ。未保存確認なし。D:185-188)(DG:425-467)。

### 1.5 バッチ一覧 `dgvBatch`(左)
- (12,40) 486x378、Anchor 上下左右、Tab3。ReadOnly、追加・削除・行リサイズ不可、単一選択(MultiSelect=false)、FullRowSelect、行ヘッダー非表示(DG:111-126)。見出しクリックの並べ替え設定は未指定(未確定 U-14)。
- `Columns.AddRange` の順(= 表示順)(DG:116):

| # | 列 | 見出し | DataPropertyName | 幅 | 配置/書式 |
|---|---|---|---|---|---|
| 1 | colBatchKeiryoJikoku | 計量時刻 | KEIRYO_JIKOKU | 70 | 既定 |
| 2 | colBatchRuikeiBatchNo | 当日累計 | RUIKEI_BATCH_NO | 70 | 右 |
| 3 | colBatchYoteiBangou | 出荷No | YOTEI_BANGOU(`001-01`) | 60 | 既定 |
| 4 | colBatchShukkaNo | 伝票No | DENPYO_NO(累計台数の数字) | 60 | 右 |
| 5 | colBatchBatchNo | バッチ数 | BATCH_NO | 70 | 右 |
| 6 | colBatchShaBan | 車番 | SHA_BAN | 47 | 既定 |
| 7 | colBatchGenbaMei | 現場名 | GENBA_MEI | Fill(最小 60) | 既定 |
| 8 | colBatchHaigoNo | 配合 | HAIGO_NO | 47 | 既定 |
| 9 | colBatchNeriRyo | 練量 | NERI_RYO | 47 | 右、書式 `0.00` |

- 全列 ReadOnly。並び: `ORDER BY KEIRYO_JIKOKU, RUIKEI_BATCH_NO, D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO`(DD:54)。計量時刻が未入力のバッチは空文字で先頭(DD:36-38)。
- データは `DbAccess.ToSuchiRetsu(..., "NERI_RYO")` で NERI_RYO を decimal の列にして渡す(DD:43,55、DA:230-252)。`DENPYO_KEY` 列は一覧に出さない(行の特定用)。

### 1.6 ビン明細 `dgvMeisai`(右)
- (508,163) 430x219、Anchor Top|Bottom|Right、Tab16。`EditMode=EditOnEnter`、`SelectionMode=CellSelect`、MultiSelect=false、行ヘッダー非表示、追加・削除・行リサイズ不可。`AutoGenerateColumns` は未指定で、行は `Rows.Add` で作る(DG:335-348、D:456)。
- 列(`Columns.AddRange` の順。DG:340):

| # | 列 | 見出し | 幅 | ReadOnly | 表示 | 配置 | MaxInputLength |
|---|---|---|---|---|---|---|---|
| 1 | colBinNo | ビン | 46 | はい | | 右、背景 `SystemColors.Control` | |
| 2 | colBinKigo | 記号 | 48 | はい | | 既定(注) | |
| 3 | colZairyoMei | 材料名 | 110 | はい | | 既定(注) | |
| 4 | colZairyoKbn | 材料区分 | 既定 | はい | 非表示(Visible=false) | | |
| 5 | colKeiryoKeta | 計量値の小数桁 | 既定 | はい | 非表示 | | |
| 6 | colSetteiChi | 設定値 | 60 | いいえ | | 右 | 10 |
| 7 | colKeiryoChi | 計量値 | 60 | いいえ | | 右 | 10 |
| 8 | colHyomensuiRitsu | 表面水率(%) | Fill(最小 86) | いいえ(骨材以外はセル単位で読み取り専用) | | 右 | 4 |

- (注)デザイナーでは `dataGridViewCellStyle4`(背景 `SystemColors.Control`)を colBinKigo と colZairyoMei が同じオブジェクトで共有している(DG:363,372-373)。
- 全列 `SortMode = NotSortable`。
- 行の中身(`ShowMeisai`、D:449-477): `Rows.Add(BIN_NO, BIN_KIGO, ZAIRYO_MEI, kbn, keta, "", "", 表面水率(小数1桁))` → 設定値・計量値のセルは `GamenUtil.SetSuchiCell(cell, 値, keta)` で表示(表示桁 = `Max(KEIRYO_KETA, 値の実際の小数桁)`。表示文字列を `Tag` にも保存)(GU:215-220、NC:134-137)。`ZairyoKbn.IsKotsuzai(kbn)` でなければ表面水率セルを読み取り専用・背景 `SystemColors.Control` にする(GU:279-283)。1 行以上あれば最初の行の設定値セルを `CurrentCell` にする(D:472-476)。
- `ZairyoKbn.IsKotsuzai`: 区分 4(細骨材)・5(粗骨材)のみ true(ZairyoKbn.cs:47-50)。区分名: 1 セメント 2 混和材 3 水 4 細骨材 5 粗骨材 6 混和剤。
- 行の対象: `M_BIN.SHIYO_FLG = 1` のビン + そのバッチに登録済みのビン。BIN_NO 順(DD:62-71)。

## 2. 入力検査

登録時の順序(D:197-222): (1) `CheckCombo(cboShukkaNo, "伝票No")` → (2) `dgvMeisai.EndEdit()` → (3) `CheckBatch()`(a〜d。`&&` で最初の失敗で中断) → (4) `CheckMeisai()` → (5) `CheckBatchNoJufuku()`(新規のみ) → (6) `CheckRuikeiBatchNoJufuku()` → (7) 確認ダイアログ → 保存(トランザクション内でも番号を再検査。4 章)。
共通: MessageBox(OK、Warning アイコン)+ 対象へ Focus(TextBox は SelectAll)(GU:18-30)。`ctl.CanFocus` が false なら Focus しない。検査は Trim 後(NC:25-52,68-71)。全角数字は不可(`[0-9]` のみ。NC:36-40)。

### 2.1 ヘッダー

| # | 項目 | 検査(順) | メッセージ(原文) | 戻り先 | 根拠 |
|---|---|---|---|---|---|
| V1 | 伝票No | 未選択(SelectedIndex<0、値が null か空) | `伝票Noを選んでください。` | cboShukkaNo | D:199、GU:133-140 |
| V2 | 当日累計バッチ数 | 空白のみ不可 | `当日累計バッチ数を入力してください。` | txtRuikeiBatchNo | D:486、GU:92-95 |
| V3 | | `^[0-9]{1,3}$` | `当日累計バッチ数は3 桁以内の整数で入力してください。` | 同上 | D:508、GU:96-99,143-148 |
| V4 | | `int.Parse` した値が 1 未満 | `当日累計バッチ数は 1 以上を入力してください。` | 同上 | D:512-515 |
| V5 | バッチ数 | 空白のみ不可 | `バッチ数を入力してください。` | txtBatchNo | D:486 |
| V6 | | `^[0-9]{1,2}$` | `バッチ数は2 桁以内の整数で入力してください。` | 同上 | D:508 |
| V7 | | 1 未満 | `バッチ数は 1 以上を入力してください。` | 同上 | D:512-515 |
| V8 | 計量時刻 | 空白のみ不可 | `計量時刻を入力してください。` | txtKeiryoJikoku | D:490、GU:119-124 |
| V9 | | `^([01][0-9]|2[0-3]):[0-5][0-9]$` | `計量時刻は HH:mm の形（例: 08:30）で入力してください。` | 同上 | GU:125-128、NC:19,68-71 |
| V10 | 練量 | 空白のみ不可 | `練量を入力してください。` | txtNeriRyo | D:494、GU:92-95 |
| V11 | | `^[0-9]{1,2}(\.[0-9]{1,2})?$` | `練量は整数 2 桁、小数 2 桁以内の数値で入力してください。` | 同上 | GU:96-99,143-148、NC:40-46 |
| V12 | | decimal 値が 0 以下 | `練量は 0 より大きい値を入力してください。` | 同上 | D:498-501 |

- 順序は 当日累計バッチ数(V2→V3→V4)→ バッチ数(V5→V6→V7)→ 計量時刻 → 練量(V10→V11→V12)(D:486-501)。
- 「3 桁」「2 桁」の前は詰め(「は」と数字の間に空白なし)、数字と「桁」の間は半角空白 1 つ。「1 以上」「0 より」は「は」の後に半角空白 1 つ。
- `01` は桁検査を通り 1 として合格、`0`・`00` は V4/V7 で失敗(NC:92-95)。

### 2.2 ビン明細(`CheckMeisai`、D:567-589、`GetGyoError`、D:595-623)

行を上から順に検査し、最初の失敗で中断する。`{材料名}` は `colZairyoMei` のセル値(Trim しない)。各セルの文字列は Trim 後(D:660-664)。「入力あり」= 設定値か計量値のどちらかが空でない(D:602)。

| # | 条件(順) | メッセージ(原文) | 戻り先(セルを編集状態にする) | 根拠 |
|---|---|---|---|---|
| V13 | 入力なし(設定値・計量値とも空)かつ表面水率が空でない | `{材料名}の表面水率を入れるときは、設定値と計量値も入力してください。` | 設定値(colSetteiChi) | D:605-608 |
| V14 | 入力あり: 設定値が空 | `{材料名}の設定値を入力してください。` | 設定値 | D:631-634 |
| V15 | 設定値が `^[0-9]{1,5}(\.[0-9]{1,k})?$` に合わない(k = 許容小数桁。k=0 なら `^[0-9]{1,5}$`) | `{材料名}の設定値は整数 5 桁、小数 {k} 桁以内の数値で入力してください。`(k=0 のとき `{材料名}の設定値は5 桁以内の整数で入力してください。`) | 設定値 | D:635-638 |
| V16 | 計量値が空 | `{材料名}の計量値を入力してください。` | 計量値(colKeiryoChi) | D:615-616,631-634 |
| V17 | 計量値が V15 と同じ形に合わない | `{材料名}の計量値は整数 5 桁、小数 {k} 桁以内の数値で入力してください。`(k=0 のとき `…計量値は5 桁以内の整数で入力してください。`) | 計量値 | D:616,635-638 |
| V18 | 表面水率が空でなく `^[0-9]{1,2}(\.[0-9])?$` に合わない | `{材料名}の表面水率は整数 2 桁、小数 1 桁以内の数値で入力してください。` | 表面水率(colHyomensuiRitsu) | D:621-622,643-650 |
| V19 | 全行を調べて「入力あり」の行が 0 | `設定値と計量値を1ビン以上入力してください。`(フォーカスは 1 行目の設定値。行がなければ移さない) | 1 行目の設定値 | D:579-587 |

- 許容小数桁 k(`GamenUtil.GetKyoyoShosuKeta`、GU:229-236): セルの `Tag`(表示した文字列。`SetSuchiCell` が設定)が空でなく、現在の文字列と等しい(= 変更していない)ときは `Max(KEIRYO_KETA, その値の実際の小数桁)`。それ以外(新しく打った値・未登録だった値)は `KEIRYO_KETA`。`KEIRYO_KETA` は非表示列 `colKeiryoKeta` の値(D:609)。実際の小数桁は末尾の 0 を数えない(NC:114-128)。
- 表面水率の検査(V18)には「変更していない値を許す」処理はない(固定 2 桁・1 桁。`Tag` 未使用)。
- 設定値・計量値は 0(`0`、`0.0`)も検査を通る(マイナス不可)。

### 2.3 重複(UI での事前検査。トランザクション内でも再検査する → 4 章)

| # | 検査 | メッセージ(原文。`\n` は改行) | 戻り先 | 根拠 |
|---|---|---|---|---|
| V20 | 新規のみ。`IsBatchSonzai(key, batchNo)`(同じ伝票・同じバッチ数が登録済み) | `バッチ数 {n} は、{key.Hyoji} ですでに使っています。\nバッチ数は伝票の中の番号です。ほかの番号（次の番号は {GetNextBatchNo(key)}）を入力してください。` | txtBatchNo | D:522-538 |
| V21 | 当日累計バッチ数を、その出荷日の「ほかのバッチ」が使っている。**更新で値を変えていないとき(`!_isShinki` かつ今の DB の値と同じ)は検査しない** | `当日累計バッチ数 {n} は、この出荷日に {shiyoNo} で使っています。\n当日累計バッチ数は1日の通し番号です。ほかの番号（次の番号は {GetNextRuikeiBatchNo(出荷日)}）を入力してください。` | txtRuikeiBatchNo | D:544-562 |

- `{key.Hyoji}` = `出荷No {001-01} の伝票No {n}`(SK:96-97。例: `出荷No 001-01 の伝票No 2`)。
- `{shiyoNo}` = 先頭 1 件の `printf('出荷No %03d-%02d の伝票No %d', …)`(例: `出荷No 001-01 の伝票No 2`)。複数あるとき `ORDER BY SHUKKA_NO, EDABAN, RUIKEI_DAISU` の先頭(DD:138-143)。
- V21 は「直している自分のバッチ(同じ伝票・同じバッチ数)」を除いて数える(DD:141-142)。

### 2.4 そのほかのガード

| # | 場面 | 条件 | メッセージ(原文) | 戻り先 | 根拠 |
|---|---|---|---|---|---|
| V22 | 新規ボタン | `cboShukkaNo.Items.Count == 0`(その出荷日に出荷実績なし) | `この出荷日の出荷実績がありません。先に「出荷実績」の画面で伝票を登録してください。` | dtpShukkaBi | D:147-151 |
| V23 | 削除ボタン | 新規状態、または伝票キーなし、または `txtBatchNo` が `^[0-9]{1,2}$` でない、または `IsBatchSonzai` が false | `削除するバッチを一覧から選んでください。` | dgvBatch | D:229-235 |

### 2.5 確認・通知メッセージ

- 登録確認(`Confirm`、既定「はい」。GU:42-47): 新規 `{key.Hyoji} に{batch}を追加します。よろしいですか？`、更新 `{key.Hyoji} の{batch}を更新します。よろしいですか？`。`{batch}` = `バッチ数 {BatchNo}（当日累計 {RuikeiBatchNo}）`(数値は int にした値。先頭の 0 は落ちる)(D:210-213)。
- 削除確認(既定「いいえ」): `{key.Hyoji} のバッチ数 {batchNo} のバッチを削除します。よろしいですか？`(D:236)。
- 情報: `登録しました。`(D:221)、`削除しました。`(D:242)。
- 例外(`ShowException`: 本文 + `\n\n詳細: ` + `ex.Message`、エラーアイコン。GU:52-55):
  - Load・出荷日変更: `動荷重の一覧を読み込めませんでした。`(D:94,110)
  - 伝票コンボ変更: `伝票の情報を読み込めませんでした。`(D:122)
  - 新規ボタン: `バッチを追加できませんでした。`(D:157)
  - 登録: `登録できませんでした。`(D:169)
  - 削除: `削除できませんでした。`(D:181)
  - 一覧行選択: `バッチを読み込めませんでした。`(D:357)
- 検査メッセージ数: 画面検査 V1〜V23(23 種。V15/V17 は k=0 の別文言あり)+ トランザクション内の例外 4 種(4.3)。

## 3. 操作と状態遷移

### 3.1 状態
`_isShinki`(D:34)と、入力欄の Enabled/ReadOnly の組合せで 3 状態。

| 状態 | 入り方 | `_isShinki` | cboShukkaNo | txtBatchNo | txtRuikeiBatchNo | txtKeiryoJikoku / txtNeriRyo | dgvMeisai |
|---|---|---|---|---|---|---|---|
| A 空(その日にバッチなし) | `ClearBatch`(D:429-442) | false | 未選択(-1)、Enabled=false | 空、ReadOnly=true | 空、ReadOnly=true | 空(ReadOnly は変更しない = 入力可のまま) | 行を全削除 |
| B 新規 | `ShowShinkiBatch`(D:397-413) | true | Enabled=true(`key` の伝票を選択) | 次のバッチ数、ReadOnly=false | 次の当日累計バッチ数、ReadOnly=false | 空 | `GetMeisai(null, 0)` の行(使用中ビンが空欄で並ぶ) |
| C 更新(登録済み表示) | `ShowBatch`(D:378-391) | false | その伝票を選択、Enabled=false | 値、ReadOnly=true | 値(DB に無ければ空)、ReadOnly=false | DB の値 | `GetMeisai(key, batchNo)` の行 |

- 状態 A で `登録` を押すと V1 で止まる(コンボは Enabled=false で Focus されない)。
- `Enabled`/`ReadOnly` を切り替えるのは上表の欄だけ(ほかの欄は常に入力可)。

### 3.2 Load(D:86-96,252-283)
1. `ShokiHyoji()` → `ShowShukkaBi( ToHizuke(FrmJisseki.GetSaishinShukkaBi()) ?? DateTime.Today )`。最新の出荷日は `SELECT MAX(SHUKKA_BI) FROM T_JISSEKI`(FJ:53)。日付でなければ(実績なしで空文字)今日。
2. `ShowShukkaBi(d)`: `_isHizukeSettei=true` で `GamenUtil.SetHizuke(dtpShukkaBi, d)`(MinDate〜MaxDate に収める。GU:261-274)→ false に戻す(`finally`)。→ `BindCombo(cboShukkaNo, GetShukkaList(出荷日), "DENPYO_KEY", "HYOJI")`(未選択)→ `ShowBatchIchiran()`(一覧の行は選ばない)→ 一覧が 1 行以上なら 1 行目(最も早いバッチ)の `DENPYO_KEY`・`BATCH_NO` で `DenpyoKey.Parse` し、キーが取れれば `SelectBatch`(状態 C)、取れなければ `ClearBatch`(状態 A)。一覧が 0 行なら `ClearBatch`。
3. 例外時: `動荷重の一覧を読み込めませんでした。`(画面は閉じない)。

### 3.3 出荷日の変更(D:98-112)
`_isHizukeSettei` が true の間は何もしない。それ以外は `ShowShukkaBi(dtpShukkaBi.Value.Date)`。新規入力中の値は確認なしで破棄される(状態は A または C に戻る)。

### 3.4 バッチ一覧の行選択(D:126-141,340-359)
- `CellClick` で `RowIndex>=0`、`SelectionChanged` では `dgvBatch.Focused` のときだけ(キーボード移動)`ShowSentakuBatch()`。
- `ShowSentakuBatch`: 選択行がなければ何もしない。行の `DENPYO_KEY`(+ 出荷日)で `DenpyoKey.Parse`、`BATCH_NO` を取り、`YomuBatch` で DB から全部読んでから `ShowBatch`(状態 C)。例外は `バッチを読み込めませんでした。`。新規入力中の値は確認なしで破棄される。
- `YomuBatch`(D:367-371): `GetRuikeiBatchNo` → `GetKeiryoJikoku` → `GetNeriRyo` → `GetMeisai` の順に読む(それぞれ別接続・トランザクションなし)。先に全部読んでから画面を切り替える(読めなかったときは一覧の選択も入力欄も変えない。D:323,375-377)。
- `SelectBatch`(D:321-337): `YomuBatch` → 一覧の `DENPYO_KEY == key.Bangou` かつ `BATCH_NO == batchNo` の行を選択(`CurrentCell` を計量時刻セル、`Selected=true`)→ `ShowBatch`。該当行がなくても `ShowBatch` は実行される。
- `ShowBatch`: `_isShinki=false`、`SelectCombo(cboShukkaNo, key.Bangou)`、Enabled=false、`lblShukkaJoho`、`txtBatchNo`=バッチ数(ReadOnly=true)、`txtRuikeiBatchNo`=当日累計(NULL なら空)(ReadOnly=false)、`txtKeiryoJikoku`、`txtNeriRyo`=`FormatSuchi(練量, 2)`、`ShowMeisai`。

### 3.5 新規(D:143-159,397-413)
1. `cboShukkaNo.Items.Count == 0` なら V22 で終了。
2. `ShowShinkiBatch()`: `key = GetSentakuKey()`(いま選んでいる伝票。未選択なら null)→ `_isShinki=true` → 一覧の選択解除 → `SelectCombo(cboShukkaNo, key?.Bangou ?? "")`、Enabled=true → `lblShukkaJoho` → `txtBatchNo` = `key==null ? "" : GetNextBatchNo(key)`(ReadOnly=false)→ `txtRuikeiBatchNo` = `GetNextRuikeiBatchNo(出荷日)`(ReadOnly=false)→ 計量時刻・練量を空 → `ShowMeisai(GetMeisai(null, 0))`。
3. `cboShukkaNo.Focus()`。例外は `バッチを追加できませんでした。`。

### 3.6 伝票コンボの変更(D:114-124,418-426)
`SelectionChangeCommitted`(利用者の操作のみ)で `lblShukkaJoho` を更新。`_isShinki` かつ伝票が選ばれていれば `txtBatchNo` を `GetNextBatchNo(key)`(その伝票の最大+1)で上書きする(入力済みの値も上書き)。例外は `伝票の情報を読み込めませんでした。`。

### 3.7 登録(D:161-171,197-222)
1. 2 章の検査(V1〜V21)。
2. `GetBatchData()`(D:667-677): `Key`=`GetSentakuKey()`、`BatchNo`・`RuikeiBatchNo` は int、`KeiryoJikoku` は Trim、`NeriRyo` は decimal。`GetMeisaiData()`(D:682-701): 行ごとに設定値(Trim 後)が空なら除外。含める行は `BinNo`=`colBinNo` の int、`SetteiChi`、`KeiryoChi`(`ToDecimal`)、`HyomensuiRitsu`(`ToDecimalOrNull`。空欄は null)。
3. 確認(2.5)。「いいえ」で終了(何も変えない)。
4. `SaveBatch(key, BatchNo, RuikeiBatchNo, KeiryoJikoku, NeriRyo, 明細, _isShinki)`(4 章 S13〜S14、5 章)。
5. 成功後: `ShowBatchIchiran()`(再読込)→ `SelectBatch(key, BatchNo)`(状態 C)→ 情報 `登録しました。`。
6. 例外時: `登録できませんでした。`(5 の再表示で例外が出てもこのメッセージ。未確定 U-3)。

### 3.8 削除(D:173-183,227-243)
1. `key = GetSentakuKey()`、`batchNo = IsSeisu(txtBatchNo.Text, 2) ? ToInt : null`(NC:48-52)。
2. 新規状態・key なし・batchNo なし・`IsBatchSonzai` false のいずれかで V23(一覧の選択行ではなく、入力欄とコンボの値で判定)。
3. `Confirm(…, isDefaultNo: true)`(2.5)。
4. `DeleteBatch(key, batchNo)`(S15。単独実行)。
5. 成功: `ShowShukkaBi(dtpShukkaBi.Value.Date)`(状態 C に最初のバッチ、またはバッチなしなら A)→ 情報 `削除しました。`。例外: `削除できませんでした。`。

### 3.9 閉じる
`Close()` のみ。確認なし(D:185-188)。

## 4. SQL 原文

実行は `DbAccess`(SQLite、`ForeignKeys=false`。DA:28-36)。値は `DbAccess.P` のパラメータ。decimal は `ToString(InvariantCulture)` の文字(小数桁そのまま)で渡す(DA:58-69)。`DenpyoKey.P(...)` は `@SHUKKA_BI(string)、@SHUKKA_NO、@EDABAN、@RUIKEI_DAISU` を付ける(SK:116-119)。

### 4.1 SQL ヘルパーの展開(SK)

| 呼び出し | 展開 |
|---|---|
| `DenpyoKey.WHERE`(SK:85) | `SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU` |
| `WHERE_BATCH`(DD:77) | `DenpyoKey.WHERE + " AND BATCH_NO = @BATCH_NO"` |
| `DenpyoKey.Where("D")`(SK:122-125) | `D.SHUKKA_BI = @SHUKKA_BI AND D.SHUKKA_NO = @SHUKKA_NO AND D.EDABAN = @EDABAN AND D.RUIKEI_DAISU = @RUIKEI_DAISU` |
| `DenpyoKey.On(a,b)`(SK:128-131) | `a.SHUKKA_BI = b.SHUKKA_BI AND a.SHUKKA_NO = b.SHUKKA_NO AND a.EDABAN = b.EDABAN AND a.RUIKEI_DAISU = b.RUIKEI_DAISU` |
| `DenpyoKey.BangouSql(a)`(SK:134-137) | `printf('%03d-%02d-%02d', a.SHUKKA_NO, a.EDABAN, a.RUIKEI_DAISU)` |
| `YoteiKey.BangouSql(a)`(SK:67-70) | `printf('%03d-%02d', a.SHUKKA_NO, a.EDABAN)` |
| `DenpyoKey.HyojiSql(a)`(SK:140-143) | `printf('出荷No %03d-%02d の伝票No %d', a.SHUKKA_NO, a.EDABAN, a.RUIKEI_DAISU)` |
| `YoteiKey.On(a,b)`(SK:61-64) | `a.SHUKKA_BI = b.SHUKKA_BI AND a.SHUKKA_NO = b.SHUKKA_NO AND a.EDABAN = b.EDABAN`(`DenpyoKey.On` が内部で使い、`AND a.RUIKEI_DAISU = b.RUIKEI_DAISU` を足す) |

### 4.2 SQL 一覧(15 箇所、同一文面は 14 種。S13 と S15 は同文で、実行の仕方が違う)

**S1 最新の出荷日**(FJ:53。`ShokiHyoji`)
```
SELECT MAX(SHUKKA_BI) FROM T_JISSEKI
```

**S2 伝票コンボ**(DD:19-31。`ShowShukkaBi`。パラメータ `@SHUKKA_BI`)
```
SELECT {DenpyoKey.BangouSql("J")} AS DENPYO_KEY, {YoteiKey.BangouSql("J")} || '　伝票No ' || J.RUIKEI_DAISU || '　' || IFNULL(J.HATSU_JIKOKU, '') || '　' || IFNULL(K.GENBA_MEI, '') AS HYOJI, J.HAIGO_NO, J.SEIZO_RYO FROM T_JISSEKI J LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD WHERE J.SHUKKA_BI = @SHUKKA_BI ORDER BY J.HATSU_JIKOKU, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU
```
(区切りの `'　'` は全角空白。HYOJI の例: `001-01　伝票No 2　08:30　架空中央倉庫新築工事`)

**S3 バッチ一覧**(DD:41-56。`ShowBatchIchiran`。`@SHUKKA_BI`)
```
SELECT IFNULL(MAX(D.KEIRYO_JIKOKU), '') AS KEIRYO_JIKOKU, MAX(D.RUIKEI_BATCH_NO) AS RUIKEI_BATCH_NO, {DenpyoKey.BangouSql("D")} AS DENPYO_KEY, {YoteiKey.BangouSql("D")} AS YOTEI_BANGOU, D.RUIKEI_DAISU AS DENPYO_NO, D.BATCH_NO, J.SHA_BAN, K.GENBA_MEI, J.HAIGO_NO, (SELECT D2.NERI_RYO FROM T_DOKAJU D2 WHERE {DenpyoKey.On("D2", "D")} AND D2.BATCH_NO = D.BATCH_NO ORDER BY CAST(D2.NERI_RYO AS NUMERIC) DESC LIMIT 1) AS NERI_RYO FROM T_DOKAJU D JOIN T_JISSEKI J ON {DenpyoKey.On("J", "D")} LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD WHERE D.SHUKKA_BI = @SHUKKA_BI GROUP BY D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO, J.SHA_BAN, K.GENBA_MEI, J.HAIGO_NO ORDER BY KEIRYO_JIKOKU, RUIKEI_BATCH_NO, D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO
```
(`T_JISSEKI` との内部結合。T_JISSEKI に行がない T_DOKAJU のバッチは出ない。U-7)

**S4 ビン明細**(DD:62-71。`GetMeisai`。パラメータ: キー 4 つ + `@BATCH_NO`。新規は `NASHI_KEY = ("", 0, 0, 0)`、`batchNo = 0`)
```
SELECT B.BIN_NO, B.BIN_KIGO, B.ZAIRYO_MEI, B.ZAIRYO_KBN, B.KEIRYO_KETA, D.SETTEI_CHI, D.KEIRYO_CHI, D.HYOMENSUI_RITSU FROM M_BIN B LEFT JOIN T_DOKAJU D ON D.BIN_NO = B.BIN_NO AND {DenpyoKey.Where("D")} AND D.BATCH_NO = @BATCH_NO WHERE B.SHIYO_FLG = 1 OR D.BIN_NO IS NOT NULL ORDER BY B.BIN_NO
```

**S5 バッチの練量**(DD:80-85。`GetNeriRyo`。`WHERE_BATCH` のパラメータ)
```
SELECT NERI_RYO FROM T_DOKAJU WHERE {WHERE_BATCH} ORDER BY CAST(NERI_RYO AS NUMERIC) DESC LIMIT 1
```

**S6 バッチの計量時刻**(DD:88-92。`GetKeiryoJikoku`)
```
SELECT MAX(KEIRYO_JIKOKU) FROM T_DOKAJU WHERE {WHERE_BATCH}
```

**S7 バッチの当日累計バッチ数**(DD:95-101。`GetRuikeiBatchNo`。登録のトランザクション内でも使う。DD:202)
```
SELECT MAX(RUIKEI_BATCH_NO) FROM T_DOKAJU WHERE {WHERE_BATCH}
```

**S8 次の当日累計バッチ数**(DD:104-110。`@SHUKKA_BI`。結果が取れなければ 1)
```
SELECT IFNULL(MAX(RUIKEI_BATCH_NO), 0) + 1 FROM T_DOKAJU WHERE SHUKKA_BI = @SHUKKA_BI
```

**S9 次のバッチ数**(DD:113-117。キー 4 つ。結果が取れなければ 1)
```
SELECT IFNULL(MAX(BATCH_NO), 0) + 1 FROM T_DOKAJU WHERE {DenpyoKey.WHERE}
```

**S10 バッチの存在**(DD:120-126。`IsBatchSonzai`。`DbHojo.Exists` で 1 件以上。登録のトランザクション内でも使う)
```
SELECT COUNT(*) FROM T_DOKAJU WHERE {WHERE_BATCH}
```

**S11 当日累計バッチ数を使っているほかの伝票**(DD:132-154。`@SHUKKA_BI, @RUIKEI_BATCH_NO, @JOGAI_SHUKKA_NO, @JOGAI_EDABAN, @JOGAI_RUIKEI_DAISU, @JOGAI_BATCH_NO`。除外が null のときは 0)
```
SELECT {DenpyoKey.HyojiSql("D")} FROM T_DOKAJU D WHERE D.SHUKKA_BI = @SHUKKA_BI AND D.RUIKEI_BATCH_NO = @RUIKEI_BATCH_NO AND NOT (D.SHUKKA_NO = @JOGAI_SHUKKA_NO AND D.EDABAN = @JOGAI_EDABAN AND D.RUIKEI_DAISU = @JOGAI_RUIKEI_DAISU AND D.BATCH_NO = @JOGAI_BATCH_NO) ORDER BY D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU LIMIT 1
```

**S12 伝票(出荷実績)の存在**(DD:194。登録のトランザクション内。キー 4 つ)
```
SELECT COUNT(*) FROM T_JISSEKI WHERE {DenpyoKey.WHERE}
```

**S13 バッチの全行削除**(DD:173。登録のトランザクション内)
```
DELETE FROM T_DOKAJU WHERE {WHERE_BATCH}
```

**S14 ビン行の登録**(DD:176-183。トランザクション内。対象ビンごとに 1 回)
```
INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @RUIKEI_DAISU, @BATCH_NO, @BIN_NO, @RUIKEI_BATCH_NO, @KEIRYO_JIKOKU, @NERI_RYO, @SETTEI_CHI, @KEIRYO_CHI, @HYOMENSUI_RITSU)
```

**S15 削除ボタン**(DD:216-219。`DbAccess.Execute` の単独実行。自動コミット)
```
DELETE FROM T_DOKAJU WHERE {WHERE_BATCH}
```

- 画面の読み込みで実行される SQL: Load = S1、S2、S3 + 1 行目があれば S7、S6、S5、S4。出荷日変更 = S2、S3 + (S7、S6、S5、S4)。行選択 = S7、S6、S5、S4。新規 = S9(伝票選択済みのとき)、S8、S4。伝票コンボ変更 = S9(新規のみ)。登録の UI 検査 = S10(新規のみ)、S7(更新のみ)、S11、S9/S8(V20/V21 の文言)。登録後 = S3、S7、S6、S5、S4。削除 = S10、S15、そのあと Load と同じ読み込み。
- 検索系は接続を毎回開く(`DbAccess.Query/Scalar` の接続なし版。DA:76-80,147-151)。

## 5. 保存・削除・計算

### 5.1 保存(`SaveBatch`、DD:163-186)
- 引数: `key`、`batchNo`、`ruikeiBatchNo`、`keiryoJikoku`、`neriRyo`、`gyoList`、`isShinki`。
- `gyoList.Count == 0` なら `InvalidOperationException("登録するビンがありません。")`(画面の検査を通れば発生しない。2.2 V19 で止まる)。
- 保存は「そのバッチの行を全部消して、`gyoList` の行を入れ直す」(置き換え)。新規も更新も同じ手順(新規はあらかじめ重複を検査する)。
- 行の値:
  - `SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU` = 伝票キー、`BATCH_NO` = 画面のバッチ数、`BIN_NO` = 行のビン番号
  - `RUIKEI_BATCH_NO`、`KEIRYO_JIKOKU`(Trim 後の文字)、`NERI_RYO` = バッチ単位の値(全ビン行に同じ値)
  - `SETTEI_CHI`、`KEIRYO_CHI` = 入力した decimal(`ToString(InvariantCulture)` の文字。入力どおりの桁で保存。`KEIRYO_KETA` への丸め・桁そろえはしない)
  - `HYOMENSUI_RITSU` = 入力した decimal。空欄は NULL(`DBNull`)
- 設定値が空の行(= 計量値も空。V14〜V19 の検査後)は INSERT しない(D:688-690)。そのバッチに登録済みだったビンでも、空にして保存すると行が消える。
- 画面に出ないビン(M_BIN に無いビン)の既存行も、S13 の全行削除で消える(S4 は M_BIN 起点。U-4)。

### 5.2 トランザクション境界(`DbAccess.RunInTransaction`、DA:167-181)
1 接続・1 トランザクション。例外で `Rollback` して再スロー、正常で `Commit`。中身の順序(DD:170-185):
1. `CheckBatchBangou`(DD:191-213):
   1. S12 が 0 件 → `InvalidOperationException("{key.Hyoji}（出荷日 {key.ShukkaBi}）の出荷実績がありません。")`
   2. `isShinki` かつ S10 が 1 件以上 → `InvalidOperationException("バッチ数 {batchNo} は、{key.Hyoji} ですでに使っています。")`
   3. S7 で今の当日累計バッチ数を読み、**更新(`!isShinki`)かつ今の値と同じなら以降の検査を打ち切る**(return)
   4. S11(除外 = このバッチ)が空でなければ → `InvalidOperationException("当日累計バッチ数 {ruikeiBatchNo} は、同じ出荷日の {shiyoNo} で使っています。")`
2. S13(全行削除)
3. S14(行ごとに INSERT)

- 画面の事前検査(V20/V21)と同じ内容を、同一トランザクション内で再検査する。ただし例外メッセージは画面の検査メッセージと文言が違う(上記)。例外は `登録できませんでした。` + `詳細: {例外メッセージ}` で表示される。
- 削除(S15)はトランザクションなし。存在確認(S10)と削除は別接続で、排他なし(D:231,240)。
- 登録後の再表示(S3 など)はコミット後の別処理。

### 5.3 画面側で行う算術・表示桁(丸めなし)
この画面は `Marume` を呼ばない(丸めの計算はしない)。

| # | 式 | 根拠 |
|---|---|---|
| C1 | 次の当日累計バッチ数 = `IFNULL(MAX(RUIKEI_BATCH_NO), 0) + 1`(その出荷日の T_DOKAJU 全体。欠番は詰めない) | DD:104-110(S8) |
| C2 | 次のバッチ数 = `IFNULL(MAX(BATCH_NO), 0) + 1`(その伝票の T_DOKAJU 全体) | DD:113-117(S9) |
| C3 | バッチの練量 = そのバッチの行のうち `CAST(NERI_RYO AS NUMERIC)` が最大の値(文字のまま取り decimal にする)。一覧の練量(S3)も同じ。計量時刻は `MAX(KEIRYO_JIKOKU)`、当日累計バッチ数は `MAX(RUIKEI_BATCH_NO)` | DD:80-92、44-48 |
| C4 | 設定値・計量値の表示桁 = `Max(KEIRYO_KETA, 保存値の実際の小数桁)`、`value.ToString("0.00…")`(`KetaFormat(桁)`: 0 以下は `"0"`、n は `"0."` + 0 を n 個)。保存値を丸めて表示しない | GU:215-220、NC:106-143 |
| C5 | 入力時の許容小数桁(設定値・計量値)= 変更していない表示済みの値は `Max(KEIRYO_KETA, 実際の小数桁)`、新しく打った値は `KEIRYO_KETA` | GU:229-236 |
| C6 | 表面水率の表示 = `FormatSuchi(値, 1)`(`"0.0"` の書式。`GetHyojiKeta` は使わない)。練量の表示 = `FormatSuchi(値, 2)`(`"0.00"`)。製造量ラベルも `FormatSuchi(SEIZO_RYO, 2)` | D:389,464,305 |

桁の定数(D:16-31): 当日累計バッチ数 3 桁、バッチ数 2 桁、練量 整数 2 桁・小数 2 桁、設定値・計量値 整数 5 桁・小数はビンの `KEIRYO_KETA`、表面水率 整数 2 桁・小数 1 桁。`KEIRYO_KETA` の範囲はこの画面では検査しない(`MaxInputLength` は設定値・計量値 10、表面水率 4)。

### 5.4 この画面の値を使う下流の計算(帳票 `TanniryoCalc`。参考)
この画面が保存する値(`SETTEI_CHI`・`KEIRYO_CHI`・`HYOMENSUI_RITSU`・`NERI_RYO`・`KEIRYO_JIKOKU`・`BATCH_NO`)を、単位量計量印字記録が読んで計算する(TC:297-313 `SELECT BATCH_NO, BIN_NO, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU, KEIRYO_JIKOKU FROM T_DOKAJU WHERE {DenpyoKey.WHERE} ORDER BY BATCH_NO, BIN_NO`)。計算はすべて decimal、丸めは `Marume.Round`(`Math.Round(value, keta, MidpointRounding.AwayFromZero)`。Marume.cs:15-18)で、`keta` は列(ビン)の `KEIRYO_KETA`。以下は変数名と順序の転記(TC・TJ)。

入力の整え(TC:325-342,477-505):
- 動荷重に値(`SETTEI_CHI` か `KEIRYO_CHI` が非 null)のあるビンだけを帳票の列に割り当てる。列の割り当て・警告は TC 側(この仕様書の対象外)。
- `hyomensui`(バッチごとの行)= **骨材の列だけ** `HyomensuiRitsu`、他の区分は null(TC:339-340)。`settei`・`keiryo`(バッチごとの行)= `SetteiChi`・`KeiryoChi`。
- バッチの練量 `NeriRyo` = そのバッチの行のうち最初の非 null(`ORDER BY BATCH_NO, BIN_NO` の先頭側。TC:484)。`Neri(b)` は 0 より大きいときだけ使う(TJ:47-50)。
- バッチの計量時刻 = バッチの中で最初の空でない `KEIRYO_JIKOKU`、なければ空文字(TC:392-396)。

| # | 式(順) | 根拠 |
|---|---|---|
| T1 | `setteiKei`・`keiryoKei` = 列ごとにバッチの値の合計(値のないバッチは数えない。どのバッチにも値がなければ null) | TC:344-345,496-505 |
| T2 | `warukazu` = `SeizoRyo × YosekiWarimashi`(どちらも 0 より大きいとき。それ以外は null) | TC:508-519 |
| T3 | 〔A〕=`tanniA` = `Round(setteiKei ÷ warukazu, KEIRYO_KETA + 1)`、〔B〕=`tanniB` = `Round(keiryoKei ÷ warukazu, KEIRYO_KETA + 1)`(`TANNI_KETA_TSUIKA = 1`)。細骨材計・粗骨材計の列は丸めた後の各列の合計 | TC:41-44,347-348,525-548 |
| T4 | 差(%)= `Round((B − A) ÷ A × 100, GOSA_INJI_KETA)`(A が null・0、B が null のときは計算しない)。合否 = `−基準 ≤ 差 ≤ +基準`。対象列: セメント・混和材・水・混和剤の個別列と細骨材計・粗骨材計 | TC:565-588 |
| T5 | 順算 容積保証 `yoseki` = `shiji × warimashi`(`warimashi` = `YosekiWarimashi`、0 より大きいときだけ) | TJ:72-74 |
| T6 | 順算 丸め `sosaban` = `Round(shiji × warimashi, KEIRYO_KETA)` | TJ:75 |
| T7 | 順算 表面水補正(骨材)`hosei` = `sosaban × (1 + h ÷ 100)`。`h` = 表面水率(空欄は 0)。同時に `hyomensuiKei += sosaban × h ÷ 100` | TJ:114-126 |
| T8 | 順算 表面水補正(水)`hosei` = `sosaban − hyomensuiKei`(骨材の表面水の合計を引く) | TJ:127-133 |
| T9 | 順算 表面水補正値 `hoseiChi` = `hosei − sosaban`(表面水補正がない列は空欄) | TJ:41-44,100 |
| T10 | 順算 容量変更 `y` = `(hosei ?? sosaban) × n`(`n` = バッチの練量) | TJ:92-96 |
| T11 | 順算 設定値 `st` = `Round(moto × n, KEIRYO_KETA)`(`moto` = `hosei ?? sosaban`) | TJ:97 |
| T12 | 順算 設定値単位量 `tn` = `st ÷ n ÷ warimashi` | TJ:98 |
| T13 | 逆算 容量変更 `y` = `keiryo ÷ n`(`n` = バッチの練量。`Neri(b)` が使えるときだけ) | TJ:160-167 |
| T14 | 逆算 表面水補正(骨材)`kotsuzai` = `y ÷ (1 + (ritsu ?? 0) ÷ 100)`。同時に `modoshi += y − kotsuzai` | TJ:196-205 |
| T15 | 逆算 表面水補正(水)`hosei` = `y + modoshi` | TJ:206-212 |
| T16 | 逆算 表面水補正値 `hoseiChi` = `hosei − y` | TJ:180 |
| T17 | 逆算 丸め `m` = `Round(hosei ?? y, KEIRYO_KETA)` | TJ:175 |
| T18 | 逆算 容積保証 `ys` = `m ÷ warimashi` | TJ:176 |
| T19 | 逆算 丸め 2 `m2` = `Round(ys, KEIRYO_KETA)` | TJ:177 |
| T20 | 逆算した配合値 = `Round(Σ(m2 × n) ÷ Σ n, KEIRYO_KETA)`(値のあるバッチだけ) | TJ:219-232 |

- 表面水率は %。計算式の説明文(帳票の下に出す。TanniryoCalc.Inji.cs:29-41)にも `h 表面水補正値 ＝ f × g ÷ 100`、`r 表面水補正値 ＝ q ÷（1＋g÷100）− q` と書かれている。
- 画面の入力桁(設定値・計量値 5 桁+`KEIRYO_KETA`、表面水率 2 桁+1 桁、練量 2 桁+2 桁)は、上の計算に渡す元データの桁。途中の値の表示桁は `TOCHU_KETA = 4`、表面水率の表示桁は `HYOMENSUI_KETA = 1`(TC:35、Inji.cs:11)。

## 6. 画面の初期表示・一覧更新まとめ

| 契機 | 一覧(dgvBatch) | 入力欄・ビン明細 |
|---|---|---|
| Load | 最新の出荷日(なければ今日)で再読込。行は選ばない | 一覧の 1 行目があれば状態 C、なければ状態 A |
| 出荷日変更 | 再読込 | 同上 |
| 行選択 | 再読込なし | 状態 C(DB から読み直す) |
| 新規 | 選択解除。再読込なし | 状態 B |
| 登録成功 | 再読込 + 該当行を選択 | 状態 C(DB から読み直す) |
| 削除成功 | 再読込 | 最初のバッチ(状態 C)、なければ状態 A |
| 自動更新・更新ボタン | なし | |

## 7. テーブル定義

### 7.1 `T_DOKAJU`(DI:124-142。伝票(T_JISSEKI)の子)
主キー `(SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO)`。FOREIGN KEY・CHECK・UNIQUE なし(`ForeignKeys=false`)。

| 列 | 型 | NULL | 備考 |
|---|---|---|---|
| SHUKKA_BI | TEXT | NOT NULL | PK。yyyy-MM-dd |
| SHUKKA_NO | INTEGER | NOT NULL | PK |
| EDABAN | INTEGER | NOT NULL | PK |
| RUIKEI_DAISU | INTEGER | NOT NULL | PK。伝票No(その予定の何台目) |
| BATCH_NO | INTEGER | NOT NULL | PK。バッチ数(伝票の中の番号) |
| BIN_NO | INTEGER | NOT NULL | PK |
| RUIKEI_BATCH_NO | INTEGER | 可 | 当日累計バッチ数(バッチ単位の値) |
| KEIRYO_JIKOKU | TEXT | 可 | HH:mm(バッチ単位の値) |
| NERI_RYO | TEXT | 可 | 練量 m³(バッチ単位の値) |
| SETTEI_CHI | TEXT | 可 | 設定値 |
| KEIRYO_CHI | TEXT | 可 | 計量値 |
| HYOMENSUI_RITSU | TEXT | 可 | 表面水率(%)。骨材のみ |

- 小数は TEXT に文字で保存し、SQL で数値として並べる・比べるときは `CAST(列 AS NUMERIC)`(DA:11-12、DI:38-39)。
- `KEIRYO_JIKOKU`・`RUIKEI_BATCH_NO` は後付け列(`AddRetsuIfNashi`。DI:157-161)。`RUIKEI_BATCH_NO` を足したときは旧 `BATCH_NO`(1 日の通し番号)を `RUIKEI_BATCH_NO` に移し、`BATCH_NO` を伝票ごとに 1、2… で振り直す(DI:228-239)。

### 7.2 読み書きする関連テーブル(この画面からは参照のみ)
- `T_JISSEKI`(DI:108-123。PK `SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU`): 列 `KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU`。この画面は S2・S3・S12 で読む。
- `M_KEIYAKU`(DI:45-52。PK `KEIYAKU_CD`): `GENBA_MEI` を S2・S3 で読む。
- `M_BIN`(DI:65-74。PK `BIN_NO`): `BIN_KIGO, ZAIRYO_MEI, ZAIRYO_KBN, KEIRYO_KETA(NOT NULL DEFAULT 0), SHIYO_FLG(NOT NULL DEFAULT 1)` を S4 で読む。
- 動荷重が登録されている出荷実績は、出荷実績の画面で削除できない(先にこの画面でバッチを削除する)。`SELECT COUNT(DISTINCT BATCH_NO) FROM T_DOKAJU WHERE {DenpyoKey.WHERE}`(FJ:134-148。メッセージ `この出荷実績には動荷重（{n} バッチ）が登録されているため、削除できません。\n先に「動荷重（表面水含む）」の画面でバッチを削除してください。`)。ビンマスタの削除ガードもこの表を見る(`SELECT COUNT(*) FROM T_DOKAJU WHERE BIN_NO = @BIN_NO`。DI・frm-bin.md 4.1)。

### 7.3 サンプルデータ(`DbInitSample.cs`、新規 DB のみ)
- `InsertBatch(cn, tran, 出荷日, 伝票キー文字, batchNo, ruikeiBatchNo, 計量時刻, 練量, ビン番号配列, 設定値配列, 計量値配列, 表面水率配列)`(DIS:625-639)。出荷日 2026-12-01〜12-07(DIS:304,365,422,490,560)。伝票ごとに 1〜2 バッチ。
- ビン並び: A04163 = {8,7,4,5,6,1,2,11,12}、A05301 = {8,7,4,6,1,11,12}、B02418 = {8,9,7,4,5,2,11}、A02418 = {8,7,4,5,6,1,3,11,12}、A01808 = {8,7,5,6,2,3,11}(DIS:18-33)。
- 表面水率は骨材(区分 4・5)だけ値あり(小数 1 桁。例 2.2、4.6、0.9)。セメント・水・混和剤・混和材は NULL。練量は `1.50m`、`2.00m`、`1.75m` など小数 2 桁(DIS:562-619)。
- 計量値の小数桁(`M_BIN.KEIRYO_KETA`): 水 1、混和剤 2、そのほか 0(DIS:83-96)。サンプルの設定値・計量値の桁は(水 1 桁、混和剤 2 桁、そのほか 0 桁)に合っている。

## 8. 業務ルール(BUSINESS_RULES.md)との照合

| カード | 内容 | ソースとの照合 |
|---|---|---|
| RULE-033 | 次の番号 = 最大+1 | 一致(C1・C2。欠番を詰めない) |
| RULE-034 | 練量は数値として最大 | 一致(C3。S3 は一覧用の同じ式) |
| RULE-055 | 新規は出荷実績が必要 | 一致(V22、V1) |
| RULE-056 | ヘッダー検査 | 一致(V2〜V12) |
| RULE-057 | ビン行検査 | 一致(V13〜V19)。「登録済みの値は表示した桁まで許す」は設定値・計量値のみ(表面水率は固定。2.2) |
| RULE-099/100 | 番号の重複 | 一致(V20/V21、4.2 CheckBatchBangou)。更新で当日累計バッチ数が変わらないときは重複検査しない点も一致 |
| RULE-112 | 新規・更新のライフサイクル | 概ね一致。ただし「DB エラーで画面状態は変わらない」は**読み込み(`YomuBatch`)にだけ**成り立つ。保存後の再表示で例外が出た場合は成り立たない(U-3) |
| RULE-113 | 削除ガード | 差あり: カードは「一覧から選んだバッチ」と書くが、コードは**入力欄(`txtBatchNo`・コンボ)の値**で判定する(D:229-235。更新状態では一覧の選択と一致する) |
| RULE-128 | バッチ保存は置き換え | 一致。S13 は画面に出ないビンの行も消す(U-4) |
| RULE-134 | 表面水率は骨材だけ | 一致。ただし制限は画面のセルの読み取り専用だけ。検査・保存では区分を見ない(U-9) |
| RULE-162 | 設定値が空の行は保存しない | 一致 |
| RULE-188 | 使用中ビン + 登録済みビン | 一致(S4)。M_BIN にないビンは出ない(U-4) |
| RULE-163 | 開くときの出荷日 | カードは FrmJisseki の記述(新規入力状態で開く)。FrmDokaju は最新の出荷日で開き、その日の最初のバッチを表示する(3.2) |

## 未確定

| # | 内容 | 根拠 | SME への質問 |
|---|---|---|---|
| U-1 | 表面水率セルは表示に固定 1 桁(`FormatSuchi(値, 1)`)を使い、`Tag` を設定しない。保存値が小数 2 桁以上(旧版 DB など)だと、表示は丸められ、再登録するとその丸めた値が保存される。設定値・計量値は `GetHyojiKeta` で丸めない | D:464、GU:215-220 | 表面水率は小数 1 桁固定でよいか |
| U-2 | 練量の表示は `FormatSuchi(練量, 2)`。保存値が小数 3 桁以上だと表示が丸められ、再登録でその値になる | D:389 | 同上 |
| U-3 | 登録は SaveBatch のコミット後に `ShowBatchIchiran`/`SelectBatch` を同じ `try` で実行する。再表示で例外が出ると、保存済みなのに `登録できませんでした。` と出る(画面状態も更新前のまま) | D:163-171,218-221 | 許容か |
| U-4 | 更新の保存は「バッチの全行削除 → 画面に出た行だけ INSERT」。S4 は M_BIN 起点なので、M_BIN にないビンの既存行(ビン削除後に残った行など)は画面に出ず、保存で消える | DD:62-71,173 | M_BIN にないビンの行が残る運用はあるか |
| U-5 | 削除は一覧の選択行ではなく、入力欄とコンボの値で判定する。新規状態では必ず `削除するバッチを一覧から選んでください。`。存在確認(S10)と削除(S15)は別接続・排他なし | D:229-243、DD:216-219 | 意図どおりか |
| U-6 | 一覧行の選択・出荷日変更・新規・伝票変更で、入力中の値は確認なしで破棄される(閉じるも未保存確認なし)。キーボードで行を移動するたびに DB を読み直す(`dgvBatch.Focused` のとき) | D:126-141,185-188 | 破棄確認は要るか |
| U-7 | S3 は `T_JISSEKI` との内部結合なので、伝票(T_JISSEKI)がない T_DOKAJU のバッチは一覧に出ず、この画面から削除できない。`ForeignKeys=false` で孤児行を作れる状態 | DD:50、DA:33 | 孤児行は発生しうるか |
| U-8 | 新規状態で伝票コンボを選び直すと、入力済みのバッチ数が(その伝票の最大+1 で)上書きされる | D:418-426 | 意図どおりか |
| U-9 | 表面水率の入力制限は画面のセルの読み取り専用のみ。V13・V18・保存は区分を見ない。骨材以外の行に表面水率が DB に保存されていると、セルは読み取り専用のまま値が表示され、そのまま再保存される。帳票側は骨材以外の表面水率を無視する | D:467-470,697、TC:339-340 | 骨材以外の既存値は消すべきか |
| U-10 | 状態 A(その日にバッチなし)では `txtKeiryoJikoku`・`txtNeriRyo` だけ ReadOnly にならず、入力できる(登録は V1 で止まる)。状態 A の `dgvMeisai` は空で、`新規` を押せるのは伝票があるときだけ | D:429-442 | 無害か |
| U-11 | 画面の練量は「バッチの行のうち数値最大」(C3)、帳票は「`ORDER BY BATCH_NO, BIN_NO` で最初の非 null」(TC:484)。同じバッチの行の NERI_RYO が食い違うデータ(旧版 DB)で結果が変わる | DD:80-85、TC:484 | 食い違う旧データはあるか |
| U-12 | 設定値・計量値は `0`、`0.0` も通る(マイナス不可)。表面水率 `0` も通る | NC:40-46 | 0 を許すか |
| U-13 | `MaxInputLength`(設定値・計量値 10 = 5 桁+小数点+小数 4 桁、表面水率 4)は `KEIRYO_KETA` が 5 以上だと小数桁の上限に足りない。この画面は `KEIRYO_KETA` の範囲を検査しない(frm-bin.md では 0〜4) | DG:399,409,421 | `KEIRYO_KETA` の上限は 4 でよいか |
| U-14 | バッチ一覧の見出しクリックでの並べ替え設定は未指定(ビン明細の列は NotSortable)。一覧は DataTable 連結なので既定の並べ替えが効くかは未確認 | DG:111-126 | 要否 |
| U-15 | 当日累計バッチ数の最大 999 と、V3 の `^[0-9]{1,3}$` は一致するが、1 日の中の上限超過時(1000 件目)の動作は定義なし。バッチ数も 99 を超えると登録不可 | D:16-20 | 上限の運用は十分か |
| U-16 | 一覧の先頭行から `DenpyoKey.Parse` が null(キーの数字が 0 以下など)のとき、一覧に行があるのに `ClearBatch`(状態 A)になる。通常のデータでは起きない | D:274-282、SK:152-169 | 起きうるか |
| U-17 | 同時更新の扱いなし(楽観ロック・行ロックなし)。DB は 1 ファイルの SQLite | DA | 運用想定(単一端末か) |
| U-18 | 文字数・桁の検査は UTF-16 単位ではなく正規表現(`[0-9]`)。全角数字は不可(コードの仕様)。計量時刻は `HH:mm` の 24 時間表記のみ(`24:00` 不可) | NC:19,40-46 | 計量時刻が日またぎ(24:00 以降)になる運用はあるか |
