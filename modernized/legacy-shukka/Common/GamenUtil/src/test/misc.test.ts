// Characterization tests for legacy Common/GamenUtil.cs  GetKyoyoShosuKeta / ToHizuke / ShowException (message part)
// and Common/GamenFont.cs (constants only).
//   RULE-071: unchanged stored value keeps the decimals it was shown with (GamenUtil.cs:222-236)
//   RULE-022: GetShosuKeta does not count trailing zeros (NyuryokuCheck.cs:114-128)
//   RULE-168: ToHizuke, the parse part of the date helpers (GamenUtil.cs:242-252)
//   RULE-167: ShowException body "msg\n\n詳細: ex.Message" (GamenUtil.cs:52-55)
//   RULE-038: screen font constants (GamenFont.cs:12-21,86)
//
// Oracle: C# read by hand; TryParseExact behavior confirmed with a .NET 10 probe (see checkFormat.test.ts).
import { describe, expect, it } from "vitest";
import {
  GAMEN_FONT_FAMILY_CSS,
  GAMEN_FONT_NAME,
  GAMEN_FONT_SIZE_PT,
  GAMEN_GYO_YOHAKU_PX,
  exceptionMessage,
  getKyoyoShosuKeta,
  toHizuke,
} from "../main/index";

describe("getKyoyoShosuKeta (RULE-071, RULE-022)", () => {
  // C#: if (tag is string moto && moto != "" && moto == text) return max(keta, GetShosuKeta(ToDecimal(text))); else keta
  it.each([
    ["tag null (never displayed) -> new input limited to the bin keta", null, "6.150", 2, 2],
    ["tag null, keta smaller than the text's decimals", null, "6.15", 1, 1],
    ["tag empty string -> `moto != \"\"` fails", "", "", 3, 3],
    ["tag empty, text typed", "", "6.15", 1, 1],
    ["unchanged, bin keta smaller than the actual decimals", "6.15", "6.15", 1, 2],
    ["unchanged, bin keta equal to the actual decimals", "6.15", "6.15", 2, 2],
    ["unchanged, bin keta larger than the actual decimals", "6.15", "6.15", 3, 3],
    ["unchanged, 3 decimals vs keta 2", "3.074", "3.074", 2, 3],
    ["unchanged integer, keta 0", "615", "615", 0, 0],
    ["unchanged integer, keta 2", "615", "615", 2, 2],
    ["unchanged with a trailing zero: '6.150' has 2 real decimals", "6.150", "6.150", 1, 2],
    ["unchanged '0.100' has 1 real decimal", "0.100", "0.100", 0, 1],
    ["unchanged '0.000' has 0 real decimals", "0.000", "0.000", 0, 0],
    ["unchanged '10' (trailing zero of an integer)", "10", "10", 0, 0],
    ["unchanged tiny value 0.0000001 -> 7", "0.0000001", "0.0000001", 2, 7],
    ["unchanged zero", "0", "0", 0, 0],
    ["changed text (tag 6.15 -> 6.150) -> keta", "6.15", "6.150", 1, 1],
    ["changed text (more decimals typed)", "6.15", "6.155", 2, 2],
    ["changed text, different value", "6.15", "7", 0, 0],
    ["tag with a leading space is not equal to the trimmed text (ordinal compare)", " 6.15", "6.15", 1, 1],
    ["tag differs only in a trailing zero", "6.15", "6.1500", 1, 1],
  ] as const)("RULE-071 %s", (_label, tag, text, keta, expected) => {
    expect(getKyoyoShosuKeta(tag, text, keta)).toBe(expected);
  });
});

describe("toHizuke (RULE-168)", () => {
  it.each([
    ["ordinary", "2026-12-01"],
    ["year below the picker range is still a date (the year range is not checked)", "1999-12-31"],
    ["year 2100", "2100-01-01"],
    ["year 0001 (real date for .NET)", "0001-01-01"],
    ["year 9999", "9999-12-31"],
    ["leap day 2024", "2024-02-29"],
    ["leap day 2000", "2000-02-29"],
    ["last day of April", "2026-04-30"],
  ])("a valid date is returned as the same text: %s", (_label, s) => {
    expect(toHizuke(s)).toBe(s);
  });

  it.each([
    ["Feb 30", "2026-02-30"],
    ["Feb 29 of a common year", "2026-02-29"],
    ["Feb 29 of 1900", "1900-02-29"],
    ["Apr 31", "2026-04-31"],
    ["month 13", "2026-13-01"],
    ["day 00", "2026-12-00"],
    ["year 0000 (TryParseExact false, verified)", "0000-01-01"],
    ["single-digit month/day", "2026-1-1"],
    ["slashes", "2026/12/01"],
    ["no separators", "20261201"],
    ["full-width digits", "２０２６-１２-０１"],
    ["leading space (NOT trimmed, DateTimeStyles.None; verified)", " 2026-12-01"],
    ["trailing space", "2026-12-01 "],
    ["trailing newline", "2026-12-01\n"],
    ["date and time", "2026-12-01 00:00:00"],
    ["empty", ""],
    ["spaces", "   "],
    ["text", "abc"],
  ])("null for: %s", (_label, s) => {
    expect(toHizuke(s)).toBeNull();
  });

  it("null and undefined -> null (DbAccess.ToStr gives '')", () => {
    expect(toHizuke(null)).toBeNull();
    expect(toHizuke(undefined)).toBeNull();
  });

  it("non-string values -> null, even if String(value) would look like a date", () => {
    expect(toHizuke(20261201)).toBeNull();
    expect(toHizuke(new Date(2026, 11, 1))).toBeNull();
    expect(toHizuke(true)).toBeNull();
    expect(toHizuke({})).toBeNull();
    expect(toHizuke(["2026-12-01"])).toBeNull();
  });
});

describe("exceptionMessage (RULE-167)", () => {
  it("an Error: user message + blank line + '詳細: ' + message", () => {
    expect(exceptionMessage("保存に失敗しました。", new Error("接続できません"))).toBe("保存に失敗しました。\n\n詳細: 接続できません");
  });

  it("an Error subclass uses its message too", () => {
    expect(exceptionMessage("読込に失敗しました。", new TypeError("bad type"))).toBe("読込に失敗しました。\n\n詳細: bad type");
  });

  it("an Error with an empty message leaves '詳細: ' with nothing after it", () => {
    expect(exceptionMessage("x", new Error(""))).toBe("x\n\n詳細: ");
  });

  it("an empty user message keeps the separator", () => {
    expect(exceptionMessage("", new Error("e"))).toBe("\n\n詳細: e");
  });

  it("a multi-line user message and message are kept verbatim", () => {
    expect(exceptionMessage("a\nb", new Error("c\nd"))).toBe("a\nb\n\n詳細: c\nd");
  });

  it.each([
    ["a string", "boom", "boom"],
    ["null", null, "null"],
    ["undefined", undefined, "undefined"],
    ["a number", 42, "42"],
    ["a plain object", { a: 1 }, "[object Object]"],
    ["an Error-like object that is not an Error", { message: "x" }, "[object Object]"],
  ])("a non-Error (%s) uses String(error)", (_label, err, expected) => {
    expect(exceptionMessage("失敗", err)).toBe(`失敗\n\n詳細: ${expected}`);
  });
});

describe("GamenFont constants (RULE-038)", () => {
  it("font name, size and row padding", () => {
    expect(GAMEN_FONT_NAME).toBe("MS UI Gothic"); // GamenFont.cs:12
    expect(GAMEN_FONT_SIZE_PT).toBe(14); // GamenFont.cs:15
    expect(GAMEN_GYO_YOHAKU_PX).toBe(8); // GamenFont.cs:21
  });

  it("CSS font-family is fixed (given in the task brief; no counterpart in the C#)", () => {
    expect(GAMEN_FONT_FAMILY_CSS).toBe('"MS UI Gothic", "Yu Gothic UI", "Meiryo UI", sans-serif');
  });
});
