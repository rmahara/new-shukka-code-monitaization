// makeTanniryoPages / getInjiGyo: the print data (rows x columns per slip page) built from the condition.
//   RULE-155 (15 -> printed columns), RULE-156 (row structure), RULE-159 (criteria row only on request), RULE-157 (pages of a slip),
//   RULE-149 (slips selected by the condition), RULE-186 (heading texts), RULE-032 (header source values).
// Oracle: T:264-298 (constructor, GetInjiGyo), T:334-342 (page counter), L:Keisan (page count), spec chapter 4 counted by hand:
//   001-01-01 = 9 columns x 39 rows (38 without the criteria row), 2 slips on 2026-12-01 for 001-01.
// Exhaustive part: every sample slip is compared with the golden fixtures of TanniryoCalc / TanniryoInji (independent Python readings of
// DbInitSample.cs) and with the structural formula rows = 9 + 15 * batches (+0 / -1 for the criteria row).
import { describe, expect, it } from "vitest";
import { execute, query } from "@domain/Common/DbAccess";
import { sakusei } from "@domain/Report/TanniryoYomikomi";
import { getInjiGyo, makeTanniryoPages } from "../main/index";
import { SAMPLE_KAISHA_MEI, hyojiRetsuOf, jokenOf, ketsugoOf, loadGolden, loadSlips, sampleDb, type SlipFx } from "./support";

/** The 24 row kinds in order: [kind, heading, unit, one row per batch?]. Spec 3.10 (heading of 001-01-01: 容積割増 1.015). */
const KINDS: readonly (readonly [string, string, string, boolean])[] = [
  ["HaigoKeikakuChi", "c 配合計画値〔単位量〕", "kg/m3", false], ["ShukkaShijiChi", "d 出荷指示配合値", "kg/m3", false],
  ["YosekiHosho", "e 容積保証（1.015）", "kg/m3", true], ["Marume", "f 丸め", "kg/m3", true],
  ["HyomensuiRitsu", "g 表面水補正（%）", "%", true], ["HyomensuiHoseiChi", "h 表面水補正値", "kg/m3", true],
  ["HyomensuiHosei", "i 表面水補正", "kg/m3", true], ["YoryoHenko", "j 容量変更", "kg", true],
  ["SetteiChi", "k 設定値", "kg", true], ["SetteiTanni", "m 設定値単位量", "kg/m3", true],
  ["TanniA", "設定値の単位量〔A〕", "kg/m3", false], ["KeiryoChi", "n 計量値", "kg", true],
  ["KeiryoKei", "p 運搬車1台分計量値計", "kg", false], ["TanniB", "運搬車1台平均単位量〔B〕", "kg/m3", false],
  ["Sa", "差（B－A）÷A×100", "", false], ["HanteiKijun", "合否判定基準", "", false], ["Hantei", "合否判定", "", false],
  ["GyakuYoryoHenko", "q 容量変更", "kg/m3", true], ["GyakuHyomensuiHoseiChi", "r 表面水補正値", "kg/m3", true],
  ["GyakuHyomensuiHosei", "s 表面水補正", "kg/m3", true], ["GyakuMarume", "t 丸め", "kg/m3", true],
  ["GyakuYosekiHosho", "u 容積保証（1.015）", "kg/m3", true], ["GyakuMarume2", "v 丸め", "kg/m3", true],
  ["GyakusanHaigoChi", "w 逆算した配合値〔単位量〕", "kg/m3", false],
];

/** Expected rows of a slip with `b` batches: [kind, heading, unit, batchNo]. */
const expectedRows = (b: number, kijun: boolean): (readonly [string, string, string, number | null])[] =>
  KINDS.filter(([k]) => kijun || k !== "HanteiKijun").flatMap<readonly [string, string, string, number | null]>(([k, h, u, perBatch]) =>
    perBatch ? Array.from({ length: b }, (_, i) => [k, h, u, i + 1] as const) : [[k, h, u, null] as const],
  );

const COLS_001_01_01 = [
  // index (15-column position), binNo, kbn, midashi, binKigo, keiryoKeta   (spec 4.2)
  [0, 8, 1, "セメント", "C1", 0], [3, 7, 3, "水", "W1", 1], [4, 4, 4, "細骨材①", "S1", 0], [5, 5, 4, "細骨材②", "S2", 0],
  [6, 6, 4, "細骨材③", "S3", 0], [8, 1, 5, "粗骨材①", "G1", 0], [9, 2, 5, "粗骨材②", "G2", 0], [12, 11, 6, "混和剤①", "AE1", 2],
  [13, 12, 6, "混和剤②", "AE2", 2],
] as const;

const SPEC = jokenOf("2026-12-01", "001-01");

describe("makeTanniryoPages: the spec example (2026-12-01, No 001-01..001-01)", () => {
  it("RULE-149 / 157 two slips -> two pages, page numbers 1 and 2, one page per slip", () => {
    const pages = makeTanniryoPages(sampleDb(), SPEC);
    expect(pages.map((p) => [p.pageNo, p.kekkaPage, p.header.ruikeiDaisu, p.header.shukkaNo, p.header.shukkaBi])).toEqual([
      [1, 0, 1, "001-01", "2026-12-01"], [2, 0, 2, "001-01", "2026-12-01"],
    ]);
    expect(pages.every((p) => p.kaishaMei === SAMPLE_KAISHA_MEI)).toBe(true);
  });

  it("RULE-156 / 186 39 rows: kinds, headings, units, batch numbers exactly as spec 3.10 / 4.3 (2 batches); the 練量 sub-headings of j and q", () => {
    const [p] = makeTanniryoPages(sampleDb(), SPEC);
    expect(p!.gyo).toHaveLength(39);
    expect(p!.gyo.map((g) => [g.shubetsu, g.daimidashi, g.tanni, g.batchNo])).toEqual(expectedRows(2, true).map((r) => [...r]));
    const sho = p!.gyo.filter((g) => g.shomidashi !== "").map((g) => [g.shubetsu, g.batchNo, g.shomidashi]);
    // source: both AddBatch(YoryoHenko ...) and AddBatch(GyakuYoryoHenko ...) pass isNeri = true (spec 3.10 says '-' for q: source wins)
    expect(sho).toEqual([
      ["YoryoHenko", 1, "(2.00m3)"], ["YoryoHenko", 2, "(1.75m3)"], ["GyakuYoryoHenko", 1, "(2.00m3)"], ["GyakuYoryoHenko", 2, "(1.75m3)"],
    ]);
  });

  it("RULE-155 / 030 9 printed columns: positions, bins, names, symbols, digits (spec 4.2); totals columns are not printed", () => {
    const [p] = makeTanniryoPages(sampleDb(), SPEC);
    expect(p!.retsu.map((r) => [r.index, r.binNo, r.zairyoKbn, r.midashi, r.binKigo, r.keiryoKeta])).toEqual(COLS_001_01_01.map((c) => [...c]));
    expect(p!.retsu.every((r) => r.shiyo && !r.isKei)).toBe(true);
    expect(p!.gyo.every((g) => g.atai.length === 9)).toBe(true);
  });

  it("RULE-152 aggregate merge ranges: fine aggregate (3 columns from 2, total column 7), coarse (2 columns from 5, total column 11)", () => {
    const [p] = makeTanniryoPages(sampleDb(), SPEC);
    expect(p!.ketsugo).toEqual([{ kaishi: 2, su: 3, keiRetsu: 7 }, { kaishi: 5, su: 2, keiRetsu: 11 }]);
  });

  it("RULE-032 header and batch times of both slips come from the slip (08:12 / 08:16 and 08:33 / 08:37)", () => {
    const pages = makeTanniryoPages(sampleDb(), SPEC);
    expect(pages.map((p) => p.batchJikoku)).toEqual([["08:12", "08:16"], ["08:33", "08:37"]]);
    expect(pages[0]!.header).toMatchObject({ haigoNo: "A04163", shaBan: "318", hatsuJikoku: "08:20" });
    expect(pages[0]!.header.seizoRyo?.toFixed()).toBe("3.75");
    expect(pages[0]!.header.yosekiWarimashi?.toFixed()).toBe("1.015");
  });

  it("RULE-159 criteria row off -> 38 rows, no HanteiKijun, all other rows in the same order; both pages", () => {
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01", false));
    expect(pages).toHaveLength(2);
    for (const p of pages) {
      expect(p.gyo).toHaveLength(38);
      expect(p.gyo.map((g) => [g.shubetsu, g.daimidashi, g.tanni, g.batchNo])).toEqual(expectedRows(2, false).map((r) => [...r]));
    }
  });

  it("RULE-149 nothing matches -> no pages", () => {
    expect(makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "009"))).toEqual([]);
  });

  it("RULE-149 an empty No condition and a day range -> all slips of the range in order, page numbers 1..n over all slips (T:334-342)", () => {
    const pages = makeTanniryoPages(sampleDb(), { shukkaBiFrom: "2026-12-02", shukkaBiTo: "2026-12-03", shukkaNoFrom: "", shukkaNoTo: "", isKijunInji: true });
    expect(pages).toHaveLength(14);
    expect(pages.map((p) => p.pageNo)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(pages[0]!.header.shukkaBi).toBe("2026-12-02");
    expect(pages[13]!.header.shukkaBi).toBe("2026-12-03");
  });
});

describe("getInjiGyo (T:292-298)", () => {
  it("RULE-159 true keeps 39 rows, false drops only the HanteiKijun row", () => {
    const db = sampleDb();
    const kekka = sakusei(db, { shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1, ruikeiDaisu: 1 });
    const on = getInjiGyo(kekka, true);
    const off = getInjiGyo(kekka, false);
    expect(on).toHaveLength(39);
    expect(off).toHaveLength(38);
    expect(off).toEqual(on.filter((g) => g.shubetsu !== "HanteiKijun"));
    expect(on.filter((g) => g.shubetsu === "HanteiKijun")).toHaveLength(1);
  });
});

const slips = loadSlips();
const bangouList = [...new Map(slips.map((s) => [`${s.shukkaBi} ${s.bangou}`, s])).values()];

function expectedBatches(s: SlipFx): number {
  return new Set(s.rows.filter((r) => r.batchNo !== null).map((r) => r.batchNo)).size;
}

describe("sample fixtures are readable and complete (fails loudly if a fixture is missing)", () => {
  it("RULE-155 36 slips, 15 distinct 出荷No (the 15 plans), layout golden present", () => {
    expect(slips).toHaveLength(36);
    expect(bangouList).toHaveLength(15);
    expect(loadGolden().scenarios.length).toBeGreaterThan(10);
    console.info(`equivalence cases executed (print data): ${bangouList.length * 2} 出荷No runs over ${slips.length} slips`);
  });
});

describe.each([true, false])("every sample 出荷No, criteria row printed = %s (structure: rows = 9 + 15 x batches - (0|1), columns, pages)", (kijun) => {
  it.each(bangouList.map((s) => [`${s.shukkaBi} ${s.bangou}`, s] as const))("RULE-156 / 155 / 157 %s", (_label, first) => {
    const expectedSlips = slips.filter((s) => s.shukkaBi === first.shukkaBi && s.bangou === first.bangou);
    const pages = makeTanniryoPages(sampleDb(), jokenOf(first.shukkaBi, first.bangou, kijun));
    expect(pages).toHaveLength(expectedSlips.length); // every sample slip is one page (<= 2 batches -> at most 39 rows)
    expectedSlips.forEach((s, i) => {
      const p = pages[i]!;
      const batches = expectedBatches(s);
      const retsu = hyojiRetsuOf(s);
      expect(p.pageNo).toBe(i + 1);
      expect(p.kekkaPage).toBe(0);
      expect([p.header.shukkaBi, p.header.shukkaNo, p.header.ruikeiDaisu]).toEqual([s.shukkaBi, s.bangou, s.ruikei]);
      expect(batches).toBe(s.calc.batchJikoku.length);
      expect(p.batchJikoku).toEqual(s.calc.batchJikoku);
      expect(p.gyo).toHaveLength(9 + 15 * batches - (kijun ? 0 : 1));
      expect(p.retsu).toHaveLength(retsu.length);
      expect(p.retsu.map((r) => [r.index, r.midashi, r.binKigo])).toEqual(retsu.map((r) => [r.index, r.midashi, r.binKigo]));
      expect(p.gyo.every((g) => g.atai.length === retsu.length)).toBe(true);
      expect(p.ketsugo).toEqual(ketsugoOf(retsu));
      expect(p.gyo).toEqual(s.rows.filter((r) => kijun || r.shubetsu !== "HanteiKijun"));
      const g = loadGolden().samplePages[`${s.key}|${kijun ? "on" : "off"}`];
      expect([g?.rows, g?.cols, g?.pageSu]).toEqual([p.gyo.length, p.retsu.length, 1]);
    });
  });
});

describe("a slip with 6 batches (99 rows) needs 2 pages", () => {
  /** Copy batch 2 of 2026-12-01 001-01-01 as batches 3..6. */
  function sixBatches() {
    const db = sampleDb();
    for (let k = 1; k <= 4; k++) {
      execute(
        db,
        "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) " +
          "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO + @K, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU " +
          "FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1 AND BATCH_NO = 2",
        { K: k },
      );
    }
    expect(query(db, "SELECT COUNT(DISTINCT BATCH_NO) AS N FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1")[0]!["N"]).toBe(6);
    return db;
  }
  const one = { shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-01", shukkaNoFrom: "001-01-01", shukkaNoTo: "001-01-01" };

  it("RULE-157 / 031 99 rows -> 2 pages (page count from the reference: vertical scale 0.8, blocks pushed to page 2); page numbers 1, 2; kekkaPage 0, 1", () => {
    const pages = makeTanniryoPages(sixBatches(), { ...one, isKijunInji: true });
    expect(loadGolden().extra["batches6_9col_pageSu"]).toBe(2);
    expect(pages).toHaveLength(2);
    expect(pages.map((p) => [p.pageNo, p.kekkaPage])).toEqual([[1, 0], [2, 1]]);
    expect(pages.every((p) => p.gyo.length === 99)).toBe(true);
    expect(pages[0]!.gyo).toEqual(pages[1]!.gyo);
    expect(pages[0]!.batchJikoku).toHaveLength(6);
    expect(pages[0]!.gyo.filter((g) => g.shubetsu === "Marume").map((g) => g.batchNo)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("RULE-159 / 157 criteria row off: 98 rows, still 2 pages", () => {
    const pages = makeTanniryoPages(sixBatches(), { ...one, isKijunInji: false });
    expect(loadGolden().extra["batches6_kijun_off_9col_pageSu"]).toBe(2);
    expect(pages).toHaveLength(2);
    expect(pages[0]!.gyo).toHaveLength(98);
  });
});
