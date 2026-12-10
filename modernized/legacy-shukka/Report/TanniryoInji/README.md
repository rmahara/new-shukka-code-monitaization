# Report/TanniryoInji characterization tests

Legacy: `Report/TanniryoCalc.Inji.cs` (262 lines: `KEISAN_SHIKI`, `MakeKetsugoHani`, `FormatSuchi` / `FormatSa` / `FormatKijun` / `FormatGohi`,
and `MakeInjiGyo`, the body of `TanniryoKekka.ToInjiGyo`). Types and constants come from `@domain/Report/TanniryoModel` (already ported).
Tests import the not-yet-written port from `src/main/index`
(`KEISAN_SHIKI`, `formatSuchi`, `formatSa`, `formatKijun`, `formatGohi`, `makeKetsugoHani`, `makeInjiGyo`).
There is no `src/main` here yet, so every test file currently fails with "Cannot find module '../main/index'" on purpose.

Run (from the repo root): `npx vitest run modernized/legacy-shukka/Report/TanniryoInji`

## Files

| File | Pins |
|---|---|
| `src/test/formatSuchi.test.ts` | digits, half-away-from-zero rounding, -0 -> 0, null, no group separator, invalid keta -> `RangeError` |
| `src/test/formatSa.test.ts` | `+1%` / `0%` / `-1%`, digits, never `-0%`, the `+0%` quirk, null |
| `src/test/formatKijunGohi.test.ts` | `±1%`, `±2.5%`, no trailing zeros, `合格` / `不合格` / null |
| `src/test/keisanShiki.test.ts` | the 22 `KEISAN_SHIKI` lines, verbatim and in order |
| `src/test/makeKetsugoHani.test.ts` | aggregate ranges: none / fine only / coarse only / both, kaishi / su, total columns 7 and 11 |
| `src/test/makeInjiGyo.table.test.ts` | hand case A: full 39-row table (kind, heading, unit, batch no., strings, isKetsugo), purity / frozen input |
| `src/test/makeInjiGyo.variants.test.ts` | aggregate placement (none / fine / coarse / both), null values, markup and neri headings, batch order and lookup, row counts, digits |
| `src/test/tanniryoInji.sample.test.ts` | golden master over all 36 sample slips; prints `equivalence cases executed: 36` (1314 rows) |
| `src/test/support.ts` | builders: `kekka`, `retsu15`, `bt` (batch row), `vd` / `vb` (15-column vectors), `deepFreeze`, `snap` |
| `tools/extract_expected.py` | regenerates `src/test/fixtures/tanniryoInji.sample.expected.json` |

Rule id: the print layer has no rule of its own, so every test is named `RULE-なし(印字)`. Related display-digit rules: RULE-007 to RULE-012
(referenced in each file's header comment).

## The golden master (read this)

`tools/extract_expected.py` is an **independent re-implementation**, not a .NET run. Python `decimal` (prec 28, ROUND_HALF_UP).

1. It parses `Common/DbInitSample.cs` on its own (bins, haigo, T_YOTEI, T_JISSEKI, all 66 `InsertBatch` calls) and derives per slip: key and order,
   haigo, markup, seizo, batch numbers and neri, and the printed columns (own packing of the haigo's bins into the class columns, keta, bin symbol).
2. The Keisan **result** of each slip is taken from the Calc golden fixture
   (`../TanniryoCalc/src/test/fixtures/tanniryoCalc.sample.expected.json`, data only; neither the Calc extractor nor the Calc TS code nor `data/*.ts`
   is used). The script cross-checks that result against step 1 and aborts without writing if anything differs.
   So the print rows are "Calc's Python Keisan result -> Python re-implementation of `MakeInjiGyo`", never a .NET result.
3. Every Japanese heading / unit literal used by the script is checked to occur in `TanniryoCalc.Inji.cs` (typo guard).
4. The TS test builds a `TanniryoKekka` from the same Calc fixture (the Calc TS implementation is not used), calls `makeInjiGyo`, and compares
   all rows exactly (strings, `null`, batch numbers, `isKetsugo`) with the Inji fixture. The Inji fixture stores the SHA-256 of the Calc fixture it
   was built from; if the Calc fixture is regenerated the test fails until `extract_expected.py` is run again.

A missing fixture (either one) fails the tests; they never skip. `equivalence cases executed: 36` and 1314 rows are pinned as literals.
Regenerate: `python -I modernized/legacy-shukka/Report/TanniryoInji/tools/extract_expected.py` (byte-identical output expected).

Not pinned (cannot be checked without .NET): `FormatKijun` with more than 12 decimals (.NET `0.############` rounding), digits of divisions
beyond the 28th significant digit (they only matter through the Calc fixture), `keta` above 28 beyond the `RangeError` check.
The null-argument `ArgumentNullException` of `MakeKetsugoHani` has no TS equivalent and is not tested.

## Adding a case

1. Build the input with `kekka({ retsu: retsu15([...]), warimashi: "1.015", batchNos: [1, 2], tanniA: vd({ 0: "302.44" }), ... })`;
   decimals are always text (`"1.25"`), never JS numbers. Properties you do not give are all-null.
2. `retsu15` takes `{ index, kbn, keta, kei?, shiyo? }`. Column positions: cement 0, admixture 1-2, water 3, fine 4-6 (total 7),
   coarse 8-10 (total 11), liquid admixture 12-14. Printed columns are the in-use, non-total ones, in position order.
3. Write the expected strings by hand from the C# (see the comments at the top of `makeInjiGyo.table.test.ts` for the digit rules).
4. Put `RULE-なし(印字)` (or a RULE id once the print rules get one) in the test name.

## Legacy quirks pinned as read (decide separately whether to keep them)

- `FormatSa` tests the sign on the unrounded value: `0.4` with 0 digits prints `+0%`, while `-0.4` prints `0%`.
- Aggregate rows read the digits from the total column itself (`Retsu[7].KeiryoKeta + 1`), not from the member columns.
- `MakeKetsugoHani` returns `Su` = number of columns of the class (a count, not a span) and `Kaishi` = the first one; it relies on packed columns.
- The neri in the sub-heading comes from the `hyomensuiRitsu` batch rows, for every kind of row (not from the row's own source list).
- A batch number present in `hyomensuiRitsu` but missing from another property list throws (`First()` in the legacy).
- `FormatKijun` of a negative criterion prints `±-1%`.
- The `SetteiChi` property of `TanniryoKekka` (the dynamic-load setting value) is never printed.
