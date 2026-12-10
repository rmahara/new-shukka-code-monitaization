# 共通UI(Program / FrmMenu / GamenFont / GamenUtil / CodeComboRendo / ComboList)仕様書

- 作成: legacy-analyst(読み取り専用)の報告を、メインセッションが要点に絞って保存。行番号は `LegacyShukka/` 相対。呼び出し元の行一覧など細部は省略(必要なら grep で再取得)。
- 全行を読んだ: Program.cs(38)、FrmMenu.cs(82)、FrmMenu.Designer.cs(210)、GamenFont.cs(127)、GamenUtil.cs(284)、CodeComboRendo.cs(191)、ComboList.cs(28)。補助: NyuryokuCheck.cs、DbInit.cs、DbAccess.cs。

## 1. Program
1. `[STAThread] Main` → `ApplicationConfiguration.Initialize()`(:13)→ UI スレッド例外を `ThreadException` で受ける(:16-17)→ `DbInit.Init()`(:24-26)→ 失敗なら表示して終了(:28-32)→ `Application.Run(new FrmMenu())`(:35)。
2. メッセージ(見出しは `生コン出荷管理`、OK・Error):
   - 未処理例外: `エラーが発生しました。` + 改行 + `{例外メッセージ}`(表示後は続行)(:19-20)
   - DB準備失敗: `データベースの準備に失敗しました。` + 改行 + `{DBパス}` + 改行 + `{例外メッセージ}`(表示後に終了)(:30-32)
3. DbInit: DB は exe と同じフォルダの `shukka.db`。無ければ新規と判定。1 トランザクションで `CREATE TABLE IF NOT EXISTS` 群を作り、新規ならサンプルデータ投入(DbInit.cs:15-25)。失敗時は作りかけの DB ファイルを削除(:27-34)。
4. 多重起動の制御なし(grep 0件)。ログ出力なし。
5. Web: 必要 = DB 初期化(Phase 1 で実装済み)、共通のエラー表示。不要 = STAThread・Initialize・例外モード。DB パスを利用者画面に出すかは設計判断(原コードは出している)。

## 2. FrmMenu
- タイトル `生コン出荷管理 メニュー`(Designer:187)。見出しラベル `生コン出荷管理`(14.25pt 太字、(12,48 手前) (12,12))。ClientSize 680x306、FixedSingle、最大化なし、画面中央。色指定なし(OS標準)。
- 項目(群の中は上から下、群は左から右)。括弧は全角:

| 群 | 順 | ラベル(原文) | 遷移先 | 根拠 |
|---|---|---|---|---|
| `マスタ` | 1 | `契約マスタ（現場情報）` | FrmKeiyaku | FrmMenu.cs:22-25 |
| | 2 | `配合情報` | FrmHaigo | :27-30 |
| | 3 | `計量ビンマスタ` | FrmBin | :32-35 |
| `出荷` | 1 | `出荷予定` | FrmYotei | :39-42 |
| | 2 | `出荷実績` | FrmJisseki | :44-47 |
| | 3 | `動荷重（表面水含む）` | FrmDokaju | :49-52 |
| `帳票` | 1 | `単位量計量印字記録` | FrmTanniryoJoken | :56-59 |
| (群なし) | - | `終了` | メニューを閉じる(アプリ終了、確認なし) | :61-64 |

- 遷移はモーダル(`ShowDialog(this)`、:73-74)。生成・表示で例外: `画面を開けませんでした。` + 改行 + `{例外メッセージ}`(見出しはメニューの Text、OK・Error、:78)。
- ボタンの有効/無効の条件・権限による出し分けはない。全項目が常に有効。
- FrmNonyushoPreview / FrmTanniryoPreview はメニューから直接開かない(Phase 4/5 で扱う)。

## 3. GamenFont
- フォント `MS UI Gothic`、14pt(会議室スクリーン向けとコメント)、charset 128、一覧の行高 = 文字高 + 8px(GamenFont.cs:12-21,84-87)。
- `Tekiyo(Form)`: 倍率 14/現在pt で部品の位置・サイズ・一覧の列幅/行高を拡大し、Load 時に作業領域へ収める(:38-64,92-104)。全 10 画面のコンストラクターが呼ぶ。
- Web: `font-family`(MS UI Gothic の代替を含む)、基準 14pt ≒ 18.7px、メニュー見出しは太字で基準の約 1.58 倍、一覧の行高 = 文字高 + 8px。作業領域への収めや GDI charset は不要。

## 4. GamenUtil(全 static。見出しは常に `owner.Text`)

### 4.1 メッセージ表示
| メソッド | 動作 |
|---|---|
| `ShowNyuryokuError(owner,msg,ctl)` | Warning・OK。`ctl` が CanFocus なら Focus、TextBox は全選択。常に false を返す(:18-30) |
| `ShowInfo(owner,msg)` | Information・OK(:33-36) |
| `Confirm(owner,msg,isDefaultNo=false)` | Question・はい/いいえ。isDefaultNo なら既定は「いいえ」(:42-47) |
| `ShowException(owner,msg,ex)` | Error・OK。本文は `msg` + 空行 + `詳細: {ex.Message}`(:52-55) |

- 削除系の確認は既定「いいえ」、登録系は既定「はい」。

### 4.2 入力検査(エラーならメッセージ+フォーカス、false)
| メソッド | 条件 | メッセージ(原文) |
|---|---|---|
| `CheckMojiretsu(txt,komoku,isHissu,maxLength)` | 空白のみ: 必須なら誤り、任意なら通過。Trim 後の長さ > max で誤り | `{komoku}を入力してください。` / `{komoku}は {max} 文字以内で入力してください。`(:62-73) |
| `CheckCode(txt,komoku,maxLength)` | CheckMojiretsu(必須)→ `^[0-9A-Za-z\-]+$` | `{komoku}は半角英数字とハイフンで入力してください。`(:76-87) |
| `CheckSuchi(txt,komoku,isHissu,seisuKeta,shosuKeta)` | 空: 任意なら通過。`^[0-9]{1,整数桁}(\.[0-9]{1,小数桁})?$`(小数桁0なら整数のみ。負数・全角不可) | `{komoku}を入力してください。` / `{komoku}は{説明}で入力してください。`(:90-101) |
| `CheckDate(txt,komoku,isHissu)` | 空: 任意なら通過。`yyyy-MM-dd` 厳密、年 2000〜2099 | `{komoku}は yyyy-MM-dd の形（例: 2026-12-01）で、年は 2000～2099 で入力してください。`(:104-116) |
| `CheckTime(txt,komoku,isHissu)` | `^([01][0-9]|2[0-3]):[0-5][0-9]$` | `{komoku}は HH:mm の形（例: 08:30）で入力してください。`(:119-130) |
| `CheckCombo(cbo,komoku)` | SelectedIndex < 0 または SelectedValue が null/空 | `{komoku}を選んでください。`(:133-140) |
| `SuchiKetaSetsumei(seisuKeta,shosuKeta)` | 小数桁 > 0 なら `整数 {n} 桁、小数 {m} 桁以内の数値`、0 なら `{n} 桁以内の整数`(:143-148) | |

- `NyuryokuCheck`: 必須 = `IsNullOrWhiteSpace` でない、桁 = Trim 後の文字数、小数桁 `GetShosuKeta` は末尾 0 を数えない(6.150→2)、`FormatSuchi` は `0` / `0.000` 形式(Invariant)、null は空(NC:19-143)。

### 4.3 コンボ・一覧・日付・セル
- `BindCombo`: DataSource を null→設定→`SelectedIndex=-1`(:157-164)。`SelectCombo(value)`: "" か見つからなければ未選択(:169-181)。
- `SelectIchiranRow(dgv,colName,key)`: 選択解除し、列値が一致する最初の行を選択。無ければ解除のまま(:186-198)。`FocusCell`: 一覧にフォーカスしてセル編集開始(:203-208)。
- `SetSuchiCell(cell,value,keta)`: 表示桁 = max(ビン桁, 値の実小数桁)で表示し Tag に保持(:215-220)。`GetKyoyoShosuKeta(cell,text,keta)`: Tag と入力文字列が同じ(未変更)なら max(keta, 実小数桁)、違えば keta(:229-236)。趣旨: ビンの桁を減らしても保存済みの値を丸めて表示しない。
- 日付: `ToHizuke`(`yyyy-MM-dd` 厳密、失敗は null、年範囲は見ない)、`ToHizukeMojiretsu`(Invariant)、`GetHaniNaiHizuke` / `SetHizuke`(DateTimePicker の Min〜Max に丸める)(:243-274)。`SetCellReadOnly`: ReadOnly + 背景を灰色(:279-283)。
- Web に必要: 検査規則とメッセージ(サーバー側で必ず検査し、画面でも同じ文言)、最初のエラーで止まる順序検査、確認ダイアログ(削除は既定「いいえ」)、完了/例外通知(詳細は `詳細: ` 付きの2段構成)、日付 `yyyy-MM-dd`・時刻 `HH:mm`、数値の実桁を丸めない表示ルール。不要: MessageBox API・DataTable/DataSource 結合・DataGridView の CurrentCell/BeginEdit・DateTimePicker 型。

## 5. CodeComboRendo と ComboList

### 5.1 構成
- 1 組 = テキスト欄(コード、MaxLength 10、IME オフ)+ コンボ(DropDownList)+ 項目名(エラー文言用)(CodeComboRendo.cs:30-40)。同期中フラグ `_isRendoChu` でイベントの連鎖を止める。

### 5.2 一覧(ComboList、使用は FrmYotei・FrmJisseki のみ)
- 契約: `M_KEIYAKU`、値 `KEIYAKU_CD`、表示 `KEIYAKU_CD + '　' + IFNULL(GENBA_MEI,'')`、`KEIYAKU_CD` 昇順(ComboList.cs:13-17)。
- 配合: `M_HAIGO`、値 `HAIGO_NO`、表示 `HAIGO_NO + '　' + IFNULL(YOBIKATA,'')`、`HAIGO_NO` 昇順(:22-26。ほかに `YOBIKATA`・`YOSEKI_WARIMASHI` 列も返す)。
- 区切りは全角スペース(U+3000)1 個。名称 NULL ならコードの後ろに全角スペースだけが残る。結合直後は未選択。

### 5.3 API
`Code`(選択中コード、未選択は "")、`IsMitoroku`(Trim 後が空でなく未選択)、`Kakutei()`、`SetCode(code)`(= テキスト設定 + Kakutei)、`Clear()`、`GetError()`、`Check(owner)`(エラーなら `ShowNyuryokuError` でテキスト欄へフォーカス・全選択)。

### 5.4 挙動
- **検索**: 空なら未選択。コード完全一致(大小区別)の最初の項目、なければ大文字小文字無視(OrdinalIgnoreCase)の最初の項目(:155-175)。
- **Kakutei**: テキストを Trim → 検索 → コンボを該当位置へ → 一致ありならテキストをマスタ表記に直す(`k001`→`K001`)、一致なしならテキストは Trim 後の入力のまま・コンボ未選択(:94-108)。
- テキスト Leave → Kakutei。Enter → Kakutei + `SuppressKeyPress=true`(フォーカスは動かさない)(:52-66)。コンボ選択 → テキストを `Code` に書き換え(同期中は再入しない。未選択なら空)(:68-84)。
- 不一致コードはその場ではエラーにせず、登録時の `Check` でエラー。
- **GetError**(:129-141): 先に Kakutei → テキストが "" なら `{komoku}を入力するか、一覧から選んでください。` → `IsMitoroku` なら `未登録の{komoku}です（{テキスト}）。`(括弧は全角)→ それ以外は null。マスタ存在のみの検査で、文字種・桁の検査はない(桁は MaxLength=10 の入力制限のみ)。
- 登録データには常に `Code` を使う(テキスト欄の文字列は使わない)。

### 5.5 使用箇所
- FrmYotei: 契約(`契約コード（*）`)と配合(`配合番号（*）`)の 2 組。入力可。新規時はテキスト編集可・コンボ有効、登録済み行を選択中は読み取り専用・コンボ無効(`SetKeyNyuryoku`、FrmYotei.cs:317-323)。登録前に `Check`、`Code` を重複チェックと保存に使用(:332-333,349,382-383)。
- FrmJisseki: 契約・配合の 2 組。**常に表示専用**(テキスト ReadOnly・TabStop なし・コンボ無効、FrmJisseki.cs:66-73)。予定選択・行選択で `SetCode`、新規で `Clear`。`Check`/`Code` は使わない。
- Master・Report 配下では使わない。

### 5.6 Web での要約
「コード入力 + `コード　名称` の一覧」を 1 フィールドにし、状態は確定コード(または空)。確定の契機は Leave・Enter・登録前検証。一致規則は完全一致優先→大小無視。一致時は欄をマスタ表記に直し、不一致時は入力を残して一覧は未選択。一覧選択で欄をコードに書き換え。登録時は 5.4 の 2 種のエラー文言でコード欄へフォーカス・全選択。

## 6. 未確定
1. 複数台での同時利用・DB 共有の運用(FrmJisseki.cs:339 のコメントは他 PC が伝票を足す想定)。
2. メニュー項目の権限管理は不要か(コード上は全項目が常に有効)。
3. Web での「終了」の扱い(原仕様は Close でアプリ終了)。
4. フォント: MS UI Gothic 代替と 14pt 維持の要否。メニューの拡大後ピクセルは AutoScale 実測のため断定不可。
5. DateTimePicker の Min/Max は各画面の設定(未読)。
6. BindCombo 時の `SelectedIndexChanged` 発火有無・DropDownList の矢印キー移動時の発火は WinForms 実行時の挙動。
7. Enter での次欄移動の共通処理の有無(FrmYotei に AcceptButton/KeyPreview は見つからず)。
8. 全角・半角の自動正規化なし(全角数字は不可)。
9. 並び順の照合規則(COLLATE 指定なし、SQLite 既定のバイナリ順と見える)。
10. ログ・監査の記録なし(ダイアログ表示のみ)。
