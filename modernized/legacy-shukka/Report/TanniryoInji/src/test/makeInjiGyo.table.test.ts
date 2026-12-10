// makeInjiGyo (TanniryoCalc.Inji.cs:138-261), hand case A: both aggregates, 2 batches, container-free data prepared by hand.
// Rule id: RULE-なし(印字) (related display digits: RULE-007..012).
//
// Layout (15-column positions): cement 0 (keta 0), water 3 (keta 1), fine S1 4 / S2 5 (keta 0, total column 7), coarse G1 8 (keta 0, total column 11),
// admixture AE1 12 (keta 2). Column 1 and the total columns 7 / 11 carry decoy values that must never be printed.
// Printed positions: [0, 3, 4, 5, 8, 12]  ->  atai has 6 entries.  Ketsugo: fine {kaishi 2, su 2, kei 7}, coarse {kaishi 4, su 1, kei 11}.
// Markup 1.015, GosaInjiKeta 1. Digits: KEIRYO_KETA per column [0,1,0,0,0,2]; [A]/[B]/setteiTanni +1 = [1,2,1,1,1,3]; middle values 4; surface water 1; neri 2.
import { describe, expect, it } from "vitest";
import type { GyoShubetsu, TanniryoInjiGyo, TanniryoKekka } from "@domain/Report/TanniryoModel";
import { makeInjiGyo } from "../main/index";
import { bt, deepFreeze, kekka, retsu15, snap, vb, vd } from "./support";

const RETSU_A = retsu15([
  { index: 0, kbn: 1, keta: 0 },
  { index: 3, kbn: 3, keta: 1 },
  { index: 4, kbn: 4, keta: 0 },
  { index: 5, kbn: 4, keta: 0 },
  { index: 7, kbn: 4, keta: 0, kei: true },
  { index: 8, kbn: 5, keta: 0 },
  { index: 11, kbn: 5, keta: 0, kei: true },
  { index: 12, kbn: 6, keta: 2 },
]);

function kekkaA(): TanniryoKekka {
  return kekka({
    retsu: RETSU_A,
    warimashi: "1.015",
    gosaInjiKeta: 1,
    batchNos: [1, 2],
    haigoKeikakuChi: vd({ 0: "302.4", 1: "888", 3: "172.05", 4: "337", 5: "295", 7: "999", 8: "541", 11: "998", 12: "3.025" }),
    shukkaShijiChi: vd({ 0: "302", 3: "173", 4: "335", 5: "295", 8: "541", 12: "3.02" }),
    yosekiHosho: vd({ 0: "306.53", 3: "175.59505", 4: "340.025", 5: "299.425", 8: "549.115", 12: "3.0653", 7: "1" }),
    junsanMarume: vd({ 0: "306.53", 3: "175.6", 4: "340", 5: "299", 8: "549", 12: "3.07" }),
    hyomensuiRitsu: [
      bt(1, "2.00", { 4: "2.6", 5: "3.4", 8: "0.6" }),
      bt(2, "1.75", { 4: "2.25", 5: "3", 8: "0.65" }),
    ],
    hyomensuiHoseiChi: [
      bt(1, "2.00", { 3: "-39.06411", 4: "8.84", 5: "10.1664", 8: "3.294" }),
      bt(2, "1.75", { 3: "-34.30249", 4: "7.48", 5: "8.97", 8: "3.294" }),
    ],
    hyomensuiHosei: [
      bt(1, "2.00", { 3: "136.53495", 4: "348.84", 5: "309.1664", 8: "552.294" }),
      bt(2, "1.75", { 3: "141.29251", 4: "342.48", 5: "308.395", 8: "549.9" }),
    ],
    // neri of these rows is a decoy: the neri on the heading comes from hyomensuiRitsu
    yoryoHenko: [
      bt(1, "9.99", { 0: "613.06", 3: "273.072", 4: "697.68", 5: "618.332", 8: "1104.588", 12: "6.1306" }),
      bt(2, "9.99", { 0: "536.4275", 3: "247.25185", 4: "599.34", 5: "539.6935", 8: "962.2", 12: "5.3645" }),
    ],
    junsanSetteiChi: [
      bt(1, null, { 0: "613.4", 3: "273.05", 4: "698", 5: "617.5", 8: "1104.5", 12: "6.134" }),
      bt(2, null, { 0: "536.49", 3: "247.249", 4: "599.5", 5: "539.4", 8: "962.4", 12: "5.365" }),
    ],
    setteiTanni: [
      bt(1, null, { 0: "306.54", 3: "136.546", 4: "349.04", 5: "309.05", 8: "552.5", 12: "3.065" }),
      bt(2, null, { 0: "306.549", 3: "136.5449", 4: "349.06", 5: "309.049", 8: "552.45", 12: "3.0649" }),
    ],
    setteiChi: [bt(1, null, { 0: "777", 4: "777" }), bt(2, null, { 0: "777", 4: "777" })], // never printed
    tanniA: vd({ 0: "302.44", 3: "136.095", 4: "111", 5: "222", 7: "648.55", 8: "333", 11: "552.25", 12: "3.0444" }),
    keiryoChi: [
      bt(1, null, { 0: "614", 3: "269.7", 4: "693", 5: "616", 8: "1102", 12: "6.08" }),
      bt(2, null, { 0: "535.4", 3: "245.85", 4: "607", 5: "542", 8: "963", 12: "5.375" }),
    ],
    keiryoKei: vd({ 0: "1149.5", 3: "515.55", 4: "1300", 5: "1158", 7: "5", 8: "2065", 11: "6", 12: "11.455" }),
    tanniB: vd({ 0: "301.94", 3: "140.134", 4: "111", 5: "222", 7: "640.4", 8: "333", 11: "560.95", 12: "3.0049" }),
    sa: vd({ 0: "0", 3: "2.9686", 4: "9", 5: "9", 7: "0.04", 8: "9", 11: "-0.04", 12: "0.5" }),
    hanteiKijun: vd({ 0: "1", 3: "1", 4: "8", 5: "8", 7: "3", 8: "8", 11: "2.50" }),
    gohi: vb({ 0: true, 3: false, 4: false, 5: false, 7: true, 8: false, 11: false }),
    gyakuYoryoHenko: [
      bt(1, null, { 0: "307.01234", 3: "134.8501", 4: "346.5", 5: "308.00055", 8: "551", 12: "3.04" }),
      bt(2, null, { 0: "305.7143", 3: "140.4", 4: "346.8571", 5: "309.7143", 8: "550.2857", 12: "3.0743" }),
    ],
    gyakuHyomensuiHoseiChi: [
      bt(1, null, { 3: "38.9", 4: "-8.8", 5: "-10.15", 8: "-3.3" }),
      bt(2, null, { 3: "-0.00005", 4: "-0.00004", 5: "0", 8: "0.00005" }),
    ],
    gyakuHyomensuiHosei: [
      bt(1, null, { 3: "173.2", 4: "337.7", 5: "297.85", 8: "547.7" }),
      bt(2, null, { 3: "140.4", 4: "339.1", 5: "309.7", 8: "550.3" }),
    ],
    gyakuMarume: [
      bt(1, null, { 0: "307.4", 3: "173.25", 4: "338", 5: "298", 8: "548", 12: "3.04" }),
      bt(2, null, { 0: "306", 3: "173.2", 4: "339", 5: "310", 8: "550", 12: "3.07" }),
    ],
    gyakuYosekiHosho: [
      bt(1, null, { 0: "302.6601", 3: "170.6404", 4: "333.0049", 5: "293.6", 8: "539.9", 12: "2.9951" }),
      bt(2, null, { 0: "301.4778", 3: "170.6", 4: "334.4", 5: "305.2", 8: "542.5", 12: "3.0248" }),
    ],
    gyakuMarume2: [
      bt(1, null, { 0: "302.66", 3: "170.64", 4: "333.0049", 5: "293.6", 8: "539.9", 12: "2.9951" }),
      bt(2, null, { 0: "301.5", 3: "170.65", 4: "334.5", 5: "305.2", 8: "542.5", 12: "3.025" }),
    ],
    gyakusanHaigoChi: vd({ 0: "302.4", 3: "172.06", 4: "336.5", 5: "299.4", 7: "1", 8: "545.5", 12: "3.04" }),
  });
}

type Atai = (string | null)[];
const N = null;
const KG3 = "kg/m3";
const KG = "kg";

function r(
  shubetsu: GyoShubetsu, daimidashi: string, shomidashi: string, batchNo: number | null, tanni: string, isKetsugo: boolean, atai: Atai,
): TanniryoInjiGyo {
  return { shubetsu, daimidashi, shomidashi, batchNo, atai, tanni, isKetsugo };
}

const EXPECTED_A: TanniryoInjiGyo[] = [
  // ---- forward ----
  r("HaigoKeikakuChi", "c 配合計画値〔単位量〕", "", null, KG3, false, ["302", "172.1", "337", "295", "541", "3.03"]),
  r("ShukkaShijiChi", "d 出荷指示配合値", "", null, KG3, false, ["302", "173.0", "335", "295", "541", "3.02"]),
  r("YosekiHosho", "e 容積保証（1.015）", "", 1, KG3, false, ["306.5300", "175.5951", "340.0250", "299.4250", "549.1150", "3.0653"]),
  r("YosekiHosho", "e 容積保証（1.015）", "", 2, KG3, false, ["306.5300", "175.5951", "340.0250", "299.4250", "549.1150", "3.0653"]),
  r("Marume", "f 丸め", "", 1, KG3, false, ["307", "175.6", "340", "299", "549", "3.07"]),
  r("Marume", "f 丸め", "", 2, KG3, false, ["307", "175.6", "340", "299", "549", "3.07"]),
  r("HyomensuiRitsu", "g 表面水補正（%）", "", 1, "%", false, [N, N, "2.6", "3.4", "0.6", N]),
  r("HyomensuiRitsu", "g 表面水補正（%）", "", 2, "%", false, [N, N, "2.3", "3.0", "0.7", N]),
  r("HyomensuiHoseiChi", "h 表面水補正値", "", 1, KG3, false, [N, "-39.0641", "8.8400", "10.1664", "3.2940", N]),
  r("HyomensuiHoseiChi", "h 表面水補正値", "", 2, KG3, false, [N, "-34.3025", "7.4800", "8.9700", "3.2940", N]),
  r("HyomensuiHosei", "i 表面水補正", "", 1, KG3, false, [N, "136.5350", "348.8400", "309.1664", "552.2940", N]),
  r("HyomensuiHosei", "i 表面水補正", "", 2, KG3, false, [N, "141.2925", "342.4800", "308.3950", "549.9000", N]),
  r("YoryoHenko", "j 容量変更", "(2.00m3)", 1, KG, false, ["613.0600", "273.0720", "697.6800", "618.3320", "1104.5880", "6.1306"]),
  r("YoryoHenko", "j 容量変更", "(1.75m3)", 2, KG, false, ["536.4275", "247.2519", "599.3400", "539.6935", "962.2000", "5.3645"]),
  r("SetteiChi", "k 設定値", "", 1, KG, false, ["613", "273.1", "698", "618", "1105", "6.13"]),
  r("SetteiChi", "k 設定値", "", 2, KG, false, ["536", "247.2", "600", "539", "962", "5.37"]),
  r("SetteiTanni", "m 設定値単位量", "", 1, KG3, false, ["306.5", "136.55", "349.0", "309.1", "552.5", "3.065"]),
  r("SetteiTanni", "m 設定値単位量", "", 2, KG3, false, ["306.5", "136.54", "349.1", "309.0", "552.5", "3.065"]),
  // ---- judgement ----
  r("TanniA", "設定値の単位量〔A〕", "", null, KG3, true, ["302.4", "136.10", "648.6", N, "552.3", "3.044"]),
  r("KeiryoChi", "n 計量値", "", 1, KG, false, ["614", "269.7", "693", "616", "1102", "6.08"]),
  r("KeiryoChi", "n 計量値", "", 2, KG, false, ["535", "245.9", "607", "542", "963", "5.38"]),
  r("KeiryoKei", "p 運搬車1台分計量値計", "", null, KG, false, ["1150", "515.6", "1300", "1158", "2065", "11.46"]),
  r("TanniB", "運搬車1台平均単位量〔B〕", "", null, KG3, true, ["301.9", "140.13", "640.4", N, "561.0", "3.005"]),
  r("Sa", "差（B－A）÷A×100", "", null, "", true, ["0.0%", "+3.0%", "+0.0%", N, "0.0%", "+0.5%"]),
  r("HanteiKijun", "合否判定基準", "", null, "", true, ["±1%", "±1%", "±3%", N, "±2.5%", N]),
  r("Hantei", "合否判定", "", null, "", true, ["合格", "不合格", "合格", N, "不合格", N]),
  // ---- reverse ----
  r("GyakuYoryoHenko", "q 容量変更", "(2.00m3)", 1, KG3, false, ["307.0123", "134.8501", "346.5000", "308.0006", "551.0000", "3.0400"]),
  r("GyakuYoryoHenko", "q 容量変更", "(1.75m3)", 2, KG3, false, ["305.7143", "140.4000", "346.8571", "309.7143", "550.2857", "3.0743"]),
  r("GyakuHyomensuiHoseiChi", "r 表面水補正値", "", 1, KG3, false, [N, "38.9000", "-8.8000", "-10.1500", "-3.3000", N]),
  r("GyakuHyomensuiHoseiChi", "r 表面水補正値", "", 2, KG3, false, [N, "-0.0001", "0.0000", "0.0000", "0.0001", N]),
  r("GyakuHyomensuiHosei", "s 表面水補正", "", 1, KG3, false, [N, "173.2000", "337.7000", "297.8500", "547.7000", N]),
  r("GyakuHyomensuiHosei", "s 表面水補正", "", 2, KG3, false, [N, "140.4000", "339.1000", "309.7000", "550.3000", N]),
  r("GyakuMarume", "t 丸め", "", 1, KG3, false, ["307", "173.3", "338", "298", "548", "3.04"]),
  r("GyakuMarume", "t 丸め", "", 2, KG3, false, ["306", "173.2", "339", "310", "550", "3.07"]),
  r("GyakuYosekiHosho", "u 容積保証（1.015）", "", 1, KG3, false, ["302.6601", "170.6404", "333.0049", "293.6000", "539.9000", "2.9951"]),
  r("GyakuYosekiHosho", "u 容積保証（1.015）", "", 2, KG3, false, ["301.4778", "170.6000", "334.4000", "305.2000", "542.5000", "3.0248"]),
  r("GyakuMarume2", "v 丸め", "", 1, KG3, false, ["303", "170.6", "333", "294", "540", "3.00"]),
  r("GyakuMarume2", "v 丸め", "", 2, KG3, false, ["302", "170.7", "335", "305", "543", "3.03"]),
  r("GyakusanHaigoChi", "w 逆算した配合値〔単位量〕", "", null, KG3, false, ["302", "172.1", "337", "299", "546", "3.04"]),
];

describe("makeInjiGyo hand case A (both aggregates, 2 batches)", () => {
  it("RULE-なし(印字) row count = 9 single rows + 15 per-batch kinds x 2 batches = 39", () => {
    expect(makeInjiGyo(kekkaA()).length).toBe(39);
    expect(EXPECTED_A.length).toBe(39);
  });

  it("RULE-なし(印字) row order, kind, batch number of every row (forward 10 kinds, judgement 7, reverse 7)", () => {
    const got = makeInjiGyo(kekkaA()).map((x) => [x.shubetsu, x.batchNo] as const);
    expect(got).toEqual(EXPECTED_A.map((x) => [x.shubetsu, x.batchNo] as const));
  });

  it("RULE-なし(印字) heading (symbol c..w), unit and isKetsugo of every row", () => {
    const got = makeInjiGyo(kekkaA()).map((x) => [x.daimidashi, x.tanni, x.isKetsugo] as const);
    expect(got).toEqual(EXPECTED_A.map((x) => [x.daimidashi, x.tanni, x.isKetsugo] as const));
  });

  it("RULE-なし(印字) sub-heading (neri) of every row: only 容量変更 j and q carry \"(2.00m3)\" / \"(1.75m3)\"", () => {
    const got = makeInjiGyo(kekkaA()).map((x) => x.shomidashi);
    expect(got).toEqual(EXPECTED_A.map((x) => x.shomidashi));
  });

  it("RULE-なし(印字) printed strings of every row (digits per column, middle values 4 digits, surface water 1 digit, +1 for [A] [B] and 設定値単位量)", () => {
    const got = makeInjiGyo(kekkaA()).map((x) => x.atai);
    expect(got).toEqual(EXPECTED_A.map((x) => x.atai));
  });

  it("RULE-なし(印字) the whole result equals the table (strict, including the absence of extra fields)", () => {
    expect(makeInjiGyo(kekkaA())).toEqual(EXPECTED_A);
  });

  it("RULE-なし(印字) every atai has one entry per printed column (6), decoys of columns 1, 7, 11 never appear", () => {
    const rows = makeInjiGyo(kekkaA());
    expect(rows.every((x) => x.atai.length === 6)).toBe(true);
    const all = rows.flatMap((x) => x.atai).filter((s): s is string => s !== null);
    for (const decoy of ["888", "999", "998", "777"]) {
      expect(all.some((s) => s.includes(decoy))).toBe(false);
    }
  });

  it("RULE-なし(印字) -0 never appears in the output (r row of batch 2: -0.00004 -> 0.0000)", () => {
    const all = makeInjiGyo(kekkaA()).flatMap((x) => x.atai).filter((s): s is string => s !== null);
    expect(all.filter((s) => s.startsWith("-0.0000") || s === "-0" || s === "-0%").length).toBe(0);
  });

  it("RULE-なし(印字) the input is not changed (deep-frozen input does not throw, snapshot is equal) and the call is repeatable", () => {
    const k = deepFreeze(kekkaA());
    const before = snap(k);
    const a = makeInjiGyo(k);
    const b = makeInjiGyo(k);
    expect(snap(k)).toBe(before);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });
});
