// FrmTanniryoJoken input check: validateJoken (4 stages, first error wins) and the four TanniryoJokenCheck functions.
//   RULE-088 (check order, first error stops, field to focus). RULE_REVIEWS.json: no verdict on RULE-088.
// Oracle: J:CheckNyuryoku 140-168 (order, field, KIJUN_MEI), C:TryParseKijun 18-32, TryParseGosaKeta 38-47, CheckShukkaBi 52-59,
// CheckShukkaNo 70-91, IsShukkaNoKatachi 94-97, Designer MaxLength JD:115,132,202..337,364.
// "Trim" is the .NET one (U+3000 counts as white space). The tilde in the last message is U+FF5E (written as ～ below).
import { describe, expect, it } from "vitest";
import {
  GOSA_KETA_MAX, GOSA_KETA_MIN, JOKEN_KIJUN_MEI, JOKEN_MAX_LENGTH, JOKEN_TITLE,
  checkShukkaBi, checkShukkaNo, tryParseGosaKeta, tryParseKijun, validateJoken, type JokenInput,
} from "../main/index";

const IDEO = "　";
const MSG_BI = "出荷日の開始が終了より後になっています。";
const MSG_NO_FORM = "出荷No は 001、001-01、001-01-02 の形（出荷No、出荷No-枝番、出荷No-枝番-伝票No）で入力してください。";
const MSG_NO_ORDER = "出荷No の開始が終了より後になっています。";
const msgKijun = (mei: string): string => `合否判定基準（${mei}）は 0 以上の数値を入力してください。`;
const MSG_GOSA = "差の小数桁は 0～2 の整数を入力してください。";

/** A fully valid input (sample-like settings). */
const ok = (over: Partial<JokenInput> = {}): JokenInput => ({
  shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-07", shukkaNoFrom: "", shukkaNoTo: "",
  kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0", isKijunInji: true, ...over,
});
const withKijun = (i: number, v: string): readonly string[] => ok().kijun.map((k, j) => (j === i ? v : k));
const fail = (field: string, message: string) => ({ ok: false, error: { field, message } });

describe("constants (J:12-15, C:11-14, JD)", () => {
  it("RULE-088 item names, digit range, max lengths, title", () => {
    expect(JOKEN_KIJUN_MEI).toEqual(["セメント", "混和材", "水", "細骨材", "粗骨材", "混和剤"]);
    expect([GOSA_KETA_MIN, GOSA_KETA_MAX]).toEqual([0, 2]);
    expect(JOKEN_MAX_LENGTH).toEqual({ shukkaNo: 9, kijun: 6, gosaKeta: 1 });
    expect(JOKEN_TITLE).toBe("単位量計量印字記録 出力条件");
  });
});

describe("validateJoken: all valid", () => {
  it("RULE-088 valid input -> ok with Dec criteria and numeric digits; empty No range is allowed", () => {
    const r = validateJoken(ok());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.kijun.map((d) => d.toFixed())).toEqual(["1", "2", "1", "3", "3", "3"]);
      expect(r.gosaKeta).toBe(0);
    }
  });

  it("RULE-088 criteria keep their value: ' 2.50 ' -> 2.5, '.5' -> 0.5, '1.' -> 1, '0' -> 0; digits ' 2 ' -> 2", () => {
    const r = validateJoken(ok({ kijun: [" 2.50 ", ".5", "1.", "0", "0.00", "12.3456"], gosaKeta: " 2 " }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.kijun.map((d) => d.toFixed())).toEqual(["2.5", "0.5", "1", "0", "0", "12.3456"]);
      expect(r.gosaKeta).toBe(2);
    }
  });

  it("RULE-088 same day is allowed (C:54 uses >), range with both No filled and ordered", () => {
    expect(validateJoken(ok({ shukkaBiFrom: "2026-12-03", shukkaBiTo: "2026-12-03", shukkaNoFrom: "001", shukkaNoTo: "002-01" })).ok).toBe(true);
  });
});

describe("stage 1: shukkaBi (C:52-59, J:144)", () => {
  it("RULE-088 from > to -> message, focus shukkaBiFrom", () => {
    expect(validateJoken(ok({ shukkaBiFrom: "2026-12-08", shukkaBiTo: "2026-12-07" }))).toEqual(fail("shukkaBiFrom", MSG_BI));
  });
  it.each([
    ["2026-12-02", "2026-12-01", MSG_BI], ["2027-01-01", "2026-12-31", MSG_BI], ["2026-12-01", "2026-12-01", null], ["2026-12-01", "2026-12-02", null],
  ])("RULE-088 checkShukkaBi(%s, %s) -> %s", (f, t, expected) => {
    expect(checkShukkaBi(f, t)).toBe(expected);
  });
  it("RULE-088 date error wins over every later error", () => {
    const r = validateJoken(ok({ shukkaBiFrom: "2026-12-08", shukkaBiTo: "2026-12-07", shukkaNoFrom: "x", kijun: ["", "", "", "", "", ""], gosaKeta: "9" }));
    expect(r).toEqual(fail("shukkaBiFrom", MSG_BI));
  });
});

describe("stage 2a: shukkaNo form (C:70-79, 94-97)", () => {
  it.each([
    ["001"], ["999"], ["000"], ["001-01"], ["001-01-02"], ["001-100"], ["001-00"], ["001-150-999"], ["001-01-100"], [" 001-01 "], [`${IDEO}001${IDEO}`], ["\t001\n"],
  ])("RULE-088 '%s' is a valid form", (v) => {
    expect(checkShukkaNo(v, null)).toBeNull();
    expect(checkShukkaNo(null, v)).toBeNull();
  });

  it.each([
    ["1"], ["01"], ["0011"], ["001-"], ["001-1"], ["001-01-1"], ["001-01-02-03"], ["001-1000"], ["001-01-1000"], ["001_01"], ["001/01"],
    ["abc"], ["００１"], ["001-０１"], ["001 -01"], ["001-01 -02"], ["+001"], ["001.01"],
  ])("RULE-088 '%s' -> form message, focus shukkaNoFrom", (v) => {
    expect(validateJoken(ok({ shukkaNoFrom: v }))).toEqual(fail("shukkaNoFrom", MSG_NO_FORM));
  });

  it("RULE-088 a bad TO also moves the focus to FROM (J:152)", () => {
    expect(validateJoken(ok({ shukkaNoTo: "1" }))).toEqual(fail("shukkaNoFrom", MSG_NO_FORM));
  });

  it.each([["", ""], ["   ", "  "], [IDEO, "\t"]])("RULE-088 blank No ('%s', '%s') = no condition -> null", (f, t) => {
    expect(checkShukkaNo(f, t)).toBeNull();
  });

  it("RULE-088 blank FROM with a bad TO still reports the form (the loop checks every non-blank one)", () => {
    expect(checkShukkaNo("  ", "x")).toBe(MSG_NO_FORM);
  });

  it("RULE-088 the form is checked before the order: ('002', 'x') -> form message", () => {
    expect(checkShukkaNo("002", "x")).toBe(MSG_NO_FORM);
    expect(checkShukkaNo("x", "001")).toBe(MSG_NO_FORM);
  });
});

describe("stage 2b: shukkaNo order (C:80-90): CompareOrdinal over the shorter length, only when both are filled", () => {
  it.each([
    // [from, to, error?]
    ["001", "001", false], ["001", "002", false], ["002", "001", true],
    ["002-01", "002", false], // n = 3: equal -> no error (C doc comment)
    ["002", "002-01", false], ["002-02", "002", false], ["001-02", "001-01", true], ["001-01", "001-02", false],
    ["001-01-02", "001-01-01", true], ["001-01-01", "001-01-01", false], ["001-01-02", "001-01", false], ["001-01", "001-01-02", false],
    ["001-02", "001-01-05", true], // n = 6: '001-02' > '001-01'
    ["001-99", "001-100", true], // n = 6 by character code: '001-99' > '001-10' (not numeric order)
    ["001-100", "001-99", false],
    [" 002 ", "001", true], ["001", " 002 ", false], // both are trimmed before comparing
    ["010", "009", true], ["999", "000", true], ["000", "999", false],
  ])("RULE-088 checkShukkaNo('%s', '%s') -> error=%s", (f, t, isError) => {
    expect(checkShukkaNo(f, t)).toBe(isError ? MSG_NO_ORDER : null);
  });

  it("RULE-088 order error -> focus shukkaNoFrom", () => {
    expect(validateJoken(ok({ shukkaNoFrom: "003", shukkaNoTo: "001-01" }))).toEqual(fail("shukkaNoFrom", MSG_NO_ORDER));
  });

  it("RULE-088 one side only never gives an order error", () => {
    expect(checkShukkaNo("999", "")).toBeNull();
    expect(checkShukkaNo("", "000")).toBeNull();
  });
});

describe("stage 3: criteria x 6 (C:18-32, J:154-160)", () => {
  it.each([
    ["empty", ""], ["spaces", "   "], ["U+3000", IDEO], ["minus", "-1"], ["minus zero", "-0"], ["plus", "+1"], ["letters", "abc"],
    ["thousands sep", "1,0"], ["comma as decimal", "1,5"], ["exponent", "1e2"], ["two points", "1.2.3"], ["only point", "."],
    ["inner space", "1 0"], ["full-width digit", "１"], ["percent", "1%"], ["hex", "0x1"],
  ])("RULE-088 tryParseKijun rejects %s '%s'", (_l, v) => {
    expect(tryParseKijun(v)).toBeNull();
  });

  it.each([["0", "0"], ["1", "1"], ["0.5", "0.5"], ["2.50", "2.5"], ["1.", "1"], [".5", "0.5"], [" 3 ", "3"], ["\t3\t", "3"], ["000.1", "0.1"], ["99999", "99999"]])(
    "RULE-088 tryParseKijun('%s') -> %s",
    (v, expected) => {
      expect(tryParseKijun(v)?.toFixed()).toBe(expected);
    },
  );

  it("RULE-088 tryParseKijun(null) -> null", () => {
    expect(tryParseKijun(null)).toBeNull();
  });

  it.each([0, 1, 2, 3, 4, 5])("RULE-088 item %i bad -> its name and focus kijun%i; items before it are not blamed", (i) => {
    expect(validateJoken(ok({ kijun: withKijun(i, "x") }))).toEqual(fail(`kijun${i + 1}`, msgKijun(JOKEN_KIJUN_MEI[i]!)));
  });

  it("RULE-088 first bad item wins: kijun2 and kijun5 bad -> kijun2 (混和材)", () => {
    expect(validateJoken(ok({ kijun: ["1", "", "1", "3", "-3", "3"] }))).toEqual(fail("kijun2", msgKijun("混和材")));
  });

  it("RULE-088 criteria are checked after the No range and before the digits", () => {
    expect(validateJoken(ok({ shukkaNoFrom: "x", kijun: withKijun(0, "x") }))).toEqual(fail("shukkaNoFrom", MSG_NO_FORM));
    expect(validateJoken(ok({ kijun: withKijun(5, "x"), gosaKeta: "9" }))).toEqual(fail("kijun6", msgKijun("混和剤")));
  });
});

describe("stage 4: digits of the difference (C:38-47, J:162-166)", () => {
  it.each([["0", 0], ["1", 1], ["2", 2], [" 1 ", 1], ["00", 0], ["02", 2], ["\t2", 2]])("RULE-088 tryParseGosaKeta('%s') -> %i", (v, n) => {
    expect(tryParseGosaKeta(v)).toBe(n);
  });

  it.each([["empty", ""], ["spaces", " "], ["3", "3"], ["-1", "-1"], ["+1", "+1"], ["1.0", "1.0"], ["1.5", "1.5"], ["letters", "a"], ["full-width", "１"],
    ["huge", "99999999999"], ["two digits", "12"]])(
    "RULE-088 tryParseGosaKeta rejects %s '%s'", (_l, v) => {
      expect(tryParseGosaKeta(v)).toBeNull();
    },
  );

  it("RULE-088 tryParseGosaKeta(null) -> null", () => {
    expect(tryParseGosaKeta(null)).toBeNull();
  });

  it.each(["", "3", "-1", "x"])("RULE-088 validateJoken gosaKeta '%s' -> message with U+FF5E, focus gosaKeta", (v) => {
    expect(validateJoken(ok({ gosaKeta: v }))).toEqual(fail("gosaKeta", MSG_GOSA));
  });
});

describe("validateJoken does not touch isKijunInji and never throws on blank input", () => {
  it("RULE-088 isKijunInji is not validated (a check box)", () => {
    expect(validateJoken(ok({ isKijunInji: false })).ok).toBe(true);
  });
});
