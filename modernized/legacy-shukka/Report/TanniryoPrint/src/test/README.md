# Report/TanniryoPrint characterization tests

Legacy (read only): `Report/FrmTanniryoJoken.cs` (J) + `.Designer.cs` (JD), `TanniryoJokenCheck.cs` (C), `FrmTanniryoPreview.cs` (P) + `.Designer.cs` (PD),
`TanniryoPrint.cs` (T), `TanniryoPrint.Hyo.cs` (H), `TanniryoLayout.cs` (L), and `ChohyoHojo.cs` (DrawMoji, read because it is called).
The calculation (`TanniryoCalc*` / `TanniryoModel`) is already ported and NOT re-tested here; the tests only check it is called correctly.
Spec used as a summary only (the source wins): `analysis/legacy-shukka/specs/tanniryo-print.md`. Where the two differ the tests follow the source
(see "Differences from the spec").

**No .NET / dotnet was run** (user decision). Every expected value is a literal from the source, counted by hand, or produced by the independent
Python reference `tools/layout_reference.py` (the C# re-implemented in Python; it reads every layout constant out of the C# files and checks
every Japanese literal against the C# source before it writes anything). Nothing is skipped or `todo`.

Tests import the not-yet-written implementation from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Report/TanniryoPrint`
Regenerate the golden: `python -I modernized/legacy-shukka/Report/TanniryoPrint/tools/layout_reference.py` (only Python is run; it also self-checks
against the spec chapter 4 numbers: 39 rows, 22 blocks, bottom 697.5, formula box (40, 705.5, 747, 135), 501 / 347 / 1 text / line / rect ops).

Equivalence counters printed by the suite: `equivalence cases executed (print data): 30 出荷No runs over 36 slips` and
`equivalence cases executed (layout ops): N ops over 21 pages` (N > 10000 is asserted; zero would mean nothing was proven).
A missing fixture (`fixtures/layoutGolden.json`, or the Calc / Inji fixtures of the sibling modules) FAILS, it never skips.

| File | Pins |
|---|---|
| `validateJoken.test.ts` | the 4 stages in order, every message (character for character, `～` is U+FF5E), field to focus, boundaries of date / No form / No order / criteria / digits, the 4 `TanniryoJokenCheck` functions (RULE-088) |
| `jokenScreen.test.ts` | initial display: date range from T_JISSEKI (RULE-175), clamp (RULE-168), criteria format `0.############`, the two independent failure messages; `hozonSettei`; the Preview button flow: nothing saved on invalid input, settings saved before the search, 0 slips message, DB failure message (RULE-148, 149) |
| `previewScreen.test.ts` | zoom list, page indicator and buttons (RULE-176), warning text (RULE-095), `preparePreview` (Load), print error text (RULE-177), and the 9 distinct SQL texts of the whole flow (whitespace collapsed) |
| `printPages.test.ts` | `makeTanniryoPages` / `getInjiGyo`: spec example (2 slips, 9 columns x 39 rows, 38 without the criteria row, kinds / headings / units / batch numbers, columns, aggregate ranges), all 15 sample 出荷No x criteria on/off against the Calc / Inji golden fixtures and `rows = 9 + 15 x batches (- 1)`, 6 batches -> 99 rows -> 2 pages (RULE-155, 156, 157, 159) |
| `layoutHand.test.ts` | `makeTanniryoLayout` against hand-derived spec numbers: constants, drawing order, title / header 12 items / column heads / rows / cells / aggregate merge / 不合格 frame / 3 line weights / formula box (22 sentences), fake-measure shrink, vertical + horizontal scale, page split rules (RULE-030, 031, 032, 039, 155-158, 186, 187) |
| `layoutGolden.test.ts` | every op of 17 scenarios (21 pages, ~11 000 ops) against `fixtures/layoutGolden.json` |
| `renderPdf.test.ts` | `renderTanniryoPdf`: `%PDF`, page count, A4, font lookup order, clear font error. The look is not tested |
| `support.ts` | in-memory DB helpers, fake measure, op helpers, golden / sample fixture loaders, SQL recorder |

Rule ids: RULE-088 validation order, 148 settings saved on preview, 149 preview only when slips match, 175 / 168 default dates and clamp, 176 / 177
paging and print, 095 warning for bins not printed, 155 columns, 156 blocks, 157 pagination, 158 formula page, 159 criteria row on request,
186 headings and lines, 187 不合格 frame, 030 / 031 / 032 / 039 widths, shrink, header, text width. `RULE-なし(…)` = no card describes it.
RULE_REVIEWS.json has no verdict on any of these (only RULE-001, 003, 007-012, 043 are reviewed, all `confirmed`).

## API assumed by the tests (to be created in `../main`; sibling style: FrmHaigo / FrmYotei)

Strings are the screen text as typed (NOT trimmed). `Db` from `@domain/Common/DbAccess`; `Dec` from `@domain/Common/Marume`.

```ts
// ---- condition screen (service) ----
interface JokenInput { shukkaBiFrom: string; shukkaBiTo: string;      // "yyyy-MM-dd" (the screen has date pickers: no format error exists)
                       shukkaNoFrom: string; shukkaNoTo: string; kijun: readonly string[] /* 6 texts, index 0 = 材料区分 1 */;
                       gosaKeta: string; isKijunInji: boolean }
type JokenField = "shukkaBiFrom" | "shukkaNoFrom" | "kijun1" | ... | "kijun6" | "gosaKeta" | "none"
interface JokenError { field: JokenField; message: string }
type JokenCheckResult = { ok: false; error: JokenError } | { ok: true; kijun: readonly Dec[]; gosaKeta: number }
validateJoken(input): JokenCheckResult          // 4 stages, first error wins; never touches the DB
tryParseKijun(text: string | null): Dec | null; tryParseGosaKeta(text): number | null
checkShukkaBi(from, to): string | null; checkShukkaNo(from: string | null, to: string | null): string | null
GOSA_KETA_MIN = 0; GOSA_KETA_MAX = 2; JOKEN_KIJUN_MEI = ["セメント","混和材","水","細骨材","粗骨材","混和剤"];
JOKEN_MAX_LENGTH = { shukkaNo: 9, kijun: 6, gosaKeta: 1 }; JOKEN_TITLE = "単位量計量印字記録 出力条件"
getShokiHyoji(db, today /* yyyy-MM-dd */): { shukkaBi: { from; to } | null; settei: { kijun: string[6]; gosaKeta: string } | null; errors: string[] }
hozonSettei(db, kijun: readonly Dec[], gosaKeta: number): void                      // 7 UPSERTs, no transaction
prepareTanniryoPreview(db, input: JokenInput):
   | { ok: false; error: JokenError }                                               // invalid input, or DB failure (field "none", "プレビューの準備に失敗しました。\n" + detail)
   | { ok: true; denpyoList: readonly DenpyoKey[]; isKijunInji: boolean; infoMessage: string | null }  // infoMessage = "条件に合う出荷実績がありません。" when the list is empty
// ---- preview screen (service) ----
BAIRITSU_LIST: readonly { mei: string; bairitsu: number }[]; PREVIEW_TITLE = "単位量計量印字記録 プレビュー"
getPageHyoji(startPage, pageSu): { label: string; canMae: boolean; canTsugi: boolean; canInsatsu: boolean }
maeStartPage(startPage): number; tsugiStartPage(startPage, pageSu): number
getKeikokuMessage(kekkaList: readonly TanniryoKekka[]): string | null
preparePreview(db, denpyoList: readonly DenpyoKey[], isKijunInji: boolean):
   | { ok: true; pages: readonly TanniryoPage[]; keikokuMessage: string | null } | { ok: false; message: string }   // "帳票の作成に失敗しました。\n" + detail
insatsuErrorMessage(error: Error): string       // "印刷できませんでした。\n" + detail
// ---- print data ----
interface TanniryoPage { pageNo: number /* 1-based over the whole print */; kekkaPage: number /* 0-based inside the slip */; kaishaMei: string;
                         header: TanniryoHeader; batchJikoku: readonly string[]; retsu: readonly TanniryoRetsuJoho[] /* printed columns only */;
                         gyo: readonly TanniryoInjiGyo[] /* printed rows (criteria row already removed when off) */; ketsugo: readonly TanniryoKetsugo[] }
makeTanniryoPages(db, joken: { shukkaBiFrom; shukkaBiTo; shukkaNoFrom; shukkaNoTo; isKijunInji }): TanniryoPage[]   // one entry per slip PAGE
getInjiGyo(kekka: TanniryoKekka, isKijunInji: boolean): readonly TanniryoInjiGyo[]
// ---- layout ----
type Measure = (text: string, fontName: string, fontSizePt: number) => number            // width in layout units (1/100 inch)
type DrawOp = { kind: "text"; x; y; w; h; text: string; fontName: "MS Gothic"; fontSize: number; align: "left"|"center"|"right"; bold?: boolean }
            | { kind: "line"; x; y; w; h /* end = (x + w, y + h): horizontal lines have h = 0, vertical lines w = 0 */; lineWidth: number; dash?: readonly [2, 2] /* multiples of the pen width */ }
            | { kind: "rect"; x; y; w; h; lineWidth: number }
makeTanniryoLayout(page: TanniryoPage, measure: Measure): DrawOp[]     // ops of THAT page (A4 portrait 827 x 1169, pure)
TANNIRYO_LAYOUT   // the 25 TanniryoLayout constants + HEADER_KOMOKU_HABA = 56 (see layoutHand.test.ts for the exact object)
TANNIRYO_PRINT    // FONT_MEI, TITLE, TSUZUKI, WAKU_HABA 1.2, SEN_HABA 0.6, TENSEN_HABA 0.4, TENSEN_DASH [2,2], FUGOKAKU, FUGOKAKU_WAKU_SUKIMA 1.5, FUGOKAKU_WAKU_HABA 1
renderTanniryoPdf(pages: readonly TanniryoPage[], options: { fontPath?: string }): Promise<Uint8Array>
   // font order: options.fontPath, else env SHUKKA_FONT_PATH, else Windows MS Gothic etc. A configured but missing path REJECTS (message names
   // SHUKKA_FONT_PATH / the path), it does not fall back silently. Needs `pdfkit` (+ `@types/pdfkit`), not installed yet.
```

Behaviour the layout must have that is easy to miss: the page count of a slip (`PageSu`) and the page split are computed from ALL rows of the slip with a
width ESTIMATE (`SuiteiHaba`: half-width = 0.5 em, else 1 em), independent of `measure`; `measure` is only used for the shrink of individual texts
(`size = max(minSize, size x rectWidth / textWidth)`). `makeTanniryoPages` needs that page count, so share the geometry code between the two.

## Differences from the spec (source wins)
- Spec 3.10 says the `q 容量変更` row (GyakuYoryoHenko) has no sub-heading; the source (`TanniryoCalc.Inji.cs:204`) passes `isNeri = true` like `j`, so it also shows
  `(2.00m3)` / `(1.75m3)` (the already ported Inji golden agrees). Tests: 4 sub-headings per slip of 2 batches.
- Spec 4.3 / 3.8 imply one heading per block (22); the source draws a heading whenever it differs from the previous row, so the 3-row `Sa / 合否判定基準 / 合否判定`
  block gives 3 (24 headings per 39-row slip). With the 2 extra sub-headings above the spec page has 501 text ops.
- RULE-031 says "row height and font shrink"; the font is `max(5, 8 x min(vertical, horizontal))`, the horizontal ratio matters too (spec open point 6). Pinned as in the source.
- Raw text of the saved criteria: the legacy stores `decimal.ToString` (`1.50` stays `1.50`); the ported `Settei` stores `Dec.toFixed()` (`1.5`, its documented difference D2).
  The tests compare the VALUE (and the raw text only for integers). Decide whether the trailing zero matters before the screen is built.

## Handover to the screen layer (not part of the service types; not tested)
- Condition screen `単位量計量印字記録 出力条件`: FixedDialog, no Maximize / Minimize, CenterParent, 14pt (GamenFont), Esc = 閉じる, **no AcceptButton** (Enter does not start the preview),
  no IME mode set. Labels: `出荷日` + two date pickers with `～` between (short date format; the service wants `yyyy-MM-dd`), `出荷No` + two boxes (MaxLength 9, left) with the grey note
  `001、001-01、001-01-02 の形（空欄のときは条件にしません）`, check box `合否判定基準を印字する` (checked at start), group `合否判定基準（±%）` with
  `セメント` `混和材` `水` `細骨材` `粗骨材` `混和剤` (6 boxes, MaxLength 6, right aligned, each followed by `%`), `差の小数桁` (MaxLength 1, right) + `（0～2）`, grey note
  `「プレビュー」を押したときに設定として保存します`, buttons `プレビュー` (tab 11) and `閉じる` (tab 12). Tab order: date from, date to, No from, No to, check box, criteria (1,2,3,4,5,6), digits, buttons.
- Message boxes: check errors = Warning icon, OK only, title = the form text, then focus `error.field` (no select-all). `infoMessage` = Information icon. DB failure messages and the
  two initial-display messages = Error icon. When the initial dates fail, the pickers keep the framework default (today).
- After the preview closes the condition screen changes nothing. 0 slips: message only, no preview.
- Preview screen `単位量計量印字記録 プレビュー`: starts maximized, min size 660 x 300, `拡大率` drop-down (`BAIRITSU_LIST`, first = 全体表示 = auto zoom), buttons `前ページ`, `次ページ`,
  `印刷`, `閉じる`, page label from `getPageHyoji` (initial `0 / 0`), Esc = 閉じる. Warning (Warning icon) is shown once after the window is open, window stays open.
  A failed `preparePreview` shows its message (Error icon) and closes the window. Printing: A4 portrait, no page range / selection; only the 3 printer-related error kinds are caught.
- There is no PDF save feature in the legacy (spec 2.8, open point 1): the file name rule is NOT tested. `renderTanniryoPdf` is the new PDF path; the only legacy name is
  `PrintDocument.DocumentName = "単位量計量印字記録"`.

## Not covered (needs the real font or a screen)
Visual appearance, real `Graphics.MeasureString` widths, the height of the 不合格 frame (`Font.GetHeight(g)`: only x, width, line width and vertical centre are pinned),
printer origin correction (RULE-173), paper selection (RULE-172: only A4 size), PrintDialog, dialogs, focus.
The mutation check ("break one thing, see a test go red") needs the implementation: still to do. Suggested breaks: `GYO_TAKASA`, the `0.8` floor, `>` -> `>=` in the page
split, `min(tate, yoko)` -> `tate`, drop the `BlockNaiNo == 0` heading condition, `CompareOrdinal` over the shorter length -> full length.

## Adding a case
Layout: add a scenario in `tools/layout_reference.py` (`scenario(name, page, shiki, note)`), regenerate, add its name to the list in `layoutGolden.test.ts`.
Validation / screen: add a row to the nearest `it.each` table with literal input and output, cite the C# file:line, put the RULE id in the name.
A behaviour that cannot be decided from the source goes to the report, not into a test.
