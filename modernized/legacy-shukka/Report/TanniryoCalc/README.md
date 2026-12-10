# Report/TanniryoCalc characterization tests

Legacy: `Report/TanniryoCalc.cs` (column assignment `GetBinRetsu` / `GetRetsuMei` / `GetBinSuMax`, and `Keisan`, lines 21-149 and
315-615) and `Report/TanniryoCalc.Junsan.cs` (forward and reverse calculation). The DB reading part (`Yomikomi`, lines 150-313) is out of
scope: `keisan` is a pure function of `TanniryoNyuryoku`. Tests import the not-yet-written port from `src/main/index`
(`getRetsuMei`, `getBinSuMax`, `getBinRetsu`, `getBinRetsuMei`, `keisan`); there is no `src/main` here yet, so every test file currently
fails with "Cannot find module '../main/index'" on purpose.

Run (from the repo root): `npx vitest run modernized/legacy-shukka/Report/TanniryoCalc`

## Files

| File | Pins |
|---|---|
| `src/test/getRetsuMei.test.ts` | the 15 column names, out-of-range `RangeError`, `getBinSuMax` (RULE-035, RULE-155) |
| `src/test/getBinRetsu.test.ts` | packing order, unused / unknown / invalid-class bins, overflow, tsuika bins, duplicate rows, iterables, `getBinRetsuMei` (RULE-155, RULE-035) |
| `src/test/keisanMinimal.test.ts` | hand case 1: one cement bin, one batch; full 15-column table; shape / purity (RULE-008, 010, 011, 012, 155) |
| `src/test/keisanSurfaceWater.test.ts` | hand case 2: forward and reverse surface-water correction, blank rate = 0 % (RULE-007, 008, 028, 010, 011, 012) |
| `src/test/keisanBatches.test.ts` | hand case 3: neri-weighted reverse mix value, unusable neri, every reverse rounding step, batch rows / time / neri rules (RULE-009, 029, 008, 010) |
| `src/test/keisanBlanks.test.ts` | hand case 4: markup / SeizoRyo null, 0, negative (RULE-094, 010, 008, 011) |
| `src/test/keisanJudgement.test.ts` | hand case 5: difference and pass/fail borders, -0, no-criterion classes, total columns, rounding of [A]/[B] (RULE-011, 012) |
| `src/test/keisanKeikoku.test.ts` | hand cases 6-8: warning texts and order, bins without a column, value-less dynamic-load rows (RULE-095, 155) |
| `src/test/keisanColumns.test.ts` | hand case 9: column records, KEIRYO_KETA of the total columns, plan / instructed values, per-column rounding (RULE-155, 154, 010) |
| `src/test/tanniryoCalc.sample.test.ts` | golden master over all 36 sample slips, every `TanniryoKekka` property; prints `equivalence cases executed: 36` |
| `src/test/support.ts` | builders (`bin`, `hai`, `dok`, `hdr`, `nyu`), text helpers (`vec`, `row`, `ts`, `rowsT`), `deepFreeze`, `snap` |
| `tools/extract_expected.py` | regenerates `src/test/fixtures/tanniryoCalc.sample.expected.json` |

Rule ids come from `analysis/legacy-shukka/BUSINESS_RULES.md`: 007 forward surface water, 008 / 028 reverse, 009 weighted mix value,
010 forward calculation, 011 unit amounts [A]/[B], 012 difference and judgement, 029 batch rows, 035 column names, 094 markup
precondition, 095 warnings, 154 plan / instructed values, 155 bin-to-column mapping. Every test names its rule id(s) in the test name or in
the header comment of its file.

## The golden master (read this)

`tools/extract_expected.py` is an **independent re-implementation**, not a .NET run. It parses `Common/DbInitSample.cs` mechanically
(M_SETTEI, M_BIN, M_KEIYAKU, M_HAIGO, M_HAIGO_TANNI, T_YOTEI, T_YOTEI_SHIJI, T_JISSEKI and the `InsertBatch` calls for T_DOKAJU), builds
for each of the 36 T_JISSEKI slips the input that `TanniryoCalc.Yomikomi` would hand to `Keisan` (same ordering as the SQL: bins by
BIN_NO, haigo rows by BIN_NO, dynamic load by BATCH_NO then BIN_NO; instructed values only for the one shipment plan (T_YOTEI) that has T_YOTEI_SHIJI rows),
and computes every property of `TanniryoKekka` by reading `Keisan` and re-implementing it with Python `decimal` (prec 28, ROUND_HALF_UP).
It shares no code with the TS port and does not use the repository's `data/*.ts`.

- Parsing is strict: any unparsed text, unknown `InsertSampleData` call, array-length mismatch or duplicate key exits non-zero and writes
  nothing. Regenerate with `python -I modernized/legacy-shukka/Report/TanniryoCalc/tools/extract_expected.py` (byte-identical output expected).
- Fixture `src/test/fixtures/tanniryoCalc.sample.expected.json`: decimals are strings, `null` is blank. A missing fixture fails the tests
  (they never skip). `equivalence cases executed: 36` must be 36.
- The golden test compares decimals as values (scale ignored). Divisions are compared after rounding both sides to 20 decimal places,
  because digits beyond the 28th significant digit of a decimal division are not pinned (they may differ from .NET).
- Not pinned (cannot be checked without .NET): digits of divisions beyond the 28th, overflow with extreme values, the string form of -0
  (the sign of a zero difference IS pinned, see `keisanJudgement.test.ts`), invalid `GosaInjiKeta` (negative or above 28).
- Pass-through items (header strings) are only checked to come back as given.

## Adding a case

1. Build the input with `nyu({ header: hdr(seizo, warimashi), bins: [bin(...)], haigo: [hai(...)], dokaju: [dok(...)], kijun, gosa })`;
   decimals are always text (`"1.25"`), never JS numbers.
2. Derive the expected numbers by hand from the C# and write the arithmetic in a comment above the test (see `keisanSurfaceWater.test.ts`).
3. Assert with `ts(k.someVector)` against `vec({ column: "text" })` and `rowsT(k.someBatchRows)` against `row(batchNo, neri, { column: "text" })`.
   Column positions: セメント 0, 混和材 1-2, 水 3, 細骨材 4-6 (計 7), 粗骨材 8-10 (計 11), 混和剤 12-14.
4. Put the RULE id in the test name.

## Legacy quirks pinned as read (decide separately whether to keep them)

- Duplicate M_BIN rows: `GetBinRetsu` takes the first *eligible* row, `MakeRetsu` and the warnings take the first row of all
  (`keisanKeikoku.test.ts`, last describe).
- An overflow bin of the haigo list is reported even without any T_DOKAJU row; a used bin with an invalid class is dropped silently.
- A haigo row with a blank plan value but an instructed value keeps the instructed value when the bin reaches a column through the dynamic load.
- `Neri` of a batch is the first non-null NeriRyo among all rows of the batch, including rows of bins that get no column.
