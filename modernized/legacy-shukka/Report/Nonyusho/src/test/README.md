# Report/Nonyusho characterization tests (delivery slip)

Legacy: `Report/ChohyoHojo.cs`, `NonyushoData.cs`, `NonyushoLayout.cs`, `NonyushoPrint.cs`, `FrmNonyushoPreview.cs` (+ `.Designer.cs`),
with `Common/Marume.cs`, `Settei.cs`, `ShukkaKey.cs`, `DbInit.cs`, `DbInitSample.cs` and `Report/TanniryoCalc*.cs` (FormatSuchi, GetBinRetsu, GetRetsuMei).
Spec used as a summary only (the source wins): `analysis/legacy-shukka/specs/nonyusho.md`.

Oracle: the C# read by hand and an independent Python reference. **No .NET / dotnet was run** (user decision). The PDF look is not tested:
the page is pinned as an intermediate representation (draw ops) instead.

Run (repo root): `npx vitest run modernized/legacy-shukka/Report/Nonyusho`
Tests import the not-yet-written module from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.
`nonyushoPdf.test.ts` additionally needs `npm i pdfkit` and `npm i -D @types/pdfkit` and a Japanese font (MS Gothic on Windows, or any CJK TTF/TTC in `SHUKKA_FONT_PATH`).
A missing font makes those tests FAIL, never skip.

| File | Pins |
|---|---|
| `nonyushoData.test.ts` | `getNonyushoData`: the 2 hand-calculated examples (all 22 items), not-found messages, read-only, cumulative order / ties / NULL / ordinal text order (RULE-004), water-cement and water-binder boundaries (RULE-005/006), column packing / overflow / digits (RULE-024), symbols (RULE-023), header / remarks / blanks / date text (RULE-178), maker name inputs (RULE-025) |
| `nonyushoSample.test.ts` | all 36 sample slips x 22 items against `sampleExpected.ts`; prints `equivalence cases executed: 36` and fails if it is not 36 |
| `nonyushoLayout.test.ts` | `makeNonyushoLayout`: 75 cells one by one (rect, text rect, align, size), draw order, op counts (73 / 64 / 1), thick frames, underline, maker name, units, shrink rule and 5 pt floor with a fake measure, remark / column counts (RULE-150/151/040/027/025/026/147/179/181) |
| `nonyushoPreview.test.ts` | `getNonyushoPreview`, `getPdfFileName`: build-failure message text, default PDF name (RULE-124/090/182) |
| `nonyushoPdf.test.ts` | `renderNonyushoPdf`: `%PDF`, 1 page, A5 landscape, empty text, missing font error (RULE-181) |
| `support.ts` | `sampleDb()` (in-memory DB + createTables + insertSampleData), `insSlip`, `setTanni`, `snapshot`, `fakeMeasure`, `makeData` |
| `sampleExpected.ts`, `layoutCells.ts` | GENERATED (headers say so) by `reference/gen_expected.py` |
| `reference/gen_expected.py` | independent Python (Decimal) reference. `python -I src/test/reference/gen_expected.py <legacy>/src/LegacyShukka` reads only the literals of `Common/DbInitSample.cs` / `DbInit.cs`; asserts the spec anchors (7.25 / 57.0, 4.00 / 46.1 / 42.7, 61.1, 75 cells, Hik2 x=224.25) before writing |

Not run yet: the mutation check (break one rounding mode / threshold in the implementation and see a test go red) needs the implementation.

## API assumed by the tests (to be created in `../main`)

```ts
// all strings; the same 22 items as NonyushoData (ND:76-113), camelCase
interface NonyushoData { denpyoNo; nonyuBi; atesaki; kaishaMei; kojoMei; nonyuBasho; shaBan; hatsuJikoku; chakuJikoku; nonyuYoseki; ruikei;
  yobikataKigo; yobiKyodo; slump; saidaiSunpo; cementKigo; haigoRetsu: { midashi: string; atai: string }[]; mizuCementHi; mizuKetsugozaiHi;
  saikotsuzaiRitsu; sludgeKokeibunRitsu: string; biko: string[] }
getNonyushoData(db: Db, key: DenpyoKey): NonyushoData        // throws Error(original message) when the slip is missing
type Measure = (text: string, fontName: string, fontSizePt: number) => number
type DrawOp = RectOp | LineOp | TextOp     // see the header of nonyushoLayout.test.ts; only that file knows the shape (view type `Op`)
makeNonyushoLayout(data: NonyushoData, measure: Measure): DrawOp[]       // A5 landscape 827 x 583 fixed
renderNonyushoPdf(ops: DrawOp[], options: { fontPath?: string }): Promise<Uint8Array>
getNonyushoPreview(db, key): { ok: true; data; pdfFileName } | { ok: false; message }
getPdfFileName(key): string
```
`DenpyoKey` = `@domain/Common/ShukkaKey` (`{ shukkaBi, shukkaNo, edaban, ruikeiDaisu }`).

Float note: the legacy computes layout in float32; every coordinate of the A5 table is exactly representable, so coordinates are compared exactly.
Shrunk font sizes are compared to 4 decimals.

## Handover to the screen layer (FrmNonyushoPreview, not covered by tests)
- Form title (and MessageBox title for every box): `レディーミクストコンクリート納入書 プレビュー`. Opens maximized, centered on the parent.
- Toolbar, in this order: label `拡大率`; drop-down list (read-only) with `全体表示` (fit page, the initial choice), `50%`, `75%`, `100%`, `150%`, `200%`; buttons `印刷`, `PDF出力`, `閉じる`.
- `印刷` and `PDF出力` are disabled until the note was built (RULE-124). Build failure: error box (OK, error icon) with `getNonyushoPreview(...).message`, then close the screen.
- `閉じる` closes without confirmation; Esc also closes. One page only: no page buttons.
- Preview shows the single A5 landscape page; zoom 0 = fit to window.
- PDF download name = `pdfFileName` (initial value of the save dialog). The PDF-printer checks and the temp-file / wait / replace logic of the legacy
  (RULE-087, 091, 092, 126, 174, 180, `IsPdfPath`) are about Windows "Microsoft Print to PDF" and are NOT ported or tested; a browser download replaces them.
- Print job / document name in the legacy: `レディーミクストコンクリート納入書_{伝票No}` (NP:54).
- Entry point (FrmJisseki, not here): button `納入書` (80x28); none selected -> `納入書を出す伝票を一覧から選んでください。` (OK, warning, title `出荷実績`, focus the list).

## Adding a case
Data rule: add a row to the nearest `it.each` table in `nonyushoData.test.ts` (stored text, expected text), cite the C# file:line, put the RULE id in the name.
Layout: the cell table is generated, so change `gen_expected.py` and regenerate. A behaviour that the source does not decide goes to the review questions, not into a test.
