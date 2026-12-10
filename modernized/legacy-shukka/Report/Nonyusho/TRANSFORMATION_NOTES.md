# TRANSFORMATION_NOTES — Report/Nonyusho(納入書)

等価性はトレース基準(.NET は実行しない)。仕様: `analysis/legacy-shukka/specs/nonyusho.md`(要約。原文が優先)。テストの前提: `src/test/README.md`。
再利用: `Common/{DbAccess,Settei,Marume,ShukkaKey,GamenUtil}`、`Report/{TanniryoCalc(getBinRetsu,getRetsuMei),TanniryoInji(formatSuchi),TanniryoYomikomi(yomikomiBin,yomikomiHaigoTanni)}`。

## 対応表

| legacy | target |
|---|---|
| `NonyushoData.Sakusei` / `Yomikomi`(ND:132-169) | `src/main/data.ts` `getNonyushoData`(伝票なしは `NonyushoNotFoundError`、原文メッセージ) |
| `NonyushoData.Kumitate` の計算(KeisanRuikei / KeisanMizuCementHi / KeisanMizuKetsugozaiHi / 配合表の列 / FormatNonyuBi / 呼び方の語)(ND:196-334) | `calc.ts` |
| `NonyushoLayout.Keisan` と Add* 部品、定数(NL:25-110, 152-356) | `layout.ts` `makeNonyushoLayout`、`constants.ts`(紙は A5 横 827 x 583 固定) |
| `ChohyoHojo.DrawMoji`(縮小)(CH:14-32) | `hojo.ts` `makeTextOp` |
| `ChohyoHojo.Hakaru`(MeasureString) | `measure.ts` `createPdfMeasure`(pdfkit の `widthOfString` x 100/72) |
| `NonyushoPrint.DrawPage`(NP:305-327)、`PrintDocument` | `layout.ts` `toOps`(DrawOp の列)+ `pdf.ts` `renderNonyushoPdf`(pdfkit、A5 横 1 ページ) |
| `NonyushoPrint.GetPdfFileMei`(NP:71-75) | `preview.ts` `getPdfFileName` |
| `FrmNonyushoPreview.Load` の作成失敗(FP:56-70) | `preview.ts` `getNonyushoPreview`(例外にせずメッセージを返す) |
| `FrmNonyushoPreview`(画面) | `app/nonyusho/{page,NonyushoPreview}.tsx` |
| API | `app/api/nonyusho/route.ts` → `src/server/handlers/nonyusho.ts` |
| フォント("MS Gothic") | `font.ts`(`options.fontPath` → `SHUKKA_FONT_PATH` → msgothic.ttc → msmincho.ttc → meiryo.ttc。明示したパスがなければフォールバックせずエラー) |

## 差異と固定した挙動
- **未移植(ブラウザで代替)**: `NonyushoPrint.ShutsuryokuPdf` / `IsPdfPath`(Microsoft Print to PDF の確認・一時ファイル・待ち・置換。RULE-087/091/092/126/174/180)。PDF はサーバーが作って iframe に表示し、印刷はブラウザの印刷、保存は `<a download>`。
- 用紙は A5 横の固定(`SetYoshi` / `HoseiGenten` / プリンターの `HardMargin` は無い)。紙が A5 より大きいときの切り詰め(`Math.Min`)も不要。
- 単位: レイアウトは 1/100 インチ。`Measure` の戻り値も同じ単位(テストの偽物は文字の大きさ=幅としてそのまま比較)。本番の `createPdfMeasure` は pdfkit のポイントを 100/72 倍して返す。PDF 出力で座標と線幅を 0.72 倍(文字の大きさはポイントのまま)。線幅は GDI+ のペン幅(0.7 / 1.6 を 1/100 インチ)と同じく、約 0.5pt / 1.15pt になる。
- 縦中央の位置は pdfkit の行の高さ(`currentLineHeight`)から計算(GDI+ の LineAlignment.Center の近似)。横の寄せも自前で計算し、`lineBreak:false`(折り返しなし、レガシーの NoWrap)。
- 文字の幅は GDI+ の `MeasureString(GenericTypographic)` ではなく pdfkit の実寸。`MojiHabaMitsumori`(NL:222-235)はレガシーでも描画に使われないため移植していない。
- `NonyushoData.Sakusei` の `Yomikomi`(DB)と `Kumitate`(計算)は分けず、`getNonyushoData` 1 つ(`calc.ts` の関数は DB を使わない)。DB は読むだけ。
- `getNonyushoPreview` は全例外を `納入書の作成に失敗しました。\n` + 例外の文言で返す(FP:67)。API は「伝票なし」だけ 404(原文メッセージ)、キーの形が不正は 400、DB の例外・フォントなしは 500(`serverError`)。
- 画面: 拡大率の選択(`cmbBairitsu`)は付けない(ブラウザの PDF 表示で代替)。印刷・PDF出力は作成に成功するまで無効。作成失敗はエラーダイアログの後、出荷実績へ戻る(レガシーは閉じる)。ダイアログの見出しはフォームのタイトル。
- Web 層の伝票キー: `denpyo=<出荷日>_<出荷No-枝番-伝票No>`(JissekiScreen が `${shukkaBi}_${denpyoBangou(key)}` で作る形と同じ)。

## テストの問題(変更せず報告)
`src/test/` のうち 3 件が、実装に関係なく落ちる(テスト側の誤りと判断。実装の挙動は一時テストで確認済み)。
1. `nonyushoData.test.ts` 「snapshot of all 9 tables is identical before and after」と `nonyushoPreview.test.ts` 「the service only reads: the DB is identical afterwards」: `support.ts` の `snapshot()` が全テーブルに `ORDER BY 1, 2, 3, 4` を付けるが、`M_SETTEI` は 2 列のため SQLite が `4th ORDER BY term out of range` で落ちる(実装を呼ぶ前)。`ORDER BY 1` なら通り、`getNonyushoData` 前後でスナップショットは同一。
2. `nonyushoData.test.ts` 「RULE-178 納入年月日 SHUKKA_BI "2026-12-01" -> "2026年12月1日"」: `insSlip(db, dkey("2026-12-01", 1, 1, 1))` がサンプルの伝票(2026-12-01 001-01 No.1)と主キーが衝突して UNIQUE 制約違反(他の日付の行は通る)。`getNonyushoData` が `2026年12月1日` を返すことは例 1 のテストで確認できている。

## 未確認
- **PDF の見た目**: 1 枚(2026-12-02 003-01 No.2)を poppler で PNG にして目視した範囲(枠・日本語・数値・右寄せ・認印枠は期待どおり)。印刷した紙・Windows の他のフォント・縮小が起きるデータの見え方は未確認。pdftotext は日本語を取り出せない(CID フォントの ToUnicode の問題。見た目には影響しない)。
- **フォント実寸での縮小の挙動**: テストは偽の measure(全角=サイズ、半角=半分)。MS ゴシックの実寸は等幅なのでほぼ同じはずだが、実寸で縮小が起きたデータでの確認はしていない。`.ttc` は名前の候補(MS-Gothic 等)を順に試す(SHUKKA_FONT_PATH に別の .ttc を指定したとき読めるとは限らない)。
- **仕様の未確定 1〜13**(spec 9): 1 実際の PageBounds(A5 固定 827 x 583 で置き換え)/ 2 A5 がないプリンター(対象外)/ 3 既定プリンターなし(対象外)/ 4 5pt でも入らない文字(はみ出して描く。切る・省略はしない)/ 5 改行を含む値(`lineBreak:false` で 1 行)/ 6 HardMargin(対象外)/ 7 フォームの実行時の拡大(未対応)/ 8 保存ダイアログ等の未処理例外(対象外)/ 9 宛先の `" 殿"`(先頭スペース付きのまま、テストで固定)/ 10 累計の「同じ契約・同じ配合」(実装どおり同じ予定の全伝票)/ 11 備考の `標準配合` 固定(そのまま)/ 12 計の列(7・11)は出さない / 13 `yyyy年M月d日`(手計算の期待値どおり)。
- **画面(`app/nonyusho`)**: 型検査のみ。ブラウザでの表示・印刷(iframe の `print()`)・ダウンロード名・エラー時の戻りは未確認。
- 実サーバー(`next start`)での PDF 取得: **未実施(メインが後で実施)**。`pdfkit` のバンドル(`serverExternalPackages`)も実サーバーで未確認。`npm run build` は本モジュールのコンパイルまで通ったが、`Report/TanniryoPrint/src/test/printPages.test.ts`(別作業の途中)の型エラーで型検査が止まる(本モジュールの型エラーは 0)。

## カナリア(実装担当が実施。1 つずつ壊して赤を確認、すべて復元して再確認)
ベースライン(承認済みテスト + ハンドラー 8 件): 254 件中 251 pass / 3 fail(上の「テストの問題」)。

| # | 壊し方 | 結果 |
|---|---|---|
| 1a | 累計に自分の製造量を入れない | 52 件 fail |
| 1b | 累計に自分の製造量を二重に入れる | 52 件 fail |
| 2 | 水セメント比の四捨五入を切り捨てに | 34 件 fail |
| 3 | 配合表の列の詰めを止める(量のないビンも列を取る) | 5 件 fail |
| 4 | 縮小の下限 5pt を 4pt に | 6 件 fail |
| 5 | レイアウトのセル 1 つ(運搬車番号の値)の x を 1 ずらす | 8 件 fail |

復元後は 251 pass / 3 fail(ベースラインと同じ)。

## 検証
- `npx vitest run modernized/legacy-shukka/Report/Nonyusho src/server/handlers/nonyusho`: 254 件(承認済みテスト 246 + ハンドラー 8)中 251 pass、3 件は上記のテストの誤り。サンプル 36 伝票の等価性ケースは `equivalence cases executed: 36`。
- 型検査: 本モジュール・Web 層の型エラー 0。

## 承認済みテストの修正(1 回)
実装時に 3 件が落ち、テスト側の誤りと判断。ユーザー承認のうえ修正(期待する挙動は不変): (a) `support.ts` の `snapshot()` が 2 列しかない M_SETTEI に `ORDER BY 1,2,3,4` を付けていた → 列数に合わせた(2 件)。(b) 「納入年月日」のテストがサンプル伝票と主キーが衝突 → 出荷 No 9 の別キーにした(1 件)。

## Phase 5 批評(architecture-critic)の結果
| # | 指摘 | 扱い |
|---|---|---|
| H1 | GET で設定を書き換える | 納入書の GET は読み取りのみで該当なし。単位量一覧側で修正(下記ノート参照) |
| H2 | 件数・範囲に上限なし | 納入書は 1 伝票だけなので該当なし(確認・iframe・ダウンロードで PDF を最大 3 回作り直す点は L4 として記録) |
| H3 | フォントが Windows 決め打ち・MS フォントの埋め込みライセンス未確認 | **修正済み(ユーザー指示)**: OFL の等幅フォント「BIZ UD ゴシック」を `fonts/` に同梱して既定にし、PDF にサブセット埋め込み。探し方は共通モジュール `Common/PdfFont`(fontPath → `SHUKKA_FONT_PATH` → 同梱)。MS フォントは既定では使わない(利用者が指定すれば使える)。実サーバーで PDF を作り、`pdffonts` で埋め込み(emb=yes)と PNG の見た目を確認 |
| M1〜M8, L1〜L6 | フォント解決の共通化、座標変換・DrawOp 型の共通化、PDF の見た目検証の補強(pdfjs で文字位置を検証・字形欠落の検査)、blob URL の解放、Content-Disposition の `'()*` と nosniff、`denpyo` の長さ上限、`<a><button>` の入れ子 ほか | 記録のみ(今回は未対応) |
