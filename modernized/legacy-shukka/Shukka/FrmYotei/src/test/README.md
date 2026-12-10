# Shukka/FrmYotei characterization tests

Legacy: `Shukka/FrmYotei.cs` (+ `FrmYotei.Designer.cs` for MaxLength), with `Common/GamenUtil.cs` Check*, `Common/NyuryokuCheck.cs`,
`Common/CodeComboRendo.cs`, `Common/ShukkaKey.cs`, `Common/DbInit.cs`, `Common/DbInitSample.cs`.
Spec used as a summary only (the source wins): `analysis/legacy-shukka/specs/frm-yotei.md`.
Not ported and not tested here: MessageBox / focus / confirm dialogs, grid selection and click events, Load/Shown, the close button,
`_sentakuKey` state handling, the CodeComboRendo event wiring (Leave / Enter / combo sync).

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Shukka/FrmYotei`

| File | Pins |
|---|---|
| `validateYotei.test.ts` | constants, the 7 stages in order (date, contract, mix, duplicate, quantity, time, remarks), every message, boundaries, update state still runs stages 1-3 and 5-7 (RULE-045/046/047/108) |
| `numbering.test.ts` | `getJufukuKey`, `getFuriKey`, 999 / 99 limits, numbering through `saveYotei`, reuse after deleting the max (RULE-013, RULE-046) |
| `save.test.ts` | `kakuninTorokuYotei`, `saveYotei` INSERT / UPDATE, Trim, stored quantity text, transaction rollback, vanished row (RULE-045/047/108/116) |
| `sakujo.test.ts` | `isSonzai`, `getSakujoFukaRiyu`, `checkSakujoYotei`, `deleteYotei`, all 15 sample plans with hand-counted slips, T_YOTEI_SHIJI deleted in the same transaction, T_DOKAJU ignored (RULE-041) |
| `ichiran.test.ts` | `getYoteiIchiran`, `getShukkaBiList`, `getShokiHyojiBi`, `selectHyojiBi`, sample facts (RULE-160, RULE-013) |
| `support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`), `valid()` input builder, raw row / count / snapshot helpers, message builders |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision); every expected value is a literal derived from the source or
counted by hand (sample counts are written out in the headers). There is no recorded fixture, so there is no "equivalence cases executed"
counter; each `it` / `it.each` row is one hand-derived case. Nothing is skipped or `todo`.
Not yet done: the mutation check ("break the implementation in one place and see a test go red") needs the implementation to exist.

## API assumed by the tests (to be created in `../main`, siblings: FrmKeiyaku / FrmHaigo)

All functions take a `Db` first (`@domain/Common/DbAccess`), strings are the screen text as typed (NOT trimmed), keys are `YoteiKey` from `@domain/Common/ShukkaKey`.

```ts
// types.ts
interface YoteiInput { shukkaBi; keiyakuCd; haigoNo; yoteiSuryo; kaishiJikoku; biko: string }       // all readonly strings
type YoteiField = keyof YoteiInput | "ichiran" | "none";
interface YoteiError { field: YoteiField; message: string }
interface YoteiRow { shukkaBi: string; shukkaNo: number; edaban: number; yoteiBangou: string; kaishiJikoku: string; keiyakuCd: string;
                     genbaMei: string; haigoNo: string; yobikata: string; yoteiSuryo: string; biko: string }   // NULL -> ""
type KakuninTorokuResult = { ok: false; error } | { ok: true; confirmMessage: string };
type SaveResult          = { ok: false; error } | { ok: true; key: YoteiKey; infoMessage: string };
type SakujoCheckResult   = { ok: false; error } | { ok: true; key: YoteiKey; confirmMessage: string };
// constants.ts (no DB import)
YOTEI_MAX_LENGTH = { shukkaBi: 10, keiyakuCd: 10, haigoNo: 10, yoteiSuryo: 6, kaishiJikoku: 5, biko: 200 }
YOTEI_SURYO_KETA = { seisu: 3, shosu: 2 };  YOTEI_LABELS = { shukkaBi: "出荷日", keiyakuCd: "契約コード", ... }
// service / repository
validateYotei(db, input, sentakuKey: YoteiKey | null): YoteiError | null     // all 7 stages; sentakuKey != null skips only stage 4
kakuninTorokuYotei(db, input, sentakuKey): KakuninTorokuResult
saveYotei(db, input, sentakuKey): SaveResult        // re-runs validateYotei; throws Error for DB-level failures (see below)
checkSakujoYotei(db, sentakuKey: YoteiKey | null): SakujoCheckResult
deleteYotei(db, key): void                           // re-checks the slip guard inside its transaction; throws Error(guard text)
getYoteiIchiran(db, shukkaBi: string | null): readonly YoteiRow[]   // null = all days; "" = no match
getShukkaBiList(db): readonly string[]               // DISTINCT, newest first
getShokiHyojiBi(list, today: "yyyy-MM-dd"): string   // today if in list, else list[0], else ""
selectHyojiBi(list, wanted: string | null, today): string   // wanted if in list, else getShokiHyojiBi
isSonzai(db, key): boolean;  getSakujoFukaRiyu(db, key): string | null
getJufukuKey(db, shukkaBi, keiyakuCd, haigoNo): YoteiKey | null;  getFuriKey(db, shukkaBi, keiyakuCd): YoteiKey   // pure lookups, no write
```

Assumptions that are NOT in the legacy but are needed by the API shape (change the tests only together with the answer to the report):
- Contract / mix text is resolved inside `validateYotei` / `saveYotei` with `getKeiyakuList` / `getHaigoList` + `kakuteiCode` / `getComboError`
  (`@domain/Common/GamenUtil`): Trim, exact match first, then case-insensitive; the master spelling is what is stored and used for the duplicate lookup.
- `saveYotei` re-runs the checks (the legacy relies on the button handler; the siblings do the same for API safety). The legacy's in-transaction
  duplicate re-check (Y:510-514, text without the second line) cannot be reached through a single connection, so it is not tested (see report).
- `yoteiSuryo` is stored by `decimal.Parse(trimmed)` printed with InvariantCulture: leading zeros dropped, typed scale kept. A string-based
  implementation is simplest; do not go through JS `number` ("7.50" must stay "7.50").
- `YoteiRow.yoteiSuryo` is `FormatSuchi(value, 2)` (the grid format `0.00` and the input box show the same text); NULL or blank -> "".
- Exceptions (the screen shows "登録できませんでした。" / "削除できませんでした。" + blank line + "詳細: {message}", `exceptionMessage` in GamenUtil):
  save: number overflow (999 / 99) and "予定がありません（ほかの PC で削除されたかもしれません）" ; delete: the slip guard text.

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = default button **Yes**; delete = default button **No** (Y:152, GU:42-47). Both are Yes/No question boxes.
- Check errors, "select from the list" and guard errors are OK-only warning boxes titled `出荷予定`. Focus + SelectAll go to `field`
  (`ichiran` = the grid; `none` = no focus move, the slip guard, Y:149). Duplicate error focuses the **mix** field, not the contract.
- State kept by the screen: `sentakuKey` (null = new, set = update; the key fields are read-only while set), the selected display date,
  the contract / mix combos. The service never reads the shipment-No text box: delete uses the key of the selected grid row (Y:140).
- After a successful register: reload the date list (`getShukkaBiList` + `selectHyojiBi(list, key.shukkaBi, today)`), reload the grid for that day,
  select the saved row, show its values (state becomes "update"), then the info box `saveResult.infoMessage`.
- After a successful delete: `selectHyojiBi(list, <date selected before>, today)` (falls back to the initial day if that day has no plan left),
  reload the grid, clear the inputs (state "new"; the date box = the displayed day), info box `削除しました。`.
- Changing the display date or pressing "新規" discards the input without asking (U-13).
- Max lengths of the text boxes = `YOTEI_MAX_LENGTH` (so the remarks check is unreachable from the screen, U-10, but the service still enforces it).
- Check, confirm and write are separate calls: the screen calls `kakuninTorokuYotei` -> dialog -> `saveYotei`; `checkSakujoYotei` -> dialog -> `deleteYotei`.

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id in the
test name. A behaviour that cannot be decided from the source goes to the review questions, not into a test.
