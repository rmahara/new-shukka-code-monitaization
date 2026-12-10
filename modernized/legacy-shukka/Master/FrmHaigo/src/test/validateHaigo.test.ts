// FrmHaigo header input check: HAIGO_MAX_LENGTH, HAIGO_LABELS, validateHaigoHeader.
//   RULE-049 (header field validation: required / digits / ranges / first error wins)
// Oracle: InputCheck F:315-326, CheckYosekiWarimashi F:346-357, CheckSaikotsuzaiRitsu F:362-387, GamenUtil.Check* GU:62-101,
// SuchiKetaSetsumei GU:143-148, NyuryokuCheck NC:25-46, Designer MaxLength FG (101,121,142,162,183,204,225,246,266).
// "Trim" is the .NET one (U+3000 counts as white space). Numbers: ^[0-9]{1,n}(\.[0-9]{1,m})?$ on the Trim-ed text (ASCII digits only).
import { describe, expect, it } from "vitest";
import { HAIGO_LABELS, HAIGO_MAX_LENGTH, validateHaigoHeader, type HaigoInput } from "../main/index";
import { IDEOGRAPHIC_SPACE, MSG, valid } from "./support";

const err = (field: string, message: string) => ({ field, message });
const chars = (n: number): string => "あ".repeat(n);

describe("constants read by the screen (RULE-049)", () => {
  it("RULE-049 HAIGO_MAX_LENGTH equals the Designer MaxLength of the nine text boxes", () => {
    expect(HAIGO_MAX_LENGTH).toEqual({
      haigoNo: 10, // FG:101
      yosekiWarimashi: 5, // FG:121
      yobikata: 30, // FG:142
      yobiKyodo: 3, // FG:162
      slump: 3, // FG:183
      saidaiSunpo: 3, // FG:204
      saikotsuzaiRitsu: 5, // FG:225
      cementShurui: 30, // FG:246
      biko: 200, // FG:266
    });
  });

  it("RULE-049 HAIGO_LABELS are the item names used in the check messages (F:317-325)", () => {
    expect(HAIGO_LABELS).toEqual({
      haigoNo: "配合番号",
      yosekiWarimashi: "容積割増",
      yobikata: "呼び方",
      yobiKyodo: "呼び強度",
      slump: "スランプ",
      saidaiSunpo: "粗骨材の最大寸法",
      saikotsuzaiRitsu: "細骨材率",
      cementShurui: "セメントの種類",
      biko: "備考",
    });
  });
});

describe("validateHaigoHeader: accepted input (RULE-049)", () => {
  it("RULE-049 the default valid() header passes", () => {
    expect(validateHaigoHeader(valid())).toBeNull();
  });

  it("RULE-049 only the three required fields (haigoNo, yobikata, yosekiWarimashi) are enough", () => {
    const min: HaigoInput = {
      haigoNo: "A",
      yobikata: "x",
      yosekiWarimashi: "0.001",
      yobiKyodo: "",
      slump: "",
      saidaiSunpo: "",
      cementShurui: "",
      saikotsuzaiRitsu: "",
      biko: "",
    };
    expect(validateHaigoHeader(min)).toBeNull();
  });

  it.each<[string, Partial<HaigoInput>]>([
    ["optional fields that are only spaces / U+3000 / tab are 'empty' (IsHissu false, NC:25-28)", {
      yobiKyodo: "   ", slump: IDEOGRAPHIC_SPACE, saidaiSunpo: "\t", cementShurui: "  ", saikotsuzaiRitsu: " ", biko: IDEOGRAPHIC_SPACE,
    }],
    ["haigoNo of exactly 10 characters", { haigoNo: "0123456789" }],
    ["haigoNo of 10 characters plus surrounding spaces (length is measured after Trim, NC:31-34)", { haigoNo: "  ABCDEFGHIJ  " }],
    ["haigoNo with hyphens and lower case", { haigoNo: "a-1" }],
    ["haigoNo that is a single hyphen (the pattern is [0-9A-Za-z\\-]+)", { haigoNo: "-" }],
    ["yobikata of exactly 30 characters", { yobikata: chars(30) }],
    ["yobikata of 30 characters plus surrounding spaces", { yobikata: ` ${chars(30)} ` }],
    ["yobiKyodo / slump / saidaiSunpo 0", { yobiKyodo: "0", slump: "0", saidaiSunpo: "0" }],
    ["yobiKyodo / slump / saidaiSunpo 999 (3 digits)", { yobiKyodo: "999", slump: "999", saidaiSunpo: "999" }],
    ["integers with leading zeros '007' / '000' (3 digits)", { yobiKyodo: "007", slump: "000" }],
    ["integer with surrounding spaces", { slump: " 12 " }],
    ["cementShurui of exactly 30 characters", { cementShurui: chars(30) }],
    ["yosekiWarimashi '9.999' (1 integer digit, 3 decimals)", { yosekiWarimashi: "9.999" }],
    ["yosekiWarimashi '1' (no decimals)", { yosekiWarimashi: "1" }],
    ["yosekiWarimashi '0.001' (smallest positive)", { yosekiWarimashi: "0.001" }],
    ["yosekiWarimashi '0.5'", { yosekiWarimashi: "0.5" }],
    ["yosekiWarimashi '1.0' (a value of 1 with a decimal point)", { yosekiWarimashi: "1.0" }],
    ["yosekiWarimashi '0.100'", { yosekiWarimashi: "0.100" }],
    ["yosekiWarimashi '9'", { yosekiWarimashi: "9" }],
    ["yosekiWarimashi with surrounding spaces", { yosekiWarimashi: " 1.015 " }],
    ["saikotsuzai '0' (lower bound is inclusive, F:386)", { saikotsuzaiRitsu: "0" }],
    ["saikotsuzai '0.0'", { saikotsuzaiRitsu: "0.0" }],
    ["saikotsuzai '100' (upper bound is inclusive)", { saikotsuzaiRitsu: "100" }],
    ["saikotsuzai '100.0'", { saikotsuzaiRitsu: "100.0" }],
    ["saikotsuzai '99.9'", { saikotsuzaiRitsu: "99.9" }],
    ["saikotsuzai '050.5' (3 integer digits, leading zero)", { saikotsuzaiRitsu: "050.5" }],
    ["saikotsuzai '0.1'", { saikotsuzaiRitsu: "0.1" }],
    ["saikotsuzai with surrounding spaces", { saikotsuzaiRitsu: " 50 " }],
    ["biko of exactly 200 characters", { biko: chars(200) }],
    ["biko of 200 characters plus surrounding spaces", { biko: ` ${chars(200)} ` }],
  ])("RULE-049 accepts: %s", (_label, over) => {
    expect(validateHaigoHeader(valid(over))).toBeNull();
  });
});

describe("validateHaigoHeader: haigoNo (F:317, GU:62-87)", () => {
  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["U+3000", IDEOGRAPHIC_SPACE],
    ["tab / newline", "\t\n"],
  ])("RULE-049 required, blank (%s)", (_label, haigoNo) => {
    expect(validateHaigoHeader(valid({ haigoNo }))).toEqual(err("haigoNo", MSG.haigoNoRequired));
  });

  it.each([
    ["11 characters", "ABCDEFGHIJK"],
    ["11 characters after Trim, with spaces around", " ABCDEFGHIJK "],
    ["11 characters that are also not a code (length is checked BEFORE the character set, GU:78-85)", "ABCDEFGHI_K"],
  ])("RULE-049 too long: %s", (_label, haigoNo) => {
    expect(validateHaigoHeader(valid({ haigoNo }))).toEqual(err("haigoNo", MSG.haigoNoTooLong));
  });

  it.each([
    ["inner space", "A 1"],
    ["underscore", "A_1"],
    ["dot", "A.1"],
    ["slash", "A/1"],
    ["full-width letters and digit", "ＡＢ１"],
    ["Japanese", "配合"],
    ["plus", "A+1"],
  ])("RULE-049 not a code: %s", (_label, haigoNo) => {
    expect(validateHaigoHeader(valid({ haigoNo }))).toEqual(err("haigoNo", MSG.haigoNoCode));
  });
});

describe("validateHaigoHeader: yobikata (F:318)", () => {
  it.each([["empty", ""], ["spaces", "  "], ["U+3000", IDEOGRAPHIC_SPACE]])("RULE-049 required (%s)", (_label, yobikata) => {
    expect(validateHaigoHeader(valid({ yobikata }))).toEqual(err("yobikata", MSG.yobikataRequired));
  });

  it("RULE-049 31 characters -> too long", () => {
    expect(validateHaigoHeader(valid({ yobikata: chars(31) }))).toEqual(err("yobikata", MSG.yobikataTooLong));
  });
});

describe("validateHaigoHeader: 3-digit integers yobiKyodo / slump / saidaiSunpo (F:319-321)", () => {
  const fields = [
    ["yobiKyodo", MSG.yobiKyodo],
    ["slump", MSG.slump],
    ["saidaiSunpo", MSG.saidaiSunpo],
  ] as const;
  const bad: [string, string][] = [
    ["4 digits", "1000"],
    ["minus", "-1"],
    ["plus", "+5"],
    ["decimal point", "1.5"],
    ["full-width digits", "１２"],
    ["letters", "abc"],
    ["inner space", "1 2"],
    ["comma", "1,0"],
  ];
  for (const [field, message] of fields) {
    it.each(bad)(`RULE-049 ${field} not a 3-digit integer (%s)`, (_label, value) => {
      expect(validateHaigoHeader(valid({ [field]: value }))).toEqual(err(field, message));
    });
  }
});

describe("validateHaigoHeader: cementShurui (F:322)", () => {
  it("RULE-049 31 characters -> too long (optional field, no required message)", () => {
    expect(validateHaigoHeader(valid({ cementShurui: chars(31) }))).toEqual(err("cementShurui", MSG.cementTooLong));
  });
});

describe("validateHaigoHeader: yosekiWarimashi (F:346-357)", () => {
  it.each([["empty", ""], ["spaces", "   "], ["U+3000", IDEOGRAPHIC_SPACE]])("RULE-049 required (%s)", (_label, v) => {
    expect(validateHaigoHeader(valid({ yosekiWarimashi: v }))).toEqual(err("yosekiWarimashi", MSG.warimashiRequired));
  });

  it.each([
    ["two integer digits '10'", "10"],
    ["four decimals '1.0155'", "1.0155"],
    ["four decimals '0.0001'", "0.0001"],
    ["no integer part '.5'", ".5"],
    ["no decimals after the point '5.'", "5."],
    ["full-width '１.０１５'", "１.０１５"],
    ["minus", "-1"],
    ["letters", "abc"],
    ["comma", "1,5"],
    ["leading zero makes 2 integer digits '00.5'", "00.5"],
    ["exponent '1e1'", "1e1"],
  ])("RULE-049 wrong format: %s", (_label, v) => {
    expect(validateHaigoHeader(valid({ yosekiWarimashi: v }))).toEqual(err("yosekiWarimashi", MSG.warimashiFormat));
  });

  it.each([["0"], ["0.000"], ["0.0"], ["0.00"]])("RULE-049 zero '%s' is well-formed but not > 0 -> 'must be larger than 0'", (v) => {
    expect(validateHaigoHeader(valid({ yosekiWarimashi: v }))).toEqual(err("yosekiWarimashi", MSG.warimashiZero));
  });
});

describe("validateHaigoHeader: saikotsuzaiRitsu (F:362-387)", () => {
  it.each([
    ["100.1 (just above 100)", "100.1"],
    ["101", "101"],
    ["999.9 (well-formed but above 100)", "999.9"],
    ["4 integer digits", "1000"],
    ["two decimals", "10.55"],
    ["minus", "-1"],
    ["letters", "abc"],
    ["no integer part", ".5"],
    ["no decimals after the point", "5."],
    ["full-width digits", "５０"],
    ["exponent", "1e1"],
  ])("RULE-049 rejects %s", (_label, v) => {
    expect(validateHaigoHeader(valid({ saikotsuzaiRitsu: v }))).toEqual(err("saikotsuzaiRitsu", MSG.saikotsu));
  });
});

describe("validateHaigoHeader: biko (F:325)", () => {
  it("RULE-049 201 characters -> too long", () => {
    expect(validateHaigoHeader(valid({ biko: chars(201) }))).toEqual(err("biko", MSG.bikoTooLong));
  });
});

describe("validateHaigoHeader: order of checks, only the first error is returned (F:317-325, '&&' chain)", () => {
  const allBad: HaigoInput = {
    haigoNo: "",
    yobikata: "",
    yobiKyodo: "1000",
    slump: "1000",
    saidaiSunpo: "1000",
    cementShurui: chars(31),
    yosekiWarimashi: "0",
    saikotsuzaiRitsu: "101",
    biko: chars(201),
  };

  it("RULE-049 with every field wrong, errors appear in the order haigoNo, yobikata, yobiKyodo, slump, saidaiSunpo, cementShurui, yosekiWarimashi, saikotsuzaiRitsu, biko", () => {
    const steps: [keyof HaigoInput, string, string][] = [
      ["haigoNo", MSG.haigoNoRequired, "A1"],
      ["yobikata", MSG.yobikataRequired, "x"],
      ["yobiKyodo", MSG.yobiKyodo, "1"],
      ["slump", MSG.slump, "1"],
      ["saidaiSunpo", MSG.saidaiSunpo, "1"],
      ["cementShurui", MSG.cementTooLong, ""],
      ["yosekiWarimashi", MSG.warimashiZero, "1.015"],
      ["saikotsuzaiRitsu", MSG.saikotsu, ""],
      ["biko", MSG.bikoTooLong, ""],
    ];
    let current: HaigoInput = allBad;
    for (const [field, message, fix] of steps) {
      expect(validateHaigoHeader(current)).toEqual(err(field, message));
      current = { ...current, [field]: fix };
    }
    expect(validateHaigoHeader(current)).toBeNull();
  });

  it("RULE-049 yosekiWarimashi (7th) is checked before saikotsuzaiRitsu (8th): its format error beats the other's range error", () => {
    expect(validateHaigoHeader(valid({ yosekiWarimashi: "10", saikotsuzaiRitsu: "101" }))).toEqual(
      err("yosekiWarimashi", MSG.warimashiFormat),
    );
  });

  it("RULE-049 cementShurui (6th) is checked before yosekiWarimashi (7th), although the tab order puts yosekiWarimashi 2nd (spec 1.1)", () => {
    expect(validateHaigoHeader(valid({ cementShurui: chars(31), yosekiWarimashi: "" }))).toEqual(
      err("cementShurui", MSG.cementTooLong),
    );
  });

  it("RULE-049 haigoNo length (before charset) beats every later field", () => {
    expect(validateHaigoHeader(valid({ haigoNo: "ABCDEFGHI_K", yobikata: "" }))).toEqual(err("haigoNo", MSG.haigoNoTooLong));
  });
});
