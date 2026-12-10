// FrmDokaju bin grid check: checkMeisai(rows) -> { message, row, column } | null   (V13..V19; first failing row wins)
//   RULE-057 (per-bin row validation), RULE-162 (a bin with blank settei is not registered), RULE-134 (surface water, aggregate only in the UI)
// Oracle: CheckMeisai D:567-589, GetGyoError D:595-623, GetChiError D:629-640, GetHyomensuiError D:643-650, CellText D:661-664 (Trim),
// GamenUtil.GetKyoyoShosuKeta GU:229-236, NyuryokuCheck.IsSuchi NC:36-52, GetShosuKeta NC:114-128 (trailing zeros not counted).
// `row` = index in the array passed in; `column` = the cell to focus (V19: row 0 / setteiChi when rows exist, null / null when there are none, D:582-585).
// The message digit count is the TOLERATED decimals k (D:610, 616), not the bin's KEIRYO_KETA (differs from FrmHaigo).
import { describe, expect, it } from "vitest";
import { checkMeisai } from "../main/index";
import { chiMessage, chiRequired, grid, hyomensuiMessage, hyomensuiOnly, mk, MSG, okGrid, patch } from "./support";

describe("V19 no bin has input (checked last, after every row passed)", () => {
  it("RULE-057 all rows blank -> V19, focus row 0 settei", () => {
    expect(checkMeisai(grid())).toEqual({ message: MSG.noInput, row: 0, column: "setteiChi" });
  });
  it("RULE-057 no rows at all -> V19 with no focus target", () => {
    expect(checkMeisai([])).toEqual({ message: MSG.noInput, row: null, column: null });
  });
  it("RULE-057 whitespace-only cells (incl. U+3000) count as blank -> V19", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "  ", keiryoChi: "　", hyomensuiRitsu: " " } }))).toEqual({ message: MSG.noInput, row: 0, column: "setteiChi" });
  });
  it("RULE-057 one valid row is enough; blank rows before and after it are fine (RULE-162)", () => {
    expect(checkMeisai(okGrid())).toBeNull();
  });
  it("RULE-057 settei 0 and keiryo 0 are accepted (no minimum; U-12)", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "0", keiryoChi: "0" } }))).toBeNull();
    expect(checkMeisai(grid({ 7: { setteiChi: "0.0", keiryoChi: "0.0" } }))).toBeNull();
  });
});

describe("V13 surface water without settei/keiryo", () => {
  it("RULE-057 blank settei+keiryo, hyomensui filled -> message with the material name, focus settei of that row", () => {
    expect(checkMeisai(grid({ 4: { hyomensuiRitsu: "2.5" } }))).toEqual({ message: hyomensuiOnly("陸砂"), row: 3, column: "setteiChi" });
  });
  it("RULE-057 V13 is reported even when another row has valid input (the scan is per row, V19 is last)", () => {
    expect(checkMeisai(grid({ 1: { setteiChi: "5", keiryoChi: "5" }, 4: { hyomensuiRitsu: "2.5" } }))).toEqual({
      message: hyomensuiOnly("陸砂"), row: 3, column: "setteiChi",
    });
  });
  it("RULE-057 V13 fires for ANY filled hyomensui text, even an invalid one (no format check on that path)", () => {
    expect(checkMeisai(grid({ 4: { hyomensuiRitsu: "abc" } }))).toEqual({ message: hyomensuiOnly("陸砂"), row: 3, column: "setteiChi" });
  });
  it("RULE-057 the material name is the cell text as is, not trimmed", () => {
    const rows = [mk(4, { zairyoMei: "　陸砂 ", hyomensuiRitsu: "1" })];
    expect(checkMeisai(rows)?.message).toBe("　陸砂 の表面水率を入れるときは、設定値と計量値も入力してください。");
  });
});

describe("V14-V15 settei", () => {
  it("RULE-057 V14 settei blank, keiryo filled", () => {
    expect(checkMeisai(grid({ 4: { keiryoChi: "5" } }))).toEqual({ message: chiRequired("陸砂", "設定値"), row: 3, column: "setteiChi" });
  });
  it.each([
    // [bin, text, k = the bin's keta (new value, no tag), valid?]
    [4, "99999", 0, true], [4, "0", 0, true], [4, "100000", 0, false], [4, "12.5", 0, false], [4, "1.0", 0, false],
    [4, "-1", 0, false], [4, "abc", 0, false], [4, "1e3", 0, false], [4, ".5", 0, false], [4, "5.", 0, false], [4, "１", 0, false],
    [7, "99999.9", 1, true], [7, "12.34", 1, false], [7, "0.0", 1, true], [7, "123456.1", 1, false],
    [11, "3.06", 2, true], [11, "1.234", 2, false], [11, "99999.99", 2, true],
  ] as const)("RULE-057 bin %i settei '%s' (keta %i) valid=%s", (bin, text, k, valid) => {
    const rows = grid({ [bin]: { setteiChi: text, keiryoChi: "1", hyoji: { setteiChi: "" } } }); // "" = edited since display (no tag)
    const row = ALL_INDEX(bin);
    expect(checkMeisai(rows)).toEqual(valid ? null : { message: chiMessage(SAMPLE(bin), "設定値", k), row, column: "setteiChi" });
  });
  it("RULE-057 settei is checked before keiryo: both bad -> settei", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "x", keiryoChi: "y" } }))?.column).toBe("setteiChi");
  });
  it("RULE-057 settei is Trim-ed before the check", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "  698 ", keiryoChi: "693" } }))).toBeNull();
  });
});

describe("V16-V17 keiryo", () => {
  it("RULE-057 V16 keiryo blank, settei filled -> focus keiryo", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "5" } }))).toEqual({ message: chiRequired("陸砂", "計量値"), row: 3, column: "keiryoChi" });
  });
  it.each([
    [4, "12.5", 0], [4, "100000", 0], [7, "1.25", 1], [11, "1.234", 2], [11, "abc", 2],
  ] as const)("RULE-057 V17 bin %i keiryo '%s' invalid -> message with k = %i", (bin, text, k) => {
    const rows = grid({ [bin]: { setteiChi: "1", keiryoChi: text, hyoji: { keiryoChi: "" } } }); // "" = edited since display (no tag)
    expect(checkMeisai(rows)).toEqual({ message: chiMessage(SAMPLE(bin), "計量値", k), row: ALL_INDEX(bin), column: "keiryoChi" });
  });
});

describe("C5 tolerated decimals of an unchanged stored value (GetKyoyoShosuKeta)", () => {
  // The tag is the text shown at load (hyoji). Unchanged (trimmed text == tag, tag non-empty) -> k = max(keta, real decimals of the value).
  it("RULE-057 unchanged 3-decimal value on a keta-0 bin is accepted", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "12.345", keiryoChi: "1", hyoji: { setteiChi: "12.345" } } }))).toBeNull();
  });
  it("RULE-057 same text but NO tag (typed new) -> k = keta 0 -> error with k 0", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "12.345", keiryoChi: "1", hyoji: { setteiChi: "" } } }))).toEqual({
      message: chiMessage("陸砂", "設定値", 0), row: 3, column: "setteiChi",
    });
  });
  it("RULE-057 changed text (12.5 -> 12.50: text differs from the tag) -> k = keta", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "12.50", keiryoChi: "1", hyoji: { setteiChi: "12.5" } } }))?.message).toBe(chiMessage("陸砂", "設定値", 0));
  });
  it("RULE-057 changed text (12.5 -> 12.6) -> k = keta", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "12.6", keiryoChi: "1", hyoji: { setteiChi: "12.5" } } }))?.message).toBe(chiMessage("陸砂", "設定値", 0));
  });
  it("RULE-057 unchanged 1-decimal value on a keta-0 bin is accepted (k becomes 1)", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "12.5", keiryoChi: "1", hyoji: { setteiChi: "12.5" } } }))).toBeNull();
  });
  it("RULE-057 the tolerance of a unchanged value is the tag's decimals, so a different digit count is not tolerated", () => {
    // tag 12.345 (3 decimals), text 12.3456 differs from tag -> keta 0 -> error
    expect(checkMeisai(grid({ 4: { setteiChi: "12.3456", keiryoChi: "1", hyoji: { setteiChi: "12.345" } } }))?.message).toBe(chiMessage("陸砂", "設定値", 0));
  });
  it("RULE-057 keiryo has its own tag: unchanged keiryo tolerated, settei (changed) is not", () => {
    const rows = grid({ 7: { setteiChi: "1.25", keiryoChi: "1.25", hyoji: { setteiChi: "", keiryoChi: "1.25" } } });
    expect(checkMeisai(rows)).toEqual({ message: chiMessage("上水道水", "設定値", 1), row: 6, column: "setteiChi" });
  });
  it("RULE-057 unchanged keiryo with 2 decimals on a keta-1 bin is tolerated; the message of a different error would show k = 2", () => {
    expect(checkMeisai(grid({ 7: { setteiChi: "1.5", keiryoChi: "1.25", hyoji: { keiryoChi: "1.25" } } }))).toBeNull();
  });
  it("RULE-057 an unchanged value that breaks the integer-digit limit still fails; the message uses k = max(keta, decimals)", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "123456", keiryoChi: "1", hyoji: { setteiChi: "123456" } } }))).toEqual({
      message: chiMessage("陸砂", "設定値", 0), row: 3, column: "setteiChi",
    });
    expect(checkMeisai(grid({ 4: { setteiChi: "123456.5", keiryoChi: "1", hyoji: { setteiChi: "123456.5" } } }))?.message).toBe(chiMessage("陸砂", "設定値", 1));
  });
});

describe("V18 surface water rate (2 + 1 digits, optional, no tolerance)", () => {
  it.each(["0", "2.5", "99.9", "10", "05", "0.0"])("RULE-057 '%s' passes", (text) => {
    expect(checkMeisai(grid({ 4: { setteiChi: "1", keiryoChi: "1", hyomensuiRitsu: text } }))).toBeNull();
  });
  it.each(["100", "2.55", "-1", ".5", "5.", "abc", "1,5", "２"])("RULE-057 '%s' -> V18, focus hyomensui", (text) => {
    expect(checkMeisai(grid({ 4: { setteiChi: "1", keiryoChi: "1", hyomensuiRitsu: text } }))).toEqual({
      message: hyomensuiMessage("陸砂"), row: 3, column: "hyomensuiRitsu",
    });
  });
  it("RULE-057 keiryo error is reported before the hyomensui error", () => {
    expect(checkMeisai(grid({ 4: { setteiChi: "1", keiryoChi: "x", hyomensuiRitsu: "x" } }))?.column).toBe("keiryoChi");
  });
  it("RULE-134 the check does not look at the material class: a read-only (non-aggregate) row with a valid rate passes (U-9)", () => {
    expect(checkMeisai(grid({ 8: { setteiChi: "300", keiryoChi: "301", hyomensuiRitsu: "2.5" } }))).toBeNull();
  });
  it("RULE-134 ...and an invalid rate on a non-aggregate row fails like any other", () => {
    expect(checkMeisai(grid({ 8: { setteiChi: "300", keiryoChi: "301", hyomensuiRitsu: "100" } }))?.message).toBe(hyomensuiMessage("普通ポルトランド"));
  });
});

describe("row order: the first failing row (top to bottom) stops the scan", () => {
  it("RULE-057 row 1 OK, row 3 bad (V16), row 6 bad (V14) -> row 3", () => {
    const rows = grid({ 1: { setteiChi: "1", keiryoChi: "1" }, 4: { setteiChi: "5" }, 7: { keiryoChi: "5" } });
    expect(checkMeisai(rows)).toEqual({ message: chiRequired("陸砂", "計量値"), row: 3, column: "keiryoChi" });
  });
  it("RULE-057 the inputs are not mutated", () => {
    const rows = okGrid();
    const before = JSON.stringify(rows);
    checkMeisai(patch(rows, 4, { setteiChi: "x" }));
    expect(JSON.stringify(rows)).toBe(before);
  });
});

// ---- local helpers (index of a bin in the default 13-row grid; material name of a sample bin) ----
function ALL_INDEX(bin: number): number {
  return bin - 1;
}
function SAMPLE(bin: number): string {
  return mk(bin).zairyoMei;
}
