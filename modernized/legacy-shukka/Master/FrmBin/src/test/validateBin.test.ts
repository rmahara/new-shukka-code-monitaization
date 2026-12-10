// FrmBin input check: constants, material-kind options and validateBin (InputCheck B:232-239, CheckBinNo B:261-274,
//   CheckBinKigo B:245-258, CheckKeta B:293-304, IsBinKigoOk BD:33-36, IsBinKigoJufuku BD:74-78).
//   RULE-080 (bin number 1-13), RULE-079 (bin symbol), RULE-082 (decimal places 0-4), RULE-104 (required fields and limits)
// Oracle: C# read by hand (no .NET run). Messages: GU:62-73 CheckMojiretsu, GU:90-101 CheckSuchi, GU:132-140 CheckCombo, GU:143-148.
//   Blank = string.IsNullOrWhiteSpace (NC:25-28); length = Trim().Length in UTF-16 units (NC:31-34);
//   integer = Trim() then ^[0-9]{1,N}$ (NC:40-52, ASCII digits only); ToInt = int.Parse(NumberStyles.None) so "01" -> 1 (NC:92-95).
import { describe, expect, it } from "vitest";
import {
  BIN_MAX_LENGTH,
  BIN_NO_MAX,
  BIN_NO_MIN,
  KETA_MAX,
  ZAIRYO_KBN_OPTIONS,
  validateBin,
  type BinInput,
} from "../main/index";
import { IDEOGRAPHIC_SPACE, insBin, kigoJufukuMessage, MSG, sampleDb, schemaDb, valid } from "./support";

describe("constants (B:15-24, Designer MaxLength, GU:98)", () => {
  it("RULE-080 bin number range is 1..13 (B:15-16, report has 13 columns)", () => {
    expect(BIN_NO_MIN).toBe(1);
    expect(BIN_NO_MAX).toBe(13);
  });

  it("RULE-082 decimal places limit is 4 (B:19)", () => {
    expect(KETA_MAX).toBe(4);
  });

  it("RULE-104 max lengths 2 / 20 / 1 / 5 = Designer MaxLength lines 74,120,138,176 = B:22-24 and the literal 1 of CheckKeta (B:295)", () => {
    expect(BIN_MAX_LENGTH).toEqual({ binNo: 2, zairyoMei: 20, keiryoKeta: 1, binKigo: 5 });
  });

  it("RULE-104 material-kind options: value '1'..'6', display '<n> <name>' (BD:39-49, ZairyoKbn.cs:27)", () => {
    expect(ZAIRYO_KBN_OPTIONS).toEqual([
      { value: "1", hyoji: "1 セメント" },
      { value: "2", hyoji: "2 混和材" },
      { value: "3", hyoji: "3 水" },
      { value: "4", hyoji: "4 細骨材" },
      { value: "5", hyoji: "5 粗骨材" },
      { value: "6", hyoji: "6 混和剤" },
    ]);
  });
});

describe("validateBin: valid input", () => {
  it("RULE-104 minimal valid new bin on an empty table -> null", () => {
    expect(validateBin(schemaDb(), valid())).toBeNull();
  });

  it("RULE-104 the sample bin 1 re-entered as it is (update, own symbol) -> null", () => {
    expect(validateBin(sampleDb(), valid())).toBeNull();
  });

  it.each(["1", "2", "3", "4", "5", "6"])("RULE-104 material kind '%s' is accepted", (kbn) => {
    expect(validateBin(schemaDb(), valid({ zairyoKbn: kbn }))).toBeNull();
  });

  it("RULE-104 isShiyo is not checked: false is valid (B:232-239 has no use-flag check)", () => {
    expect(validateBin(schemaDb(), valid({ isShiyo: false }))).toBeNull();
  });

  it("RULE-104 does not change the input object", () => {
    const input = Object.freeze(valid({ binNo: " 01 ", binKigo: " g1 ", zairyoMei: " 砕石 " }));
    expect(validateBin(schemaDb(), input)).toBeNull();
    expect(input.binNo).toBe(" 01 ");
    expect(input.binKigo).toBe(" g1 ");
    expect(input.zairyoMei).toBe(" 砕石 ");
  });
});

describe("validateBin: bin number (CheckBinNo B:261-274, focus binNo)", () => {
  const err = (message: string) => ({ field: "binNo", message });

  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["tab / newline only", "\t\n"],
  ])("RULE-080 blank (%s) -> required message", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binNo: v }))).toEqual(err(MSG.binNoRequired));
  });

  it.each([
    ["letters", "ab"],
    ["3 digits", "123"],
    ["3 digits with leading zero (010 is not 10: the regex allows 2 digits)", "010"],
    ["3 zeros (a format error, not a range error)", "000"],
    ["minus sign", "-1"],
    ["plus sign", "+1"],
    ["decimal point", "1.5"],
    ["full-width digit", "１"],
    ["full-width two digits", "０１"],
    ["inner space", "1 2"],
    ["inner U+3000", `1${IDEOGRAPHIC_SPACE}2`],
  ])("RULE-080 not a 1-2 digit ASCII integer (%s) -> '2 桁以内の整数' message (no space before 2, one space before 桁)", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binNo: v }))).toEqual(err(MSG.binNoFormat));
  });

  it.each([
    ["0", "0"],
    ["00", "00"],
    ["14 (first above)", "14"],
    ["99", "99"],
    ["padded 14", " 14 "],
  ])("RULE-080 out of 1..13 (%s) -> range message", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binNo: v }))).toEqual(err(MSG.binNoRange));
  });

  it.each([
    ["1 (lower bound)", "1"],
    ["01 (leading zero -> 1)", "01"],
    ["9", "9"],
    ["10", "10"],
    ["13 (upper bound)", "13"],
    ["padded with spaces (trimmed)", "  13  "],
    ["padded with U+3000", `${IDEOGRAPHIC_SPACE}7${IDEOGRAPHIC_SPACE}`],
  ])("RULE-080 valid number (%s) -> null", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binNo: v }))).toBeNull();
  });
});

describe("validateBin: material kind (GU:132-140 CheckCombo, focus zairyoKbn)", () => {
  it("RULE-104 not selected ('') -> 'select' message, focus zairyoKbn", () => {
    expect(validateBin(schemaDb(), valid({ zairyoKbn: "" }))).toEqual({ field: "zairyoKbn", message: MSG.kbnRequired });
  });
});

describe("validateBin: material name (CheckMojiretsu required, 20 chars; focus zairyoMei)", () => {
  it.each([
    ["empty", ""],
    ["spaces only", "  "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
  ])("RULE-104 blank (%s) -> required message", (_l, v) => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: v }))).toEqual({ field: "zairyoMei", message: MSG.zairyoMeiRequired });
  });

  it("RULE-104 exactly 20 chars -> null", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: "あ".repeat(20) }))).toBeNull();
  });

  it("RULE-104 20 chars padded with half- and full-width spaces (trim boundary) -> null", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: ` ${"あ".repeat(20)}${IDEOGRAPHIC_SPACE}` }))).toBeNull();
  });

  it("RULE-104 21 chars -> too-long message with '20' (spaces around the number)", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: "あ".repeat(21) }))).toEqual({
      field: "zairyoMei",
      message: MSG.zairyoMeiTooLong,
    });
  });

  it("RULE-104 length counts UTF-16 units (NC:33 string.Length): 10 surrogate pairs = 20 ok, 11 = 22 ng", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: "𠮷".repeat(10) }))).toBeNull();
    expect(validateBin(schemaDb(), valid({ zairyoMei: "𠮷".repeat(11) }))).toEqual({
      field: "zairyoMei",
      message: MSG.zairyoMeiTooLong,
    });
  });

  it("RULE-104 inner spaces, symbols and digits are accepted (no charset rule)", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: `AE${IDEOGRAPHIC_SPACE}減水剤 (高性能)&1/2` }))).toBeNull();
  });
});

describe("validateBin: bin symbol format (CheckBinKigo B:245-258 / IsBinKigoOk BD:33-36, focus binKigo)", () => {
  const FORMAT = { field: "binKigo", message: MSG.binKigoFormat };

  it.each([
    ["empty (NOT the 'enter' message: blank fails the regex)", ""],
    ["spaces only", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["6 chars", "ABCDEF"],
    ["6 digits", "123456"],
    ["hyphen", "G-1"],
    ["underscore", "G_1"],
    ["inner space", "G 1"],
    ["inner U+3000", `G${IDEOGRAPHIC_SPACE}1`],
    ["full-width letter and digit", "Ｇ１"],
    ["full-width letters only", "ＧＧ"],
    ["Japanese", "記号"],
    ["trailing full-width period", "G1。"],
    ["6 chars padded with spaces (length of the trimmed text)", "  ABCDEF  "],
  ])("RULE-079 invalid symbol (%s) -> format message with '5' and '（例: G1）'", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binKigo: v }))).toEqual(FORMAT);
  });

  it.each([
    ["1 char", "A"],
    ["G1", "G1"],
    ["lower case", "g1"],
    ["mixed case, 5 chars", "aB1cD"],
    ["digits only, 5 chars", "12345"],
    ["5 chars padded with spaces", "  AE123  "],
    ["5 chars padded with U+3000", `${IDEOGRAPHIC_SPACE}AE123${IDEOGRAPHIC_SPACE}`],
  ])("RULE-079 valid symbol (%s) -> null", (_label, v) => {
    expect(validateBin(schemaDb(), valid({ binKigo: v }))).toBeNull();
  });
});

describe("validateBin: bin symbol uniqueness (IsBinKigoJufuku BD:73-78: UPPER(BIN_KIGO) = UPPER(@) AND BIN_NO <> @)", () => {
  const dup = (kigo: string) => ({ field: "binKigo", message: kigoJufukuMessage(kigo) });

  it("RULE-079 another bin has the same symbol -> duplicate message (bin 2 wants 'G1', bin 1 has it)", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "2", binKigo: "G1" }))).toEqual(dup("G1"));
  });

  it("RULE-079 case-insensitive: 'g1' collides with 'G1' (RULE-079 example); the message shows the symbol as typed", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "2", binKigo: "g1" }))).toEqual(dup("g1"));
  });

  it("RULE-079 the message shows the TRIMMED symbol ('  ae1 ' -> 'ae1')", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "2", binKigo: "  ae1 " }))).toEqual(dup("ae1"));
  });

  it("RULE-079 the bin itself is excluded: bin 1 keeps 'G1' -> null", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "1", binKigo: "G1" }))).toBeNull();
  });

  it("RULE-079 the bin itself is excluded: bin 1 may change only the case ('g1') -> null", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "1", binKigo: "g1" }))).toBeNull();
  });

  it("RULE-079 bin 1 taking the symbol of bin 2 ('G2') -> duplicate", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "1", binKigo: "G2" }))).toEqual(dup("G2"));
  });

  it("RULE-079 the bin number is parsed before the lookup: ' 01 ' is bin 1, so its own 'G1' is excluded", () => {
    expect(validateBin(sampleDb(), valid({ binNo: " 01 ", binKigo: "G1" }))).toBeNull();
  });

  it("RULE-079 a new bin number not in the table still collides with another bin's symbol", () => {
    const db = schemaDb();
    insBin(db, 2, 5, "砕石1505", 0, 1, "G1");
    expect(validateBin(db, valid({ binNo: "3", binKigo: "g1" }))).toEqual(dup("g1"));
  });

  it("RULE-079 a bin whose stored symbol is NULL never collides (UPPER(NULL) = ... is NULL); the string 'NULL' is a free symbol", () => {
    const db = schemaDb();
    insBin(db, 2, 5, "砕石1505", 0, 1, null);
    expect(validateBin(db, valid({ binNo: "3", binKigo: "NULL" }))).toBeNull();
  });

  it("RULE-079 a bin with use flag 0 still owns its symbol", () => {
    const db = schemaDb();
    insBin(db, 2, 5, "砕石1505", 0, 0, "G1");
    expect(validateBin(db, valid({ binNo: "3", binKigo: "G1" }))).toEqual(dup("G1"));
  });

  it("RULE-079 empty table -> no collision", () => {
    expect(validateBin(schemaDb(), valid({ binNo: "3", binKigo: "G1" }))).toBeNull();
  });

  it("RULE-079 a symbol that is only a PREFIX of another ('G' vs 'G1') is not a duplicate (exact match, no LIKE)", () => {
    expect(validateBin(sampleDb(), valid({ binNo: "1", binKigo: "G" }))).toBeNull();
  });
});

describe("validateBin: decimal places (CheckKeta B:293-304, label '計量値の小数桁', focus keiryoKeta)", () => {
  const err = (message: string) => ({ field: "keiryoKeta", message });

  it.each([
    ["empty", ""],
    ["spaces only", "  "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
  ])("RULE-082 blank (%s) -> required message", (_l, v) => {
    expect(validateBin(schemaDb(), valid({ keiryoKeta: v }))).toEqual(err(MSG.ketaRequired));
  });

  it.each([
    ["minus", "-1"],
    ["letter", "a"],
    ["decimal", "1.5"],
    ["2 digits (10)", "10"],
    ["2 digits (00)", "00"],
    ["full-width digit", "１"],
    ["inner space", "1 2"],
  ])("RULE-082 not a 1-digit ASCII integer (%s) -> '1 桁以内の整数' message", (_l, v) => {
    expect(validateBin(schemaDb(), valid({ keiryoKeta: v }))).toEqual(err(MSG.ketaFormat));
  });

  it.each([
    ["5 (first above)", "5"],
    ["9", "9"],
  ])("RULE-082 one digit above 4 (%s) -> '0～4' range message", (_l, v) => {
    expect(validateBin(schemaDb(), valid({ keiryoKeta: v }))).toEqual(err(MSG.ketaRange));
  });

  it.each([
    ["0", "0"],
    ["1", "1"],
    ["2", "2"],
    ["3", "3"],
    ["4 (upper bound)", "4"],
    ["4 padded with spaces", " 4 "],
  ])("RULE-082 valid (%s) -> null", (_l, v) => {
    expect(validateBin(schemaDb(), valid({ keiryoKeta: v }))).toBeNull();
  });
});

describe("validateBin: first error wins (InputCheck && chain B:234-238)", () => {
  // Every field is bad; fields are fixed in turn so that the first remaining error moves down the chain.
  const bad: BinInput = { binNo: "", zairyoKbn: "", zairyoMei: "", keiryoKeta: "", binKigo: "", isShiyo: true };
  const good = valid({ binNo: "2", binKigo: "G1" }); // on sampleDb, 'G1' belongs to bin 1 -> duplicate

  it("RULE-080 all bad -> bin number (required)", () => {
    expect(validateBin(sampleDb(), bad)).toEqual({ field: "binNo", message: MSG.binNoRequired });
  });

  it("RULE-080 bin number out of range AND everything else bad -> range error (bin number first)", () => {
    expect(validateBin(sampleDb(), { ...bad, binNo: "14" })).toEqual({ field: "binNo", message: MSG.binNoRange });
  });

  it("RULE-104 bin number fixed -> material kind next", () => {
    expect(validateBin(sampleDb(), { ...bad, binNo: "2" })).toEqual({ field: "zairyoKbn", message: MSG.kbnRequired });
  });

  it("RULE-104 + kind fixed -> material name next", () => {
    expect(validateBin(sampleDb(), { ...bad, binNo: "2", zairyoKbn: "5" })).toEqual({
      field: "zairyoMei",
      message: MSG.zairyoMeiRequired,
    });
  });

  it("RULE-079 + name fixed -> bin symbol (format) next", () => {
    expect(validateBin(sampleDb(), { ...bad, binNo: "2", zairyoKbn: "5", zairyoMei: "砕石1505" })).toEqual({
      field: "binKigo",
      message: MSG.binKigoFormat,
    });
  });

  it("RULE-079 + symbol format fixed but duplicate, decimal places still empty -> DUPLICATE wins over the decimal places", () => {
    expect(validateBin(sampleDb(), { ...good, keiryoKeta: "" })).toEqual({ field: "binKigo", message: kigoJufukuMessage("G1") });
  });

  it("RULE-082 symbol fixed -> decimal places (required) last", () => {
    expect(validateBin(sampleDb(), { ...good, binKigo: "G9", keiryoKeta: "" })).toEqual({
      field: "keiryoKeta",
      message: MSG.ketaRequired,
    });
  });

  it("RULE-079 symbol format bad AND decimal places bad -> symbol first", () => {
    expect(validateBin(schemaDb(), valid({ binKigo: "G-1", keiryoKeta: "9" }))).toEqual({
      field: "binKigo",
      message: MSG.binKigoFormat,
    });
  });

  it("RULE-104 name too long AND symbol bad -> name first", () => {
    expect(validateBin(schemaDb(), valid({ zairyoMei: "あ".repeat(21), binKigo: "" }))).toEqual({
      field: "zairyoMei",
      message: MSG.zairyoMeiTooLong,
    });
  });
});
