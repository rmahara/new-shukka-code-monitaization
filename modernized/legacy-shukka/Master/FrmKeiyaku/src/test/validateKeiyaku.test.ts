// FrmKeiyaku input check: constants, labels and validateKeiyaku (InputCheck KC:215-223, CheckTel KC:243-255).
//   RULE-084 (contract master field validation)
// Oracle: C# read by hand. Messages come from GamenUtil.cs (GU) CheckMojiretsu :62-73 / CheckCode :76-87 and KC:252.
//   required empty : "<項目>を入力してください。"                 (GU:66)
//   too long       : "<項目>は <N> 文字以内で入力してください。"  (GU:70)   <- note the spaces around N
//   code charset   : "<項目>は半角英数字とハイフンで入力してください。" (GU:84)
//   tel charset    : "電話は半角数字とハイフンで入力してください。" (KC:252)
// Blank = string.IsNullOrWhiteSpace (NC:25-28); length = Trim().Length in UTF-16 units (NC:31-34);
// code regex ^[0-9A-Za-z\-]+$ on the trimmed text (NC:22,74-77); tel regex ^[0-9\-]+$ on the trimmed text (KC:250).
import { describe, expect, it } from "vitest";
import { KEIYAKU_LABELS, KEIYAKU_MAX_LENGTH, validateKeiyaku, type KeiyakuInput } from "../main/index";
import { valid } from "./support";

const IDEOGRAPHIC_SPACE = "　"; // char.IsWhiteSpace is true for U+3000 (so Trim() and IsNullOrWhiteSpace treat it as blank)

describe("constants (Designer MaxLength and KC:12-17, labels of KC:217-222)", () => {
  it("RULE-084 max lengths are 10 / 50 / 50 / 100 / 20 / 200 (KC:12-17 = Designer.cs:70,88,106,124,142,160)", () => {
    expect(KEIYAKU_MAX_LENGTH).toEqual({ keiyakuCd: 10, sekoshaMei: 50, genbaMei: 50, genbaJusho: 100, tel: 20, biko: 200 });
  });

  it("RULE-084 labels are the item names of the check messages, without the required mark (KC:217-222; Designer labels have （*）)", () => {
    expect(KEIYAKU_LABELS).toEqual({
      keiyakuCd: "契約コード",
      sekoshaMei: "施工者名",
      genbaMei: "現場名",
      genbaJusho: "現場住所",
      tel: "電話",
      biko: "備考",
    });
  });
});

describe("validateKeiyaku: valid input", () => {
  it("RULE-084 minimum valid input (3 required fields only) -> null", () => {
    expect(validateKeiyaku(valid())).toBeNull();
  });

  it("RULE-084 every optional field filled with a valid value -> null", () => {
    const input = valid({ genbaJusho: "架空県新設市中央1-2-3", tel: "000-111-2222", biko: "午前のみ" });
    expect(validateKeiyaku(input)).toBeNull();
  });

  it("RULE-084 does not change the input object", () => {
    const input = Object.freeze(valid({ keiyakuCd: " K010 ", tel: " 03-1 " }));
    expect(validateKeiyaku(input)).toBeNull();
    expect(input.keiyakuCd).toBe(" K010 ");
    expect(input.tel).toBe(" 03-1 ");
  });
});

describe("validateKeiyaku: contract code (CheckCode, focus keiyakuCd)", () => {
  const REQUIRED = { field: "keiyakuCd", message: "契約コードを入力してください。" };
  const TOO_LONG = { field: "keiyakuCd", message: "契約コードは 10 文字以内で入力してください。" };
  const BAD_CHAR = { field: "keiyakuCd", message: "契約コードは半角英数字とハイフンで入力してください。" };

  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["full-width spaces only (U+3000 is whitespace)", `${IDEOGRAPHIC_SPACE}${IDEOGRAPHIC_SPACE}`],
    ["tab and newline only", "\t\n"],
  ])("RULE-084 blank code (%s) -> required message", (_label, cd) => {
    expect(validateKeiyaku(valid({ keiyakuCd: cd }))).toEqual(REQUIRED);
  });

  it.each([
    ["exactly 10 chars", "abcXYZ019-"],
    ["10 chars with surrounding spaces (length is of the trimmed text)", "  K012345678  "],
    ["10 chars with surrounding U+3000", `${IDEOGRAPHIC_SPACE}K012345678${IDEOGRAPHIC_SPACE}`],
    ["hyphen only", "-"],
    ["hyphens only", "---"],
    ["digits only", "0123456789"],
    ["lower case", "k001"],
    ["1 char", "K"],
  ])("RULE-084 valid code (%s) -> null", (_label, cd) => {
    expect(validateKeiyaku(valid({ keiyakuCd: cd }))).toBeNull();
  });

  it.each([
    ["11 chars", "K0123456789"],
    ["11 chars with spaces around", "  K0123456789  "],
    ["11 hyphens", "-----------"],
  ])("RULE-084 code longer than 10 after trim (%s) -> too-long message", (_label, cd) => {
    expect(validateKeiyaku(valid({ keiyakuCd: cd }))).toEqual(TOO_LONG);
  });

  it.each([
    ["inner half-width space", "K 01"],
    ["inner full-width space", `K${IDEOGRAPHIC_SPACE}01`],
    ["underscore", "K_01"],
    ["dot", "K.01"],
    ["at sign", "K@01"],
    ["full-width letters and digit", "ＫＯ１"],
    ["Japanese", "契約"],
    ["slash", "K/01"],
    ["10 chars with an invalid char (length ok, charset ng)", "K@12345678"],
  ])("RULE-084 code with a character other than half-width alphanumerics/hyphen (%s) -> charset message", (_label, cd) => {
    expect(validateKeiyaku(valid({ keiyakuCd: cd }))).toEqual(BAD_CHAR);
  });

  it("RULE-084 length is checked before charset (11 chars containing '@' -> too-long, not charset)", () => {
    expect(validateKeiyaku(valid({ keiyakuCd: "K@123456789" }))).toEqual(TOO_LONG);
  });
});

describe("validateKeiyaku: required names (CheckMojiretsu required=true)", () => {
  const cases = [
    { field: "sekoshaMei", label: "施工者名", max: 50 },
    { field: "genbaMei", label: "現場名", max: 50 },
  ] as const;

  describe.each(cases)("$label ($field)", ({ field, label, max }) => {
    it.each([
      ["empty", ""],
      ["spaces only", "  "],
      ["U+3000 only", IDEOGRAPHIC_SPACE],
    ])(`RULE-084 blank (%s) -> "${label}を入力してください。"`, (_l, v) => {
      expect(validateKeiyaku(valid({ [field]: v }))).toEqual({ field, message: `${label}を入力してください。` });
    });

    it(`RULE-084 exactly ${max} chars -> null`, () => {
      expect(validateKeiyaku(valid({ [field]: "あ".repeat(max) }))).toBeNull();
    });

    it(`RULE-084 ${max} chars padded with spaces (trim boundary) -> null`, () => {
      expect(validateKeiyaku(valid({ [field]: ` ${"あ".repeat(max)}${IDEOGRAPHIC_SPACE}` }))).toBeNull();
    });

    it(`RULE-084 ${max + 1} chars -> too-long message with "${max}"`, () => {
      expect(validateKeiyaku(valid({ [field]: "あ".repeat(max + 1) }))).toEqual({
        field,
        message: `${label}は ${max} 文字以内で入力してください。`,
      });
    });

    it(`RULE-084 inner full-width space and symbols are accepted (no charset rule)`, () => {
      expect(validateKeiyaku(valid({ [field]: `架空${IDEOGRAPHIC_SPACE}(株)＆Co. 1/2` }))).toBeNull();
    });
  });

  it("RULE-084 length counts UTF-16 units (NC:33 string.Length): 25 surrogate pairs = 50 ok, 26 = 52 ng", () => {
    expect(validateKeiyaku(valid({ sekoshaMei: "𠮷".repeat(25) }))).toBeNull();
    expect(validateKeiyaku(valid({ sekoshaMei: "𠮷".repeat(26) }))).toEqual({
      field: "sekoshaMei",
      message: "施工者名は 50 文字以内で入力してください。",
    });
  });
});

describe("validateKeiyaku: optional address / remarks (CheckMojiretsu required=false)", () => {
  const cases = [
    { field: "genbaJusho", label: "現場住所", max: 100 },
    { field: "biko", label: "備考", max: 200 },
  ] as const;

  describe.each(cases)("$label ($field)", ({ field, label, max }) => {
    it.each([
      ["empty", ""],
      ["spaces only", "   "],
      ["U+3000 only", IDEOGRAPHIC_SPACE],
    ])("RULE-084 blank (%s) -> null (optional)", (_l, v) => {
      expect(validateKeiyaku(valid({ [field]: v }))).toBeNull();
    });

    it(`RULE-084 exactly ${max} chars -> null`, () => {
      expect(validateKeiyaku(valid({ [field]: "あ".repeat(max) }))).toBeNull();
    });

    it(`RULE-084 ${max} chars padded with spaces -> null`, () => {
      expect(validateKeiyaku(valid({ [field]: `  ${"あ".repeat(max)}  ` }))).toBeNull();
    });

    it(`RULE-084 ${max + 1} chars -> too-long message with "${max}"`, () => {
      expect(validateKeiyaku(valid({ [field]: "あ".repeat(max + 1) }))).toEqual({
        field,
        message: `${label}は ${max} 文字以内で入力してください。`,
      });
    });
  });
});

describe("validateKeiyaku: phone (CheckTel KC:243-255)", () => {
  const TOO_LONG = { field: "tel", message: "電話は 20 文字以内で入力してください。" };
  const BAD_CHAR = { field: "tel", message: "電話は半角数字とハイフンで入力してください。" };

  it.each([
    ["empty", ""],
    ["spaces only (regex skipped when blank)", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["usual form", "03-1234-5678"],
    ["digits only", "0312345678"],
    ["hyphen only", "-"],
    ["padded with spaces (regex runs on the trimmed text)", "  03-1234-5678  "],
    ["exactly 20 digits", "01234567890123456789"],
    ["20 digits padded with 4 spaces (length of trimmed text)", "  01234567890123456789  "],
  ])("RULE-084 valid phone (%s) -> null", (_label, tel) => {
    expect(validateKeiyaku(valid({ tel }))).toBeNull();
  });

  it.each([
    ["21 digits", "012345678901234567890"],
    ["21 chars with spaces around the trimmed text", " 012345678901234567890 "],
  ])("RULE-084 phone longer than 20 (%s) -> too-long message", (_label, tel) => {
    expect(validateKeiyaku(valid({ tel }))).toEqual(TOO_LONG);
  });

  it.each([
    ["parentheses (RULE-084 example)", "03(1234)5678"],
    ["inner space", "03 1234 5678"],
    ["plus sign", "+81-3-1234"],
    ["trailing letter", "03-1234-5678a"],
    ["letters only", "tel"],
    ["full-width digits", "０３-１２３４"],
    ["full-width hyphen", "03－1234"],
    ["dot", "03.1234.5678"],
    ["20 letters (length ok, charset ng)", "a".repeat(20)],
  ])("RULE-084 phone with a character other than half-width digits/hyphen (%s) -> charset message", (_label, tel) => {
    expect(validateKeiyaku(valid({ tel }))).toEqual(BAD_CHAR);
  });

  it("RULE-084 length is checked before charset (21 letters -> too-long, not charset)", () => {
    expect(validateKeiyaku(valid({ tel: "a".repeat(21) }))).toEqual(TOO_LONG);
  });
});

describe("validateKeiyaku: first error wins (KC:217-222 && chain)", () => {
  // Every field is bad; field i is fixed in turn so the first remaining error moves down the chain.
  const bad: KeiyakuInput = {
    keiyakuCd: "",
    sekoshaMei: "",
    genbaMei: "",
    genbaJusho: "あ".repeat(101),
    tel: "abc",
    biko: "あ".repeat(201),
  };
  const good: KeiyakuInput = valid();

  it("RULE-084 all six fields bad -> contract code reported", () => {
    expect(validateKeiyaku(bad)).toEqual({ field: "keiyakuCd", message: "契約コードを入力してください。" });
  });

  it("RULE-084 code fixed -> contractor name next", () => {
    expect(validateKeiyaku({ ...bad, keiyakuCd: good.keiyakuCd })).toEqual({
      field: "sekoshaMei",
      message: "施工者名を入力してください。",
    });
  });

  it("RULE-084 code+contractor fixed -> site name next", () => {
    expect(validateKeiyaku({ ...bad, keiyakuCd: good.keiyakuCd, sekoshaMei: good.sekoshaMei })).toEqual({
      field: "genbaMei",
      message: "現場名を入力してください。",
    });
  });

  it("RULE-084 first three fixed -> address (too long) next", () => {
    const input = { ...bad, keiyakuCd: good.keiyakuCd, sekoshaMei: good.sekoshaMei, genbaMei: good.genbaMei };
    expect(validateKeiyaku(input)).toEqual({ field: "genbaJusho", message: "現場住所は 100 文字以内で入力してください。" });
  });

  it("RULE-084 first four fixed -> phone (charset) next", () => {
    const input = { ...good, tel: "abc", biko: bad.biko };
    expect(validateKeiyaku(input)).toEqual({ field: "tel", message: "電話は半角数字とハイフンで入力してください。" });
  });

  it("RULE-084 only remarks bad -> remarks reported last", () => {
    expect(validateKeiyaku({ ...good, biko: bad.biko })).toEqual({
      field: "biko",
      message: "備考は 200 文字以内で入力してください。",
    });
  });

  it("RULE-084 code too long AND code charset bad AND name empty -> too-long (one error per field, in check order)", () => {
    expect(validateKeiyaku(valid({ keiyakuCd: "K@123456789", sekoshaMei: "" }))).toEqual({
      field: "keiyakuCd",
      message: "契約コードは 10 文字以内で入力してください。",
    });
  });

  it("RULE-084 phone too long AND biko too long -> phone first", () => {
    expect(validateKeiyaku(valid({ tel: "1".repeat(21), biko: "あ".repeat(201) }))).toEqual({
      field: "tel",
      message: "電話は 20 文字以内で入力してください。",
    });
  });
});
