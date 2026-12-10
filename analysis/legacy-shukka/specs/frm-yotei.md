# FrmYotei(出荷予定)画面 仕様書

- 対象: `Shukka/FrmYotei.cs`(581行。DB 処理も同ファイル内。`FrmYotei.Db.cs` はない)、`Shukka/FrmYotei.Designer.cs`(461行)。行番号は `LegacyShukka/` 以下の相対パス。
- 補助(必要な範囲のみ): `Common/GamenUtil.cs`(GU)、`NyuryokuCheck.cs`(NC)、`ShukkaKey.cs`(SK)、`ComboList.cs`(CL)、`CodeComboRendo.cs`(CR)、`DbAccess.cs`(DA)、`DbHojo.cs`(DH)、`DbInit.cs`(DI、テーブル定義)、`DbInitSample.cs`(DS、予定データ)、`GamenFont.cs`、`FrmMenu.cs`。
- 業務ルール: `analysis/legacy-shukka/BUSINESS_RULES.md` の RULE-013 / 041 / 045 / 046 / 047 / 108 / 160(食い違いは 7 章と「未確定」)。
- 作成: ソースのみから作成。事実のみ。API 案・推測は書かない。.NET は実行していない。
- 略記: Y = `FrmYotei.cs`、YD = `FrmYotei.Designer.cs`

## 1. 画面の目的と項目

### 1.1 目的
- 出荷予定(`T_YOTEI`、親)1 件 = 1 行の登録・修正・削除。キーは 出荷日 + 出荷No + 枝番(Y:8)。画面には「出荷No-枝番」(例 `001-01`)で出す(SK:25-32)。
- 一覧は「表示する出荷日」のプルダウンで選んだ 1 日分だけを出す(Y:9-12,239)。
- 新規のときの出荷No・枝番は登録時に自動採番(4 章)。登録済みの予定は出荷日・契約・配合を変更できない(Y:315-324,493)。
- メニュー `btnYotei_Click` → `OpenForm<FrmYotei>()` → `ShowDialog(this)`(モーダル)で開く(FrmMenu.cs:39-42,69-75)。

### 1.2 フォーム
- Name `FrmYotei`、Text `出荷予定`(YD:415,417)。ClientSize 800x600、MinimumSize 640x420、`CenterParent`(YD:388,414,416)。
- デザイン時フォント `MS UI Gothic` 9pt(YD:413)。実行時は `GamenFont.Tekiyo(this)`(Y:49)で 14pt に拡大(GamenFont.cs:15,38-64)。Load で作業領域内に収める(GamenFont.cs:63,92-104)。
- AcceptButton / CancelButton 未設定。MessageBox のタイトルはフォームの Text(`出荷予定`。GU:20,35,45,54)。
- イベント: Load(Y:59)、Shown(Y:71)、dgv の CellClick / SelectionChanged、cboHyojiBi の SelectionChangeCommitted、各ボタン Click(YD:233,244,255,266,285,303-304,418-419)。

### 1.3 入力項目(デザイン時の座標。9pt 基準)

| コントロール | 種類 | ラベル(位置) | 位置 | 幅 | MaxLength | IME | TabIndex | 新規時の既定 |
|---|---|---|---|---|---|---|---|---|
| `txtShukkaNo` | TextBox(右寄せ、ReadOnly 固定、TabStop=false) | `出荷No`(20,18) | (120,15) | 60 | - | 未設定 | 1 | 空 |
| `lblShukkaNoSetsumei` | Label | `（出荷No-枝番。新規のときは出荷日・契約・配合から登録時に自動で振ります）` | (190,18) | - | - | - | 2 | |
| `txtShukkaBi` | TextBox | `出荷日（*）`(20,45) | (120,42) | 80 | 10 | Disable | 4 | 表示中の出荷日(`GetSentakuHyojiBi()`。予定が 1 件もなければ空)Y:286 |
| `txtKeiyakuCd` | TextBox | `契約コード（*）`(20,72) | (120,69) | 70 | 10 | Disable | 6 | 空 |
| `cboKeiyaku` | ComboBox(DropDownList) | (ラベル共通) | (196,69) | 320 | - | - | 7 | 未選択(-1) |
| `txtHaigoNo` | TextBox | `配合番号（*）`(20,99) | (120,96) | 70 | 10 | Disable | 9 | 空 |
| `cboHaigo` | ComboBox(DropDownList) | (ラベル共通) | (196,96) | 320 | - | - | 10 | 未選択(-1) |
| `txtYoteiSuryo` | TextBox(右寄せ) | `予定数量（*）m³`(20,126) | (120,123) | 70 | 6 | Disable | 12 | 空 |
| `txtKaishiJikoku` | TextBox | `開始時刻（*）`(20,153) | (120,150) | 50 | 5 | Disable | 14 | 空 |
| `txtBiko` | TextBox | `備考`(20,180) | (120,177) | 450 | 200 | Hiragana | 16 | 空 |
| `cboHyojiBi` | ComboBox(DropDownList) | `表示する出荷日`(20,218) | (120,214) | 110 | - | - | 23 | 下記 |

根拠: YD:69-222,268-285。ラベルの TabIndex は 0,2,3,5,8,11,13,15,22。

- Tab 順: 出荷日 → 契約コード → 契約コンボ → 配合番号 → 配合コンボ → 予定数量 → 開始時刻 → 備考 → 新規 → 登録 → 削除 → 閉じる → 一覧 → 表示する出荷日。`txtShukkaNo` は TabStop=false。
- 契約コンボの表示 `{KEIYAKU_CD}　{GENBA_MEI}`、配合コンボの表示 `{HAIGO_NO}　{YOBIKATA}`(区切りは全角空白。CL:16,25)。
- 契約コード・配合番号の欄とコンボの連動は `CodeComboRendo`(Y:51-52,24-25、4 章以外は 2.2)。
- `cboHyojiBi` の中身: 予定がある出荷日(`yyyy-MM-dd`)を新しい順(Y:412-416)。既定の選択: 今日があれば今日、なければ先頭(最新日)、予定がなければ空・未選択(Y:228-232,190-196)。
- 読み取り専用 / 無効になる欄: 登録済み予定の表示中は `txtShukkaBi`・`txtKeiyakuCd`・`txtHaigoNo` が ReadOnly、`cboKeiyaku`・`cboHaigo` が Enabled=false(Y:317-324)。新規状態では逆。`txtShukkaNo` は常に ReadOnly(YD:82)。

### 1.4 ボタン(Size 80x28、y=210、Anchor Top|Right。YD:224-266)
| ボタン | x | TabIndex | 処理 |
|---|---|---|---|
| `新規` | 438 | 17 | `ShowShinki()` → `txtShukkaBi.Focus()`(Y:107-111) |
| `登録` | 528 | 18 | 3.4 |
| `削除` | 618 | 19 | 3.5 |
| `閉じる` | 708 | 20 | `Close()` のみ。未保存確認なし(Y:166-169) |

### 1.5 一覧 `dgvIchiran`
- (12,250)、776x338、Anchor 上下左右、TabIndex 21。ReadOnly、行追加・削除・行リサイズ不可、単一選択(MultiSelect=false)、FullRowSelect、行ヘッダー非表示、列見出しの高さ AutoSize、`AutoGenerateColumns=false`(Y:50。YD:289-302)。
- 並び: `ORDER BY Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN`(Y:408)。見出しクリックの並べ替えはデザイナーで設定なし(未確定 U-9)。
- 列の表示順は `Columns.AddRange` の順(YD:294)。

| 順 | 列 | 見出し | DataPropertyName | 幅 | 配置 / 書式 | 根拠 |
|---|---|---|---|---|---|---|
| 1 | colShukkaBi | 出荷日 | SHUKKA_BI | 80 | 既定 | YD:316-322 |
| 2 | colShukkaNo | 出荷No | YOTEI_BANGOU(`001-01` 形式) | 70 | 右 | YD:306-314 |
| 3 | colKaishiJikoku | 開始時刻 | KAISHI_JIKOKU | 70 | 既定 | YD:324-330 |
| 4 | colKeiyakuCd | 契約コード | KEIYAKU_CD | 75 | 既定 | YD:332-338 |
| 5 | colGenbaMei | 現場名 | GENBA_MEI | 120 | 既定 | YD:340-346 |
| 6 | colHaigoNo | 配合番号 | HAIGO_NO | 70 | 既定 | YD:348-354 |
| 7 | colYobikata | 呼び方 | YOBIKATA | 110 | 既定 | YD:356-362 |
| 8 | colYoteiSuryo | 予定数量 | YOTEI_SURYO | 70 | 右、`0.00` | YD:364-373 |
| 9 | colBiko | 備考 | BIKO | Fill(最小 50) | 既定 | YD:375-382 |

- `YOTEI_SURYO` は TEXT 列を `DbAccess.ToSuchiRetsu` で decimal 列に置き換えて表示する(Y:400-409、DA:230-252)。

### 1.6 レイアウト
入力エリアは 1 列(y=15〜177、ピッチ約 27px)。ボタン行(y=210)の左端に「表示する出荷日」、右寄せに 4 ボタン。一覧は y=250 から下端まで。

## 2. 入力検査

### 2.1 登録時の順序(Y:329-338)
`InputCheck()` の `&&` 連結。最初の失敗で中断。

| # | 検査 | 呼び出し |
|---|---|---|
| 1 | 出荷日 | `GamenUtil.CheckDate(this, txtShukkaBi, "出荷日", true)` |
| 2 | 契約コード | `_keiyakuRendo.Check(this)` |
| 3 | 配合番号 | `_haigoRendo.Check(this)` |
| 4 | 重複(新規のみ) | `CheckJufuku()`(Y:343-357) |
| 5 | 予定数量 | `CheckYoteiSuryo()`(Y:360-371) |
| 6 | 開始時刻 | `GamenUtil.CheckTime(this, txtKaishiJikoku, "開始時刻", true)` |
| 7 | 備考 | `GamenUtil.CheckMojiretsu(this, txtBiko, "備考", false, 200)` |

共通: エラーは MessageBox(OK、警告アイコン)+ 対象へ Focus(TextBox は SelectAll)(GU:18-30)。検査は Trim 後の値で行う(NC:25-34,40-46,61-71)。編集中(登録済み予定を表示中)も 1〜3・5〜7 は同じく実行される(4 のみスキップ。Y:345-348。U-4)。

### 2.2 検査の内容とメッセージ(原文)

| 項目 | 検査(順) | メッセージ(原文) | 戻り先 | 根拠 |
|---|---|---|---|---|
| 出荷日 | 空白のみ不可 | `出荷日を入力してください。` | txtShukkaBi | GU:106-109 |
| | `yyyy-MM-dd` で実在する日付、年 2000〜2099 | `出荷日は yyyy-MM-dd の形（例: 2026-12-01）で、年は 2000～2099 で入力してください。` | txtShukkaBi | GU:110-114、NC:13,55-65 |
| 契約コード | 空(確定後に `""`) | `契約コードを入力するか、一覧から選んでください。` | txtKeiyakuCd | CR:132-135 |
| | 入力ありだがコンボに該当なし | `未登録の契約コードです（{入力値}）。` | txtKeiyakuCd | CR:136-139 |
| 配合番号 | 空 | `配合番号を入力するか、一覧から選んでください。` | txtHaigoNo | CR:132-135 |
| | 該当なし | `未登録の配合番号です（{入力値}）。` | txtHaigoNo | CR:136-139 |
| 重複(新規のみ) | 同じ出荷日・契約・配合の予定があれば不可 | `出荷日 {ShukkaBi} に、同じ契約・配合の出荷予定（出荷No {001-01 形式}）がすでにあります。` + `\n` + `その予定を直すときは、一覧から選んでください。` | txtHaigoNo | Y:354-356 |
| 予定数量 | 空白のみ不可 | `予定数量を入力してください。` | txtYoteiSuryo | GU:92-95 |
| | `^[0-9]{1,3}(\.[0-9]{1,2})?$` | `予定数量は整数 3 桁、小数 2 桁以内の数値で入力してください。` | txtYoteiSuryo | GU:96-99,143-147、NC:40-46、Y:17-18 |
| | 0 より大きい | `予定数量は 0 より大きい値を入力してください。` | txtYoteiSuryo | Y:366-369 |
| 開始時刻 | 空白のみ不可 | `開始時刻を入力してください。` | txtKaishiJikoku | GU:121-124 |
| | `^([01][0-9]|2[0-3]):[0-5][0-9]$` | `開始時刻は HH:mm の形（例: 08:30）で入力してください。` | txtKaishiJikoku | GU:125-128、NC:19 |
| 備考 | 任意(空白のみは合格)。Trim 後 200 文字以内 | `備考は 200 文字以内で入力してください。` | txtBiko | GU:64-71、NC:31-34、Y:21 |

- 検査数: 13 メッセージ(出荷日 2、契約 2、配合 2、重複 1、数量 3、時刻 2、備考 1)。
- 「整数 3 桁、小数 2 桁以内の数値」の数字の前後は半角空白(GU:146)。`1.` `.5` `-1` 全角数字は不合格(NC:40-46)。
- 契約・配合の検査の前に `Kakutei()`(コード欄の確定)が走る(CR:131)。
- `CodeComboRendo` の動作(CR:94-175): コード欄の確定は Leave と Enter で実行。前後の空白を除き、表記一致を先に、なければ大文字小文字無視で最初の一致を探し、一致すればコード欄をマスタの表記に直す。一致しなければコンボを未選択にしてコード欄の入力は残す。コンボを選ぶとコード欄にそのコードが入る(CR:68-84)。Enter は音を鳴らさず確定のみ(CR:57-66)。
- 保存値: 出荷日・開始時刻・備考は Trim 後、契約コード・配合番号は確定後のマスタ表記(`_xxxRendo.Code`)、予定数量は `decimal`(Y:376-388)。

### 2.3 重複検査の SQL(新規のみ。画面側と保存トランザクション内の 2 回)
`SELECT SHUKKA_NO, EDABAN FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND KEIYAKU_CD = @KEIYAKU_CD AND HAIGO_NO = @HAIGO_NO ORDER BY SHUKKA_NO, EDABAN LIMIT 1`(Y:434-435)。最初の 1 件のキーをメッセージに出す。

## 3. 操作と状態遷移

### 3.1 状態
`_sentakuKey`(Y:28)。`null` = 新規入力、非 null = 登録済み予定の表示中(更新)。

| 契機 | 遷移後 | 根拠 |
|---|---|---|
| Load(`ShokiHyoji`) | 新規(`ClearInput`) | Y:178-185 |
| 一覧の行クリック / キー移動(一覧にフォーカスがあるとき) | 更新(キー欄ロック) | Y:78-93,297-312 |
| 新規ボタン | 新規(選択解除) | Y:272-276 |
| 表示する出荷日の変更 | 新規 | Y:95-105,207-212 |
| 登録成功 | 更新(登録した行を選択して入力欄に表示) | Y:126-128,262-267 |
| 削除成功 | 新規 | Y:156-157,217-222 |

### 3.2 Load / Shown
- Load(Y:59-69,178-185): `BindCombo(cboKeiyaku, ComboList.GetKeiyakuList(), "KEIYAKU_CD", "HYOJI")`、`BindCombo(cboHaigo, ComboList.GetHaigoList(), "HAIGO_NO", "HYOJI")` → `ShowHizukeList(null)` → `ShowIchiran(null)` → `ClearInput()`。例外時 `出荷予定の一覧を読み込めませんでした。` + 空行 + `詳細: {ex.Message}`(MessageBox エラーアイコン。画面は閉じない。GU:52-55)。
- Shown(Y:71-76): 一覧の選択解除、`txtShukkaBi` に Focus。
- `ShowHizukeList(hizuke)`(Y:190-196): `GetShukkaBiList()` で日付プルダウンを作り直し、`hizuke` が非 null かつ一覧にあればそれを、なければ `GetShokiHyojiBi(list, DateTime.Today)` を選ぶ。
- `GetShokiHyojiBi`(Y:228-232): 一覧に今日(`yyyy-MM-dd`)があれば今日、なければ先頭(最新日)、一覧が空なら `""`(GU:255-258)。
- `ClearInput`(Y:281-292): `_sentakuKey=null`、キー欄を入力可、`txtShukkaNo` 空、`txtShukkaBi` = 表示中の出荷日、契約・配合は `Clear()`(コード欄を空・コンボ未選択)、数量・開始時刻・備考を空。

### 3.3 日付プルダウン・一覧
- `cboHyojiBi` の `SelectionChangeCommitted`(ユーザー操作のみ): `SelectHyojiBi(選んだ日)` → `ShowIchiran(null)` → `ClearInput()`。入力中の内容の破棄確認なし。例外時は Load と同じ文言(Y:95-105,207-212)。
- `ShowIchiran(sentaku)`(Y:237-250): `dgvIchiran.DataSource = GetIchiran(表示中の出荷日)`、選択解除。`sentaku` があればキーが一致する行を選ぶ(`CurrentCell` は colShukkaNo)。
- 画面からの `GetIchiran` の引数は常に非 null の文字列(予定が 1 件もないときは `""`。その場合 WHERE は `Y.SHUKKA_BI = ''` となり 0 件)。`null`(全件)指定は画面内では使われていない(Y:239,398-409)。

### 3.4 行選択
- `CellClick`(`RowIndex>=0`)と、`SelectionChanged`(`dgvIchiran.Focused` のときだけ)で `ShowSentakuGyo()`(Y:78-93)。
- `ShowSentakuGyo`(Y:297-312): 選択行がなければ何もしない。`_sentakuKey` を行から作る(`ToKey`、Y:253-256)、キー欄ロック、`txtShukkaNo` に `001-01` 形式、`txtShukkaBi`、`SetCode(KEIYAKU_CD)`、`SetCode(HAIGO_NO)`、`txtYoteiSuryo` = `FormatSuchi(YOTEI_SURYO, 2)`(小数 2 桁固定の文字列、NC:140-143)、`txtKaishiJikoku`、`txtBiko`。DB への追加クエリなし。

### 3.5 登録(Y:113-134)
1. `InputCheck()`(2 章)。失敗なら終了。
2. `GetInputData()`(Y:376-388)。
3. 確認(`GamenUtil.Confirm`、はい/いいえ、質問アイコン、既定「はい」。GU:42-47)。メッセージ(Y:485-490):
   - 更新(`data.Key != null`): `出荷No {001-01 形式} を更新します。よろしいですか？`
   - 追加: `出荷予定を追加します（出荷No・枝番は登録のときに自動で振ります）。よろしいですか？`(追加時は番号を出さない。Y:481-484)
4. 「いいえ」で終了。
5. `SaveYotei(data)`(Y:498-524):
   - `data.Key != null` → `UpdateYotei`(Y:527-541)。1 トランザクション内で `UPDATE T_YOTEI SET YOTEI_SURYO = @YOTEI_SURYO, KAISHI_JIKOKU = @KAISHI_JIKOKU, BIKO = @BIKO WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN`(Y:532、SK:23)。更新件数 0 なら `InvalidOperationException("出荷日 {ShukkaBi} の出荷No {001-01 形式} の予定がありません（ほかの PC で削除されたかもしれません）。")`(Y:537-538)。
   - `Key == null` → 1 トランザクション内で: 重複再検査(2.3 の SQL。あれば `InvalidOperationException("出荷日 {ShukkaBi} に、同じ契約・配合の出荷予定（出荷No {001-01 形式}）がすでにあります。")`、Y:510-514)→ `GetFuriKey`(4 章)→ INSERT(5 章)。
6. 成功後(Y:126-128): `SelectYotei(key)`(`ShowHizukeList(key.ShukkaBi)` → `ShowIchiran(key)` → `ShowSentakuGyo()`、Y:262-267)。続いて情報ダイアログ `登録しました（出荷日 {ShukkaBi}　出荷No {001-01 形式}）。`(`{ShukkaBi}` と `出荷No` の間は全角空白 1 つ)。登録した出荷日が日付プルダウンになければ足され、その日が選ばれる。
7. 例外時: `登録できませんでした。` + 空行 + `詳細: {ex.Message}`(エラーアイコン)。

### 3.6 削除(Y:136-164)
1. 対象 = `_sentakuKey`(一覧で選んだ行を表示中のキー。`txtShukkaNo` の文字ではない)。
2. `key == null` または `IsSonzai(key)` が偽 → 警告 `削除する出荷予定を一覧から選んでください。`、`dgvIchiran` に Focus(Y:141-145)。
3. `GetSakujoFukaRiyu(key)`(5 章)が非 null → その文言を警告で表示して終了(Focus 移動なし。Y:146-151)。
4. 確認(既定「いいえ」): `出荷日 {ShukkaBi} の出荷No {001-01 形式} を削除します。よろしいですか？`(Y:152)。
5. `DeleteYotei(key)`(5 章。1 トランザクション)。
6. 成功: `ShowSakujoGo()`(`ShowHizukeList(削除前に選んでいた出荷日)`、その日の予定が残っていなければ初期表示日を選ぶ → `ShowIchiran(null)` → `ClearInput()`、Y:217-222)、情報 `削除しました。`。
7. 例外: `削除できませんでした。` + 空行 + `詳細: {ex.Message}`。

## 4. 採番(出荷No・枝番)

業務ルール上の対応カードは RULE-013(`BUSINESS_RULES.md:361-372`)。RULE-001 は伝票(出荷実績)の累計台数の採番で FrmJisseki の処理であり、本画面にはない(7 章)。本画面は「予定番号」という単一の番号は持たず、キーは 出荷日 + 出荷No + 枝番 の 3 項目(SK:14)。

`GetFuriKey(cn, tran, shukkaBi, keiyakuCd)`(Y:454-479。登録トランザクション内で呼ぶ):

| 手順 | SQL(原文) | 結果 |
|---|---|---|
| 1 | `SELECT MIN(SHUKKA_NO) FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND KEIYAKU_CD = @KEIYAKU_CD`(Y:457) | 同じ出荷日・同じ契約の予定があればその最小の出荷No |
| 2a(1 が null) | `SELECT IFNULL(MAX(SHUKKA_NO), 0) + 1 FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI`(Y:462) | 出荷No = その日の最大 + 1、枝番 = 1 |
| 2b(1 が非 null) | `SELECT IFNULL(MAX(EDABAN), 0) + 1 FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO`(Y:471) | 出荷No = 手順 1、枝番 = その出荷Noの最大 + 1 |

- 上限: 出荷No 999(`SHUKKA_NO_MAX`)、枝番 99(`EDABAN_MAX`)(SK:17,20)。超えると例外(Y:463-467,473-477):
  - `出荷日 {shukkaBi} の出荷No は 999 まで使っているため、新しい契約の予定を追加できません。`
  - `出荷日 {shukkaBi} の出荷No {000 形式} の枝番は 99 まで使っているため、この契約の予定を追加できません。`
- 空き番を埋める処理はない(最大 + 1)。出荷日ごとに 1 から。
- 表示書式: 出荷No 3 桁・枝番 2 桁ゼロ埋め `001-01`(SK:29-32)。一覧では SQL で `printf('%03d-%02d', Y.SHUKKA_NO, Y.EDABAN)`(SK:67-70)。
- 同じ出荷日・同じ契約・同じ配合の予定は登録できない(2.3)。同じ契約で配合が違う予定は同じ出荷Noの次の枝番になる(Y:445-447、SK:7-9)。

## 5. SQL 原文とトランザクション境界

### 5.1 SQL 一覧(14 本)

| # | 用途 | SQL(原文。`YoteiKey.WHERE` = `SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN`) | 根拠 |
|---|---|---|---|
| 1 | 契約コンボ | `SELECT KEIYAKU_CD, KEIYAKU_CD \|\| '　' \|\| IFNULL(GENBA_MEI, '') AS HYOJI FROM M_KEIYAKU ORDER BY KEIYAKU_CD` | CL:15-16 |
| 2 | 配合コンボ | `SELECT HAIGO_NO, HAIGO_NO \|\| '　' \|\| IFNULL(YOBIKATA, '') AS HYOJI, YOBIKATA, YOSEKI_WARIMASHI FROM M_HAIGO ORDER BY HAIGO_NO` | CL:24-26 |
| 3 | 日付プルダウン | `SELECT DISTINCT SHUKKA_BI FROM T_YOTEI ORDER BY SHUKKA_BI DESC` | Y:415 |
| 4 | 一覧 | `SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, printf('%03d-%02d', Y.SHUKKA_NO, Y.EDABAN) AS YOTEI_BANGOU, Y.KAISHI_JIKOKU, Y.KEIYAKU_CD, K.GENBA_MEI, Y.HAIGO_NO, H.YOBIKATA, Y.YOTEI_SURYO, Y.BIKO FROM T_YOTEI Y LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = Y.KEIYAKU_CD LEFT JOIN M_HAIGO H ON H.HAIGO_NO = Y.HAIGO_NO WHERE @SHUKKA_BI IS NULL OR Y.SHUKKA_BI = @SHUKKA_BI ORDER BY Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN` | Y:402-408 |
| 5 | 存在確認 | `SELECT COUNT(*) FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN` | Y:421、SK:23 |
| 6 | 重複検査 | 2.3 参照 | Y:434-435 |
| 7 | 出荷No(既存契約) | 4 章 手順 1 | Y:457 |
| 8 | 出荷No(新契約) | 4 章 手順 2a | Y:462 |
| 9 | 枝番 | 4 章 手順 2b | Y:471 |
| 10 | 追加 | `INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO) VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @KEIYAKU_CD, @HAIGO_NO, @YOTEI_SURYO, @KAISHI_JIKOKU, @BIKO)` | Y:517-518 |
| 11 | 更新 | 3.5 手順 5 | Y:532 |
| 12 | 削除ガード | `SELECT COUNT(*) FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN` | Y:555 |
| 13 | 削除(指示配合値) | `DELETE FROM T_YOTEI_SHIJI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN` | Y:576 |
| 14 | 削除(予定) | `DELETE FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN` | Y:577 |

- パラメータ: `@SHUKKA_BI`(文字)、`@SHUKKA_NO`・`@EDABAN`(整数)、`@KEIYAKU_CD`・`@HAIGO_NO`・`@KAISHI_JIKOKU`・`@BIKO`(文字)。`@YOTEI_SURYO` は decimal を `InvariantCulture` の文字列にして渡す(入力の小数桁をそのまま保つ。例 `12.5` → `"12.5"`、`12.50` → `"12.50"`。DA:58-69、NC:80-83。U-6)。
- 画面からの #4 の `@SHUKKA_BI` は常に非 null(3.3)。

### 5.2 トランザクション境界
`DbAccess.RunInTransaction`(DA:167-181): 接続を開き `BeginTransaction()`、例外で Rollback して再 throw、成功で Commit。`ForeignKeys=false`(DA:34)。

| 処理 | 境界 |
|---|---|
| 追加(`SaveYotei` Key==null) | 1 トランザクション: #6 → #7〜#9 → #10(Y:507-522) |
| 更新 | 1 トランザクション: #11(Y:529-540) |
| 削除 | 1 トランザクション: #12 再検査 → #13 → #14(Y:569-578) |
| 画面側の事前検査(#5、#6、#12) | トランザクション外、別接続(Y:419-422,425-429,547-551) |
| 一覧・コンボ・日付(#1〜#4) | トランザクション外 |

## 6. 削除ガード・整合チェック

### 6.1 削除ガード(RULE-041)
- `GetSakujoFukaRiyu`(Y:547-561): T_JISSEKI に同じキー(出荷日・出荷No・枝番)の行が 1 件以上あれば、次のメッセージ。それ以外は null。
  `この予定には出荷実績（{n} 件）があるため、削除できません。`
- 画面で事前に調べ(Y:146-151)、さらに削除トランザクション内で再検査する。該当すれば `InvalidOperationException(riyu)` を投げて巻き戻し、`削除できませんでした。` + 空行 + `詳細: …` が出る(Y:571-575)。
- 削除時に T_YOTEI_SHIJI(出荷指示配合値)も同じトランザクションで削除する(Y:563-564,576)。確認メッセージにそのことは書かれていない。
- 行の存在のみ判定(実績の数量・時刻は見ない)。T_DOKAJU は調べない(U-7)。

### 6.2 コード上存在しないもの
- 更新時の楽観ロックなし(最後の書き込みが勝つ。更新は件数 0 のみ検出。U-8)。
- FOREIGN KEY・UNIQUE(出荷日+契約+配合)・CHECK はなし(DI:87-97)。重複防止は画面検査とトランザクション内検査のみ。

## 7. 業務ルールカードとの対応・食い違い

| カード | 内容 | ソースとの突合 |
|---|---|---|
| RULE-013 | 出荷No・枝番の自動採番 | 一致(4 章)。カードの出典行 448-479 は `GetFuriKey` と一致 |
| RULE-041 | 実績がある予定は削除不可 | 一致(6.1)。カードは「has N shipment results」の英語要約で、原文メッセージは 6.1 |
| RULE-045 | 登録時の入力検査 | 一致(2.1)。カードの「重複」の位置は 4 番目で一致 |
| RULE-046 | 同じ日・契約・配合の重複不可 | 一致(2.3)。フォーカス先 `txtHaigoNo` も一致 |
| RULE-047 | 予定数量検査 | 一致(2.2) |
| RULE-108 | 登録済み予定のキーは不変 | 一致(3.5、1.3) |
| RULE-160 | 初期表示日 | 一致(3.2)。カードの「予定がなければ空」も一致 |
| RULE-001 | 伝票番号・累計台数の採番(出典 `FrmJisseki.cs:337-355`) | FrmYotei の処理ではない。本画面の採番は RULE-013。依頼文の「RULE-001: 予定番号 or 関連キー」とは対応しない(U-1) |

## 8. テーブル定義(DI:42-123)

`T_YOTEI`(DI:87-97。主キー: SHUKKA_BI, SHUKKA_NO, EDABAN)

| 列 | 型 | NULL | 既定 |
|---|---|---|---|
| SHUKKA_BI | TEXT | NOT NULL | PK(yyyy-MM-dd) |
| SHUKKA_NO | INTEGER | NOT NULL | PK |
| EDABAN | INTEGER | NOT NULL | PK |
| KEIYAKU_CD | TEXT | 可 | |
| HAIGO_NO | TEXT | 可 | |
| YOTEI_SURYO | TEXT | 可 | (小数は文字で保存。DA:11) |
| KAISHI_JIKOKU | TEXT | 可 | |
| BIKO | TEXT | 可 | |

関連(本画面が参照・削除するもの):
- `T_YOTEI_SHIJI`(DI:100-107。PK: SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO。列 SHIJI_RYO TEXT)。予定削除時に削除する(#13)。
- `T_JISSEKI`(DI:111-123。PK: SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU。KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU)。削除ガード(#12)。
- `M_KEIYAKU`(DI:45-52。KEIYAKU_CD TEXT NOT NULL PK、SEKOSHA_MEI、GENBA_MEI、GENBA_JUSHO、TEL、BIKO)。コンボ・一覧の現場名。
- `M_HAIGO`(DI:54-64。HAIGO_NO TEXT NOT NULL PK、YOBIKATA、YOBI_KYODO、SLUMP、SAIDAI_SUNPO、CEMENT_SHURUI、YOSEKI_WARIMASHI、BIKO、SAIKOTSUZAI_RITSU)。コンボ・一覧の呼び方。
- サンプルデータ(DS:190-209): 2026-12-01〜12-07 の 15 件。例 `("2026-12-01", 1, 1, "K001", "A04163", 7.25m, "08:20", "基礎")`、同じ契約で配合違いは `("2026-12-01", 1, 2, "K001", "A02418", 9.50m, "09:00", "基礎")`。出荷No は日ごと・契約の初出順に 001 から。

## 未確定

| # | 内容 | 確認先への質問 |
|---|---|---|
| U-1 | 依頼文の「採番(RULE-001: 予定番号 or 関連キー)」。RULE-001 は FrmJisseki の伝票採番で、FrmYotei の採番は RULE-013。カード番号の取り違えか | どちらのカードを本画面の根拠にするか |
| U-2 | 採番(#7〜#9)と INSERT(#10)は `BeginTransaction()` の既定の 1 トランザクション。複数 PC が同時に同じ出荷日へ追加したときの挙動(待ち・ロック失敗・主キー違反)はコードに再試行処理がなく、ソースだけでは確定できない。失敗は `登録できませんでした。` として表示される | 同時登録の運用想定 |
| U-3 | 最大の出荷No・枝番の予定を削除すると、その番号が次の追加で再び使われる(空き番を埋めず、最大 + 1) | 番号の再利用は問題ないか |
| U-4 | 登録済み予定の更新時も、出荷日(年 2000〜2099)・契約・配合の検査が実行される。既存データがこれらを満たさない(マスタ削除済み等)と更新できない。FrmKeiyaku.cs:333、FrmHaigo.Db.cs:212 が T_YOTEI の件数を数えている(grep で確認のみ、本調査の対象外) | マスタ側の削除ガードで該当データは発生しない前提か |
| U-5 | 手順 1 は `MIN(SHUKKA_NO)`、枝番は「その出荷Noの最大 + 1」。同じ出荷日・同じ契約に複数の出荷Noがある(移行データ等)場合、最小の出荷Noだけが使われる | 該当データの有無 |
| U-6 | `YOTEI_SURYO` の保存文字列の小数桁は入力どおり(`7` は `"7"`、`7.5` は `"7.5"`、`7.50` は `"7.50"`)。他画面・帳票がこの表記差をどう扱うかは未読 | 保存形式(桁そろえ)の要否 |
| U-7 | 削除ガードは T_JISSEKI のみ。T_DOKAJU は見ない。実績がない予定に T_DOKAJU 行があるかは、ソース上は排除されていない(FK なし) | 孤児行は問題ないか |
| U-8 | 更新時の同時編集の検出は「更新件数 0」のみ。ほかの PC が値を変えた場合は上書き | 運用想定 |
| U-9 | 一覧の見出しクリックの並べ替え(SortMode)はデザイナーで設定なし。既定動作は未確認 | 要否 |
| U-10 | 備考 200 文字検査は `MaxLength=200` により画面からは到達しない(Trim 後の長さは入力の長さ以下) | 検査の要否 |
| U-11 | 「今日」は `DateTime.Today`(PC の日付)。初期表示日・サンプルとの関係は PC 時計に依存 | 運用想定 |
| U-12 | 登録後に一覧へ行が見つからなかった場合(同時削除など)は、行を選ばず入力欄・状態(`_sentakuKey`)はそのまま(`ShowSentakuGyo` は選択行がなければ何もしない。Y:262-267,299-302) | 想定される状況か |
| U-13 | 日付プルダウン変更・新規ボタン・日付変更で、入力中の内容を破棄しても確認がない | 仕様として良いか |
| U-14 | 文字数の数え方は UTF-16 コード単位(`string.Length`) | 外字の運用 |
