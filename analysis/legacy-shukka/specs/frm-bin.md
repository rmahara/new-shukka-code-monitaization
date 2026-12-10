# FrmBin(計量ビンマスタ)画面 仕様書

- 対象: `Master/FrmBin.cs`(322行)、`FrmBin.Db.cs`(181行)、`FrmBin.Designer.cs`(361行)。以下の行番号は `LegacyShukka/` 以下の相対パス。
- 補助: `Common/GamenUtil.cs`(GU)、`NyuryokuCheck.cs`(NC)、`ZairyoKbn.cs`、`DbAccess.cs`(DA)、`DbInit.cs`(DI)、`Report/TanniryoCalc.cs`(TC)、`FrmMenu.cs`。業務ルール: RULE-078〜083。
- 作成: legacy-analyst(読み取り専用)の報告を、メインセッションが保存。事実のみ。API 案なし。
- 略記: B = `FrmBin.cs`、BD = `FrmBin.Db.cs`、BG = `FrmBin.Designer.cs`

## 1. 画面の目的と項目

### 1.1 目的
- 計量ビン 1 ビン = 1 行の登録・修正・削除。項目はビン番号・ビン記号・材料区分・材料名・計量値の小数桁・使用フラグ(BD:19-30、B:6-11)。
- 材料名は実際の材料名(例: 砕石2005)。配合表の列名は持たない。骨材の比率はビンでなく `M_HAIGO_TANNI.KONGO_HIRITSU`(B:10)。
- メニュー `btnBin_Click` から `ShowDialog`(モーダル)で開く(FrmMenu.cs:32-35,69-75)。`SelectBin(int)`(B:189-193)は internal で呼び出し元なし。

### 1.2 フォーム
- Name `FrmBin`、Text `計量ビンマスタ`(BG:324,326)。ClientSize 800x600、MinimumSize 640x400、`CenterParent`。デザイン時フォント `MS UI Gothic` 9pt。実行時は `GamenFont.Tekiyo(this)` で 14pt に拡大(B:33)。
- AcceptButton / CancelButton 未設定。MessageBox のタイトルはフォームの Text(GU:20)。

### 1.3 入力項目(デザイン時の座標)

| コントロール | 種類 | ラベル | 位置 | 幅 | MaxLength | IME | TabIndex | 新規時の既定 |
|---|---|---|---|---|---|---|---|---|
| `txtBinNo` | TextBox(右寄せ) | `ビン番号（*）` | (140,15) | 40 | 2 | Disable | 1 | 空 |
| `lblBinNoHani` | Label | `（1～13）` | (190,18) | | | | 2 | |
| `cboZairyoKbn` | ComboBox(DropDownList) | `材料区分（*）` | (140,42) | 120 | | | 4 | 未選択(-1) |
| `txtZairyoMei` | TextBox | `材料名（*）` | (140,69) | 160 | 20 | Hiragana | 6 | 空 |
| `txtKeiryoKeta` | TextBox(右寄せ) | `計量値の小数桁（*）` | (140,96) | 30 | 1 | Disable | 8 | 空 |
| `chkShiyoFlg` | CheckBox | ラベル `使用`、文言 `使用する` | (140,125) | 72 | | | 12 | ON |
| `txtBinKigo` | TextBox | `ビン記号（*）` | (410,15) | 60 | 5 | Disable | 14 | 空 |

- 材料区分の選択肢: 値 "1"〜"6"、表示 `"{区分} {区分名}"`(BD:39-49): `1 セメント` `2 混和材` `3 水` `4 細骨材` `5 粗骨材` `6 混和剤`。
- Tab 順: ビン番号 → 材料区分 → 材料名 → 計量値の小数桁 → 使用 → ビン記号 → 新規 → 登録 → 削除 → 閉じる → 一覧。ビン記号は画面右上だが Tab は「使用」の後。
- 読み取り専用になるのは `txtBinNo` のみ(更新モード true、新規モード false。B:201,221)。Enabled の切替なし。

### 1.4 ボタン(Size 80x28、y=185、Anchor Top|Right)
`新規`(x=438, Tab19) / `登録`(528, Tab20) / `削除`(618, Tab21) / `閉じる`(708, Tab22: `Close()` のみ、未保存確認なし。B:158-161)。

### 1.5 一覧 `dgvIchiran`
- (12,225) 776x363、Anchor 上下左右、Tab23。ReadOnly、追加・削除・行リサイズ不可、単一選択、FullRowSelect、行ヘッダー非表示、`AutoGenerateColumns=false`。
- 並び: `ORDER BY BIN_NO`(BD:55-56)。見出しクリックの並べ替えは未設定(未確定 U-5)。

| 列 | 見出し | DataPropertyName | 幅 | 配置 |
|---|---|---|---|---|
| colBinNo | ビン番号 | BIN_NO | 70 | 右 |
| colBinKigo | ビン記号 | BIN_KIGO | 72 | 既定 |
| colZairyoKbnMei | 材料区分 | ZAIRYO_KBN_MEI(区分名) | 80 | 既定 |
| colZairyoMei | 材料名 | ZAIRYO_MEI | 150 | 既定 |
| colKeiryoKeta | 計量値の小数桁 | KEIRYO_KETA | 110 | 右 |
| colShiyoMei | 使用 | SHIYO_MEI(「使用」/「未使用」) | Fill(最小 50) | 中央 |

### 1.6 レイアウト
入力エリアは 2 列(左: ビン番号・材料区分・材料名・小数桁・使用、ピッチ約 27px / 右: ビン記号のみ)。ボタン行は右寄せ。一覧は下端まで。

## 2. 入力検査

登録時の順序(B:84-125): (1) `InputCheck()`(a〜e の `&&`) → (2) `CheckShinkiJufuku()` → (3) `GetKbnJogenError()` → (4) 小数桁減少の警告つき確認ダイアログ。最初の失敗で中断。
共通: MessageBox(OK、警告)+ 対象へ Focus(TextBox は SelectAll)。検査は Trim 後(GU:18-30)。

| 項目 | 検査(順) | メッセージ(原文) | 戻り先 |
|---|---|---|---|
| a ビン番号 | 空白のみ不可 | `ビン番号を入力してください。` | txtBinNo |
| | `^[0-9]{1,2}$` | `ビン番号は2 桁以内の整数で入力してください。` | txtBinNo |
| | 1 以上 13 以下 | `ビン番号は 1～13 で入力してください（帳票の列が 13 ビン分のため）。` | txtBinNo |
| b 材料区分 | 未選択 | `材料区分を選んでください。` | cboZairyoKbn |
| c 材料名 | 空白のみ不可 | `材料名を入力してください。` | txtZairyoMei |
| | Trim 後 20 文字以内 | `材料名は 20 文字以内で入力してください。` | txtZairyoMei |
| d ビン記号 | `^[0-9A-Za-z]{1,5}$`(空もここで不合格) | `ビン記号は半角英数字 5 文字以内で入力してください（例: G1）。` | txtBinKigo |
| | 他ビンと重複不可(大文字小文字無視) | `ビン記号 {入力値} はほかのビンで使われています。` | txtBinKigo |
| e 小数桁 | 空白のみ不可 | `計量値の小数桁を入力してください。` | txtKeiryoKeta |
| | `^[0-9]{1,1}$` | `計量値の小数桁は1 桁以内の整数で入力してください。` | txtKeiryoKeta |
| | 4 以下 | `計量値の小数桁は 0～4 で入力してください。` | txtKeiryoKeta |

- 「2 桁」「1 桁」の前は詰め(「は」と数字の間に空白なし)、数字と「桁」の間は半角空白 1 つ(GU:98,145-147)。
- ビン番号 `01` は桁検査を通り 1 として合格、`00` は 0 で範囲検査に失敗(NC:92-95)。
- 保存値: 材料名・ビン記号は Trim 後。ビン記号の大文字化はしない(B:318、BD:106)。
- ビン記号重複 SQL: `SELECT COUNT(*) FROM M_BIN WHERE UPPER(BIN_KIGO) = UPPER(@BIN_KIGO) AND BIN_NO <> @BIN_NO`(BD:76-77)。M_BIN.BIN_KIGO に UNIQUE はない。
- 新規時のビン番号重複 `CheckShinkiJufuku`(B:280-290)。文言の原文は `FrmBin.cs:280-290` を移行時に確認すること(本仕様書は保存時のメッセージのみ確認済み: 3.5 参照)。

### 2.4 材料区分ごとのビン数上限(`GetKbnJogenError`、BD:133-145)
上限 = `TanniryoCalc.GetBinSuMax(区分)`(TC:106-109)。

| 区分 | 名 | 上限 |
|---|---|---|
| 1 | セメント | 1 |
| 2 | 混和材 | 2 |
| 3 | 水 | 1 |
| 4 | 細骨材 | 3 |
| 5 | 粗骨材 | 3 |
| 6 | 混和剤 | 3 |

(合計 13 = `BIN_NO_MAX`。区分が不正なら 0。)
- SQL: `SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @ZAIRYO_KBN AND BIN_NO <> @BIN_NO`。`hoka >= jogen` でエラー。`SHIYO_FLG = 0` のビンも数える。新規でも区分変更でも同じ。
- メッセージ: `{区分名}のビンは {jogen} つまでです（帳票の{区分名}の列が {jogen} 列のため）。` + 改行 + `使わなくなったビンを削除するか、ほかの材料区分にしてから登録してください。`(Focus: cboZairyoKbn)
- この検査は `SaveBin` のトランザクション外。保存時の再検査はない。

## 3. 操作と状態遷移

### 3.1 状態
`_isShinki`(B:27)。Load 直後は `ClearInput` で true(新規)。行選択で false(更新)。新規ボタン・削除成功で true。登録成功後は false(ReadOnly)。

### 3.2 Load / Shown
- Load(B:41-51,170-175): `BindCombo(cboZairyoKbn, GetZairyoKbnList(), "ZAIRYO_KBN", "HYOJI")`、`SelectedIndex=-1` → `ShowIchiran("")`(選択なし)→ `ClearInput()`。例外時 `ビンの一覧を読み込めませんでした。` + 空行 + `詳細: {ex.Message}`(画面は閉じない)。
- Shown(B:53-58): 選択解除、`txtBinNo` に Focus。
- 一覧 SQL: `SELECT BIN_NO, BIN_KIGO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG FROM M_BIN ORDER BY BIN_NO`(BD:54-56)。派生列: `ZAIRYO_KBN_MEI` = `ZairyoKbn.GetMei`(範囲外は空)、`SHIYO_MEI` = `SHIYO_FLG==1` なら「使用」、他は「未使用」(BD:57-63)。
- `ClearInput`(B:198-208): `_isShinki=true`、`txtBinNo.ReadOnly=false`、全欄を空、コンボ未選択、`chkShiyoFlg.Checked=true`。

### 3.3 行選択
- `CellClick` で `RowIndex>=0` のとき、`SelectionChanged` では `dgvIchiran.Focused` のときだけ `ShowSentakuGyo()`(B:60-75)。
- `ShowSentakuGyo`(B:213-227): 選択行なしなら何もしない。`_isShinki=false`、`txtBinNo` 値設定 + ReadOnly、コンボを区分値で選ぶ(なければ未選択)、材料名・小数桁・ビン記号を設定、`chkShiyoFlg.Checked = (SHIYO_FLG==1)`。DB への追加クエリなし。

### 3.4 新規
`ClearInput()` → 選択解除 → `txtBinNo.Focus()`(B:77-82)。SQL・再読み込み・破棄確認なし。

### 3.5 登録(B:84-125)
1. 2 章の検査 1〜3。
2. `GetInputData()`(B:309-320): BinNo・ZairyoKbn・KeiryoKeta は int、ZairyoMei・BinKigo は Trim、`IsShiyo = chkShiyoFlg.Checked`。
3. 確認メッセージ(新規か更新かは `_isShinki`): `ビン番号 {BinNo} を追加します。よろしいですか？` / `ビン番号 {BinNo} を更新します。よろしいですか？`
4. 小数桁減少の警告(`GetKetaGenshoKakunin`、BD:113-127): `SELECT KEIRYO_KETA FROM M_BIN WHERE BIN_NO = @BIN_NO` で行があり、入力の桁 < 既存の桁 かつ 使用中(`IsShiyoChu`: `SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE BIN_NO = @BIN_NO` または `SELECT COUNT(*) FROM T_DOKAJU WHERE BIN_NO = @BIN_NO` のいずれかが >0、BD:150-151)のとき警告。
   警告原文: `このビンは使用中です（動荷重または配合表単位量で使われています）。` + 改行 + `小数桁を減らしても既存のデータは変更されませんが、帳票の表示桁が変わります。`
   警告ありのメッセージ = 警告 + 空行 + 確認メッセージ(B:108)。
5. `Confirm(this, msg, 警告あり)`: 警告ありは既定「いいえ」、なしは既定「はい」(GU:42-47)。「いいえ」で終了。
6. `SaveBin(data, _isShinki)`(BD:85-108)、`RunInTransaction` 内:
   - `SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO`
   - `isShinki` かつ既存 → `InvalidOperationException("ビン番号 {BinNo} はすでに登録されています。")`
   - 既存あり → `UPDATE M_BIN SET ZAIRYO_KBN = @ZAIRYO_KBN, ZAIRYO_MEI = @ZAIRYO_MEI, KEIRYO_KETA = @KEIRYO_KETA, SHIYO_FLG = @SHIYO_FLG, BIN_KIGO = @BIN_KIGO WHERE BIN_NO = @BIN_NO`
   - 既存なし → `INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (@BIN_NO, @ZAIRYO_KBN, @ZAIRYO_MEI, @KEIRYO_KETA, @SHIYO_FLG, @BIN_KIGO)`
   - `@SHIYO_FLG = IsShiyo ? 1 : 0`。更新モードで行が消えていれば INSERT になる。
7. 成功後: `_isShinki=false`、`txtBinNo.ReadOnly=true`、`ShowIchiran(BinNo)`(該当行を選択)、情報ダイアログ `登録しました。`。入力欄は再読込しない(Trim 前の値が残ると推測。U-1)。
8. 例外時: `登録できませんでした。` + 空行 + `詳細: {ex.Message}`。

### 3.6 削除(B:127-156)
1. 対象 = `txtBinNo.Text`(一覧の選択行ではない)。`IsSeisu(…, 2)` なら ToInt、でなければ null。範囲 1〜13 は見ない。
2. null、または `SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO` が 0 → Warning `削除するビンを一覧から選んでください。`、dgvIchiran に Focus。
3. `GetSakujoFukaRiyu`(4.1)が非 null → その文言を Warning で表示して終了(Focus 移動なし)。
4. `Confirm("ビン番号 {binNo} を削除します。よろしいですか？", 既定いいえ)`。
5. `DELETE FROM M_BIN WHERE BIN_NO = @BIN_NO`(BD:176-179。単独実行・自動コミット。ガードと削除は別接続で排他なし)。
6. 成功: `ShowIchiran("")`、`ClearInput()`、情報 `削除しました。`。例外: `削除できませんでした。` + 空行 + `詳細: {ex.Message}`。
- 新規モードでも既存番号を打って削除を押せば、一覧選択なしで削除確認に進む(U-3)。

## 4. 削除ガード・整合チェック

### 4.1 削除ガード(BD:158-173)
順に調べ、最初の該当で終了:
1. `SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE BIN_NO = @BIN_NO` > 0 → `このビンは配合表単位量（{n} 件）で使われているため、削除できません。` + 改行 + `使わなくなったビンは「使用する」を外して登録してください。`
2. `SELECT COUNT(*) FROM T_DOKAJU WHERE BIN_NO = @BIN_NO` > 0 → `このビンは動荷重（{n} 件）で使われているため、削除できません。` + 改行 + `使わなくなったビンは「使用する」を外して登録してください。`
- 行の存在のみ判定(SHIYO_FLG・数量は見ない)。`T_YOTEI_SHIJI`(BIN_NO を持つ)は対象外(U-4)。

### 4.2 コード上存在しないガード
- 使用中ビンの `SHIYO_FLG=0` への変更、材料区分の変更を妨げるコードはない(U-2)。`SHIYO_FLG=0` のビンは帳票の列詰めから除外される(TC:126)。
- FOREIGN KEY・UNIQUE・CHECK はなし。`ForeignKeys=false`(DA:34)。範囲(1〜13、0〜4)・区分の妥当性は画面検査のみ。

### 4.3 列の詰め順(参考。`TanniryoCalc.GetBinRetsu`、TC:122-149)
`SHIYO_FLG=1` で区分 1〜6 のビンのみ対象。区分ごとにビン番号の小さい順で①②③へ詰め、区分の列数を超えたビンは `AfureBinNo`(エラーにしない)。(実装済み: `@domain/Report/TanniryoCalc`)

## 5. 初期表示・一覧更新
Load: コンボ作成・一覧読込(選択なし)・入力欄クリア。登録成功後: 再読込 + 該当行選択。削除成功後: 再読込 + クリア。新規ボタン: 再読込なし。行選択: DB クエリなし(画面保持の DataTable から転記)。自動更新・更新ボタンなし。一覧 0 件時の特別表示なし。選択は `colBinNo` の表示値とビン番号の文字列比較(GU:186-198)。

## 6. テーブル定義
`M_BIN`(DI:65-74):

| 列 | 型 | NULL | 既定 |
|---|---|---|---|
| BIN_NO | INTEGER | NOT NULL | PK |
| ZAIRYO_KBN | INTEGER | NOT NULL | |
| ZAIRYO_MEI | TEXT | 可 | |
| KEIRYO_KETA | INTEGER | NOT NULL | 0 |
| SHIYO_FLG | INTEGER | NOT NULL | 1 |
| BIN_KIGO | TEXT | 可 | |

- `BIN_KIGO` は後付け列(旧版移行コードで補完。移植しない方針)。旧 `HIRITSU`・`SHIYO_ZAIRYO_MEI` 列は読み書きしない。
- 関連: `M_HAIGO_TANNI`(PK `HAIGO_NO`,`BIN_NO`)、`T_DOKAJU`(PK `SHUKKA_BI`,`SHUKKA_NO`,`EDABAN`,`RUIKEI_DAISU`,`BATCH_NO`,`BIN_NO`)、`T_YOTEI_SHIJI`(BIN_NO を持つ。FrmBin は参照しない)。

## 未確定

| # | 内容 | SME への質問 |
|---|---|---|
| U-1 | 登録後の入力欄に Trim 前の値が残るか(推測) | 問題ないか |
| U-2 | 使用中ビンを未使用に・区分変更しても止まらない。帳票側の結果は未確認 | 業務上許容か |
| U-3 | 新規モードで既存番号を打って削除できる | 意図か |
| U-4 | `T_YOTEI_SHIJI` が削除ガード対象外 | 孤児行は問題ないか |
| U-5 | 一覧見出しクリックの並べ替え | 要否 |
| U-6 | 同時更新の扱いなし(楽観ロックなし) | 運用想定 |
| U-7 | 既存データで区分内ビン数が上限超過の場合は更新時もエラー | 実データに該当がないか |
| U-8 | 文字数は UTF-16 コード単位 | 外字の運用 |
| U-9 | 新規時のビン番号重複メッセージの原文は未転記 | 実装時に `FrmBin.cs:280-290` を読んで確定 |
