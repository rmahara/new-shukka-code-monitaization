# Verification: legacy-shukka

Written by `scripts/proof_pack.py` on 2026-12-10 01:08 UTC. Each module's verdict is computed from the evidence files by the fixed rules at the end of this page. No model's opinion is part of it.

**Overall: NOT PROVEN** (1 partly proven, 3 not proven)


Legacy source: `legacy/legacy-shukka`. Could it run here: yes. The source was checked by modification time, and no version-control tool was run.

| Module | Track | Verdict | Tests executed | Failed | P0 rules tested | Same behavior | Fresh inputs |
|---|---|---|---|---|---|---|---|
| Common | rewrite | **NOT PROVEN** | 4826 | 0 | 17 of 17 | FAIL | FAIL |
| Master | rewrite | **NOT PROVEN** | 939 | 0 | 5 of 5 | pass | FAIL |
| Report | rewrite | **NOT PROVEN** | 1217 | 0 | 10 of 10 | FAIL | FAIL |
| Shukka | rewrite | **PARTLY PROVEN** | 915 | 0 | 2 of 2 | not proven | not proven |

## Common: NOT PROVEN

Track: rewrite. Folder: `modernized/legacy-shukka/Common`. Checked 2026-12-10 01:08 UTC.

**What is missing or wrong**

- Tests ran: 5 test(s) were skipped with no reason given (4826 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.
- Same behavior: 10 of 10 development case(s) executed: 6 same, 4 differ, 0 missing; comparator self-check passed.
- Fresh inputs: 12 fresh comparison(s) differ and 0 are missing (of 16): C-F01: The outputs first differ at line 164, byte 2202.; C-F03: The outputs first differ at line 548, byte 6834.; C-F05: The outputs first differ at line 92, byte 1215.; C-F06: The outputs first differ at line 308, byte 4180.; C-F07: The outputs first differ at line 55, byte 805. ... and 7 more (see VERIFICATION.json)
- Canary: No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail.

**What passed**

- Rules traced: All 17 P0 rule(s) this module answers for are backed by a test that ran and passed.
- Source untouched: legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run.

| Check | Result | Detail |
|---|---|---|
| Tests ran | not proven | 5 test(s) were skipped with no reason given (4826 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml. |
| Rules traced | pass | All 17 P0 rule(s) this module answers for are backed by a test that ran and passed. |
| Same behavior | FAIL | 10 of 10 development case(s) executed: 6 same, 4 differ, 0 missing; comparator self-check passed. |
| Fresh inputs | FAIL | 12 fresh comparison(s) differ and 0 are missing (of 16): C-F01: The outputs first differ at line 164, byte 2202.; C-F03: The outputs first differ at line 548, byte 6834.; C-F05: The outputs first differ at line 92, byte 1215.; C-F06: The outputs first differ at line 308, byte 4180.; C-F07: The outputs first differ at line 55, byte 805. ... and 7 more (see VERIFICATION.json) |
| Canary | not proven | No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail. |
| Source untouched | pass | legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run. |

tests executed: 4826, failed 0, skipped 5

- unit tests (vitest, per sub-module): `npx vitest run modernized/legacy-shukka/<top>/<sub> --reporter=junit (one run per sub-module)` (from result files): 4826 executed, 0 failed, 5 skipped, 11 result files written 2026-12-09 07:37 UTC. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.

### P0 business rules

| Rule | Name | Confidence | Result | Tests | Code | A test that names it |
|---|---|---|---|---|---|---|
| RULE-001 | Slip number and cumulative count assignment | Medium | tested | 7 | 1 | `modernized/legacy-shukka/Common/ShukkaKey/src/test/shukkaKey.test.ts:3` |
| RULE-002 | Half-up (away from zero) rounding | High | tested | 27 | 4 | `modernized/legacy-shukka/Common/Marume/src/test/marume.test.ts:1` |
| RULE-003 | Distribute unit quantity by blend ratio per material class | Medium | tested | 0 | 0 |  |
| RULE-004 | Cumulative delivery volume (Ruikei) | High | tested | 0 | 0 |  |
| RULE-005 | Water-cement ratio | High | tested | 0 | 0 |  |
| RULE-006 | Water-binder ratio | High | tested | 0 | 0 |  |
| RULE-007 | Forward surface-water correction (aggregate and water) | Medium | tested | 0 | 0 |  |
| RULE-008 | Reverse calculation from measured weights | Medium | tested | 0 | 0 |  |
| RULE-009 | Reverse mix value as volume-weighted average over batches | High | tested | 0 | 0 |  |
| RULE-010 | Forward calculation: plan value to setting value | Medium | tested | 0 | 0 |  |
| RULE-011 | Unit quantity [A]/[B] calculation | High | tested | 0 | 0 |  |
| RULE-012 | Judgement: average unit quantity B vs A and pass/fail | Medium | tested | 0 | 0 |  |
| RULE-041 | Plan with shipment results cannot be deleted | High | tested | 0 | 0 |  |
| RULE-042 | Recipe deletion guard and cascade | High | tested | 0 | 0 |  |
| RULE-043 | Registration requires a consistent 'reflect to unit quantity' result | Medium | tested | 0 | 0 |  |
| RULE-044 | Contract deletion blocked when in use | High | tested | 0 | 0 |  |
| RULE-107 | Mix deletion guard and cascade | High | tested | 0 | 0 |  |

### Development cases, judged again

10 of 10 executed: 6 same, 4 differ, 0 missing.
- dbAccess: The outputs first differ at line 438, byte 4707.
- dbHojo: The outputs first differ at line 89, byte 918.
- dbInit: The outputs first differ at line 45, byte 759.
- nyuryokuCheck: The outputs first differ at line 4440, byte 53107.

Inputs left out of the fresh check: Report: 28 桁超の decimal・桁あふれ・'.5' '5.' などの書式・負のキー書式は、新旧で差が出る領域。fresh では避けた(差は EQUIVALENCE に記録済みで未承認); Common F16: SUM(CAST AS NUMERIC) の REAL セルは legacy ハーネスが出力できず比較不能; Common dbInit: legacy の DbAccess.Query が pragma_table_info('M_BIN') で例外(原因未調査)。M_BIN の構造は比較できていない; Report と Common の fresh は、差が出ない領域に限った入力を含む。破損レコード(書式不正)の網羅はしていない; レイアウト・PDF の描画は新旧比較の対象外(座標ゴールデンのテストで確認)

### Fresh inputs

16 new input(s) counted from 16 comparison(s) executed: 4 same, 12 differ, 0 missing.

### Waiting for a person

Claude never ticks these. A person decides them.

- [ ] `docs/phase2-notes.md` に、確認できたことと、確認できていないこと(PDF の見た目、画面操作)が書かれている [Phase 5 exit criterion]

### What this does not prove

- It does not prove behavior on inputs nobody tried: the equivalence cases and the fresh inputs are samples, not the whole input space.
- It does not cover speed, capacity, security, concurrency, or anything the tests and cases do not exercise.
- It traces only the rules that were extracted: behavior nobody wrote down as a rule has no rule to trace.
- A test that names a rule shows the rule is mentioned, not that the test is a good one. The canary shows only that some test can fail.
- It does not replace the review and sign-off of the people who own the system.

## Master: NOT PROVEN

Track: rewrite. Folder: `modernized/legacy-shukka/Master`. Checked 2026-12-10 01:08 UTC.

**What is missing or wrong**

- Tests ran: 2 test(s) were skipped with no reason given (939 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.
- Fresh inputs: 2 fresh comparison(s) differ and 0 are missing (of 13): M-F01: The outputs first differ at line 4, byte 31.; M-F03: The outputs first differ at line 103, byte 2875.
- Canary: No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail.

**What passed**

- Rules traced: All 5 P0 rule(s) this module answers for are backed by a test that ran and passed.
- Same behavior: 1 of 1 development case(s) executed: 1 same, 0 differ, 0 missing; comparator self-check passed.
- Source untouched: legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run.

| Check | Result | Detail |
|---|---|---|
| Tests ran | not proven | 2 test(s) were skipped with no reason given (939 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml. |
| Rules traced | pass | All 5 P0 rule(s) this module answers for are backed by a test that ran and passed. |
| Same behavior | pass | 1 of 1 development case(s) executed: 1 same, 0 differ, 0 missing; comparator self-check passed. |
| Fresh inputs | FAIL | 2 fresh comparison(s) differ and 0 are missing (of 13): M-F01: The outputs first differ at line 4, byte 31.; M-F03: The outputs first differ at line 103, byte 2875. |
| Canary | not proven | No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail. |
| Source untouched | pass | legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run. |

tests executed: 939, failed 0, skipped 2

- unit tests (vitest, per sub-module): `npx vitest run modernized/legacy-shukka/<top>/<sub> --reporter=junit (one run per sub-module)` (from result files): 939 executed, 0 failed, 2 skipped, 4 result files written 2026-12-09 07:37 UTC. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.

### P0 business rules

| Rule | Name | Confidence | Result | Tests | Code | A test that names it |
|---|---|---|---|---|---|---|
| RULE-003 | Distribute unit quantity by blend ratio per material class | Medium | tested | 88 | 3 | `modernized/legacy-shukka/Master/FrmHaigo/src/test/hanei.test.ts:2` |
| RULE-042 | Recipe deletion guard and cascade | High | tested | 13 | 1 | `modernized/legacy-shukka/Master/FrmHaigo/src/test/sakujo.test.ts:2` |
| RULE-043 | Registration requires a consistent 'reflect to unit quantity' result | Medium | tested | 23 | 4 | `modernized/legacy-shukka/Master/FrmHaigo/src/test/hanei.test.ts:3` |
| RULE-044 | Contract deletion blocked when in use | High | tested | 29 | 1 | `modernized/legacy-shukka/Master/FrmKeiyaku/src/test/sakujo.test.ts:2` |
| RULE-107 | Mix deletion guard and cascade | High | tested | 14 | 1 | `modernized/legacy-shukka/Master/FrmHaigo/src/test/sakujo.test.ts:2` |

### Development cases, judged again

1 of 1 executed: 1 same, 0 differ, 0 missing.

Inputs left out of the fresh check: Report: 28 桁超の decimal・桁あふれ・'.5' '5.' などの書式・負のキー書式は、新旧で差が出る領域。fresh では避けた(差は EQUIVALENCE に記録済みで未承認); Common F16: SUM(CAST AS NUMERIC) の REAL セルは legacy ハーネスが出力できず比較不能; Common dbInit: legacy の DbAccess.Query が pragma_table_info('M_BIN') で例外(原因未調査)。M_BIN の構造は比較できていない; Report と Common の fresh は、差が出ない領域に限った入力を含む。破損レコード(書式不正)の網羅はしていない; レイアウト・PDF の描画は新旧比較の対象外(座標ゴールデンのテストで確認)

### Fresh inputs

13 new input(s) counted from 13 comparison(s) executed: 11 same, 2 differ, 0 missing.

### Waiting for a person

Claude never ticks these. A person decides them.

- [ ] `docs/phase2-notes.md` に、確認できたことと、確認できていないこと(PDF の見た目、画面操作)が書かれている [Phase 5 exit criterion]

### What this does not prove

- It does not prove behavior on inputs nobody tried: the equivalence cases and the fresh inputs are samples, not the whole input space.
- It does not cover speed, capacity, security, concurrency, or anything the tests and cases do not exercise.
- It traces only the rules that were extracted: behavior nobody wrote down as a rule has no rule to trace.
- A test that names a rule shows the rule is mentioned, not that the test is a good one. The canary shows only that some test can fail.
- It does not replace the review and sign-off of the people who own the system.

## Report: NOT PROVEN

Track: rewrite. Folder: `modernized/legacy-shukka/Report`. Checked 2026-12-10 01:08 UTC.

**What is missing or wrong**

- Same behavior: 20 of 20 development case(s) executed: 0 same, 20 differ, 0 missing; comparator self-check passed.
- Fresh inputs: 43 fresh comparison(s) differ and 0 are missing (of 43): nonyusho-fresh-01-ruikei-spec: The outputs first differ at line 1, byte 1.; nonyusho-fresh-02-ruikei-order: The outputs first differ at line 1, byte 1.; nonyusho-fresh-03-mizucement: The outputs first differ at line 1, byte 1.; nonyusho-fresh-04-mizuketsugo: The outputs first differ at line 1, byte 1.; nonyusho-fresh-05-yobika…
- Canary: No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail.

**What passed**

- Tests ran: 1217 test(s) executed, 0 failed, 0 skipped. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.
- Rules traced: All 10 P0 rule(s) this module answers for are backed by a test that ran and passed.
- Source untouched: legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run.

| Check | Result | Detail |
|---|---|---|
| Tests ran | pass | 1217 test(s) executed, 0 failed, 0 skipped. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml. |
| Rules traced | pass | All 10 P0 rule(s) this module answers for are backed by a test that ran and passed. |
| Same behavior | FAIL | 20 of 20 development case(s) executed: 0 same, 20 differ, 0 missing; comparator self-check passed. |
| Fresh inputs | FAIL | 43 fresh comparison(s) differ and 0 are missing (of 43): nonyusho-fresh-01-ruikei-spec: The outputs first differ at line 1, byte 1.; nonyusho-fresh-02-ruikei-order: The outputs first differ at line 1, byte 1.; nonyusho-fresh-03-mizucement: The outputs first differ at line 1, byte 1.; nonyusho-fresh-04-mizuketsugo: The outputs first differ at line 1, byte 1.; nonyusho-fresh-05-yobikata: The output… |
| Canary | not proven | No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail. |
| Source untouched | pass | legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run. |

tests executed: 1217, failed 0, skipped 0

- unit tests (vitest, per sub-module): `npx vitest run modernized/legacy-shukka/<top>/<sub> --reporter=junit (one run per sub-module)` (from result files): 1217 executed, 0 failed, 0 skipped, 6 result files written 2026-12-09 07:37 UTC. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.

### P0 business rules

| Rule | Name | Confidence | Result | Tests | Code | A test that names it |
|---|---|---|---|---|---|---|
| RULE-003 | Distribute unit quantity by blend ratio per material class | Medium | tested | 2 | 0 | `modernized/legacy-shukka/Report/TanniryoYomikomi/src/test/yomikomiParts.test.ts:4` |
| RULE-004 | Cumulative delivery volume (Ruikei) | High | tested | 11 | 0 | `modernized/legacy-shukka/Report/Nonyusho/src/test/nonyushoData.test.ts:2` |
| RULE-005 | Water-cement ratio | High | tested | 10 | 0 | `modernized/legacy-shukka/Report/Nonyusho/src/test/nonyushoData.test.ts:2` |
| RULE-006 | Water-binder ratio | High | tested | 10 | 0 | `modernized/legacy-shukka/Report/Nonyusho/src/test/nonyushoData.test.ts:2` |
| RULE-007 | Forward surface-water correction (aggregate and water) | Medium | tested | 21 | 3 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanRoundTrip.test.ts:2` |
| RULE-008 | Reverse calculation from measured weights | Medium | tested | 24 | 1 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanBatches.test.ts:1` |
| RULE-009 | Reverse mix value as volume-weighted average over batches | High | tested | 13 | 1 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanBatches.test.ts:1` |
| RULE-010 | Forward calculation: plan value to setting value | Medium | tested | 43 | 2 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanBatches.test.ts:1` |
| RULE-011 | Unit quantity [A]/[B] calculation | High | tested | 38 | 2 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanBatches.test.ts:87` |
| RULE-012 | Judgement: average unit quantity B vs A and pass/fail | Medium | tested | 41 | 1 | `modernized/legacy-shukka/Report/TanniryoCalc/src/test/keisanBatches.test.ts:87` |

### Development cases, judged again

20 of 20 executed: 0 same, 20 differ, 0 missing.
- nonyusho-db-dates: The outputs first differ at line 1, byte 1.
- nonyusho-db-haigoretsu: The outputs first differ at line 1, byte 1.
- nonyusho-db-notfound: The outputs first differ at line 1, byte 1.
- nonyusho-db-ruikei: The outputs first differ at line 1, byte 1.
- nonyusho-db-values: The outputs first differ at line 1, byte 1.
- nonyusho-pure-extreme: The outputs first differ at line 1, byte 1.
- nonyusho-pure-ketsugozai: The outputs first differ at line 1, byte 1.
- nonyusho-pure-mizucement: The outputs first differ at line 1, byte 1.
- nonyusho-pure-parse: The outputs first differ at line 1, byte 1.
- nonyusho-pure-ruikei: The outputs first differ at line 1, byte 1.
- nonyusho-sample-all: The outputs first differ at line 1, byte 1.
- tanniryo-sakusei: The outputs first differ at line 1, byte 1.
- tanniryo-sakusei-raw: The outputs first differ at line 1, byte 1.
- tanniryo-sakusei-sql: The outputs first differ at line 1, byte 1.
- tanniryo-sakusei-sql-raw: The outputs first differ at line 1, byte 1.
- tanniryo-keisan: The outputs first differ at line 1, byte 1.
- tanniryo-keisan-raw: The outputs first differ at line 1, byte 1.
- tanniryo-format: The outputs first differ at line 1, byte 1.
- tanniryo-list: The outputs first differ at line 1, byte 1.
- tanniryo-binretsu: The outputs first differ at line 1, byte 1.

Inputs left out of the fresh check: Report: 28 桁超の decimal・桁あふれ・'.5' '5.' などの書式・負のキー書式は、新旧で差が出る領域。fresh では避けた(差は EQUIVALENCE に記録済みで未承認); Common F16: SUM(CAST AS NUMERIC) の REAL セルは legacy ハーネスが出力できず比較不能; Common dbInit: legacy の DbAccess.Query が pragma_table_info('M_BIN') で例外(原因未調査)。M_BIN の構造は比較できていない; Report と Common の fresh は、差が出ない領域に限った入力を含む。破損レコード(書式不正)の網羅はしていない; レイアウト・PDF の描画は新旧比較の対象外(座標ゴールデンのテストで確認)

### Fresh inputs

30 new input(s) counted from 43 comparison(s) executed: 0 same, 43 differ, 0 missing.

### Waiting for a person

Claude never ticks these. A person decides them.

- [ ] `docs/phase2-notes.md` に、確認できたことと、確認できていないこと(PDF の見た目、画面操作)が書かれている [Phase 5 exit criterion]

### What this does not prove

- It does not prove behavior on inputs nobody tried: the equivalence cases and the fresh inputs are samples, not the whole input space.
- It does not cover speed, capacity, security, concurrency, or anything the tests and cases do not exercise.
- It traces only the rules that were extracted: behavior nobody wrote down as a rule has no rule to trace.
- A test that names a rule shows the rule is mentioned, not that the test is a good one. The canary shows only that some test can fail.
- It does not replace the review and sign-off of the people who own the system.

## Shukka: PARTLY PROVEN

Track: rewrite. Folder: `modernized/legacy-shukka/Shukka`. Checked 2026-12-10 01:08 UTC.

**What is missing or wrong**

- Tests ran: 3 test(s) were skipped with no reason given (915 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.
- Same behavior: No equivalence cases were recorded: the new code was never compared with the legacy output.
- Fresh inputs: The fresh-input check was not run: no equivalence/fresh-cases.json.
- Canary: No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail.

**What passed**

- Rules traced: All 2 P0 rule(s) this module answers for are backed by a test that ran and passed.
- Source untouched: legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run.

| Check | Result | Detail |
|---|---|---|
| Tests ran | not proven | 3 test(s) were skipped with no reason given (915 executed, 0 failed). Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml. |
| Rules traced | pass | All 2 P0 rule(s) this module answers for are backed by a test that ran and passed. |
| Same behavior | not proven | No equivalence cases were recorded: the new code was never compared with the legacy output. |
| Fresh inputs | not proven | The fresh-input check was not run: no equivalence/fresh-cases.json. |
| Canary | not proven | No canary is recorded (a deliberate one-line break that makes tests fail), so the tests were never shown able to fail. |
| Source untouched | pass | legacy/legacy-shukka is untouched: no file changed after the analysis started (409 files compared). Checked by modification time, and no version-control tool was run. |

tests executed: 915, failed 0, skipped 3

- unit tests (vitest, per sub-module): `npx vitest run modernized/legacy-shukka/<top>/<sub> --reporter=junit (one run per sub-module)` (from result files): 915 executed, 0 failed, 3 skipped, 3 result files written 2026-12-09 07:37 UTC. Note: Sub-modules were run separately; src/server handler tests: junit/src_server.xml.

### P0 business rules

| Rule | Name | Confidence | Result | Tests | Code | A test that names it |
|---|---|---|---|---|---|---|
| RULE-001 | Slip number and cumulative count assignment | Medium | tested | 41 | 5 | `modernized/legacy-shukka/Shukka/FrmJisseki/src/test/ichiran.test.ts:2` |
| RULE-041 | Plan with shipment results cannot be deleted | High | tested | 26 | 3 | `modernized/legacy-shukka/Shukka/FrmYotei/src/test/sakujo.test.ts:2` |

Inputs left out of the fresh check: Report: 28 桁超の decimal・桁あふれ・'.5' '5.' などの書式・負のキー書式は、新旧で差が出る領域。fresh では避けた(差は EQUIVALENCE に記録済みで未承認); Common F16: SUM(CAST AS NUMERIC) の REAL セルは legacy ハーネスが出力できず比較不能; Common dbInit: legacy の DbAccess.Query が pragma_table_info('M_BIN') で例外(原因未調査)。M_BIN の構造は比較できていない; Report と Common の fresh は、差が出ない領域に限った入力を含む。破損レコード(書式不正)の網羅はしていない; レイアウト・PDF の描画は新旧比較の対象外(座標ゴールデンのテストで確認)

### Waiting for a person

Claude never ticks these. A person decides them.

- [ ] `docs/phase2-notes.md` に、確認できたことと、確認できていないこと(PDF の見た目、画面操作)が書かれている [Phase 5 exit criterion]

### What this does not prove

- It does not prove behavior on inputs nobody tried: the equivalence cases and the fresh inputs are samples, not the whole input space.
- It does not cover speed, capacity, security, concurrency, or anything the tests and cases do not exercise.
- It traces only the rules that were extracted: behavior nobody wrote down as a rule has no rule to trace.
- A test that names a rule shows the rule is mentioned, not that the test is a good one. The canary shows only that some test can fail.
- It does not replace the review and sign-off of the people who own the system.

## Sign-off

A person fills this in. Claude leaves it blank.

| | |
|---|---|
| Name | ________________ |
| Role | ________________ |
| Date | __________ |
| Decision | accept / accept with conditions / reject |

## How each verdict is computed

PROVEN needs every check to pass: the six below, and for an uplift three more (7 to 9). NOT PROVEN when any check fails. PARTLY PROVEN when nothing failed but a check could not pass.

1. Tests ran: at least one test executed in a fresh run, none failed, none was skipped without a reason, and every result file is newer than the code. The counts must be read by this script from result files or a saved raw runner log; counts only typed in cannot reach PROVEN.
2. Rules traced (rewrite and reimagine): every P0 rule the module answers for is backed by a test that ran and passed: its id is in the test or class name of a result this script parsed, or a test file names it on a line not marked skipped or pending and that file's class ran and passed. A rule named only by skipped, pending or failing tests is named, not run; one only the notes name is claimed. Neither is tested.
3. Same behavior: the development cases, judged again by compare.py, executed at least one case and none differs or is missing (a difference a person approved is allowed and listed); for an uplift, no regression, no new failure, no missing test and no drop in executed tests against BASELINE.md.
4. Fresh inputs: at least 10 new inputs, none with the same output as a development case, ran on the legacy and the new code with no difference. Needed whenever the legacy could run here; when it could not, the proof is trace-based and the best verdict is PARTLY PROVEN.
5. Canary: a deliberate one-line break whose own result file or saved runner log shows failing tests. A line in the notes is a claim.
6. Source untouched: no file under legacy/<system> is newer than the analysis (PREFLIGHT.md), by a plain file walk; no version-control tool is run.
7. Baseline measured (uplift): the old version's numbers in BASELINE.md come from per-test result files, a per-test results file or a raw runner log that this script parsed (in analysis/<system>/baseline/, or on a Recorded: or Machine-readable: line of BASELINE.md), and the typed table agrees with them. A table typed by hand, or sources that disagree, cannot reach PROVEN.
8. Tests kept (uplift): no test file of the untouched legacy tree is missing from the working copy, no more than 25% of them changed, and the legacy tree has test files to compare against (walked by file, no process is run). The list is for a person to review; weakened assertions cannot be detected, only that files changed.
9. Deltas covered (uplift): every Behavioral-silent delta in DELTA_CATALOG.md has its site's file named, as a whole word, by some test file of the working copy. A name is not proof that the test exercises the change.
Open questions, unticked criteria and the sign-off are for a person. They never change the verdict.
A folder that holds only test code and the files that build it is test tooling: it is listed, not judged, and not counted.
