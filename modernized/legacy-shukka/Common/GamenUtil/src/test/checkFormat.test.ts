// Characterization tests for legacy Common/GamenUtil.cs  CheckDate / CheckTime / CheckCombo
//   RULE-077: real yyyy-MM-dd date, year 2000..2099 (GamenUtil.cs:103-116, NyuryokuCheck.cs:54-65)
//   RULE-074: time HH:mm 00:00..23:59 (GamenUtil.cs:118-130, NyuryokuCheck.cs:19,68-71)
//   RULE-075: whitespace-only is not entered
//   RULE-070: combo selection required (GamenUtil.cs:132-140)
//
// Oracle: C# read by hand. Date parsing facts below were confirmed with a .NET 10 probe of
//   DateTime.TryParseExact(s, "yyyy-MM-dd", Invariant, None): "2026-1-1" false, full-width digits false,
//   "0000-01-01" false, "1900-02-29" false, "2024-02-29" true, trailing "\n" false.
// The range check is on top: Year >= 2000 && Year <= 2099, on Trim()med text.
import { describe, expect, it } from "vitest";
import { checkCombo, checkDate, checkTime } from "../main/index";

// '～' is U+FF5E (full-width tilde), bytes ef bd 9e in GamenUtil.cs:113
const DATE_MSG = "出荷日は yyyy-MM-dd の形（例: 2026-12-01）で、年は 2000～2099 で入力してください。";
const TIME_MSG = "出発時刻は HH:mm の形（例: 08:30）で入力してください。";

describe("checkDate: required / optional (RULE-075)", () => {
  it.each([[""], ["   "], ["　"], ["\t"]])("required and '%s' -> not-entered message", (txt) => {
    expect(checkDate(txt, "出荷日", true)).toBe("出荷日を入力してください。");
  });

  it.each([[""], ["   "], ["　"]])("optional and '%s' -> null", (txt) => {
    expect(checkDate(txt, "出荷日", false)).toBeNull();
  });

  it("optional but entered and wrong -> the format message", () => {
    expect(checkDate("abc", "出荷日", false)).toBe(DATE_MSG);
  });
});

describe("checkDate: format, calendar and year range (RULE-077)", () => {
  it.each([
    ["ordinary date", "2026-12-01"],
    ["year lower bound 2000", "2000-01-01"],
    ["year upper bound 2099", "2099-12-31"],
    ["leap day 2024-02-29", "2024-02-29"],
    ["leap day 2000-02-29 (divisible by 400)", "2000-02-29"],
    ["last day of a 30-day month", "2026-04-30"],
    ["last day of a 31-day month", "2026-12-31"],
    ["half-width spaces around (trimmed)", " 2026-12-01 "],
    ["full-width spaces around (trimmed)", "　2026-12-01　"],
    ["trailing newline (trimmed)", "2026-12-01\n"],
  ])("RULE-077 valid: %s", (_label, txt) => {
    expect(checkDate(txt, "出荷日", true)).toBeNull();
  });

  it.each([
    ["year 1999 (lower bound - 1)", "1999-12-31"],
    ["year 2100 (upper bound + 1)", "2100-01-01"],
    ["year 0001 is a real date but out of range", "0001-01-01"],
    ["year 0000 (not parseable in .NET)", "0000-01-01"],
    ["year 9999", "9999-12-31"],
    ["Feb 30", "2026-02-30"],
    ["Feb 29 of a common year", "2026-02-29"],
    ["Feb 29 of 2100 (also out of range)", "2100-02-29"],
    ["Apr 31", "2026-04-31"],
    ["month 13", "2026-13-01"],
    ["month 00", "2026-00-10"],
    ["day 00", "2026-12-00"],
    ["day 32", "2026-12-32"],
    ["single-digit month and day", "2026-1-1"],
    ["single-digit day", "2026-12-1"],
    ["slashes", "2026/12/01"],
    ["no separators", "20261201"],
    ["5-digit year", "12026-12-01"],
    ["2-digit year", "26-12-01"],
    ["full-width digits", "２０２６-１２-０１"],
    ["full-width hyphen", "2026－12－01"],
    ["date and time", "2026-12-01 10:00"],
    ["inner space", "2026-12- 01"],
    ["letters", "abc"],
    ["Japanese era text", "令和8年12月1日"],
  ])("RULE-077 invalid: %s -> format message with the year range", (_label, txt) => {
    expect(checkDate(txt, "出荷日", true)).toBe(DATE_MSG);
  });

  it("RULE-077 the message shows the year range 2000～2099 with the full-width tilde and the ASCII colon in '例: '", () => {
    const msg = checkDate("x", "出荷日", true) as string;
    expect(msg).toContain("2000～2099");
    expect(msg).toContain("（例: 2026-12-01）");
    expect(msg).toBe("出荷日は yyyy-MM-dd の形（例: 2026-12-01）で、年は 2000～2099 で入力してください。".replace("～", "～"));
  });
});

describe("checkTime (RULE-074, RULE-075)", () => {
  it.each([[""], ["  "], ["　"]])("required and '%s' -> not-entered message", (txt) => {
    expect(checkTime(txt, "出発時刻", true)).toBe("出発時刻を入力してください。");
    expect(checkTime(txt, "出発時刻", false)).toBeNull();
  });

  it.each([
    ["lower bound", "00:00"],
    ["ordinary", "08:30"],
    ["09:59", "09:59"],
    ["10:00", "10:00"],
    ["[01][0-9] upper", "19:59"],
    ["2[0-3] lower", "20:00"],
    ["23:00", "23:00"],
    ["upper bound", "23:59"],
    ["half-width spaces around (trimmed)", " 08:30 "],
    ["full-width spaces around (trimmed)", "　08:30　"],
  ])("RULE-074 valid: %s", (_label, txt) => {
    expect(checkTime(txt, "出発時刻", true)).toBeNull();
  });

  it.each([
    ["24:00", "24:00"],
    ["24:01", "24:01"],
    ["23:60", "23:60"],
    ["08:60", "08:60"],
    ["29:00", "29:00"],
    ["30:00", "30:00"],
    ["8:30 (one-digit hour)", "8:30"],
    ["08:3 (one-digit minute)", "08:3"],
    ["with seconds", "08:30:00"],
    ["no colon", "0830"],
    ["hyphen", "08-30"],
    ["full-width colon", "08：30"],
    ["full-width digits", "０８:３０"],
    ["negative", "-1:00"],
    ["letters in hour", "1a:00"],
    ["am/pm", "8:30 pm"],
    ["inner space", "08: 30"],
    ["date", "2026-12-01"],
  ])("RULE-074 invalid: %s", (_label, txt) => {
    expect(checkTime(txt, "出発時刻", true)).toBe(TIME_MSG);
  });

  it("RULE-074 optional but entered and wrong -> the format message", () => {
    expect(checkTime("24:00", "出発時刻", false)).toBe(TIME_MSG);
  });
});

describe("checkCombo (RULE-070)", () => {
  const MSG = "契約を選んでください。";

  it("a selected non-empty value -> null", () => {
    expect(checkCombo("K001", "契約")).toBeNull();
    expect(checkCombo("0", "契約")).toBeNull();
  });

  it.each([
    ["null (SelectedIndex < 0 or SelectedValue null)", null],
    ["undefined", undefined],
    ["empty string (DbAccess.ToStr(value) == '')", ""],
  ])("RULE-070 %s -> error", (_label, v) => {
    // GamenUtil.cs:135
    expect(checkCombo(v, "契約")).toBe(MSG);
  });

  it("RULE-070 a whitespace-only value is NOT an error (the legacy compares to '' without Trim)", () => {
    expect(checkCombo(" ", "契約")).toBeNull();
    expect(checkCombo("　", "契約")).toBeNull();
  });

  it("the item name is used verbatim", () => {
    expect(checkCombo(null, "配合番号（*）")).toBe("配合番号（*）を選んでください。");
  });
});
