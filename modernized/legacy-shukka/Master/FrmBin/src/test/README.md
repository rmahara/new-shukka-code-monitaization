# Master/FrmBin characterization tests

Legacy: `Master/FrmBin.cs` (B), `FrmBin.Db.cs` (BD), `FrmBin.Designer.cs` (MaxLength), with `Common/GamenUtil.cs` Check*, `Common/NyuryokuCheck.cs`,
`Common/ZairyoKbn.cs`, `Common/DbInit.cs`, `Common/DbInitSample.cs`, `Report/TanniryoCalc.cs` (`GetBinSuMax`). Not ported and not tested here:
MessageBox / focus / confirm dialogs, grid selection, `_isShinki` state handling, Load/Shown, the close button.

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Master/FrmBin`

| File | Pins |
|---|---|
| `src/test/validateBin.test.ts` | BIN_NO_MIN/MAX, KETA_MAX, BIN_MAX_LENGTH, ZAIRYO_KBN_OPTIONS, validateBin: bin number / kind / name / symbol format and uniqueness / decimal places / first-error order (RULE-080, 079, 082, 104) |
| `src/test/limits.test.ts` | getKbnJogenError (limits 1/2/1/3/3/3, boundary, self-exclusion, unused bins counted), getKetaGenshoKakunin (reduction + in use) (RULE-083, 053, 145) |
| `src/test/toroku.test.ts` | checkShinkiJufuku, kakuninTorokuBin (order of checks, confirm text, warning + isDefaultNo), saveBin (INSERT / UPDATE / vanished row / trim / rejected) (RULE-081, 121, 110, 083, 120, 053, 145) |
| `src/test/sakujo.test.ts` | checkSakujoBin, deleteBin, guard on the sample data with hand-counted usage (RULE-078, 121) |
| `src/test/ichiran.test.ts` | getBinIchiran (order, derived columns, NULLs) and the 13 sample bins (RULE-120, 121, 110, 079, 083) |
| `src/test/support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`), `valid()` input builder (= sample bin 1), message constants, raw row readers and row inserters |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision); every expected value is a literal derived from the source
or counted by hand (the sample-data counts are written out in the header of `sakujo.test.ts` and cross-checked by one test against the DB).
There is no recorded fixture, so there is no "equivalence cases executed" counter; each `it` is one hand-derived case.

Assumptions about the target API that the tests rely on (change the tests only together with the report's answer):
- `BinRow` numbers are JS numbers; NULL `ZAIRYO_MEI` / `BIN_KIGO` become `""` (as `DbAccess.ToStr` does on the screen).
- `checkShinkiJufuku`, `kakuninTorokuBin`, `saveBin`, `getKbnJogenError`, `getKetaGenshoKakunin` and `checkSakujoBin` Trim and parse the bin number
  themselves (the legacy does: `NyuryokuCheck.ToInt` on the Trim-ed text). They are only called with an input that already passed `validateBin`.
- `saveBin` re-runs InputCheck -> CheckShinkiJufuku -> limit before writing, in the same order as `btnToroku_Click`; the legacy `SaveBin` itself has no re-check.
- `deleteBin` takes the already parsed number and does not consult the guard (BD:175-179).
- For guard (in-use) errors of `checkSakujoBin` the field is `"none"` (B:140 passes null); the limit error of the register flow has field `"zairyoKbn"` (B:97).

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = `Confirm(msg, isDefaultNo)`; the service returns `isDefaultNo` (true only when the reduction warning is part of the message,
  B:110) so the default button is **Yes** without a warning and **No** with one. Delete = default button **No** always (B:143).
- Warning messages (check errors, "select from the list", in-use) are OK-only warning boxes titled with the form title `計量ビンマスタ`;
  focus + SelectAll go to the `field` of the error. `field: "ichiran"` = focus the grid, `"none"` = no focus change.
- `saveBin` throws only for unexpected DB errors: show "登録できませんでした。" + blank line + "詳細: {message}" (GU:54, B:123). Delete failure: "削除できませんでした。" + the same detail.
- After a successful register: state becomes "update" (`_isShinki=false`), bin number field read-only, reload the list and select the saved bin, info box "登録しました。".
  After a successful delete: reload the list with no selection, clear the inputs (state "new", use flag checked), info box "削除しました。".
- The legacy deletes whenever the typed number is registered, even in new-entry state (B:131-132); `checkSakujoBin` has no `isShinki` for this reason.
- Guard check and DELETE are separate transactions in the legacy (BD:178); the API layer re-runs `checkSakujoBin` before `deleteBin`.
- Material-kind combo: values "1".."6" (`ZAIRYO_KBN_OPTIONS`), unselected = `""`.

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id
in the test name. A behaviour that cannot be decided from the source goes to the review questions, not into a test (use `it.todo`).
