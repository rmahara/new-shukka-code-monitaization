// FrmTanniryoJoken service side: initial display (getShokiHyoji), saving (hozonSettei), the Preview button flow (prepareTanniryoPreview).
//   RULE-175 (default date range), RULE-168 (clamp to the picker range), RULE-148 (settings saved on preview), RULE-149 (preview only when slips match),
//   RULE-088 (invalid input saves nothing).
// Oracle: J:30-62 (ShokiHyoji), 68-81 (SetShokiShukkaBi), 84-92 (HyojiSettei), 98-123 (btnPreview_Click), 179-186 (HozonSettei),
// Settei.cs (GetDecimal / GetInt defaults), GamenUtil.cs:243-268 (ToHizuke, GetHaniNaiHizuke).
// BCL knowledge (not in the source): DateTimePicker default MinDate = 1753-01-01, MaxDate = 9998-12-31 (J has no MinDate / MaxDate).
import { describe, expect, it } from "vitest";
import { execute } from "@domain/Common/DbAccess";
import { createSetteiStore } from "@domain/Common/DbAccess";
import { Dec } from "@domain/Common/Marume";
import { getHanteiKijun } from "@domain/Common/Settei";
import { getShokiHyoji, hozonSettei, prepareTanniryoPreview, type JokenInput } from "../main/index";
import { getRawSettei, insJisseki, sampleDb, schemaDb, setSettei, snapshot } from "./support";

const TODAY = "2026-12-09";
const MSG_NASHI = "条件に合う出荷実績がありません。";
const MSG_PREP = "プレビューの準備に失敗しました。\n";

const input = (over: Partial<JokenInput> = {}): JokenInput => ({
  shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-01", shukkaNoFrom: "001-01", shukkaNoTo: "001-01",
  kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0", isKijunInji: true, ...over,
});
const key = (no: number, eda: number, ruikei: number, bi = "2026-12-01") => ({ shukkaBi: bi, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei });

describe("getShokiHyoji: dates (J:68-81, RULE-175 / 168)", () => {
  it("RULE-175 sample DB: min / max of T_JISSEKI.SHUKKA_BI = 2026-12-01 .. 2026-12-07", () => {
    expect(getShokiHyoji(sampleDb(), TODAY).shukkaBi).toEqual({ from: "2026-12-01", to: "2026-12-07" });
  });

  it("RULE-175 no results -> today .. today", () => {
    expect(getShokiHyoji(schemaDb(), TODAY).shukkaBi).toEqual({ from: TODAY, to: TODAY });
  });

  it("RULE-175 one result day -> that day twice", () => {
    const db = schemaDb();
    insJisseki(db, "2026-05-02", 1, 1, 1);
    expect(getShokiHyoji(db, TODAY).shukkaBi).toEqual({ from: "2026-05-02", to: "2026-05-02" });
  });

  it("RULE-175 an unparseable min and max (ToHizuke null) -> each falls back to today separately", () => {
    const db = schemaDb();
    insJisseki(db, "2026-13-01", 1, 1, 1);
    expect(getShokiHyoji(db, TODAY).shukkaBi).toEqual({ from: TODAY, to: TODAY });
  });

  it("RULE-175 only the max is unparseable ('2026-13-01' sorts after '2026-12-05') -> from = real min, to = today; no swap even if from > to", () => {
    const db = schemaDb();
    insJisseki(db, "2026-12-05", 1, 1, 1);
    insJisseki(db, "2026-13-01", 1, 1, 2);
    expect(getShokiHyoji(db, "2026-12-01").shukkaBi).toEqual({ from: "2026-12-05", to: "2026-12-01" });
  });

  it("RULE-168 a year typo is clamped to the picker range (no exception): 0001-01-01 -> 1753-01-01, 9999-12-31 -> 9998-12-31", () => {
    const db = schemaDb();
    insJisseki(db, "0001-01-01", 1, 1, 1);
    insJisseki(db, "9999-12-31", 1, 1, 2);
    const r = getShokiHyoji(db, TODAY);
    expect(r.shukkaBi).toEqual({ from: "1753-01-01", to: "9998-12-31" });
    expect(r.errors).toEqual([]);
  });

  it("RULE-168 dates inside the range are kept (1753-01-01 and 9998-12-31 are the boundaries)", () => {
    const db = schemaDb();
    insJisseki(db, "1753-01-01", 1, 1, 1);
    insJisseki(db, "9998-12-31", 1, 1, 2);
    expect(getShokiHyoji(db, TODAY).shukkaBi).toEqual({ from: "1753-01-01", to: "9998-12-31" });
  });
});

describe("getShokiHyoji: criteria and digits (J:84-92)", () => {
  it("RULE-148 sample DB: 1, 2, 1, 3, 3, 3 and digits 0, as texts", () => {
    expect(getShokiHyoji(sampleDb(), TODAY).settei).toEqual({ kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0" });
  });

  it("RULE-148 format '0.############': trailing zeros dropped, up to 12 decimals, leading zero kept", () => {
    const db = sampleDb();
    setSettei(db, "HANTEI_KIJUN_1", "2.50");
    setSettei(db, "HANTEI_KIJUN_2", "0");
    setSettei(db, "HANTEI_KIJUN_5", "0.5");
    setSettei(db, "HANTEI_KIJUN_6", "0.1234567890123"); // 13th digit 3 rounds down in any rounding mode
    setSettei(db, "HANTEI_KIJUN_3", "0.123456789012");
    expect(getShokiHyoji(db, TODAY).settei?.kijun).toEqual(["2.5", "0", "0.123456789012", "3", "0.5", "0.123456789012"]);
  });

  it("RULE-148 missing key or non-numeric value -> '0' (Settei default); missing digits -> '0'; a stored 5 or -1 is shown as is (no range check)", () => {
    const db = sampleDb();
    execute(db, "DELETE FROM M_SETTEI WHERE SETTEI_KEY = 'HANTEI_KIJUN_4'");
    setSettei(db, "HANTEI_KIJUN_3", "abc");
    expect(getShokiHyoji(db, TODAY).settei?.kijun).toEqual(["1", "2", "0", "0", "3", "3"]);
    execute(db, "DELETE FROM M_SETTEI WHERE SETTEI_KEY = 'GOSA_INJI_KETA'");
    expect(getShokiHyoji(db, TODAY).settei?.gosaKeta).toBe("0");
    setSettei(db, "GOSA_INJI_KETA", "2");
    expect(getShokiHyoji(db, TODAY).settei?.gosaKeta).toBe("2");
    setSettei(db, "GOSA_INJI_KETA", "5");
    expect(getShokiHyoji(db, TODAY).settei?.gosaKeta).toBe("5");
    setSettei(db, "GOSA_INJI_KETA", "-1");
    expect(getShokiHyoji(db, TODAY).settei?.gosaKeta).toBe("-1");
  });
});

describe("getShokiHyoji: the two parts fail independently (J:36-62)", () => {
  it("RULE-175 date part fails -> message '出荷日の初期表示に失敗しました。\\n' + detail, dates null, criteria still shown", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE T_JISSEKI");
    const r = getShokiHyoji(db, TODAY);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]!.startsWith("出荷日の初期表示に失敗しました。\n")).toBe(true);
    expect(r.errors[0]!.slice("出荷日の初期表示に失敗しました。\n".length)).toContain("T_JISSEKI");
    expect(r.shukkaBi).toBeNull();
    expect(r.settei).toEqual({ kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0" });
  });

  it("RULE-148 settings part fails -> message '合否判定基準と差の桁の表示に失敗しました。\\n' + detail, settings null, dates still shown", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE M_SETTEI");
    const r = getShokiHyoji(db, TODAY);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]!.startsWith("合否判定基準と差の桁の表示に失敗しました。\n")).toBe(true);
    expect(r.errors[0]!.slice("合否判定基準と差の桁の表示に失敗しました。\n".length)).toContain("M_SETTEI");
    expect(r.settei).toBeNull();
    expect(r.shukkaBi).toEqual({ from: "2026-12-01", to: "2026-12-07" });
  });

  it("RULE-175 both fail -> two messages in the order dates, settings", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE T_JISSEKI");
    execute(db, "DROP TABLE M_SETTEI");
    const r = getShokiHyoji(db, TODAY);
    expect(r.errors.map((e) => e.split("\n")[0])).toEqual(["出荷日の初期表示に失敗しました。", "合否判定基準と差の桁の表示に失敗しました。"]);
  });
});

describe("hozonSettei (J:179-186, RULE-148)", () => {
  it("RULE-148 writes HANTEI_KIJUN_1..6 and GOSA_INJI_KETA (integers keep their text)", () => {
    const db = sampleDb();
    hozonSettei(db, [new Dec("1.5"), new Dec("2"), new Dec("0"), new Dec("3"), new Dec("4.25"), new Dec("10")], 2);
    expect(["2", "3", "4", "5", "6"].map((n) => getRawSettei(db, `HANTEI_KIJUN_${n}`))).toEqual(["2", "0", "3", "4.25", "10"]);
    expect(getHanteiKijun(createSetteiStore(db), 1).toFixed()).toBe("1.5"); // value, not raw text: the legacy stores '1.50' for input 1.50 (see README)
    expect(getRawSettei(db, "GOSA_INJI_KETA")).toBe("2");
  });

  it("RULE-148 other settings are untouched", () => {
    const db = sampleDb();
    hozonSettei(db, [new Dec(1), new Dec(1), new Dec(1), new Dec(1), new Dec(1), new Dec(1)], 1);
    expect(getRawSettei(db, "KAISHA_MEI")).toBe("架空生コンクリート株式会社");
  });
});

describe("prepareTanniryoPreview (J:98-123)", () => {
  it("RULE-088 invalid input -> { ok:false, error } and NOTHING is saved", () => {
    const db = sampleDb();
    const before = snapshot(db);
    const r = prepareTanniryoPreview(db, input({ kijun: ["9", "9", "x", "9", "9", "9"], gosaKeta: "2" }));
    expect(r).toEqual({ ok: false, error: { field: "kijun3", message: "合否判定基準（水）は 0 以上の数値を入力してください。" } });
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-149 / 148 2026-12-01 No 001-01..001-01 -> the 2 slips 001-01-01 and 001-01-02, criteria saved", () => {
    const db = sampleDb();
    const r = prepareTanniryoPreview(db, input({ kijun: ["1.5", "2", "0", "3", "4", "5"], gosaKeta: "2" }));
    expect(r).toEqual({ ok: true, denpyoList: [key(1, 1, 1), key(1, 1, 2)], isKijunInji: true, infoMessage: null });
    expect(getHanteiKijun(createSetteiStore(db), 1).toFixed()).toBe("1.5");
    expect(getRawSettei(db, "HANTEI_KIJUN_3")).toBe("0");
    expect(getRawSettei(db, "HANTEI_KIJUN_6")).toBe("5");
    expect(getRawSettei(db, "GOSA_INJI_KETA")).toBe("2");
  });

  it("RULE-149 the No text is passed untrimmed to the search, which trims it: ' 001-01 ' gives the same 2 slips", () => {
    const r = prepareTanniryoPreview(sampleDb(), input({ shukkaNoFrom: " 001-01 ", shukkaNoTo: "\t001-01\n" }));
    expect(r).toMatchObject({ ok: true, denpyoList: [key(1, 1, 1), key(1, 1, 2)] });
  });

  it("RULE-149 no condition on No, full range -> all 36 slips in order (date, No, branch, slip No)", () => {
    const r = prepareTanniryoPreview(sampleDb(), input({ shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-07", shukkaNoFrom: "", shukkaNoTo: "" }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.denpyoList).toHaveLength(36);
      expect(r.denpyoList[0]).toEqual(key(1, 1, 1));
      // 2026-12-01 has 001-01-01, 001-01-02, 001-02-01, 001-02-02, 001-02-03, 002-01-01, 002-01-02 (sorted numerically)
      expect(r.denpyoList.slice(0, 7)).toEqual([key(1, 1, 1), key(1, 1, 2), key(1, 2, 1), key(1, 2, 2), key(1, 2, 3), key(2, 1, 1), key(2, 1, 2)]);
      expect(r.denpyoList[35]).toEqual(key(3, 1, 2, "2026-12-07"));
    }
  });

  it("RULE-149 prefix compare: No '002'..'002' on 2026-12-03 -> 002-01-01, 002-01-02, 002-02-01, 002-02-02", () => {
    const r = prepareTanniryoPreview(sampleDb(), input({ shukkaBiFrom: "2026-12-03", shukkaBiTo: "2026-12-03", shukkaNoFrom: "002", shukkaNoTo: "002" }));
    expect(r).toMatchObject({
      ok: true,
      denpyoList: [key(2, 1, 1, "2026-12-03"), key(2, 1, 2, "2026-12-03"), key(2, 2, 1, "2026-12-03"), key(2, 2, 2, "2026-12-03")],
    });
  });

  it("RULE-149 no slips -> ok with an empty list and the information message; the settings ARE saved (J:107-111)", () => {
    const db = sampleDb();
    const r = prepareTanniryoPreview(db, input({ shukkaNoFrom: "009", shukkaNoTo: "009", kijun: ["7", "7", "7", "7", "7", "7"], gosaKeta: "1" }));
    expect(r).toEqual({ ok: true, denpyoList: [], isKijunInji: true, infoMessage: MSG_NASHI });
    expect(getRawSettei(db, "HANTEI_KIJUN_1")).toBe("7");
    expect(getRawSettei(db, "GOSA_INJI_KETA")).toBe("1");
  });

  it("RULE-159 isKijunInji is handed on unchanged", () => {
    expect(prepareTanniryoPreview(sampleDb(), input({ isKijunInji: false }))).toMatchObject({ ok: true, isKijunInji: false });
  });

  it("RULE-149 DB failure while saving -> { ok:false, field none, '" + "プレビューの準備に失敗しました。\\n' + detail }", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE M_SETTEI");
    const r = prepareTanniryoPreview(db, input());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.field).toBe("none");
      expect(r.error.message.startsWith(MSG_PREP)).toBe(true);
      expect(r.error.message.slice(MSG_PREP.length)).toContain("M_SETTEI");
    }
  });

  it("RULE-148 DB failure in the search comes AFTER the settings were saved (7 separate writes, no transaction; spec open point 8)", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE T_JISSEKI");
    const r = prepareTanniryoPreview(db, input({ kijun: ["8", "8", "8", "8", "8", "8"] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.message.startsWith(MSG_PREP)).toBe(true);
    expect(getRawSettei(db, "HANTEI_KIJUN_1")).toBe("8");
  });
});
