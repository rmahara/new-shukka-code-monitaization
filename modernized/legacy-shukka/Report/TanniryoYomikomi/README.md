# Report/TanniryoYomikomi characterization tests

Legacy: `Report/TanniryoCalc.cs` lines 155-313 (the DB reading part: `GetDenpyoList`, `Sakusei`, `Yomikomi`, `YomikomiHeader`,
`YomikomiShukkaShiji`, `YomikomiBin`, `YomikomiHaigoTanni`, `YomikomiDokaju`). The DateTime overload of `GetDenpyoList` is not ported and not
tested. The calculation (`keisan`) is covered in `Report/TanniryoCalc`. Tests import the not-yet-written port from `src/main/index`
(`getDenpyoList`, `yomikomi`, `sakusei`, `yomikomiShukkaShiji`, `yomikomiBin`, `yomikomiHaigoTanni`; signatures are in the task brief);
there is no `src/main` here yet, so every test file currently fails with "Cannot find module '../main/index'" on purpose.

Run (from the repo root): `npx vitest run modernized/legacy-shukka/Report/TanniryoYomikomi`

## Files

| File | Pins |
|---|---|
| `src/test/getDenpyoList.test.ts` | date range (both ends), order, Shipping No prefix condition, trim / blank / null, empty result; hand-counted keys of the sample data (RULE-098, RULE-063) |
| `src/test/yomikomi.test.ts` | every header field, missing-slip error message, LEFT JOIN of contract / mix, NULLs, whole-input assembly, input unchanged, `sakusei` = `keisan(yomikomi)` (RULE-090, 135, 010, 011, 015) |
| `src/test/yomikomiParts.test.ts` | `yomikomiShukkaShiji`, `yomikomiBin`, `yomikomiHaigoTanni`, instruction values per bin, dynamic-load order and filter, settings (RULE-154, 144, 003, 143, 029, 062, 133, 142) |
| `src/test/tanniryoYomikomi.sample.test.ts` | golden master over all 36 sample slips; prints `equivalence cases executed: 36` |
| `src/test/support.ts` | temp-dir DB (closed and deleted after every test), row inserters, `diffDeep` (Dec / Map vs JSON), `snap`, `deepFreeze` |
| `tools/count_denpyo_list.py` | prints the sample slips a `getDenpyoList` condition selects (independent of the port) |

## The golden master (read this)

The fixture is the one of `Report/TanniryoCalc`: `../TanniryoCalc/src/test/fixtures/tanniryoCalc.sample.expected.json`. For each of the
36 slips of `insertSampleData` it holds `input` (what `Yomikomi` would hand to `Keisan`) and `expected` (every `TanniryoKekka` property).
**It was produced by `TanniryoCalc/tools/extract_expected.py`, an independent Python re-implementation that reads
`Common/DbInitSample.cs`; it is NOT the output of a .NET run.** The tests prove "the port agrees with a careful reading of the C#", not
"the port agrees with the running legacy".

- `yomikomi(sampleDb, key)` must equal the fixture `input` on every field (decimals as values, scale ignored).
- `sakusei(sampleDb, key)` must equal the fixture `expected` (decimals compared at 20 places; digits beyond the 28th significant digit of a
  division are not pinned) and equal `keisan(yomikomi(...))`.
- A missing or broken fixture FAILS (never skips). The count line `equivalence cases executed: 36` is printed by the `sakusei` test; treat
  anything other than 36 as not proven.
- `getDenpyoList` on the sample data is pinned by key lists counted by hand (header comment of `getDenpyoList.test.ts`; totals by
  prefix 001 = 16, 002 = 14, 003 = 6) and cross-checked with `tools/count_denpyo_list.py`.

## Rule ids (some are estimates)

RULE-010 / RULE-011 (forward calculation, unit amounts) and RULE-154 (instruction values, which cites TanniryoCalc.cs:254-268) and RULE-098 /
RULE-063 (prefix condition, key text) are tied to the code by their own text. **The following were chosen from the headings of
`BUSINESS_RULES.md` only and are estimates**: RULE-090 (missing slip; its cited code is NonyushoData.cs), RULE-135 (slip inherits contract
and mix), RULE-144 (bins), RULE-003 (mix rows), RULE-143 / RULE-029 (dynamic load), RULE-062 / RULE-133 / RULE-142 (settings), RULE-015
(decimal reading). Tests for behaviour that no rule names carry `RULE-なし(読込)`. No rule used here is marked wrong or discuss in
`RULE_REVIEWS.json` (the reviewed ones, 010 / 011 / 001, are `confirmed`).

## Things pinned that you may not expect (legacy as read)

- A slip without a mix number (NULL) is read with `HAIGO_NO = ''`: M_HAIGO_TANNI rows whose HAIGO_NO is `''` are picked up.
- An instruction row with `SHIJI_RYO = ''` (blank text, not NULL) passes `IS NOT NULL`, so `yomikomiShukkaShiji` holds the bin with value
  `null`; the merged `shijiRyo` is `null`, same as no instruction.
- The prefix comparison is a character-code comparison of the zero-padded key text: `'2'` (no padding) matches nothing as a from-value.
- `M_BIN.KEIRYO_KETA`, `SHIYO_FLG` and `ZAIRYO_KBN` are NOT NULL in the current schema, so the NULL branches (`?? 0`, `== 1`) are only
  reachable with an older M_BIN; those tests rebuild M_BIN without the NOT NULLs (`relaxBin` in `yomikomiParts.test.ts`).
- `header.ruikeiDaisu` is `int?` in the C#, but T_JISSEKI.RUIKEI_DAISU is NOT NULL, so null is unreachable and not tested.

## Not pinned

Trim of exotic whitespace (U+0085, BOM: .NET and JS differ), exact exception class (the C# is `InvalidOperationException`; tests check
`Error` and the message), digits of divisions beyond the 28th significant digit, `.NET` execution results (none were run).

## Adding a case

1. `getDenpyoList` on the sample: run `python -I tools/count_denpyo_list.py FROM TO [NO_FROM] [NO_TO]`, write the keys as literals, add
   the test with the RULE id in its name.
2. Hand-made DB: `const db = schemaDb()`, insert with the helpers of `support.ts` (decimals as text), call the function, assert literals.
3. Never import the implementation into `support.ts`.
