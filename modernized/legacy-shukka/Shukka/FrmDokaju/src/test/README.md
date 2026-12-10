# Shukka/FrmDokaju characterization tests

Legacy: `Shukka/FrmDokaju.cs` (D), `FrmDokaju.Db.cs` (DD), `FrmDokaju.Designer.cs` (DG: MaxLength / MaxInputLength, 0.00 format), with
`Common/GamenUtil.cs`, `Common/NyuryokuCheck.cs`, `Common/ShukkaKey.cs`, `Common/DbAccess.cs`, `Common/DbInit.cs`, `Common/DbInitSample.cs`.
Reference spec (summary, source wins): `analysis/legacy-shukka/specs/frm-dokaju.md` (V1-V23, S1-S15, C1-C6, U-1..U-18).
Not ported and not tested: MessageBox / focus / confirm dialogs, grid selection and editing events, Load/Shown wiring, the close button,
the downstream report calculation (`Report/TanniryoCalc`), exception dialogs.

Tests import the not-yet-written service from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Shukka/FrmDokaju`

| File | Pins |
|---|---|
| `validateBatch.test.ts` | DOKAJU_MAX_LENGTH, validateBatchHeader V1-V12: messages, boundaries, trim, full-width rejection, order (RULE-056, 055) |
| `checkMeisai.test.ts` | checkMeisai V13-V19, tolerated decimals of an unchanged value (C5), message digits, row/column of the error, row order (RULE-057, 134, 162) |
| `jufuku.test.ts` | checkBatchNoJufuku V20, checkRuikeiBatchNoJufuku V21 (incl. old-DB duplicates, NULL number, self-exclusion), kakuninTorokuDokaju order and confirm text (RULE-099, 100, 112, 033) |
| `ichiran.test.ts` | getShokiShukkaBi, getShukkaList, getBatchIchiran (order, MAX/numeric-max aggregation, NULLs, orphan batches invisible), next numbers (RULE-163, 033, 034) |
| `hyoji.test.ts` | getShukkaBi / getBatch / getShinkiBatch / changeShinkiShukka: states A/B/C, controls, V22, bins shown, display digits and rounding (RULE-112, 055, 188, 134, 033, 034) |
| `save.test.ts` | saveDokaju: insert, replace-all update, storage forms, round trip of all 66 sample batches, U-4 / U-1 / U-2 / U-9, in-transaction re-checks and rollback (RULE-128, 162, 099, 100, 112) |
| `sakujo.test.ts` | checkSakujoDokaju V23, deleteDokaju, state after delete (RULE-113, 128, 112, 033) |
| `sample.test.ts` | T_DOKAJU sample: 66 batches / 536 rows (hand count), every cell, lists per date (RULE-112, 128, 134, 033) |
| `sampleExpected.ts` | generated tables (independent Python reader of `DbInitSample.cs`; header says so) |
| `support.ts` | in-memory DB helpers (`schemaDb`, `sampleDb`, `miniDb`), inserters, raw readers, `input()` / `mk()` / `grid()` builders, message builders |

Oracle: the C# read by hand. **No .NET / dotnet was run** (user decision). Python was used only to parse the literal sample tables and to check
display digits / counts. There is no recorded fixture, so there is no "equivalence cases executed" counter; each `it` is one hand-derived case
(the sample tests compare against tables, so a missing/short sample fails loudly, never skips).
RULE_REVIEWS.json has no verdict for the FrmDokaju rules (033, 034, 055-057, 099, 100, 112, 113, 128, 134, 162, 163, 188).

## API assumed (all inputs are the screen's strings; `db` first; no MessageBox / Focus / dialogs)
```ts
interface BatchInput { shukkaBi: string; denpyoKey: string /* combo value "001-01-02", "" = none */; ruikeiBatchNo: string; batchNo: string; keiryoJikoku: string; neriRyo: string }
interface MeisaiRow { binNo; binKigo; zairyoMei; zairyoKbn; keiryoKeta: number; setteiChi; keiryoChi; hyomensuiRitsu: string;
                      hyomensuiReadOnly: boolean /* class not 4/5 */; hyoji: { setteiChi: string; keiryoChi: string } /* shown text = the cell Tag */ }
type DokajuField = "shukkaBi"|"denpyoKey"|"ruikeiBatchNo"|"batchNo"|"keiryoJikoku"|"neriRyo"|"meisai"|"ichiran"|"none";
// error = { field, message }; for field "meisai" also { row: number|null, column: "setteiChi"|"keiryoChi"|"hyomensuiRitsu"|null }
BatchHyoji { isShinki; controls: { denpyoEnabled; batchNoReadOnly; ruikeiBatchNoReadOnly; keiryoJikokuReadOnly; neriRyoReadOnly };
             denpyoKey ("" = no selection); shukkaJoho; batchNo; ruikeiBatchNo; keiryoJikoku; neriRyo (all text); rows: MeisaiRow[] }
IchiranRow { keiryoJikoku; ruikeiBatchNo: number|null; denpyoKey; yoteiBangou; denpyoNo: number; batchNo: number; shaBan; genbaMei; haigoNo; neriRyo ("0.00" text) }  // NULL text -> ""
ShukkaItem { denpyoKey; hyoji; shukkaJoho }
```
| Function | Legacy |
|---|---|
| `validateBatchHeader(input)` -> error or null | V1 then CheckBatch (V2-V12) |
| `checkMeisai(rows)` -> `{message,row,column}` or null | CheckMeisai V13-V19 |
| `checkBatchNoJufuku(db,input,isShinki)`, `checkRuikeiBatchNoJufuku(db,input,isShinki)` -> error or null | V20, V21 |
| `kakuninTorokuDokaju(db,input,rows,isShinki)` -> `{ok:true,confirmMessage}` or `{ok:false,error}` | Toroku up to Confirm; order V1, header, grid, V20, V21; grid errors carry `field:"meisai"` |
| `saveDokaju(db,input,rows,isShinki)` -> `{ok:true,denpyoKey,batchNo:number}`; **throws** `Error(message)` | SaveBatch. Skips rows with blank settei; re-checks inside the transaction with the legacy exception texts; does NOT re-run V1-V21 |
| `checkSakujoDokaju(db,{shukkaBi,denpyoKey,batchNo},isShinki)` -> `{ok:true,denpyoKey,batchNo,confirmMessage}` or `{ok:false,error:{field:"ichiran",...}}`; `deleteDokaju(db,shukkaBi,denpyoKey,batchNo)` | V23, DeleteBatch (single DELETE, no guard) |
| `getShokiShukkaBi(db,today)`, `getShukkaList(db,shukkaBi)`, `getBatchIchiran(db,shukkaBi)`, `getNextRuikeiBatchNo(db,shukkaBi)`, `getNextBatchNo(db,shukkaBi,denpyoKey)` | S1, S2, S3, S8, S9 |
| `getShukkaBi(db,shukkaBi)` -> `{shukkaBi,shukkaList,ichiran,batch}` | ShowShukkaBi (batch = state C of the first list row, else state A) |
| `getBatch(db,shukkaBi,denpyoKey,batchNo)` -> BatchHyoji | YomuBatch + ShowBatch (state C; also used after a save) |
| `getShinkiBatch(db,shukkaBi,denpyoKey)` -> `{ok:true,batch}` or `{ok:false,error:{field:"shukkaBi",message}}` | btnShinki V22 + ShowShinkiBatch (state B) |
| `changeShinkiShukka(db,shukkaBi,denpyoKey,isShinki)` -> `{shukkaJoho,batchNo:string|null}` | ChangeShinkiShukka (null = leave the box alone) |
| `DOKAJU_MAX_LENGTH` (constants.ts) | DG MaxLength / MaxInputLength |

Display text: settei/keiryo = `max(KEIRYO_KETA, real decimals)` digits (trailing zeros of the stored value do not count), rate = 1 decimal, amount = 2 decimals.
Messages are returned as is (`\n` inside V20 / V21). `controls` literals per state are in `hyoji.test.ts` (STATE_A / B / C).
`DbAccess` must store `Dec` with the scale of the typed text (`"614.0"` stays `"614.0"`, `"0614"` becomes `"614"`): pass strings (README of DbAccess, D2).

## Handover to the screen layer (not part of the service types)
- Confirm dialogs: register = default button **Yes** (`Confirm(msg)`, D:214); delete = default button **No** (`Confirm(msg, true)`, D:236). Info boxes `登録しました。` / `削除しました。`.
- Warning boxes (all check errors, V22, V23) are OK-only; focus: `field` = that box (`denpyoKey` = the combo, `shukkaBi` = date picker, `ichiran` = the batch list,
  `meisai` = the grid cell `row`/`column`; V19 row 0 / settei, no focus when there are no rows, `none` = no focus). Text boxes are SelectAll-ed.
- Screen state held by the screen: `isShinki`. State A (no batch that day): combo unselected+disabled, batch no / cumulative no empty+read-only, time and amount boxes stay
  editable (U-10), grid empty; registering stops at V1. State B (`getShinkiBatch`): combo enabled, the voucher shown before is pre-selected, then `changeShinkiShukka` on each user change
  (overwrites the batch no, U-8). State C (`getBatch`): combo disabled, batch no read-only, cumulative no editable. Register success: re-read the list, `getBatch` of the saved key, info box.
  Delete success: `getShukkaBi` again (first batch or state A). Date change / row select / 新規 / voucher change discard typed values without asking (U-6).
- Exceptions: the screen shows `{context message}\n\n詳細: {Error.message}`; contexts `動荷重の一覧を読み込めませんでした。` / `伝票の情報を読み込めませんでした。` / `バッチを追加できませんでした。` /
  `登録できませんでした。` / `削除できませんでした。` / `バッチを読み込めませんでした。`. A failure while re-reading after a successful save still shows `登録できませんでした。` (U-3).
- The API layer should call `kakuninTorokuDokaju` / `checkSakujoDokaju` right before `saveDokaju` / `deleteDokaju` (the legacy checks and the write are separate steps; delete has no re-check).
- Grid cells: settei / keiryo MaxInputLength 10, rate 4; text boxes 3 / 2 / 5 / 5 (not enforced by the service).
- The rate cell is read-only (not hidden) for classes other than 4/5 and still shows / saves a stored value (U-9).

## Adding a case
Add a row to the nearest `it.each` table (label, literal input, literal expected), cite the C# file:line in a comment, and put the RULE id in the test name.
Build rows with `grid({ 4: { setteiChi: "698", keiryoChi: "693", hyomensuiRitsu: "2.6" } })` (`hyoji` defaults to the same texts = "unchanged"; pass `hyoji: { setteiChi: "" }`
to model a typed new value). A behaviour that cannot be decided from the source goes to the review questions, not into a test (use `it.todo`).
