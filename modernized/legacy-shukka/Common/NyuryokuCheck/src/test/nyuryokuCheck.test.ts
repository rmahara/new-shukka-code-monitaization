// Characterization tests for legacy Common/NyuryokuCheck.cs
//   RULE-022: display decimal places never round stored values (KetaFormat / GetShosuKeta / GetHyojiKeta / FormatSuchi)
//   RULE-072: text length is measured after trim (IsKetaNai, NyuryokuCheck.cs:31-34)
//   RULE-073: code format ^[0-9A-Za-z\-]+$ (IsCode, NyuryokuCheck.cs:22,74-77)
//   RULE-074: time HH:mm 00:00..23:59 (IsTime)
//   RULE-075: whitespace-only input counts as not entered (IsHissu)
//   RULE-076: non-negative decimal digit limits (IsSuchi / IsSeisu)
//   RULE-077: real yyyy-MM-dd date with year 2000..2099 (IsDate)
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run); every expected value is hand-derived.
//   IsHissu     : !string.IsNullOrWhiteSpace(text)
//   IsKetaNai   : text.Trim().Length <= maxLength
//   IsSuchi     : Regex.IsMatch(text.Trim(), "^[0-9]{1,S}(\.[0-9]{1,D})?$") when D > 0, else "^[0-9]{1,S}$"
//   IsDate      : DateTime.TryParseExact(trim, "yyyy-MM-dd", Invariant) && 2000 <= Year <= 2099
//   IsTime      : ^([01][0-9]|2[0-3]):[0-5][0-9]$ on the trimmed text
//   IsCode      : ^[0-9A-Za-z\-]+$ on the trimmed text
//   ToDecimal   : decimal.Parse(trim, AllowDecimalPoint, Invariant)
//   ToInt       : int.Parse(trim, NumberStyles.None, Invariant)
//   KetaFormat  : keta <= 0 ? "0" : "0." + "0" * keta
//   GetShosuKeta: null -> 0; else count of x10 steps until |v| is integral (trailing zeros not counted)
//   FormatSuchi : null -> ""; else value.ToString(KetaFormat(keta), Invariant)
//
// Whitespace: the port's trimNet removes exactly .NET Char.IsWhiteSpace:
//   U+0009-U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000-U+200A, U+2028, U+2029, U+202F, U+205F, U+3000.
//   NOT U+FEFF, NOT U+200B, NOT U+180E.
//
// Deviations (the TS side differs from C# on purpose):
//   D3: IsSuchi built the regex "{1,0}" for seisuKeta 0 (ArgumentException). The port throws RangeError when
//       seisuKeta < 1 or when seisuKeta / shosuKeta is not an integer. shosuKeta <= 0 stays integer-only (no throw).
//   D4: the port accepts exactly ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ (ASCII digits) + a real calendar date + year 2000..2099.
//       C# TryParseExact behavior for non-ASCII digits is UNVERIFIED (not pinned beyond full-width -> false).
//   D5: ToDecimal is stricter than C# AllowDecimalPoint (which also accepts '.5' and '5.' - unverified): the port
//       accepts only ^[0-9]+(\.[0-9]+)?$ after trimNet and throws an Error otherwise (class not pinned).
//   D6: ToInt: out of int32 range (OverflowException in C#) and every non-digit text throw an Error (class not pinned).
//   D7: C# GetShosuKeta multiplies a decimal by 10 in a loop and could throw OverflowException for extreme values;
//       the port (Dec#decimalPlaces) never does. NOT pinned.
//
// NOT pinned: formatSuchi when keta is smaller than the value's actual places (rounding direction of the C#
//   custom format, and a negative value rounding to zero such as '-0.00') - unverified.
//
// No RULE_REVIEWS.json verdict exists for these rules (only confirmed verdicts for other rules).
import { Dec } from "@domain/Common/Marume";
import { describe, expect, it } from "vitest";
import {
  DATE_FORMAT,
  DATE_NEN_MAX,
  DATE_NEN_MIN,
  TIME_FORMAT,
  formatSuchi,
  getHyojiKeta,
  getShosuKeta,
  isCode,
  isDate,
  isHissu,
  isKetaNai,
  isSeisu,
  isSuchi,
  isTime,
  ketaFormat,
  toDecimal,
  toDecimalOrNull,
  toInt,
  toIntOrNull,
  trimNet,
} from "../main/index";

const d = (s: string): Dec => new Dec(s);

function expectDec(actual: Dec | null, expected: string): void {
  expect(actual).not.toBeNull();
  expect((actual as Dec).eq(d(expected))).toBe(true);
}

// ---------- constants ----------
describe("constants", () => {
  it("RULE-077 / RULE-074: formats and year range match the legacy constants", () => {
    expect(DATE_FORMAT).toBe("yyyy-MM-dd");
    expect(TIME_FORMAT).toBe("HH:mm");
    expect(DATE_NEN_MIN).toBe(2000);
    expect(DATE_NEN_MAX).toBe(2099);
  });
});

// ---------- trimNet ----------
describe("trimNet", () => {
  it.each([
    ["  abc  ", "abc"],
    ["a b", "a b"],
    ["  a  b  ", "a  b"],
    ["　abc　", "abc"],
    [" abc ", "abc"],
    ["\u0085abc\u0085", "abc"],
    ["\n\tabc\r\n", "abc"],
    [" abc ", "abc"],
    ["﻿abc﻿", "﻿abc﻿"],
    ["​abc​", "​abc​"],
    ["᠎abc", "᠎abc"],
    ["", ""],
    ["   ", ""],
  ])("trimNet(%j) -> %j (leading and trailing only; .NET whitespace set)", (input, expected) => {
    expect(trimNet(input)).toBe(expected);
  });
});

// ---------- isHissu ----------
describe("isHissu", () => {
  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["tab", "\t"],
    ["newline", "\n"],
    ["CRLF", "\r\n"],
    ["full-width space U+3000", "　"],
    ["no-break space U+00A0", " "],
    ["next line U+0085", "\u0085"],
    ["en space U+2002", " "],
  ])("RULE-075: %s only is not entered -> false", (_name, text) => {
    expect(isHissu(text)).toBe(false);
  });

  it.each([
    ["a", "a"],
    [" a ", " a "],
    ["0", "0"],
    ["BOM U+FEFF alone (not whitespace in .NET)", "﻿"],
    ["zero-width space U+200B alone", "​"],
  ])("RULE-075: %s -> true", (_name, text) => {
    expect(isHissu(text)).toBe(true);
  });
});

// ---------- isKetaNai ----------
describe("isKetaNai", () => {
  it("RULE-072: text is trimmed before measuring ('  abc  ', max 3 -> true)", () => {
    expect(isKetaNai("  abc  ", 3)).toBe(true);
  });

  it("RULE-072: length equal to max passes", () => {
    expect(isKetaNai("abcde", 5)).toBe(true);
  });

  it("RULE-072: length max+1 fails", () => {
    expect(isKetaNai("abcdef", 5)).toBe(false);
  });

  it("RULE-072: empty text with max 0 passes", () => {
    expect(isKetaNai("", 0)).toBe(true);
  });

  it("RULE-072: whitespace-only text with max 0 passes (trims to empty)", () => {
    expect(isKetaNai("   ", 0)).toBe(true);
  });

  it("RULE-072: one character with max 0 fails", () => {
    expect(isKetaNai("a", 0)).toBe(false);
  });

  it("RULE-072: full-width characters count 1 each", () => {
    expect(isKetaNai("あいう", 3)).toBe(true);
    expect(isKetaNai("あいう", 2)).toBe(false);
  });

  it("RULE-072: inner spaces count toward the length", () => {
    expect(isKetaNai("a b", 3)).toBe(true);
    expect(isKetaNai("a b", 2)).toBe(false);
  });
});

// ---------- isSuchi / isSeisu ----------
describe("isSuchi (S=3, D=2)", () => {
  it.each([
    ["123.45", true],
    ["123", true],
    ["0", true],
    ["0.5", true],
    ["012", true],
    ["1.23", true],
    ["1234", false],
    ["0123", false],
    ["-1", false],
    ["+1", false],
    ["1.234", false],
    ["5.", false],
    [".5", false],
    ["1,000", false],
    ["１２", false],
    ["", false],
    [" 12 ", true],
    ["12\n", true],
    ["12 3", false],
    ["1e2", false],
    ["٣", false],
    ["1234.5", false],
    ["12.3.4", false],
  ])("RULE-076: isSuchi(%j, 3, 2) -> %s", (text, expected) => {
    expect(isSuchi(text, 3, 2)).toBe(expected);
  });

  it.each([
    ["9", 1, 1, true],
    ["10", 1, 1, false],
    ["1.5", 3, 1, true],
    ["1.55", 3, 1, false],
  ])("RULE-076: digit-limit boundary isSuchi(%j, %i, %i) -> %s", (text, s, dd, expected) => {
    expect(isSuchi(text, s, dd)).toBe(expected);
  });
});

describe("isSuchi / isSeisu integer-only", () => {
  it.each([
    ["12", true],
    ["12.0", false],
    ["12.", false],
    [".5", false],
    ["123", true],
    ["1234", false],
  ])("RULE-076: isSuchi(%j, 3, 0) -> %s (D=0 means integers only)", (text, expected) => {
    expect(isSuchi(text, 3, 0)).toBe(expected);
  });

  it("RULE-076: shosuKeta -1 behaves as integer-only like 0", () => {
    expect(isSuchi("12", 3, -1)).toBe(true);
    expect(isSuchi("1.5", 3, -1)).toBe(false);
  });

  it.each([
    ["12", 3, true],
    ["12.0", 3, false],
    ["1234", 3, false],
    [" 99 ", 2, true],
    ["100", 2, false],
    ["-1", 3, false],
    ["１", 3, false],
    ["", 3, false],
  ])("RULE-076: isSeisu(%j, %i) -> %s", (text, keta, expected) => {
    expect(isSeisu(text, keta)).toBe(expected);
  });
});

describe("isSuchi invalid limits (D3)", () => {
  it.each([0, -1])("D3: seisuKeta %i throws RangeError (legacy: invalid regex '{1,0}')", (s) => {
    expect(() => isSuchi("1", s, 2)).toThrow(RangeError);
    expect(() => isSeisu("1", s)).toThrow(RangeError);
  });

  it("D3: non-integer seisuKeta throws RangeError", () => {
    expect(() => isSuchi("1", 2.5, 2)).toThrow(RangeError);
    expect(() => isSuchi("1", Number.NaN, 2)).toThrow(RangeError);
  });

  it("D3: non-integer shosuKeta throws RangeError", () => {
    expect(() => isSuchi("1", 3, 1.5)).toThrow(RangeError);
    expect(() => isSuchi("1", 3, Number.NaN)).toThrow(RangeError);
  });

  it("D3: shosuKeta 0 and negative integers do NOT throw", () => {
    expect(() => isSuchi("1", 3, 0)).not.toThrow();
    expect(() => isSuchi("1", 3, -5)).not.toThrow();
  });
});

// ---------- isDate ----------
describe("isDate", () => {
  it.each([
    ["2026-12-01", true],
    ["2000-01-01", true],
    ["2099-12-31", true],
    ["2024-02-29", true],
    [" 2026-04-05 ", true],
    ["1999-12-31", false],
    ["2100-01-01", false],
    ["2026-02-30", false],
    ["2025-02-29", false],
    ["2100-02-29", false],
    ["2026-13-01", false],
    ["2026-00-10", false],
    ["2026-04-31", false],
    ["2026-04-00", false],
    ["2026-4-5", false],
    ["2026-04-5", false],
    ["26-04-05", false],
    ["2026/04/05", false],
    ["20260405", false],
    ["２０２６-０４-０５", false],
    ["", false],
    ["2026-04-05 10:00", false],
  ])("RULE-077: isDate(%j) -> %s", (text, expected) => {
    expect(isDate(text)).toBe(expected);
  });

  // D4: C# TryParseExact behavior for non-ASCII digits (other than full-width above) is unverified: not pinned.
});

// ---------- isTime ----------
describe("isTime", () => {
  it.each([
    ["08:30", true],
    ["00:00", true],
    ["23:59", true],
    ["19:59", true],
    ["20:00", true],
    [" 08:30 ", true],
    ["24:00", false],
    ["8:30", false],
    ["12:60", false],
    ["23:60", false],
    ["12:5", false],
    ["12:30:00", false],
    ["1230", false],
    ["", false],
    ["２３:５９", false],
  ])("RULE-074: isTime(%j) -> %s", (text, expected) => {
    expect(isTime(text)).toBe(expected);
  });
});

// ---------- isCode ----------
describe("isCode", () => {
  it.each([
    ["AB-01", true],
    ["ab-0-1", true],
    ["-", true],
    ["---", true],
    [" AB ", true],
    ["AB_01", false],
    ["", false],
    ["AB 01", false],
    ["ＡＢ", false],
    ["AB.01", false],
    ["é", false],
  ])("RULE-073: isCode(%j) -> %s", (text, expected) => {
    expect(isCode(text)).toBe(expected);
  });
});

// ---------- toDecimal / toDecimalOrNull ----------
describe("toDecimal", () => {
  it.each([
    ["12", "12"],
    ["12.50", "12.5"],
    ["0.001", "0.001"],
    [" 7 ", "7"],
    ["007", "7"],
    ["0", "0"],
  ])("RULE-076: toDecimal(%j) -> %s", (text, expected) => {
    expectDec(toDecimal(text), expected);
  });

  it.each(["", "abc", "-1", "1,5", "1e2", "１２"])(
    "D5: toDecimal(%j) throws",
    (text) => {
      expect(() => toDecimal(text)).toThrow();
    },
  );
});

describe("toDecimalOrNull", () => {
  it.each(["", "   "])("RULE-075: toDecimalOrNull(%j) -> null (blank)", (text) => {
    expect(toDecimalOrNull(text)).toBeNull();
  });

  it("RULE-075: '12.5' -> Dec 12.5", () => {
    expectDec(toDecimalOrNull("12.5"), "12.5");
  });

  it("D5: non-blank invalid text 'abc' throws", () => {
    expect(() => toDecimalOrNull("abc")).toThrow();
  });
});

// ---------- toInt / toIntOrNull ----------
describe("toInt", () => {
  it.each([
    ["12", 12],
    ["007", 7],
    [" 5 ", 5],
    ["0", 0],
    ["2147483647", 2147483647],
  ])("RULE-076: toInt(%j) -> %i", (text, expected) => {
    expect(toInt(text)).toBe(expected);
  });

  it.each(["2147483648", "-1", "1.0", "+1", "", "１２", "1e2"])(
    "D6: toInt(%j) throws",
    (text) => {
      expect(() => toInt(text)).toThrow();
    },
  );
});

describe("toIntOrNull", () => {
  it.each(["", "  "])("RULE-075: toIntOrNull(%j) -> null (blank)", (text) => {
    expect(toIntOrNull(text)).toBeNull();
  });

  it("RULE-075: '12' -> 12", () => {
    expect(toIntOrNull("12")).toBe(12);
  });

  it("D6: non-blank invalid text 'x' throws", () => {
    expect(() => toIntOrNull("x")).toThrow();
  });
});

// ---------- ketaFormat ----------
describe("ketaFormat", () => {
  it.each([
    [0, "0"],
    [1, "0.0"],
    [3, "0.000"],
    [-1, "0"],
    [-5, "0"],
  ])("RULE-022: ketaFormat(%i) -> %j", (keta, expected) => {
    expect(ketaFormat(keta)).toBe(expected);
  });
});

// ---------- getShosuKeta ----------
describe("getShosuKeta", () => {
  it("RULE-022: null -> 0", () => {
    expect(getShosuKeta(null)).toBe(0);
  });

  it.each([
    ["6.150", 2],
    ["3.074", 3],
    ["615", 0],
    ["-3.074", 3],
    ["0", 0],
    ["0.5", 1],
    ["100", 0],
    ["1.5", 1],
    ["0.0000000000000000000000000001", 28],
  ])("RULE-022: getShosuKeta(%s) -> %i (trailing zeros and sign ignored)", (v, expected) => {
    expect(getShosuKeta(d(v))).toBe(expected);
  });

  // D7: extreme values that overflow the C# decimal loop are not pinned.
});

// ---------- getHyojiKeta ----------
describe("getHyojiKeta", () => {
  it.each([
    ["3.074", 2, 3],
    ["6.150", 3, 3],
    ["615", 0, 0],
    [null, 2, 2],
    [null, 0, 0],
    ["1.5", 4, 4],
    ["2.25", 0, 2],
  ])("RULE-022: getHyojiKeta(%s, %i) -> %i (max of bin keta and actual places)", (v, keta, expected) => {
    expect(getHyojiKeta(v === null ? null : d(v), keta)).toBe(expected);
  });
});

// ---------- formatSuchi ----------
describe("formatSuchi", () => {
  it("RULE-022: null -> empty string", () => {
    expect(formatSuchi(null, 3)).toBe("");
  });

  it.each([
    ["3.074", 3, "3.074"],
    ["6.15", 3, "6.150"],
    ["615", 0, "615"],
    ["0", 2, "0.00"],
    ["0.5", 3, "0.500"],
    ["12", 2, "12.00"],
    ["-3.074", 3, "-3.074"],
    ["1234567.5", 2, "1234567.50"],
  ])("RULE-022: formatSuchi(%s, %i) -> %j (no thousands separators, '.' separator)", (v, keta, expected) => {
    expect(formatSuchi(d(v), keta)).toBe(expected);
  });

  it.each([
    ["3.074", 2, "3.074"],
    ["6.150", 3, "6.150"],
    ["615", 0, "615"],
    ["2.3456", 1, "2.3456"],
  ])("RULE-022: display (%s, bin keta %i) shows %j and never rounds the stored value", (v, binKeta, expected) => {
    const value = d(v);
    expect(formatSuchi(value, getHyojiKeta(value, binKeta))).toBe(expected);
  });

  // NOT pinned: keta smaller than the value's actual places (C# custom-format rounding, '-0.00') - unverified.
});

// ---------- review follow-up (architecture-critic M2) ----------
describe("trimNet runs in linear time (legacy Trim() is linear)", () => {
  it("M2: a 100,000-character whitespace run in the middle of the text is handled in well under a second", () => {
    const middle = " ".repeat(100_000);
    const started = performance.now();
    const result = trimNet(` x${middle}y `);
    const elapsedMs = performance.now() - started;
    expect(result).toBe(`x${middle}y`);
    expect(elapsedMs).toBeLessThan(500);
  });

  it("M2: leading and trailing runs of 100,000 whitespace characters are trimmed", () => {
    expect(trimNet(" ".repeat(100_000) + "x" + "　".repeat(100_000))).toBe("x");
  });

  it("M2: a whitespace-only text of 100,000 characters is judged not entered quickly", () => {
    const started = performance.now();
    expect(isHissu(" ".repeat(100_000))).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("toDecimal: .NET の NumberStyles.AllowDecimalPoint と同じ読み方", () => {
  it.each([
    ["1.", "1"],
    [".5", "0.5"],
    ["  .5 ", "0.5"],
    ["0.5", "0.5"],
  ])("%j は %s に読める", (text, expected) => {
    expect(toDecimal(text).toString()).toBe(expected);
  });

  it.each([".", "", "1,5", "abc", "1.5.2"])("%j は例外", (text) => {
    expect(() => toDecimal(text)).toThrow();
  });
});
