# Master/FrmHaigo characterization tests

Legacy: `Master/FrmHaigo.cs` (F), `FrmHaigo.Db.cs` (FD), `FrmHaigo.Designer.cs` (MaxLength), `Master/HaigoHanei.cs` (only how it is used), with
`Common/GamenUtil.cs` Check*, `Common/NyuryokuCheck.cs`, `Common/DbAccess.cs`, `Common/DbInit.cs`, `Common/DbInitSample.cs`, `Report/TanniryoCalc.cs`
(`GetBinRetsuMei`). Not ported and not tested here: MessageBox / focus / confirm dialogs, grid selection and editing, `_isShinki` state handling,
Load/Shown, the close button, the reflect calculation itself (`@domain/Master/HaigoHanei` has its own tests).

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Master/FrmHaigo`

| File | Pins |
|---|---|
| `src/test/validateHaigo.test.ts` | HAIGO_MAX_LENGTH, HAIGO_LABELS, validateHaigoHeader: required / blank / trim boundary / exact length / charset / 3-digit integers / warimashi format and > 0 / saikotsuzai 0..100 / first-error order (RULE-049) |
| `src/test/checkMeisai.test.ts` | checkMeisai: ratio and quantity rules, tolerated digits of an unchanged stored value, row/field of the error, scan order (RULE-051) |
| `src/test/hanei.test.ts` | haneiTekiyo: result rows, rounding / digits, retsu names from M_BIN, error propagation, confirmation text with 3-row limit and ` など`, no DB write (RULE-003 usage, RULE-052, RULE-051) |
| `src/test/toroku.test.ts` | checkShinkiJufuku, kakuninTorokuHaigo: order of checks, confirm text, reflect-consistency guard incl. the "unchanged since display" skip, blanking guard (RULE-050, 043, 048, 054, 111) |
| `src/test/save.test.ts` | saveHaigo: INSERT / UPDATE / edit-state insert, storage forms, SaveTanni rules, refusals change nothing (RULE-111, 050, 109, 116) |
| `src/test/sakujo.test.ts` | checkSakujoHaigo, deleteHaigo, guard on the sample data with hand-counted usage (RULE-107, 042) |
| `src/test/ichiran.test.ts` | getHaigoIchiran (order, formats, NULLs) and getMeisai (display digits, in-use bins, retsu names, sample mixes) (RULE-109, 051, 111) |
| `src/test/support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`), `valid()` header, `mk()` / `grid()` / `patch()` row builders, message builders, raw readers and inserters |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision); every expected value is a literal derived from the source or counted
by hand (the sample-data counts are written out in the header of `sakujo.test.ts` and cross-checked by one test against the DB; the one test that
needs no implementation passes today and proves the hand count equals the migrated sample data). There is no recorded fixture, so there is no
"equivalence cases executed" counter; each `it` is one hand-derived case.

Rule ids: BUSINESS_RULES.md has no haigo rule numbered 044 (RULE-044 is the contract deletion guard). The haigo cards used here are
RULE-042, 043, 048, 049, 050, 051, 052, 054, 107, 109, 111 (and RULE-116 for the transaction, RULE-003 for the calculation's use).
RULE_REVIEWS.json: RULE-043 is `confirmed`; none of the others carries a verdict.

## Assumptions about the target API (change the tests only together with the report's answer)
- `HaigoRow` has the same nine camelCase keys as `HaigoInput`, all strings: integers as text (NULL -> `""`), `yosekiWarimashi` `"0.000"`,
  `saikotsuzaiRitsu` `"0.0"`, NULL decimals `""`. (The screen copies a row into the input boxes.)
- Result field names: header errors use the `HaigoInput` key; duplicate -> `"haigoNo"`; any grid-row error and any `hanei` error in `haneiTekiyo`
  -> `"meisai"`; in `kakuninTorokuHaigo` / `saveHaigo` a row error -> `"meisai"` and the reflect-consistency / blanking errors -> `"hanei"`
  (the screen focuses the reflect button, F:170); `checkSakujoHaigo`: select error -> `"ichiran"`, in-use guard -> `"none"` (F:203 passes null).
- `checkMeisai` returns `{ message, row, field }` where `row` is the array index and `field` is `"hiritsu"` or `"haigoRyo"`.
- `MeisaiRow.hyoji` is the text shown at load time. "Unchanged since display" (RULE-043 skip) compares hyoji with the row **numerically**
  (decimal parse of the Trim-ed text, `""` = null) and `haigoRetsuMei` is not part of it. The tolerated-digits rule of the row check compares
  **texts** (row text Trim-ed == hyoji exactly, hyoji non-empty), like the Tag in `GetKyoyoShosuKeta`.
- `haneiTekiyo` returns every input row with only `tanniRyo` and `haigoRetsuMei` replaced; `hyoji` is **not** changed (the legacy overwrites the
  Tag of the tanni cell but not `_hyojiMeisai`, which registration compares with). Retsu names are computed from M_BIN (all bins, SHIYO_FLG = 1
  only) and the new non-empty tanni values; names inside a confirm message are the names the input rows carry now.
- `kakuninTorokuHaigo` and `saveHaigo` return `{ ok: true, confirmMessage }` (no `isDefaultNo`: register confirm is always default Yes)
  and `{ ok: true, haigoNo }` (trimmed). `saveHaigo` re-runs InputCheck -> duplicate -> row check -> reflect/blanking check before writing, in the
  order of `btnToroku_Click` (the legacy `SaveHaigo` does not).
- `deleteHaigo(db, haigoNo)` takes the already trimmed number, has no guard and no `isShinki` (FD:225-232, F:195).
- Decimals are stored with their scale (`decimal.ToString`): `"55.0"` stays `"55.0"`, leading zeros vanish. `DbAccess` must therefore keep the scale
  of grid/header text when it writes a `Dec`.

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = default button **Yes** (`Confirm(msg)`, F:177); reflect (`confirmMessage` of `haneiTekiyo`) = default **Yes**
  (F:141); delete = default button **No** (`Confirm(msg, true)`, F:206). If the user answers No to the reflect confirm, discard the returned rows.
- Warning boxes (check errors, "select from the list", in-use) are OK-only warnings titled `配合情報`; focus + SelectAll go to the `field`:
  a `HaigoField` = that text box; `"meisai"` = the offending grid cell (ratio or quantity column of `row`; for `haneiTekiyo` errors that carry no
  row, the grid itself); `"hanei"` = the reflect button; `"ichiran"` = the list; `"none"` = no focus change.
- Exceptions (unexpected DB errors): "登録できませんでした。" / "削除できませんでした。" / "配合表単位量に反映できませんでした。" + blank line +
  "詳細: {message}" (GU:54).
- After a successful register: state "update" (`_isShinki=false`), number box read-only, reload the list and select the saved mix, reload the grid
  with `getMeisai`, info box "登録しました。". After a successful delete: reload the list with no selection, clear the inputs to the new-entry state
  (warimashi `1.015`, grid of blank rows from `getMeisai("")`), info box "削除しました。".
- The legacy deletes whenever the typed number is registered, even in new-entry state (F:195); `checkSakujoHaigo` has no `isShinki`.
- Guard check and DELETE are separate transactions in the legacy and the delete does not re-check (FD:225-232); the API layer should re-run
  `checkSakujoHaigo` right before `deleteHaigo`.
- Grid cells: ratio box MaxInputLength 5, quantity box MaxInputLength 10 (Designer FG:324, 334); the service does not enforce them.

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id
in the test name. Build grid rows with `grid({ 4: { hiritsu: "40", haigoRyo: "843" } })` (hyoji defaults to the same values = "unchanged"; pass
`hyoji: { … }` to model a changed cell). A behaviour that cannot be decided from the source goes to the review questions, not into a test
(use `it.todo`).
