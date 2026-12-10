# Common/GamenUtil characterization tests

Legacy: `Common/GamenUtil.cs` (Check*, SuchiKetaSetsumei, GetKyoyoShosuKeta, ToHizuke, ShowException body), `Common/CodeComboRendo.cs`
(state transitions only), `Common/ComboList.cs`, `Common/GamenFont.cs` (constants only). Not ported and not tested: MessageBox / focus,
BindCombo, SelectCombo, SelectIchiranRow, FocusCell, SetSuchiCell, ToHizukeMojiretsu, GetHaniNaiHizuke, SetHizuke, SetCellReadOnly,
GamenFont.Tekiyo and friends.

Tests import the not-yet-written port from `../main/index`; until it exists every file fails with "Cannot find module" on purpose.

Run (repo root): `npx vitest run modernized/legacy-shukka/Common/GamenUtil`

| File | Pins |
|---|---|
| `src/test/checkText.test.ts` | checkMojiretsu, checkCode, checkSuchi, suchiKetaSetsumei (RULE-072, 073, 075, 076) |
| `src/test/checkFormat.test.ts` | checkDate, checkTime, checkCombo (RULE-077, 074, 075, 070) |
| `src/test/misc.test.ts` | getKyoyoShosuKeta, toHizuke, exceptionMessage, font constants (RULE-071, 022, 168, 167, 038) |
| `src/test/codeCombo.test.ts` | findComboIndex, kakuteiCode, getComboError, selectComboItem (RULE-014, 115, 065, 130) |
| `src/test/comboList.test.ts` | getKeiyakuList, getHaigoList on in-memory DBs (RULE-164, 165) |

Oracle: the C# read by hand, plus a .NET 10 probe for DateTime.TryParseExact, Char.IsWhiteSpace, OrdinalIgnoreCase and
string.Length facts (noted in the file headers). Expected values are literals; no test reuses implementation code.

Adding a case: add a row to the nearest `it.each` table (label, input, expected literal), cite the C# file:line in a comment, and put the
RULE id in the test name. A behavior that cannot be decided from the source goes to the review questions, not into a test.
