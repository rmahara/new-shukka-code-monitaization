# TRANSFORMATION_NOTES — Report/TanniryoPrint(単位量計量印字記録: 条件画面・検査・印字データ・レイアウト・PDF・プレビュー)

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/tanniryo-print.md`。計算本体は移行済みの `Report/{TanniryoCalc,TanniryoInji,TanniryoModel,TanniryoYomikomi}` を使う。
レイアウトの期待値は `tools/layout_reference.py`(C# を読んで Python で書き直したもの。.NET の実行ではない)が作った `fixtures/layoutGolden.json`。

## 対応表

| legacy | target |
|---|---|
| `TanniryoJokenCheck.cs`(TryParseKijun / TryParseGosaKeta / CheckShukkaBi / CheckShukkaNo)と `FrmTanniryoJoken.CheckNyuryoku`(cs:140-168) | `src/main/check.ts`(`validateJoken` ほか) |
| `FrmTanniryoJoken.cs`(ShokiHyoji / HozonSettei / btnPreview_Click の前半)・Designer の文言と MaxLength | `joken.ts`(サービス)、`constants.ts`(画面が読む定数) |
| `FrmTanniryoPreview.cs`(Load / GetKeikokuMessage / ページ表示 / 印刷の文言)・Designer | `preview.ts`、`constants.ts` |
| `TanniryoPrint.cs` の constructor・`GetInjiGyo`・ページ送り(cs:264-298, 334-342) | `pages.ts`(`makeTanniryoPages` / `getInjiGyo` / `buildPages`) |
| `TanniryoLayout.cs`(`Keisan` / `MakeGyoIchi` / `MakeShiki` / `YokoBairitsu` / `SuiteiHaba`) | `geometry.ts`(`keisanA4`。ページ数の計算と描画で共有) |
| `TanniryoPrint.cs`(DrawPage / DrawTitle / DrawHeader / DrawRetsuMidashi / DrawShiki)・`ChohyoHojo.DrawMoji` | `layout.ts`(`makeTanniryoLayout`)、`drawMoji.ts` |
| `TanniryoPrint.Hyo.cs`(DrawHyo / DrawAtai / DrawFugokakuWaku / DrawKeisen) | `layoutHyo.ts` |
| `PrintDocument` への描画・プレビュー(PrintPreviewControl)・印刷(PrintDialog) | `pdf.ts`(pdfkit)、`measure.ts`、`fontPath.ts`。プレビューと印刷はブラウザ(下記) |
| 画面(Designer.cs) | `app/tanniryo/TanniryoJokenScreen.tsx`(条件画面とプレビューを同じページ内で切り替え) |
| API | `app/api/tanniryo/{route,kakunin/route,pdf/route}.ts` → `src/server/handlers/tanniryo.ts` |

## 差異と固定した挙動
- **PDF の出力はレガシーにない**(`PrintDocument.DocumentName = "単位量計量印字記録"` が唯一の関連値。仕様 2.8)。`renderTanniryoPdf` は新規の経路。ファイル名は Content-Disposition(inline)に `単位量計量印字記録.pdf` を付けただけで、規則としては決めていない。
- **Microsoft Print to PDF・PrintDocument の印刷設定(プリンター選択・用紙の選択 `SetYoshi`・原点補正 `HoseiGenten`・PrintDialog)は移植していない**。PDF は A4 縦(595.28 x 841.89 pt)固定。印刷はブラウザ(iframe の `contentWindow.print()`)に任せる。
- **プレビューの拡大率(`BAIRITSU_LIST`)・ページ送り(`getPageHyoji` / `maeStartPage` / `tsugiStartPage`)は、サービスとしては移植・テスト済みだが、画面では使っていない**。ズームとページ送りはブラウザの PDF ビューアが行う。画面には「全 n ページ」だけ出す。
- **DateTimePicker は `<input type="date">` で代替**(`min` 1753-01-01 / `max` 9998-12-31 は .NET の既定範囲の理解)。空にできない部品なので、空にする操作は無視して前の値を保つ。サーバーは日付の形・実在・範囲を必ず検査し、外れていれば 400。
- 「プレビュー」の流れ: 画面 → `POST /api/tanniryo/kakunin`(検査 → 設定の保存 → 伝票の検索 → 帳票の計算まで。開いてよいかを返す)→ 画面が `GET /api/tanniryo/pdf?条件`(同じ検査を**サーバーでもう一度**行い、PDF を返す)→ iframe に表示。確認を通らずに PDF を取りに来ても、検査は必ず行う(Phase 3/4 の批評 H1)。設定の保存は 2 回走るが同じ値の UPSERT。
- 帳票の作成に失敗(`preparePreview` が `ok:false`)したら、レガシーは Load でメッセージを出してウィンドウを閉じる。ここではメッセージ(Error)を出してプレビューを開かない(同じ結果)。警告(未使用ビン)はプレビューを開いたあとに 1 回出す。
- 条件エラーのダイアログ: Warning、`field` の欄にフォーカス(全選択はしない)。DB の失敗(`field: "none"`)は Error。0 件は Information。**AcceptButton なし**(Enter でプレビューを始めない)、Esc = 閉じる(メッセージが出ている間は無視)、IME の指定なし(レガシーどおり)。
- 保存する基準の文字: レガシーは `decimal.ToString`(`1.50` はそのまま)。移植済みの `Settei` は `Dec.toFixed()`(`1.5`。差異 D2)。値は同じ。画面の表示は書式 `0.############`(小数 12 桁まで丸め、末尾の 0 なし)。
- 不合格の枠の高さ: レガシーは `Font.GetHeight(g)`。ここでは **MS ゴシックの行の高さ = 1 em**(`fontSize / 72 * 100`)と見なした(pdfkit の `currentLineHeight` も MS ゴシックで 1 em だったことは確認)。テストは x・幅・線の太さ・セルの縦中央しか固定していない。
- 太字: MS ゴシックに太字の書体がないので、不合格だけ文字の輪郭線(0.25pt)を重ねて太く見せる(GDI+ は合成太字)。
- 点線: GDI+ の `DashPattern [2, 2]` は線の太さの倍数。pdfkit の `dash` に太さ x 2 を渡した。線の太さ 0.4〜1.2(1/100 インチ)は 0.29〜0.86pt になる。
- 数値は double(レガシーは float)。テストの許容は 1e-3。
- 文字の幅の見積り(`suiteiHaba`: 半角 0.5 / それ以外 1)は、ページ数と行の縮小の計算にだけ使い、実際の文字の縮小(`drawMoji`)は measure(pdfkit の `widthOfString` の実寸)で行う。レガシーの二重構造のまま。
- フォントの探し方: `options.fontPath` → 環境変数 `SHUKKA_FONT_PATH` → `C:\Windows\Fonts\` の `msgothic.ttc`(`MS-Gothic`)→ `msmincho.ttc`(`MS-Mincho`)→ `meiryo.ttc`(`Meiryo`)。明示したパスが無ければ代わりのフォントには切り替えずエラー。ページ 0 件もエラー。Windows 以外では `SHUKKA_FONT_PATH` が必要。

## 未確認
- **PDF の見た目**: サンプル(2026-12-01 の 001-01)の 1 ページ目を画像にして目で見た(表・罫線・計算式・合否判定・点線は崩れていない)が、紙に出したもの・他の伝票・2 ページ目以降・不合格の枠は未確認。レガシーの印刷結果との見比べもしていない。
- **フォント実寸での縮小の挙動**: テストは「半角 = 0.5 em、全角 = 1 em」の偽の measure。本番の measure(pdfkit の実寸)で縮小がどうなるか(特に列見出し・長い施工者名・バッチが多いときの `時刻`)は未確認。`minSize` に達してもはみ出す文字は、レガシーと同じく切らない(仕様の未確定 5)。
- **.NET の文書上の仕様を前提にした点(実行では未確認)**: `decimal.TryParse` の `AllowDecimalPoint` が `.5`・`1.` を受けること、`AllowLeadingWhite` / `AllowTrailingWhite` の空白は U+0009〜U+000D と U+0020 だけ(U+3000 は入らない)こと、`DateTimePicker` の既定の MinDate 1753-01-01 / MaxDate 9998-12-31。`DateTime.TryParseExact("yyyy-MM-dd")` が年 1 以上の実在日だけを受けること。
- 画面(`TanniryoJokenScreen.tsx`)の見た目と操作(フォーカス移動・ダイアログ・iframe の PDF 表示・印刷)。iframe は `fetch` した PDF を `blob:` の URL で表示する(エラーをダイアログに出すため)。ブラウザごとの PDF 表示と `contentWindow.print()` の動作は未確認。メッセージの見出しはプレビュー中も条件画面のタイトル(レガシーはプレビュー画面のタイトル)。
- 仕様の未確定 1〜12(`analysis/legacy-shukka/specs/tanniryo-print.md` 末尾)は、そのまま未確定:
  1. PDF 保存・ファイル名の規則(上記のとおり新規)
  2. 「13 ビン固定」との差(印字する列は使用中の材料のみ。幅は 72 以下に等分)
  3. 画面の実表示サイズ・初期フォーカス
  4. ページ数の計算(A4 固定)と実際の用紙のずれ(PDF は A4 固定なので発生しない)
  5. `minSize` を超えてはみ出す文字
  6. BUSINESS_RULES との差(RULE-186・031・030。ソースを優先)
  7. 数え上げ例は計算を実行していない
  8. 設定保存の途中失敗(7 回の個別書き込み。トランザクションなし。0 件でも保存する)
  9. 出荷No の正規表現(`-00`・`-150` も通る。正規表現を正とした)
  10. バッチが約 9〜10 件を超える伝票のヘッダー `時刻` の縮小
  11. 一覧取得と計算の間に伝票が消えたときの例外(`帳票の作成に失敗しました。`)
  12. `Shown` と `Close()` の関係(Web では警告は計算が全部成功したときだけ出る)

## 承認済みテストについて(変更していない。2 件を報告)
1. `layoutHand.test.ts` の「RULE-186 headings … 24 heading texts」が通らない(35 件)。テストの条件 `x ≈ 43 && y ≥ 171 && align === "left"` が、計算式の左の列の 11 文(x = 43、y ≥ 719.5、左寄せ。同じファイルの別のテストが位置を固定している)も拾うため。実装の描画は `layoutGolden.test.ts`(約 11 000 op)と他のテストに合っている。見出しだけを数えるには `y < 705` を足す。
2. `printPages.test.ts:33` に型エラー(TS2322: `flatMap` の戻り値の型推論)。`tsc --noEmit` と `next build` が、この 1 件で失敗する。`flatMap<readonly [string, string, string, number | null]>(...)` と型引数を付けると tsc もビルドも通ることを、一時的に直して確認し、元に戻した。

## 検証
- `npx vitest run modernized/legacy-shukka/Report/TanniryoPrint`: 317 件中 316 件 pass(落ちるのは上記 1 の 1 件)。`src/server/handlers/tanniryo.test.ts`: 12 件 pass。
- `npx tsc --noEmit`: 上記 2 のテストの型エラー 1 件のみ(実装側にエラーなし)。`npm run build`: 上記 2 を一時的に直したときは成功(`/tanniryo`、`/api/tanniryo`、`/api/tanniryo/kakunin`、`/api/tanniryo/pdf` を含む)。
- PDF の生成: サンプル 2026-12-01・001-01 で `makeTanniryoPages` → `renderTanniryoPdf` を実行。先頭が `%PDF-1.3`、ページ数 2(約 43 KB)。1 ページ目を画像にして確認。生成物は削除済み。
- **Canary(実装担当が実施。1 つずつ壊して赤を確認し、すべて復元して再確認)**。落ちた件数は、上記 1 の既存の 1 件を除いた増分:
  1. 出荷No の検査で、前後の比較を形の検査より先にする: +1 failed(validateJoken)
  2. 基準印字オフでも 39 行にする(`getInjiGyo` の絞り込みを常に true): +19(printPages・previewScreen ほか)
  3. 〔A〕〔B〕の桁を `KEIRYO_KETA + 1` から `KEIRYO_KETA` に(`TanniryoInji/injiGyo.ts`): +30(サンプルの全伝票の比較)
  4. 文字の縮小を縦横の小さい方から縦のみに(`Math.min(tate, yoko)` → `tate`): +3(cols13_yoko_shrink ほか)
  5. 列の位置 x を 1 ずらす(`retsuX` に +1): +28(golden・hand)
- **実サーバーでの PDF 取得: 未実施(メインが後で実施)**。
- **画面: 未確認**(ブラウザで開いていない)。

## 承認済みテストの修正(1 回)
実装時に 1 件の失敗と型エラー 1 件が出て、テスト側の誤りと判断。ユーザー承認のうえ修正(期待する挙動は不変): (c) `layoutHand.test.ts` の「24 heading texts」が計算式ブロックの左列 11 文も拾っていた → 拾う条件に `y < 705` を追加。(d) `printPages.test.ts` の `flatMap` の型推論エラー → 型引数を付けた。

## Phase 5 批評(architecture-critic)の結果
| # | 指摘 | 扱い |
|---|---|---|
| H1 | PDF 用の GET が M_SETTEI を書き換える・7 回の書き込みにトランザクションなし | **修正済み**: `hozonSettei` を 1 つの IMMEDIATE トランザクションに。`prepareTanniryoPreview(db, input, hozon)` を追加し、`pagesTanniryo`(GET)は保存しない(保存は確認の POST だけ)。ハンドラーテスト追加、カナリア(GET で保存に戻す → 1 件赤)確認済み |
| H2 | 日付範囲・件数に上限なし(巨大 PDF・同期計算) | **修正済み**: 伝票 500 件超は確認が `ok:false`、PDF が 422(`MAX_DENPYO`。レガシーにない制限)。ハンドラーテスト追加。同時実行の絞り込み(セマフォ/Worker)は未対応 |
| H3 | フォントが Windows 決め打ち・MS フォントの埋め込みライセンス未確認 | **修正済み(ユーザー指示)**: 同梱の OFL フォント BIZ UD ゴシック(`fonts/`)を既定にし、`Common/PdfFont` で解決。実サーバーで PDF を作って確認 |
| M1〜M8, L1〜L6 | フォント解決・座標変換・DrawOp 型の共通化、PDF の見た目検証の補強、blob URL の解放(M5)、Content-Disposition の `'()*` と nosniff(M6)、確認と PDF で同じ計算を 2 回(M の記録)ほか | 記録のみ |
