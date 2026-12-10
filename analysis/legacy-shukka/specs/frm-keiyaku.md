# 契約マスタ（FrmKeiyaku）仕様書

- 対象: `LegacyShukka/Master/FrmKeiyaku.cs`（348行）、`FrmKeiyaku.Designer.cs`（337行）
- 参照した共通部品: `Common/GamenUtil.cs`（GU）、`NyuryokuCheck.cs`（NC）、`DbAccess.cs`（DA）、`DbHojo.cs`、`DbInit.cs`（DI）、`GamenFont.cs`
- 略記: KC = `Master/FrmKeiyaku.cs`、KD = `Master/FrmKeiyaku.Designer.cs`
- 作成: legacy-analyst（読み取り専用）の報告を、メインセッションがこのファイルへ保存した。事実のみ。API 案は含めない。

## 1. 画面の目的と項目一覧

### 1.1 目的
- クラスのコメントは「契約マスタ（現場情報）」（KC:6-8）。ウィンドウタイトルは `契約マスタ（現場情報）`（KD:303）。
- 契約コードを主キーとして、施工者名・現場名・現場住所・電話・備考を持つ M_KEIYAKU を、1画面で一覧・新規・更新・削除する（KC:278-346）。
- 2状態: 新規入力 `_isShinki = true` / 一覧の契約を表示している状態（更新）`_isShinki = false`（KC:19-20）。

### 1.2 入力項目
`Enabled` を設定している項目はない。`Text`（既定値）の設定もないため、初期値は空。

| 項目 | コントロール名 | ラベル文字列 | MaxLength | IME | 位置(x,y)/幅 | TabIndex | 読み取り専用 |
|---|---|---|---|---|---|---|---|
| 契約コード | `txtKeiyakuCd` | `契約コード（*）` | 10 | Disable | (120,15)/100 | 1 | 新規は編集可。選択中・登録後は ReadOnly（KC:184,204,110） |
| 施工者名 | `txtSekoshaMei` | `施工者名（*）` | 50 | Hiragana | (120,42)/320 | 3 | なし |
| 現場名 | `txtGenbaMei` | `現場名（*）` | 50 | Hiragana | (120,69)/320 | 5 | なし |
| 現場住所 | `txtGenbaJusho` | `現場住所` | 100 | Hiragana | (120,96)/480 | 7 | なし |
| 電話 | `txtTel` | `電話` | 20 | Disable | (120,123)/150 | 9 | なし |
| 備考 | `txtBiko` | `備考` | 200 | Hiragana | (120,150)/480 | 11 | なし |

- `（*）` は必須印（契約コード・施工者名・現場名）。検査上の必須と一致（KC:217-220）。
- ラベルは TabIndex 偶数、x=20、y=18,45,72,99,126,153。全 TextBox は単行。

### 1.3 ボタン

| 文字列 | 名前 | 位置 | TabIndex | 動作 |
|---|---|---|---|---|
| `新規` | `btnShinki` | (438,185) 80x28 | 12 | 3.1（KC:83-88） |
| `登録` | `btnToroku` | (528,185) | 13 | 3.2（KC:90-118） |
| `削除` | `btnSakujo` | (618,185) | 14 | 3.3（KC:120-149） |
| `閉じる` | `btnTojiru` | (708,185) | 15 | `Close()` のみ（KC:151-154）。未保存確認なし |

- `AcceptButton` / `CancelButton` の設定なし。Anchor は Top|Right。

### 1.4 一覧 `dgvIchiran`（DataGridView、KD:211-226）
- 位置 (12,225)、大きさ 776x363、Anchor 上下左右、TabIndex 16。
- 追加・削除・行リサイズ不可、ReadOnly、行ヘッダー非表示、単一選択、`FullRowSelect`、`AutoGenerateColumns = false`（KC:40）。

| 順 | 列名 | 見出し | DataPropertyName | 幅 |
|---|---|---|---|---|
| 1 | `colKeiyakuCd` | `契約コード` | KEIYAKU_CD | 75 |
| 2 | `colSekoshaMei` | `施工者名` | SEKOSHA_MEI | 130 |
| 3 | `colGenbaMei` | `現場名` | GENBA_MEI | 120 |
| 4 | `colGenbaJusho` | `現場住所` | GENBA_JUSHO | 160 |
| 5 | `colTel` | `電話` | TEL | 90 |
| 6 | `colBiko` | `備考` | BIKO | Fill、最小 50 |

- 並び: SQL の `ORDER BY KEIYAKU_CD`（KC:281）。見出しクリックの並べ替え設定は無い（未確定 No.2）。

### 1.5 レイアウトの要点
- 上から: 入力フォーム（ラベル x=20、入力 x=120、27px 間隔）→ ボタン行（y=185、右寄せで 新規・登録・削除・閉じる）→ 一覧（残り全面）。
- 設計値 ClientSize 800x600、MinimumSize 640x400、`StartPosition=CenterParent`。設計フォント `MS UI Gothic` 9pt。実行時は `GamenFont.Tekiyo(this)` が 14pt に拡大（KC:39）。

## 2. 入力検査

### 2.1 共通
- メッセージは `MessageBox`（OK、Warning）。タイトルはフォームの `Text`（GU:20）。
- エラー時は対象欄へ Focus し、TextBox なら `SelectAll()`。`CanFocus` が false なら移動しない（GU:21-28）。
- 必須判定は `IsNullOrWhiteSpace`（NC:25-28）、桁数は `Trim().Length`（UTF-16 文字数、NC:31-34）。
- 登録時は検査後に各値を `Trim()` して保存（KC:264-269）。任意項目が空白のみなら保存値は空文字（NULL にしない、DA:58-69）。

### 2.2 検査の順序（登録ボタン）
`InputCheck()`（KC:217-222 の `&&` 連鎖）が通れば `CheckShinkiJufuku()`。最初の失敗で止まる。

| 順 | 項目 | 必須 | 桁 | 文字種 | 戻り先 |
|---|---|---|---|---|---|
| 1 | 契約コード | 必須 | 10 | 半角英数字とハイフン | `txtKeiyakuCd` |
| 2 | 施工者名 | 必須 | 50 | なし | `txtSekoshaMei` |
| 3 | 現場名 | 必須 | 50 | なし | `txtGenbaMei` |
| 4 | 現場住所 | 任意 | 100 | なし | `txtGenbaJusho` |
| 5 | 電話 | 任意 | 20 | 半角数字とハイフン | `txtTel` |
| 6 | 備考 | 任意 | 200 | なし | `txtBiko` |
| 7 | 新規時の重複 | - | - | 存在確認 | `txtKeiyakuCd` |

### 2.3 メッセージ原文
契約コード（`CheckCode`、GU:76-87）:
- 空: `契約コードを入力してください。`（GU:66）
- 11文字以上: `契約コードは 10 文字以内で入力してください。`（GU:70）
- 正規表現 `^[0-9A-Za-z\-]+$` 不一致（NC:22,74-77、`Trim()` 後）: `契約コードは半角英数字とハイフンで入力してください。`（GU:84）

`CheckMojiretsu`（GU:62-73）:

| 項目 | 必須時の空 | 桁超過 |
|---|---|---|
| 施工者名 | `施工者名を入力してください。` | `施工者名は 50 文字以内で入力してください。` |
| 現場名 | `現場名を入力してください。` | `現場名は 50 文字以内で入力してください。` |
| 現場住所（任意） | なし | `現場住所は 100 文字以内で入力してください。` |
| 備考（任意） | なし | `備考は 200 文字以内で入力してください。` |

電話（`CheckTel`、KC:243-255）:
- 桁超過: `電話は 20 文字以内で入力してください。`（GU:70）
- 空でなく `^[0-9\-]+$` 不一致（KC:250）: `電話は半角数字とハイフンで入力してください。`（KC:252）。空は正規表現を検査しない。

新規時の重複（`CheckShinkiJufuku`、KC:228-238）。2行（途中に改行）:
- `契約コード {コード} はすでに登録されています。` ＋ 改行 ＋ `その契約を直すときは、一覧から選んでください。`

### 2.4 補足
- 契約コードは更新状態（ReadOnly）でも毎回 `CheckCode` を通る（KC:94,217）。規則外コードを持つ既存契約は更新できない可能性（未確定 No.5）。
- DB 側に長さ制約はない。上限は UI のみ。

## 3. 操作と状態遷移

### 3.0 状態
| 状態 | `_isShinki` | `txtKeiyakuCd.ReadOnly` | 設定箇所 |
|---|---|---|---|
| 新規入力 | true | false | `ClearInput`（KC:181-191） |
| 更新 | false | true | `ShowSentakuGyo`（KC:202,204）、登録成功後（KC:109-110） |

### 3.1 一覧取得・新規・選択
| 操作 | 処理 |
|---|---|
| 画面 Load | `ShokiHyoji`: `ShowIchiran("")` → `ClearInput`（KC:163-167）。失敗時 `契約の一覧を読み込めませんでした。` ＋ 詳細（KC:55） |
| 画面 Shown | 選択解除、`txtKeiyakuCd` に Focus（KC:59-64） |
| 新規ボタン | `ClearInput` → 選択解除 → Focus（KC:85-87）。確認なし。入力途中は破棄 |
| 一覧セルクリック | `RowIndex >= 0` なら `ShowSentakuGyo`（KC:66-72） |
| 一覧の選択変更 | `dgvIchiran.Focused` のときだけ `ShowSentakuGyo`（KC:74-81）。再バインドによる選択では反映しない |

`ShowSentakuGyo`（KC:196-210）: 選択行が無い/`DataRowView` でないなら何もしない。`_isShinki=false`、契約コード `ReadOnly=true`、6項目を入力欄へ（NULL は空文字、DA:198-205）。

SQL-1（一覧、KC:280-281）:
`SELECT KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO FROM M_KEIYAKU ORDER BY KEIYAKU_CD`

### 3.2 登録ボタン（KC:90-118）
1. `InputCheck()` に失敗したら終了。
2. `CheckShinkiJufuku()` に失敗したら終了（`_isShinki` かつ `IsSonzai` のときのみ失敗、KC:231）。
3. 確認ダイアログ（Yes/No、Question、既定は「はい」）:
   - 新規: `契約コード {コード} を追加します。よろしいですか？`（KC:101）
   - 更新: `契約コード {コード} を更新します。よろしいですか？`（KC:102）
4. `SaveKeiyaku(data, _isShinki)`。
5. 成功後: `_isShinki=false`、`txtKeiyakuCd.ReadOnly=true`、`ShowIchiran(コード)`（再取得して該当行を選択）、情報ダイアログ `登録しました。`
6. 例外時: `登録できませんでした。` ＋ 空行 ＋ `詳細: {ex.Message}`（Error）（GU:54）。`_isShinki` は変わらない。

`SaveKeiyaku`（KC:296-319）は `RunInTransaction` 内（DA:167-181）。例外で Rollback して再スロー。
1. SQL-2: `SELECT COUNT(*) FROM M_KEIYAKU WHERE KEIYAKU_CD = @KEIYAKU_CD`
2. `isShinki && 存在` なら `InvalidOperationException("契約コード {コード} はすでに登録されています。")`（外側で `登録できませんでした。` ＋ `詳細: …` と表示）。
3. 存在すれば SQL-3、しなければ SQL-4。

SQL-3（KC:307-308）:
`UPDATE M_KEIYAKU SET SEKOSHA_MEI = @SEKOSHA_MEI, GENBA_MEI = @GENBA_MEI, GENBA_JUSHO = @GENBA_JUSHO, TEL = @TEL, BIKO = @BIKO WHERE KEIYAKU_CD = @KEIYAKU_CD`

SQL-4（KC:309-310）:
`INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO) VALUES (@KEIYAKU_CD, @SEKOSHA_MEI, @GENBA_MEI, @GENBA_JUSHO, @TEL, @BIKO)`

- パラメータはすべて `Trim()` 済み文字列（KC:312-317）。契約コードは UPDATE で変更しない。
- 更新状態でも保存時点で行が無ければ INSERT になる。影響行数は確認しない（KC:311）。

### 3.3 削除ボタン（KC:120-149）
1. `keiyakuCd = txtKeiyakuCd.Text.Trim()`。空、または未登録（`IsSonzai`、KC:285-289）なら Warning `削除する契約を一覧から選んでください。` ＋ `dgvIchiran` に Focus（KC:125-129）。
2. 削除ガード（4）。理由があれば Warning で表示して終了（フォーカス移動なし、KC:131-135）。
3. 確認 `契約コード {コード} を削除します。よろしいですか？`（既定は「いいえ」、GU:42-46）。
4. SQL-5 を実行。
5. `ShowIchiran("")`、`ClearInput()`、情報ダイアログ `削除しました。`
6. 例外時: `削除できませんでした。` ＋ 空行 ＋ `詳細: {ex.Message}`。

SQL-5（KC:345）: `DELETE FROM M_KEIYAKU WHERE KEIYAKU_CD = @KEIYAKU_CD`
- 単独実行（DA:126-130）。ガード検査と削除は別接続・別トランザクション。
- 削除の判定は入力欄のコードが DB に存在するかだけ。`_isShinki` は見ない。新規入力状態でも既存コードを打って削除を押せば、確認を経て削除される（KC:124-125）。

## 4. 削除ガード・整合チェック

### 4.1 削除ガード（`GetSakujoFukaRiyu`、KC:325-340）
順に検査し、最初に該当した理由だけを返す。

| 順 | SQL | 文言 |
|---|---|---|
| 1 | `SELECT COUNT(*) FROM T_JISSEKI WHERE KEIYAKU_CD = @KEIYAKU_CD`（KC:327） | `この契約は出荷実績（{N} 件）で使われているため、削除できません。`（KC:331） |
| 2 | `SELECT COUNT(*) FROM T_YOTEI WHERE KEIYAKU_CD = @KEIYAKU_CD`（KC:333） | `この契約は出荷予定（{N} 件）で使われているため、削除できません。`（KC:337） |

- `{N}` は桁区切りなし。KEIYAKU_CD を持つ他テーブルは無い（DI:87-123）。
- DB に外部キー制約なし。接続文字列も `ForeignKeys=false`（DA:33）。参照整合を守るのはこのガードだけ。

### 4.2 新規時の重複チェック
- 事前の `CheckShinkiJufuku`（KC:228-238）と、保存時のトランザクション内再確認（KC:300-305）の2か所。

### 4.3 その他
- 契約コードの大文字小文字は SQLite 既定の BINARY 照合で区別されるとみられる（DDL に COLLATE なし、DI:46）。実機未確認。
- 契約名の重複チェックはない。

## 5. 初期表示・一覧更新・選択反映

| タイミング | 内容 |
|---|---|
| Load | 一覧を全件取得し、入力欄を空にして新規状態（KC:47-57,163-167） |
| Shown | 選択解除、`txtKeiyakuCd` へ Focus（KC:59-64） |
| 登録成功後 | 一覧を再取得（SQL-1）し、登録コードの行を選択（`SelectIchiranRow`、GU:186-198） |
| 削除成功後 | 一覧を再取得（選択なし）、入力欄クリアで新規状態（KC:141-142） |
| 行クリック・キー移動 | 3.1 のとおり。選択行を入力欄へ反映し更新状態に |

- 一覧の更新は Load・登録成功・削除成功のみ。自動更新・再読込ボタンなし。
- 登録成功後は一覧にフォーカスがないため、入力欄は再読込されず Trim 前の文字列が残るとみられる（推測、未確定 No.3）。
- 同じ行を再クリックすると編集中の内容は DB の値で上書きされる（推測）。

## 6. テーブル定義

### 6.1 M_KEIYAKU（DI:45-52）
| 列 | 型 | NULL | キー |
|---|---|---|---|
| KEIYAKU_CD | TEXT | NOT NULL | PRIMARY KEY |
| SEKOSHA_MEI | TEXT | 可 | - |
| GENBA_MEI | TEXT | 可 | - |
| GENBA_JUSHO | TEXT | 可 | - |
| TEL | TEXT | 可 | - |
| BIKO | TEXT | 可 | - |

長さ制約・CHECK・COLLATE・インデックス指定なし。

### 6.2 関連（DI:87-123）
- T_YOTEI.KEIYAKU_CD（TEXT、NULL 可、PK は (SHUKKA_BI, SHUKKA_NO, EDABAN)）
- T_JISSEKI.KEIYAKU_CD（TEXT、NULL 可、PK は (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU)）
- どちらも外部キーなし。

### 6.3 DB 接続
SQLite `shukka.db`（既定は exe と同じフォルダ）。呼び出しごとに接続を開く。`Pooling=false`、`ForeignKeys=false`（DA:28-34）。値は常にパラメータ。

## 7. BUSINESS_RULES.md との照合
- RULE-044（:766-777）、RULE-084（:1286-1297）はソースと整合。
- 既定が「いいえ」（GU:44）、検査と削除が別トランザクション（KC:345）を確認。
- 新規入力状態でも既存コードなら削除できる点は両ルールに記載がない（3.3）。

## 未確定

| No. | 内容 | 理由 |
|---|---|---|
| 1 | メニューからの開き方（モーダルか、複数同時か） | `FrmMenu.cs` は未読（common-ui.md で扱う） |
| 2 | 一覧見出しクリックによる並べ替え | Designer に `SortMode` 指定なし。実機確認が必要 |
| 3 | 登録成功後に入力欄へ Trim 前の文字列が残るか | コードからの推測（KC:77,111） |
| 4 | 旧版移行（`DbInitIko*`）後の KEIYAKU_CD の定義 | 移植しない方針（Open Question 5）。対象外 |
| 5 | 規則外コードが既存の場合の更新可否 | 更新時も `CheckCode`（KC:217）を通るため不可と読める。サンプルデータの形式は未確認 |
| 6 | 契約コードの大文字小文字の区別 | BINARY 照合を前提とした推測 |
| 7 | M_KEIYAKU を書き換える他経路 | 画面以外は未調査 |
| 8 | 契約コードの業務上の形式 | 桁・文字種はコードで確定、採番規則はソースに無い |

SME への質問: (1) 新規入力状態で既存コードを打って削除を押すと削除できる。意図した動作か。(2) 契約コードは大文字小文字を区別するか。
