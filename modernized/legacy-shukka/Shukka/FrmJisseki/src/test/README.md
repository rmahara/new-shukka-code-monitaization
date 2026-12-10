# Shukka/FrmJisseki characterization tests

Legacy: `Shukka/FrmJisseki.cs` (F), `FrmJisseki.Db.cs` (FD), `FrmJisseki.Designer.cs` (MaxLength), with `Common/GamenUtil.cs` Check*,
`Common/NyuryokuCheck.cs`, `Common/ShukkaKey.cs`, `Common/DbAccess.cs`, `Common/DbInit.cs`, `Common/DbInitSample.cs`.
Not ported and not tested here: MessageBox / focus / confirm dialogs, grid selection and the `_isShinki` / `_isHizukeSettei` state handling,
Load/Shown, the close button, and the delivery-note entry (`btnNonyusho_Click`, RULE-102: a report, Phase 5).

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Shukka/FrmJisseki`

| File | Pins |
|---|---|
| `src/test/validateJisseki.test.ts` | constants, `validateJissekiInput` (shaBan / seizoRyo / hatsuJikoku: required, length, format, boundaries, order), `checkYotei`, order of all checks (RULE-059, 060, 061) |
| `src/test/numbering.test.ts` | `getNextRuikeiDaisu`, `getNextTojitsuRuikeiDaisu`, `changeYotei`, numbers assigned by `saveJisseki` (registration order, re-read at save, gap rule) (RULE-001, 135) |
| `src/test/save.test.ts` | `kakuninTorokuJisseki` confirm texts, `saveJisseki` INSERT ... SELECT / UPDATE, stored forms, refusals change nothing (RULE-114, 129, 135, 059, 060) |
| `src/test/sakujo.test.ts` | `getSakujoFukaRiyu`, `checkSakujoJisseki`, `deleteJisseki` (two guards, no cascade, no renumbering), the 36 sample slips with hand-counted batches (RULE-058, 101, 001) |
| `src/test/ichiran.test.ts` | `getJissekiIchiran`, `getYoteiList`, `getSaishinShukkaBi`, `getShokiShukkaBi` (RULE-163, 135, 001) |
| `src/test/support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`), builders (`valid`, `shinki`, `koshin`, `dk`, `yk`), raw inserters / readers, message literals |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision); every expected value is a literal derived from the source or counted by hand
(the batch counts of the 36 sample slips are written out in the header of `sakujo.test.ts` and cross-checked by one test against the DB, which needs no
implementation). There is no recorded fixture, so there is no "equivalence cases executed" counter; each `it` / `it.each` row is one hand-derived case.

Rule ids used: RULE-001, 058, 059, 060, 061, 101, 114, 129, 135, 163 (RULE-041 is FrmYotei's side of "a plan with slips cannot be deleted";
RULE-102 is out of scope). RULE_REVIEWS.json: only RULE-001 has a verdict (`confirmed`, note "not locked, several simultaneous users are not expected, so
acceptable"). The tests follow the source, which does read the numbers again inside the transaction (see report Q1).

## Assumed API of `../main/index` (the tests fix these names; change them only together with the report's answers)
All functions are synchronous and take the `Db` first. Keys are `DenpyoKey` / `YoteiKey` of `@domain/Common/ShukkaKey`.
```ts
// constants.ts (no DB import)
JISSEKI_MAX_LENGTH = { shaBan: 10, seizoRyo: 5, hatsuJikoku: 5 }      // FG:257,277,319
JISSEKI_SEIZO_KETA = { seisu: 2, shosu: 2 }                           // F:33-34
JISSEKI_LABELS = { yotei: "予定", shaBan: "車番", seizoRyo: "製造量", hatsuJikoku: "発時刻" }

type JissekiInput = { shaBan: string; seizoRyo: string; hatsuJikoku: string }       // text boxes as typed (untrimmed)
type JissekiTarget =
  | { isShinki: true;  shukkaBi: string; yoteiBangou: string | null }               // date picker value + plan combo SelectedValue ("001-01")
  | { isShinki: false; key: DenpyoKey }                                             // the slip shown from the list (_sentakuKey)
type JissekiField = "shukkaBi" | "yoteiBangou" | "shaBan" | "seizoRyo" | "hatsuJikoku" | "ichiran" | "none"
type JissekiError = { field: JissekiField; message: string }

validateJissekiInput(input): JissekiError | null          // shaBan -> seizoRyo (format, then > 0) -> hatsuJikoku
checkYotei(db, target): JissekiError | null               // update: always null. new: no plan on the date -> "shukkaBi"; not selected -> "yoteiBangou"
kakuninTorokuJisseki(db, target, input): { ok: false; error } | { ok: true; confirmMessage }
saveJisseki(db, target, input): { ok: false; error } | { ok: true; key: DenpyoKey; infoMessage }   // re-runs checkYotei + validate before writing
checkSakujoJisseki(db, isShinki, key | null): { ok: false; error } | { ok: true; key; confirmMessage }
deleteJisseki(db, key): void                               // throws Error(guard text) when batches exist; 0 deleted rows is not an error
getSakujoFukaRiyu(db, key): string | null
getJissekiIchiran(db, shukkaBi): JissekiRow[]
  // JissekiRow = { key: DenpyoKey; yoteiBangou; denpyoNo; tojitsuRuikeiDaisu; keiyakuCd; sekoshaMei; genbaMei; haigoNo; shaBan;
  //                seizoRyo (stored text); seizoRyoHyoji ("0.00" form); hatsuJikoku }  -- all strings except key; NULL -> ""
getYoteiList(db, shukkaBi): { yoteiBangou; hyoji; keiyakuCd; haigoNo }[]
getSaishinShukkaBi(db): string                             // "" when no slip
getShokiShukkaBi(db, today: string): string                // latest slip date, else `today` (yyyy-MM-dd)
getNextRuikeiDaisu(db, yotei: YoteiKey): number            // preview: MAX+1 per plan
getNextTojitsuRuikeiDaisu(db, shukkaBi): number            // preview: MAX+1 per date
changeYotei(db, shukkaBi, yoteiBangou): { keiyakuCd; haigoNo; denpyoNo: string; tojitsuRuikeiDaisu: string }
```
Behavioural assumptions:
- `saveJisseki` / `deleteJisseki` run in ONE transaction each; the numbers (`SQL_NEXT_DAISU`, `SQL_NEXT_TOJITSU`) are read inside it; the plan is read with
  `INSERT ... SELECT ... FROM T_YOTEI`. The decimal volume is stored as TEXT **with the scale typed** (`01.50` -> `"1.50"`, `3` -> `"3"`):
  `DbAccess` converts a `Dec` without scale (D2), so pass a string such as `toDecimalText` of the trimmed input, not a bare `Dec`.
- `saveJisseki` returns `{ ok: false }` only for check errors; "plan vanished" and "slip vanished" are exceptions with the exact legacy texts.
- `checkYotei` counts the plans of the date in `T_YOTEI` instead of the items of the screen's combo (identical while the combo is fresh; Q4).
- `changeYotei` reads contract / mix from `T_YOTEI` instead of the combo row (same reason).
- `getJissekiIchiran` / `getYoteiList` return one array per call and never write.

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = default button **Yes** (`Confirm(msg)`, GU:42-47, F:176); delete = default button **No** (`Confirm(msg, true)`, F:208).
- Warning boxes (check errors, "select from the list", batch guard) are OK-only, titled `出荷実績`; focus + SelectAll go to the `field`:
  `"shukkaBi"` = the date picker (no plan on the date), `"yoteiBangou"` = the plan combo, `"shaBan"` / `"seizoRyo"` / `"hatsuJikoku"` = that box,
  `"ichiran"` = the grid, `"none"` = no focus change (batch guard, F:205).
- Exceptions (unexpected DB errors, vanished plan / slip, second batch guard): "登録できませんでした。" / "削除できませんでした。" + blank line + "詳細: {message}"
  (GU:54, F:188, 218); loading: "出荷実績の一覧を読み込めませんでした。" (F:88, 111), "予定の情報を読み込めませんでした。" (F:140).
- State the screen keeps: `isShinki`, the shown slip's `key` (null when new), the date picker value (and a guard flag while it is set by code).
  New-state buttons / events: date change, "新規" and delete success clear the inputs and go to "new" (no confirmation of lost input: spec U-12);
  a grid row click goes to "update" and copies the row's values (contract / mix = the slip's own, not the plan's); the plan combo is disabled in update.
- After a successful register: reload plans and list for the picker date, select the saved slip (state "update"), show `infoMessage`.
  After a successful delete: reload for the picker date, state "new", info "削除しました。".
- Preview on plan selection (new state only): `changeYotei` -> contract, mix, slip No and same-day count. These are a preview; the real numbers are assigned at save.
- Delete: the screen calls `checkSakujoJisseki` (guard 1), asks the confirmation, then `deleteJisseki` (guard 2, inside its transaction).
- The grid is read-only; the shown values are the `JissekiRow` fields; the delivery-note button uses the grid's selected row (not `key`), spec 5.

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id
in the test name. A behaviour that cannot be decided from the source goes to the review questions, not into a test (use `it.todo`).
