// Characterization tests for legacy Common/GamenUtil.cs  CheckMojiretsu / CheckCode / CheckSuchi / SuchiKetaSetsumei
//   RULE-072: text length limit (CheckMojiretsu, GamenUtil.cs:61-73)
//   RULE-073: code format (CheckCode, GamenUtil.cs:75-87)
//   RULE-075: whitespace-only counts as not entered (NyuryokuCheck.IsHissu, NyuryokuCheck.cs:24-28)
//   RULE-076: non-negative decimal digit limits (CheckSuchi, GamenUtil.cs:89-101 + NyuryokuCheck.cs:36-46)
//   RULE-167: the check returns the first error only (the port returns the message instead of a MessageBox)
//
// Oracle: the C# read by hand. The few .NET behaviors that are not obvious from the source (Char.IsWhiteSpace of
// U+0085 / U+FEFF / U+200B, string.Length of a surrogate pair) were confirmed by running a small .NET 10 probe.
// Port convention: a check returns the message string, or null for "no error". The legacy returned
// true/false after a MessageBox; "false" == "a message is returned" and the message is the MessageBox text.
//
// Check order (the order decides which message wins):
//   CheckMojiretsu : IsHissu -> (empty: error only when isHissu) ; IsKetaNai(Trim().Length <= max)
//   CheckCode      : CheckMojiretsu(isHissu = true) first, THEN IsCode  (GamenUtil.cs:78-84)
//   CheckSuchi     : IsHissu -> (empty: error only when isHissu) ; IsSuchi
import { describe, expect, it } from "vitest";
import { checkCode, checkMojiretsu, checkSuchi, suchiKetaSetsumei } from "../main/index";

const KOMOKU = "品名";

describe("checkMojiretsu: required (RULE-075, RULE-072)", () => {
  it.each([
    ["empty", ""],
    ["half-width spaces only", "   "],
    ["full-width space only (U+3000)", "　"],
    ["mixed tab / newline / spaces", " \t\r\n "],
    ["NEL U+0085 only (white space in .NET, NyuryokuCheck.cs:27)", "\u0085"],
    ["no-break space U+00A0 only", " "],
  ])("RULE-075 required and %s -> '品名を入力してください。'", (_label, txt) => {
    // GamenUtil.cs:64-67
    expect(checkMojiretsu(txt, KOMOKU, true, 10)).toBe("品名を入力してください。");
  });

  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["full-width space only", "　"],
  ])("RULE-075 optional and %s -> null (the length check is skipped)", (_label, txt) => {
    // GamenUtil.cs:66 `!isHissu || ...` returns true without looking at the length
    expect(checkMojiretsu(txt, KOMOKU, false, 10)).toBeNull();
  });

  it("RULE-075 optional and whitespace-only is null even when maxLength is 0", () => {
    expect(checkMojiretsu("   ", KOMOKU, false, 0)).toBeNull();
  });

  it("the item name is used verbatim, also when it is empty", () => {
    expect(checkMojiretsu("", "", true, 5)).toBe("を入力してください。");
    expect(checkMojiretsu("", "契約コード（*）", true, 5)).toBe("契約コード（*）を入力してください。");
  });

  it("U+FEFF is NOT white space in .NET: it counts as entered text of length 1", () => {
    // verified: char.IsWhiteSpace('﻿') == false, "﻿".Trim().Length == 1. JS String.trim() would differ.
    expect(checkMojiretsu("﻿", KOMOKU, true, 1)).toBeNull();
    expect(checkMojiretsu("﻿", KOMOKU, true, 0)).toBe("品名は 0 文字以内で入力してください。");
  });

  it("U+200B (zero width space) is NOT white space in .NET: it counts as entered text", () => {
    // verified: char.IsWhiteSpace('​') == false
    expect(checkMojiretsu("​", KOMOKU, true, 1)).toBeNull();
  });
});

describe("checkMojiretsu: length is measured after Trim, in UTF-16 units (RULE-072)", () => {
  // NyuryokuCheck.cs:31-34  text.Trim().Length <= maxLength
  it.each([
    ["exactly max (3)", "abc", 3, null],
    ["max + 1 (4)", "abcd", 3, "品名は 3 文字以内で入力してください。"],
    ["max - 1 (2)", "ab", 3, null],
    ["leading and trailing spaces are not counted", " abc ", 3, null],
    ["full-width spaces around are not counted", "　abc　", 3, null],
    ["trailing tab / newline are not counted", "abc\t\r\n", 3, null],
    ["inner space IS counted (3 chars)", "a b", 3, null],
    ["inner space IS counted (4 chars)", "a b c", 3, "品名は 3 文字以内で入力してください。"],
    ["inner full-width space IS counted", "a　b　c", 4, "品名は 4 文字以内で入力してください。"],
    ["max 1, one char", "a", 1, null],
    ["max 1, two chars", "ab", 1, "品名は 1 文字以内で入力してください。"],
    ["max 0, any text", "a", 0, "品名は 0 文字以内で入力してください。"],
    ["full-width characters count 1 each (3)", "あいう", 3, null],
    ["full-width characters count 1 each (4)", "あいうえ", 3, "品名は 3 文字以内で入力してください。"],
    ["max has two digits: message shows '10'", "12345678901", 10, "品名は 10 文字以内で入力してください。"],
    ["10 chars at max 10", "1234567890", 10, null],
  ] as const)("RULE-072 %s", (_label, txt, max, expected) => {
    expect(checkMojiretsu(txt, KOMOKU, true, max)).toBe(expected);
  });

  it("RULE-072 a surrogate pair counts 2 (string.Length is UTF-16 units; the port must use .length, not code points)", () => {
    // verified: "𠮷".Length == 2 in .NET
    expect(checkMojiretsu("𠮷", KOMOKU, true, 1)).toBe("品名は 1 文字以内で入力してください。");
    expect(checkMojiretsu("𠮷", KOMOKU, true, 2)).toBeNull();
    expect(checkMojiretsu("𠮷𠮷", KOMOKU, true, 3)).toBe("品名は 3 文字以内で入力してください。");
  });

  it("RULE-072 an optional field that is entered is still length-checked", () => {
    // GamenUtil.cs:66-71: the early return is only for the not-entered case
    expect(checkMojiretsu("abcd", KOMOKU, false, 3)).toBe("品名は 3 文字以内で入力してください。");
    expect(checkMojiretsu("abc", KOMOKU, false, 3)).toBeNull();
  });

  it("RULE-072 the message has a space after 'は' and before '文字' (GamenUtil.cs:70)", () => {
    const msg = checkMojiretsu("xxxxx", "備考", true, 2);
    expect(msg).toBe("備考は 2 文字以内で入力してください。");
    expect(msg).not.toBe("備考は2文字以内で入力してください。");
  });
});

describe("checkCode (RULE-073)", () => {
  const CD = "契約コード";
  const EMPTY = "契約コードを入力してください。";
  const LONG10 = "契約コードは 10 文字以内で入力してください。";
  const CHARSET = "契約コードは半角英数字とハイフンで入力してください。";

  it.each([
    ["empty", ""],
    ["spaces only", "    "],
    ["full-width space only", "　"],
  ])("RULE-073 %s is always an error (a code is required, GamenUtil.cs:78)", (_label, txt) => {
    expect(checkCode(txt, CD, 10)).toBe(EMPTY);
  });

  it.each([
    ["K001"],
    ["k001"],
    ["-"],
    ["0"],
    ["A"],
    ["AZaz09-"],
    ["A-B-C"],
    ["--"],
    ["0123456789"],
  ])("RULE-073 valid code '%s' -> null", (txt) => {
    // CodeRegex ^[0-9A-Za-z\-]+$ (NyuryokuCheck.cs:22)
    expect(checkCode(txt, CD, 10)).toBeNull();
  });

  it("RULE-073 the code is trimmed before the format check", () => {
    // NyuryokuCheck.cs:74-77 IsCode(text.Trim())
    expect(checkCode(" K001 ", CD, 10)).toBeNull();
    expect(checkCode("　K001　", CD, 10)).toBeNull();
    expect(checkCode("K001\n", CD, 10)).toBeNull();
  });

  it.each([
    ["underscore", "K_001"],
    ["inner half-width space", "K 001"],
    ["inner full-width space", "K　001"],
    ["inner newline", "K\n1"],
    ["exclamation", "K001!"],
    ["full-width letter", "Ｋ001"],
    ["full-width digit", "K00１"],
    ["hiragana", "あ"],
    ["slash U+002F (just below '0')", "K/1"],
    ["colon U+003A (just above '9')", "K:1"],
    ["at U+0040 (just below 'A')", "K@1"],
    ["left bracket U+005B (just above 'Z')", "K[1"],
    ["backtick U+0060 (just below 'a')", "K`1"],
    ["left brace U+007B (just above 'z')", "K{1"],
    ["period", "K.1"],
    ["plus", "K+1"],
    ["full-width hyphen-minus U+FF0D", "K－1"],
    ["en dash U+2013", "K–1"],
    ["prolonged sound mark U+30FC", "Kー1"],
    ["accented letter", "Ké1"],
  ])("RULE-073 %s -> charset error", (_label, txt) => {
    expect(checkCode(txt, CD, 10)).toBe(CHARSET);
  });

  it.each([
    ["10 chars", "ABCDEFGHIJ", null],
    ["11 chars", "ABCDEFGHIJK", LONG10],
    ["9 chars", "ABCDEFGHI", null],
    ["10 chars with spaces around (trimmed)", " ABCDEFGHIJ ", null],
    ["11 chars with spaces around", " ABCDEFGHIJK ", LONG10],
  ] as const)("RULE-073 length boundary: %s", (_label, txt, expected) => {
    // CheckMojiretsu(isHissu = true, maxLength) runs inside CheckCode (GamenUtil.cs:78)
    expect(checkCode(txt, CD, 10)).toBe(expected);
  });

  it("RULE-073 the length error wins over the charset error (CheckMojiretsu runs first, GamenUtil.cs:78-84)", () => {
    // 11 full-width letters: both too long and wrong charset -> only the length message
    expect(checkCode("ＡＢＣＤＥＦＧＨＩＪＫ", CD, 10)).toBe(LONG10);
    // 10 full-width letters: only the charset message
    expect(checkCode("ＡＢＣＤＥＦＧＨＩＪ", CD, 10)).toBe(CHARSET);
  });

  it("RULE-073 maxLength 1: one valid char passes, two fail with the length message", () => {
    expect(checkCode("A", CD, 1)).toBeNull();
    expect(checkCode("AB", CD, 1)).toBe("契約コードは 1 文字以内で入力してください。");
  });
});

describe("checkSuchi: required and optional (RULE-075, RULE-076)", () => {
  const SU = "数量";

  it.each([
    ["empty", ""],
    ["spaces", "  "],
    ["full-width space", "　"],
  ])("RULE-075 required and %s -> '数量を入力してください。'", (_label, txt) => {
    // GamenUtil.cs:92-95
    expect(checkSuchi(txt, SU, true, 3, 2)).toBe("数量を入力してください。");
  });

  it.each([
    ["empty", ""],
    ["spaces", "  "],
    ["full-width space", "　"],
  ])("RULE-075 optional and %s -> null", (_label, txt) => {
    expect(checkSuchi(txt, SU, false, 3, 2)).toBeNull();
  });

  it("RULE-076 an optional value that is entered is still checked", () => {
    expect(checkSuchi("abc", SU, false, 3, 2)).toBe("数量は整数 3 桁、小数 2 桁以内の数値で入力してください。");
    expect(checkSuchi("12", SU, false, 3, 2)).toBeNull();
  });
});

describe("checkSuchi: integer 3 digits, decimal 2 digits (RULE-076)", () => {
  const SU = "数量";
  const MSG = "数量は整数 3 桁、小数 2 桁以内の数値で入力してください。";

  it.each([
    ["0"],
    ["5"],
    ["123"],
    ["999"],
    ["12.34"],
    ["123.45"],
    ["0.5"],
    ["0.05"],
    ["0.00"],
    ["5.5"],
    ["007"],
    ["007.10"],
  ])("RULE-076 valid '%s' -> null", (txt) => {
    // ^[0-9]{1,3}(\.[0-9]{1,2})?$ (NyuryokuCheck.cs:43). Leading zeros count as digits.
    expect(checkSuchi(txt, SU, true, 3, 2)).toBeNull();
  });

  it("RULE-076 the value is trimmed before the check", () => {
    expect(checkSuchi(" 12.5 ", SU, true, 3, 2)).toBeNull();
    expect(checkSuchi("　12　", SU, true, 3, 2)).toBeNull();
    expect(checkSuchi("12.5\t", SU, true, 3, 2)).toBeNull();
  });

  it.each([
    ["integer part 4 digits (seisu + 1)", "1234"],
    ["integer part 4 digits with decimals", "1234.5"],
    ["leading zeros make 4 digits", "0007"],
    ["decimal part 3 digits (shosu + 1)", "12.345"],
    ["decimal part 3 digits, trailing zero", "1.500"],
    ["trailing decimal point '5.'", "5."],
    ["leading decimal point '.5'", ".5"],
    ["only a decimal point", "."],
    ["negative integer", "-5"],
    ["negative decimal", "-0.5"],
    ["explicit plus sign", "+5"],
    ["full-width digits", "１２"],
    ["full-width digit in the decimal part", "12.３"],
    ["full-width decimal point", "12．5"],
    ["thousands separator", "1,000"],
    ["exponent", "1e3"],
    ["two decimal points", "5.5.5"],
    ["inner space", "5 5"],
    ["inner space around the point", "5. 5"],
    ["letters", "abc"],
    ["digits with a unit", "5kg"],
    ["half-width percent", "5%"],
  ])("RULE-076 %s '%s' -> error message", (_label, txt) => {
    expect(checkSuchi(txt, SU, true, 3, 2)).toBe(MSG);
  });
});

describe("checkSuchi: no decimal digits (shosuKeta 0) and small limits (RULE-076)", () => {
  const SU = "台数";

  it.each([
    ["123", 3, null],
    ["1234", 3, "台数は3 桁以内の整数で入力してください。"],
    ["0", 3, null],
    ["5.0", 3, "台数は3 桁以内の整数で入力してください。"],
    ["5.", 3, "台数は3 桁以内の整数で入力してください。"],
    ["5.5", 3, "台数は3 桁以内の整数で入力してください。"],
    ["-1", 3, "台数は3 桁以内の整数で入力してください。"],
    ["９", 3, "台数は3 桁以内の整数で入力してください。"],
    [" 12 ", 3, null],
    ["9", 1, null],
    ["10", 1, "台数は1 桁以内の整数で入力してください。"],
    ["1234567890", 10, null],
    ["12345678901", 10, "台数は10 桁以内の整数で入力してください。"],
  ] as const)("RULE-076 shosuKeta 0: '%s' with seisuKeta %i", (txt, seisu, expected) => {
    // NyuryokuCheck.cs:42-46: shosuKeta <= 0 -> ^[0-9]{1,S}$ ; message uses the integer wording (GamenUtil.cs:98,147)
    expect(checkSuchi(txt, SU, true, seisu, 0)).toBe(expected);
  });

  it("RULE-076 message with no decimals has NO space between 'は' and the digit ('は3 桁以内の整数')", () => {
    const msg = checkSuchi("abc", "台数", true, 3, 0);
    expect(msg).toBe("台数は3 桁以内の整数で入力してください。");
    expect(msg).not.toContain("は 3");
  });

  it("RULE-076 a negative shosuKeta behaves as 0 (integer only; NyuryokuCheck.cs:42 `shosuKeta > 0`)", () => {
    expect(checkSuchi("12", SU, true, 3, -1)).toBeNull();
    expect(checkSuchi("1.5", SU, true, 3, -1)).toBe("台数は3 桁以内の整数で入力してください。");
  });

  it.each([
    ["9.9", null],
    ["0.1", null],
    ["10", "量は整数 1 桁、小数 1 桁以内の数値で入力してください。"],
    ["9.99", "量は整数 1 桁、小数 1 桁以内の数値で入力してください。"],
    ["9.", "量は整数 1 桁、小数 1 桁以内の数値で入力してください。"],
  ] as const)("RULE-076 seisuKeta 1 and shosuKeta 1: '%s'", (txt, expected) => {
    expect(checkSuchi(txt, "量", true, 1, 1)).toBe(expected);
  });

  it("RULE-076 larger limits: 6 integer digits and 3 decimal digits", () => {
    expect(checkSuchi("123456.789", "量", true, 6, 3)).toBeNull();
    expect(checkSuchi("1234567.789", "量", true, 6, 3)).toBe("量は整数 6 桁、小数 3 桁以内の数値で入力してください。");
    expect(checkSuchi("123456.7890", "量", true, 6, 3)).toBe("量は整数 6 桁、小数 3 桁以内の数値で入力してください。");
  });
});

describe("suchiKetaSetsumei (RULE-076, GamenUtil.cs:142-148)", () => {
  it.each([
    [3, 2, "整数 3 桁、小数 2 桁以内の数値"],
    [10, 1, "整数 10 桁、小数 1 桁以内の数値"],
    [1, 1, "整数 1 桁、小数 1 桁以内の数値"],
    [6, 3, "整数 6 桁、小数 3 桁以内の数値"],
    [0, 2, "整数 0 桁、小数 2 桁以内の数値"],
    [3, 0, "3 桁以内の整数"],
    [10, 0, "10 桁以内の整数"],
    [0, 0, "0 桁以内の整数"],
    [3, -1, "3 桁以内の整数"],
  ] as const)("seisuKeta %i, shosuKeta %i -> '%s'", (seisu, shosu, expected) => {
    // the comma is the ideographic comma U+3001 '、'
    expect(suchiKetaSetsumei(seisu, shosu)).toBe(expected);
  });
});
