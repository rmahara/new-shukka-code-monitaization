# Master/HaigoHanei characterization tests

Legacy: `Master/HaigoHanei.cs` (RULE-003). Tests import the not-yet-written port from `src/main/index`.

Run: `npx vitest run modernized/legacy-shukka/Master/HaigoHanei` (from the repo root).

- `src/test/haneiGuards.test.ts`: blank/copy/skip paths, ratio-sum error text, ordering, duplicates, immutability.
- `src/test/haneiDistribution.test.ts`: rounding, remainder to the last ratio bin, zero/negative.
- `src/test/getKakuninGyo.test.ts`: confirmation rows, list-length behaviour.
- `src/test/haigoHanei.sample.test.ts`: golden master (5 mixes, 39 bins) from the legacy sample data.
- `tools/extract_expected.py`: regenerates `src/test/fixtures/haigoHanei.sample.expected.json` from `DbInitSample.cs`
  (`python -I tools/extract_expected.py`; exits non-zero on any parse problem). A missing fixture fails the tests.

Adding a case: build inputs with `nyu(binNo, kbn, keta, hiritsu, haigoRyo)` (decimals as text), derive the expected
value by hand from the C# and show the arithmetic in a comment, and name the RULE id in the test name.
