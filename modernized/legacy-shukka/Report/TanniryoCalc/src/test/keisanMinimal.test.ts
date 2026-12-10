// keisan, hand-calculated case 1: one cement bin, one batch.   RULE-010, RULE-011, RULE-012, RULE-008, RULE-155
// Legacy: TanniryoCalc.cs:325-389 (Keisan), :507-538 (Warukazu, TanniRyo), :565-588 (Kyoyosa), TanniryoCalc.Junsan.cs.
//
// Input: M_BIN bin 8 = cement (class 1, KEIRYO_KETA 0, "C1"); haigo bin 8 = 300; header SeizoRyo 2, YosekiWarimashi 1.25;
//        one batch (neri 2): settei 760, measured 770. Criteria: sample (cement ±1), GOSA_INJI_KETA 0.
//
//   column            bin 8 -> column 0 (セメント)
//   Warukazu          2 * 1.25 = 2.5
//   --- forward (RULE-010) ---
//   YosekiHosho       300 * 1.25 = 375          JunsanMarume = Round(375, 0) = 375
//   (no aggregate / water column -> HyomensuiHosei blank, HoseiChi blank)
//   YoryoHenko        375 * 2 = 750             JunsanSetteiChi = Round(750, 0) = 750
//   SetteiTanni       750 / 2 / 1.25 = 300
//   --- judgement (RULE-011, RULE-012) ---
//   SetteiChi (T_DOKAJU) 760 -> TanniA = Round(760 / 2.5, 0 + 1) = Round(304, 1) = 304
//   KeiryoKei 770             TanniB = Round(770 / 2.5, 1) = 308
//   Sa = Round((308 - 304) / 304 * 100, 0) = Round(1.3157..., 0) = 1 ; criterion 1 ; -1 <= 1 <= 1 -> pass
//   --- reverse (RULE-008, RULE-009) ---
//   GyakuYoryoHenko   770 / 2 = 385             GyakuMarume = Round(385, 0) = 385
//   GyakuYosekiHosho  385 / 1.25 = 308          GyakuMarume2 = Round(308, 0) = 308
//   GyakusanHaigoChi  Round(308 * 2 / 2, 0) = 308
import { describe, expect, it } from "vitest";
import { RETSU_SAIKOTSUZAI_KEI, RETSU_SOKOTSUZAI_KEI, RETSU_SU } from "@domain/Report/TanniryoModel";
import { keisan } from "../main/index";
import { bin, dok, gohiVec, hai, hdr, nyu, retsuTuple, row, rowsT, snap, ts, vec, deepFreeze, t } from "./support";

function minimal() {
  return nyu({
    header: hdr("2", "1.25"),
    bins: [bin(8, 1, 0, { kigo: "C1" })],
    haigo: [hai(8, "300")],
    dokaju: [dok(1, 8, { neri: "2", settei: "760", keiryo: "770", jikoku: "08:12" })],
  });
}

describe("keisan minimal case: cement only (RULE-010, RULE-011, RULE-012)", () => {
  const k = keisan(minimal());

  it("RULE-010 plan value, instructed value, volume guarantee and its rounding", () => {
    expect(ts(k.haigoKeikakuChi)).toEqual(vec({ 0: "300" }));
    expect(ts(k.shukkaShijiChi)).toEqual(vec({ 0: "300" }));
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "375" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "375" }));
  });

  it("RULE-010 forward rows: capacity change, setting, setting unit amount (no surface-water rows for cement)", () => {
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "2")]);
    expect(rowsT(k.hyomensuiHoseiChi)).toEqual([row(1, "2")]);
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "2")]);
    expect(rowsT(k.yoryoHenko)).toEqual([row(1, "2", { 0: "750" })]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750" })]);
    expect(rowsT(k.setteiTanni)).toEqual([row(1, "2", { 0: "300" })]);
  });

  it("RULE-011 actual setting / measured rows, measured total, unit amounts [A] and [B] (Round to KEIRYO_KETA + 1)", () => {
    expect(rowsT(k.setteiChi)).toEqual([row(1, "2", { 0: "760" })]);
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "2", { 0: "770" })]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 0: "770" }));
    expect(ts(k.tanniA)).toEqual(vec({ 0: "304" }));
    expect(ts(k.tanniB)).toEqual(vec({ 0: "308" }));
  });

  it("RULE-012 difference 1 %, criterion 1, pass (-1 <= 1 <= 1)", () => {
    expect(ts(k.sa)).toEqual(vec({ 0: "1" }));
    expect(ts(k.hanteiKijun)).toEqual(vec({ 0: "1" }));
    expect(k.gohi).toEqual(gohiVec({ 0: true }));
  });

  it("RULE-008 reverse rows and the reverse mix value", () => {
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "385" })]);
    expect(rowsT(k.gyakuHyomensuiHoseiChi)).toEqual([row(1, "2")]);
    expect(rowsT(k.gyakuHyomensuiHosei)).toEqual([row(1, "2")]);
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "385" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2", { 0: "308" })]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2", { 0: "308" })]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "308" }));
  });

  it("RULE-155 column info: 15 columns, only column 0 in use, unused columns keep their names, class 0 and KEIRYO_KETA 0", () => {
    expect(k.retsu.map(retsuTuple)).toEqual([
      [0, 8, 1, "セメント", false, true, 0, "C1"],
      [1, null, 0, "混和材①", false, false, 0, ""],
      [2, null, 0, "混和材②", false, false, 0, ""],
      [3, null, 0, "水", false, false, 0, ""],
      [4, null, 0, "細骨材①", false, false, 0, ""],
      [5, null, 0, "細骨材②", false, false, 0, ""],
      [6, null, 0, "細骨材③", false, false, 0, ""],
      [7, null, 4, "細骨材計", true, false, 0, ""],
      [8, null, 0, "粗骨材①", false, false, 0, ""],
      [9, null, 0, "粗骨材②", false, false, 0, ""],
      [10, null, 0, "粗骨材③", false, false, 0, ""],
      [11, null, 5, "粗骨材計", true, false, 0, ""],
      [12, null, 0, "混和剤①", false, false, 0, ""],
      [13, null, 0, "混和剤②", false, false, 0, ""],
      [14, null, 0, "混和剤③", false, false, 0, ""],
    ]);
    expect(RETSU_SU).toBe(15);
    expect([RETSU_SAIKOTSUZAI_KEI, RETSU_SOKOTSUZAI_KEI]).toEqual([7, 11]);
  });

  it("RULE-155 RULE-029 pass-through items come back as given: header, batch time, GOSA_INJI_KETA; no warnings", () => {
    expect(k.header).toEqual(minimal().header);
    expect(t(k.header.seizoRyo)).toBe("2");
    expect(k.batchJikoku).toEqual(["08:12"]);
    expect(k.gosaInjiKeta).toBe(0);
    expect(k.keikoku).toEqual([]);
  });
});

describe("keisan: shape and purity (RULE-010, RULE-011)", () => {
  it("RULE-155 every per-column array has 15 entries and every batch row has 15 entries", () => {
    const k = keisan(minimal());
    const columns = [k.haigoKeikakuChi, k.shukkaShijiChi, k.yosekiHosho, k.junsanMarume, k.tanniA, k.keiryoKei, k.tanniB, k.sa, k.hanteiKijun, k.gohi, k.gyakusanHaigoChi, k.retsu];
    columns.forEach((c) => expect(c.length).toBe(15));
    const batches = [k.hyomensuiRitsu, k.hyomensuiHoseiChi, k.hyomensuiHosei, k.yoryoHenko, k.junsanSetteiChi, k.setteiTanni, k.setteiChi, k.keiryoChi, k.gyakuYoryoHenko, k.gyakuHyomensuiHoseiChi, k.gyakuHyomensuiHosei, k.gyakuMarume, k.gyakuYosekiHosho, k.gyakuMarume2];
    batches.forEach((b) => {
      expect(b.length).toBe(1);
      b.forEach((g) => expect(g.atai.length).toBe(15));
    });
  });

  it("RULE-010 does not modify its input (deep-frozen input does not throw, snapshot unchanged)", () => {
    const input = minimal();
    deepFreeze(input.bins);
    deepFreeze(input.haigoTanni);
    deepFreeze(input.dokaju);
    deepFreeze(input.header);
    const before = snap(input);
    expect(() => keisan(input)).not.toThrow();
    expect(snap(input)).toBe(before);
  });

  it("RULE-010 is deterministic: the same input gives the same result twice", () => {
    expect(snap(keisan(minimal()))).toBe(snap(keisan(minimal())));
  });
});
