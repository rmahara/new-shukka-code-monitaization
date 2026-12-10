// FrmHaigo grid row check: checkMeisai(rows) -> { message, row, field } | null.
//   RULE-051 (ratio and quantity of each in-use bin)
// Oracle: CheckMeisai F:518-531, GetGyoError F:536-560, IsHiritsuOk F:565-577, GamenUtil.GetKyoyoShosuKeta GU:229-236,
// SuchiKetaSetsumei GU:143-148, NyuryokuCheck.IsSuchi NC:40-46, GetShosuKeta NC:114-128.
// `row` is the index in the array passed in (rows are passed in bin order; with grid() the index is binNo - 1). `field` is the cell to focus.
// The "tolerated digits" rule compares TEXTS: the cell text (Trim-ed) must equal the shown text (`hyoji`) exactly, and it is non-empty.
// The configured digits are the bin's KEIRYO_KETA for quantities and 1 for ratios; a tolerated (unchanged) value gets max(configured, real decimals).
import { describe, expect, it } from "vitest";
import { checkMeisai } from "../main/index";
import { grid, hiritsuMessage, mk, tanniMessage, type Cell } from "./support";

// Bins used below: 4 陸砂 (keta 0, kind 4), 7 上水道水 (keta 1), 11 AE減水剤 (keta 2), 1 砕石2005 (keta 0, kind 5).
const hiritsuErr = (binNo: number, mei: string) => ({ message: hiritsuMessage(mei), row: binNo - 1, field: "hiritsu" });
const tanniErr = (binNo: number, mei: string, keta: number) => ({ message: tanniMessage(mei, keta), row: binNo - 1, field: "haigoRyo" });
const only = (binNo: number, c: Cell) => grid({ [binNo]: c });

describe("checkMeisai: nothing to complain about", () => {
  it("RULE-051 a blank grid and an empty list pass", () => {
    expect(checkMeisai(grid())).toBeNull();
    expect(checkMeisai([])).toBeNull();
  });

  it("RULE-051 the tanni-ryo (配合表単位量) column is never checked, even with a long or odd-digit value", () => {
    expect(checkMeisai(only(4, { tanniRyo: "123456.789" }))).toBeNull();
  });
});

describe("checkMeisai: ratio (F:565-577, ratio digits: 3 integer, 1 decimal, 0 < v <= 100)", () => {
  it.each([
    ["empty", ""],
    ["spaces only (IsHissu false)", "   "],
    ["100 (upper bound inclusive)", "100"],
    ["100.0", "100.0"],
    ["99.9", "99.9"],
    ["0.1 (smallest with 1 decimal)", "0.1"],
    ["1", "1"],
    ["050 (3 integer digits with leading zero)", "050"],
    ["surrounding spaces", "  50  "],
  ])("RULE-051 accepts ratio %s", (_label, hiritsu) => {
    expect(checkMeisai(only(4, { hiritsu }))).toBeNull();
  });

  it.each([
    ["0", "0"],
    ["0.0", "0.0"],
    ["100.1", "100.1"],
    ["101", "101"],
    ["1000 (4 integer digits)", "1000"],
    ["2 decimals 10.25", "10.25"],
    ["minus", "-5"],
    ["letters", "abc"],
    ["full-width digits", "５０"],
    [".5", ".5"],
    ["5.", "5."],
    ["exponent", "1e2"],
    ["comma", "5,5"],
  ])("RULE-051 rejects ratio %s with the material name of that row", (_label, hiritsu) => {
    expect(checkMeisai(only(4, { hiritsu, hyoji: { hiritsu: "" } }))).toEqual(hiritsuErr(4, "陸砂")); // hyoji "" = edited since display
  });

  it("RULE-051 the message names the row's own material (ZAIRYO_MEI as shown)", () => {
    expect(checkMeisai(only(4, { hiritsu: "0", zairyoMei: "my 材料" }))).toEqual({ message: hiritsuMessage("my 材料"), row: 3, field: "hiritsu" });
  });

  describe("unchanged stored value is tolerated up to the digits it was shown with (GU:229-236)", () => {
    it.each([
      ["12.34 shown as 12.34 -> ok (2 decimals tolerated)", "12.34", "12.34", true],
      ["12.345 shown as 12.345 -> ok (3 decimals tolerated)", "12.345", "12.345", true],
      ["12.3456 shown as 12.3456 -> ok", "12.3456", "12.3456", true],
      ["the same text with surrounding spaces still equals the shown text (compared Trim-ed)", " 12.34 ", "12.34", true],
      ["12.34 but shown as 12.3 -> changed, 1 decimal only", "12.34", "12.3", false],
      ["12.34 but shown as '' -> changed (empty Tag is never 'unchanged')", "12.34", "", false],
      ["12.340 vs shown 12.34 -> the TEXT differs, so not tolerated", "12.340", "12.34", false],
      ["1234.5 shown as 1234.5 -> integer digits are never relaxed", "1234.5", "1234.5", false],
      ["150.5 shown as 150.5 -> tolerated digits but still above 100", "150.5", "150.5", false],
      ["0.00 shown as 0.00 -> tolerated digits but not > 0", "0.00", "0.00", false],
    ])("RULE-051 %s", (_label, hiritsu, shown, ok) => {
      const rows = only(4, { hiritsu, hyoji: { hiritsu: shown } });
      expect(checkMeisai(rows)).toEqual(ok ? null : hiritsuErr(4, "陸砂"));
    });
  });
});

describe("checkMeisai: quantity (F:548-558, 5 integer digits, decimals = bin KEIRYO_KETA)", () => {
  it.each([
    ["empty", 4, ""],
    ["spaces only", 4, "   "],
    ["0", 4, "0"],
    ["99999 (5 digits)", 4, "99999"],
    ["00001 (5 digits with zeros)", 4, "00001"],
    ["surrounding spaces", 4, " 12 "],
    ["keta 1: 172.5", 7, "172.5"],
    ["keta 1: 99999.9", 7, "99999.9"],
    ["keta 1: whole number 172", 7, "172"],
    ["keta 2: 1.25", 11, "1.25"],
    ["keta 2: 1.5", 11, "1.5"],
  ])("RULE-051 accepts quantity %s", (_label, bin, haigoRyo) => {
    expect(checkMeisai(only(bin, { haigoRyo }))).toBeNull();
  });

  it.each([
    ["keta 0: 6 digits", 4, "123456", 0],
    ["keta 0: a decimal point is not allowed", 4, "12.5", 0],
    ["keta 0: trailing point", 4, "12.", 0],
    ["keta 0: minus", 4, "-1", 0],
    ["keta 0: thousands comma", 4, "1,000", 0],
    ["keta 0: full-width", 4, "１２", 0],
    ["keta 1: 2 decimals", 7, "172.55", 1],
    ["keta 1: 6 integer digits", 7, "123456.0", 1],
    ["keta 1: no integer part", 7, ".5", 1],
    ["keta 2: 3 decimals", 11, "1.255", 2],
    ["keta 2: letters", 11, "abc", 2],
  ])("RULE-051 rejects quantity %s", (_label, bin, haigoRyo, keta) => {
    const mei = mk(bin).zairyoMei;
    expect(checkMeisai(only(bin, { haigoRyo, hyoji: { haigoRyo: "" } }))).toEqual(tanniErr(bin, mei, keta)); // edited since display
  });

  it("RULE-051 message wording: keta 0 -> '…の単位量は5 桁以内の整数で入力してください。' (no space before 5, one before 桁)", () => {
    expect(checkMeisai(only(1, { haigoRyo: "12.5", hyoji: { haigoRyo: "" } }))?.message).toBe("砕石2005の単位量は5 桁以内の整数で入力してください。");
  });

  it("RULE-051 message wording: keta 1 -> '…の単位量は整数 5 桁、小数 1 桁以内の数値で入力してください。'", () => {
    expect(checkMeisai(only(7, { haigoRyo: "1.55", hyoji: { haigoRyo: "" } }))?.message).toBe("上水道水の単位量は整数 5 桁、小数 1 桁以内の数値で入力してください。");
  });

  describe("unchanged stored value is tolerated up to the digits it was shown with", () => {
    it.each([
      ["keta 1 bin, 172.55 shown as 172.55 -> ok", 7, "172.55", "172.55", true],
      ["keta 1 bin, 172.55 shown as 172.5 -> changed, error", 7, "172.55", "172.5", false],
      ["keta 0 bin, 12.5 shown as 12.5 -> ok", 1, "12.5", "12.5", true],
      ["keta 0 bin, 12.5 shown as 12 -> changed, error", 1, "12.5", "12", false],
      ["keta 2 bin, 1.255 shown as 1.255 -> ok", 11, "1.255", "1.255", true],
      ["keta 0 bin, 123456 shown as 123456 -> integer digits are never relaxed", 1, "123456", "123456", false],
      ["keta 1 bin, 172.55 shown as '' -> changed (empty shown text)", 7, "172.55", "", false],
      ["keta 1 bin, ' 172.55 ' vs shown 172.55 -> equal after Trim, ok", 7, " 172.55 ", "172.55", true],
    ])("RULE-051 %s", (_label, bin, haigoRyo, shown, ok) => {
      const keta = mk(bin).keiryoKeta;
      const rows = only(bin, { haigoRyo, hyoji: { haigoRyo: shown } });
      expect(checkMeisai(rows)).toEqual(ok ? null : tanniErr(bin, mk(bin).zairyoMei, keta));
    });
  });
});

describe("checkMeisai: order and first error (F:520-529, F:543-558)", () => {
  it("RULE-051 within a row the ratio is checked before the quantity", () => {
    expect(checkMeisai(only(4, { hiritsu: "0", haigoRyo: "abc" }))).toEqual(hiritsuErr(4, "陸砂"));
  });

  it("RULE-051 rows are checked from the first; an earlier row's quantity error beats a later row's ratio error", () => {
    const rows = grid({ 1: { haigoRyo: "12.5", hyoji: { haigoRyo: "" } }, 4: { hiritsu: "0" } });
    expect(checkMeisai(rows)).toEqual(tanniErr(1, "砕石2005", 0));
  });

  it("RULE-051 the scan stops at the first error: bin 4's quantity is reported, not bin 5's ratio nor bin 13's quantity", () => {
    const rows = grid({ 4: { haigoRyo: "x" }, 5: { hiritsu: "0" }, 13: { haigoRyo: "x" } });
    expect(checkMeisai(rows)).toEqual(tanniErr(4, "陸砂", 0));
  });

  it("RULE-051 `row` is the position in the array, not the bin number", () => {
    const rows = [mk(4), mk(7, { haigoRyo: "1.55", hyoji: { haigoRyo: "" } })];
    expect(checkMeisai(rows)).toEqual({ message: tanniMessage("上水道水", 1), row: 1, field: "haigoRyo" });
  });

  it("RULE-051 the check does not mutate the rows it is given", () => {
    const rows = grid({ 4: { hiritsu: "0" } });
    const before = JSON.stringify(rows);
    checkMeisai(rows);
    expect(JSON.stringify(rows)).toBe(before);
  });
});
