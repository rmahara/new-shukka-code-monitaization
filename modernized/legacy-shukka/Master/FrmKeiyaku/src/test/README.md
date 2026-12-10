# Master/FrmKeiyaku characterization tests

Legacy: `Master/FrmKeiyaku.cs` (+ `FrmKeiyaku.Designer.cs` for MaxLength), with `Common/GamenUtil.cs` Check*, `Common/NyuryokuCheck.cs`,
`Common/DbInit.cs`, `Common/DbInitSample.cs`. Not ported and not tested here: MessageBox / focus / confirm dialogs, grid selection,
`_isShinki` state handling, Load/Shown, the close button.

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Master/FrmKeiyaku`

| File | Pins |
|---|---|
| `src/test/validateKeiyaku.test.ts` | KEIYAKU_MAX_LENGTH, KEIYAKU_LABELS, validateKeiyaku: required / blank / trim boundary / exact length / charset / phone / first-error order (RULE-084) |
| `src/test/toroku.test.ts` | getKeiyakuIchiran, checkShinkiJufuku, kakuninTorokuKeiyaku, saveKeiyaku: INSERT / UPDATE / trimmed and "" storage / duplicate guard (RULE-122, RULE-084) |
| `src/test/sakujo.test.ts` | checkSakujoKeiyaku, deleteKeiyaku, guard on the sample data with hand-counted usage (RULE-044) |
| `src/test/support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`), `valid()` input builder, raw row readers |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision); every expected value is a literal derived from the source
or counted by hand (the sample-data counts are written out in the header of `sakujo.test.ts` and cross-checked by one test against the DB).
There is no recorded fixture, so there is no "equivalence cases executed" counter; each `it` is one hand-derived case.

Assumptions about the target API that the tests rely on (change the tests only together with the report's answer):
- `KeiyakuRow` has the same six camelCase keys as `KeiyakuInput`.
- `checkShinkiJufuku`, `kakuninTorokuKeiyaku`, `saveKeiyaku` and `checkSakujoKeiyaku` Trim the code themselves (as the legacy does).
- `deleteKeiyaku` does not Trim (KC:345).
- For guard (in-use) errors of `checkSakujoKeiyaku` only `message` is asserted, not `field` (legacy gives no focus there; see Q2).

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = default button **Yes** (`Confirm(msg)`, GU:42-47); delete = default button **No** (`Confirm(msg, true)`, KC:136).
- Warning messages (check errors, "select from the list", in-use) are OK-only warning boxes titled with the form title; focus + SelectAll
  go to the `field` of the error. `field: "ichiran"` = focus the grid.
- `saveKeiyaku` throws only for unexpected DB errors: show "登録できませんでした。" + blank line + "詳細: {message}" (GU:54, KC:116).
  Delete failure: "削除できませんでした。" + the same detail format (KC:147).
- After a successful register: state becomes "update" (`_isShinki=false`), code field read-only, reload the list and select the saved code,
  info box "登録しました。". After a successful delete: reload the list with no selection, clear the inputs (state "new"), info box "削除しました。".
- The legacy deletes whenever the typed code exists, even in new-entry state (KC:124-125); the service has no `isShinki` for delete, so this stays.
- Guard check and DELETE are separate transactions in the legacy (KC:345); the API layer re-runs `checkSakujoKeiyaku` before `deleteKeiyaku`.

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id
in the test name. A behaviour that cannot be decided from the source goes to the review questions, not into a test (use `it.todo`).
