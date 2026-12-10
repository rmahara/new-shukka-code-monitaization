// keisan, hand-calculated case 2: aggregates, water and surface-water rates (forward and reverse).
//   RULE-007 (forward correction), RULE-008 / RULE-028 (reverse correction), RULE-010, RULE-011, RULE-012
// Legacy: TanniryoCalc.Junsan.cs:65-135 (Junsan, HyomensuiHosei), :149-214 (Gyakusan, GyakuHyomensuiHosei).
//
// Bins (class, KEIRYO_KETA): 8 C1 (1, 0) | 7 W1 (3, 1) | 4 S1 (4, 0) | 5 S2 (4, 0) | 1 G1 (5, 0)
// Columns:                    C1=0          W1=3          S1=4        S2=5        G1=8      (細骨材計=7, 粗骨材計=11)
// Haigo: C1 300, W1 170.0, S1 800, S2 100, G1 1000.   Header: SeizoRyo 2, YosekiWarimashi 1.25 -> Warukazu 2.5
// One batch, neri 2.  Surface-water rates entered: cement 9 and water 9.9 (must be ignored: only aggregates count),
//   S1 2.5 %, S2 blank (counts as 0 %), G1 1.0 %.
//
// FORWARD (RULE-007, RULE-010)
//   YosekiHosho = shiji * 1.25 : C1 375 | W1 212.5 | S1 1000 | S2 125 | G1 1250      JunsanMarume = Round(.., KETA): same values
//   HyomensuiHosei  aggregate = marume * (1 + rate/100):
//       S1 1000 * 1.025 = 1025 ; S2 125 * (1 + 0/100) = 125 ; G1 1250 * 1.01 = 1262.5
//       surface water total = 1000*2.5/100 + 125*0/100 + 1250*1.0/100 = 25 + 0 + 12.5 = 37.5
//       water = 212.5 - 37.5 = 175 ; cement has no correction (blank)
//   HoseiChi = hosei - marume : W1 -37.5 | S1 25 | S2 0 | G1 12.5 | C1 blank
//   YoryoHenko = (hosei, else marume) * 2 : C1 750 | W1 350 | S1 2050 | S2 250 | G1 2525   JunsanSetteiChi = Round(.., KETA): same
//   SetteiTanni = settei / 2 / 1.25 : C1 300 | W1 140 | S1 820 | S2 100 | G1 1010
// JUDGEMENT (RULE-011, RULE-012)
//   T_DOKAJU settei C1 750 W1 350.0 S1 2050 S2 250 G1 2525 ; measured C1 760 W1 350.0 S1 2050 S2 260 G1 2525
//   A = Round(settei / 2.5, KETA+1): C1 300 | W1 140 | S1 820 | S2 100 | G1 1010 ; 細骨材計 = 820 + 100 = 920 ; 粗骨材計 = 1010
//   B = Round(measured / 2.5, KETA+1): C1 304 | W1 140 | S1 820 | S2 104 | G1 1010 ; 細骨材計 = 924 ; 粗骨材計 = 1010
//   Sa (only cement, water and the two total columns): C1 Round((304-300)/300*100,0)=1 | W1 0 | 細骨材計 (924-920)/920*100 = 0.43 -> 0 | 粗骨材計 0
//   criteria (sample): C1 1, W1 1, 細骨材計 3, 粗骨材計 3 -> all pass
// REVERSE (RULE-008, RULE-028)
//   YoryoHenko = measured / 2 : C1 380 | W1 175 | S1 1025 | S2 130 | G1 1262.5
//   aggregate = y / (1 + rate/100): S1 1025/1.025 = 1000 ; S2 130/1 = 130 ; G1 1262.5/1.01 = 1250
//   returned surface water = (1025-1000) + (130-130) + (1262.5-1250) = 37.5 ; water = 175 + 37.5 = 212.5
//   HoseiChi = hosei - y : W1 37.5 | S1 -25 | S2 0 | G1 -12.5 | C1 blank
//   Marume = Round(hosei ?? y, KETA): C1 380 | W1 212.5 | S1 1000 | S2 130 | G1 1250
//   YosekiHosho = marume / 1.25 : C1 304 | W1 170 | S1 800 | S2 104 | G1 1000      Marume2 = Round(.., KETA): same
//   reverse mix value (one batch): Round(marume2 * 2 / 2) = same as Marume2
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, gohiVec, hai, hdr, nyu, row, rowsT, ts, vec } from "./support";

function scenario() {
  return nyu({
    header: hdr("2", "1.25"),
    bins: [bin(8, 1, 0, { kigo: "C1" }), bin(7, 3, 1, { kigo: "W1" }), bin(4, 4, 0, { kigo: "S1" }), bin(5, 4, 0, { kigo: "S2" }), bin(1, 5, 0, { kigo: "G1" })],
    haigo: [hai(8, "300"), hai(7, "170.0"), hai(4, "800"), hai(5, "100"), hai(1, "1000")],
    dokaju: [
      dok(1, 8, { neri: "2", settei: "750", keiryo: "760", hyo: "9" }),
      dok(1, 7, { neri: "2", settei: "350.0", keiryo: "350.0", hyo: "9.9" }),
      dok(1, 4, { neri: "2", settei: "2050", keiryo: "2050", hyo: "2.5" }),
      dok(1, 5, { neri: "2", settei: "250", keiryo: "260", hyo: null }),
      dok(1, 1, { neri: "2", settei: "2525", keiryo: "2525", hyo: "1.0" }),
    ],
  });
}

describe("keisan surface water: forward (RULE-007, RULE-010)", () => {
  const k = keisan(scenario());

  it("RULE-010 volume guarantee and rounding per column", () => {
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "375", 3: "212.5", 4: "1000", 5: "125", 8: "1250" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "375", 3: "212.5", 4: "1000", 5: "125", 8: "1250" }));
  });

  it("RULE-007 surface-water rates are kept for aggregates only (cement 9 and water 9.9 are dropped); blank stays blank", () => {
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "2", { 4: "2.5", 8: "1" })]);
  });

  it("RULE-007 aggregates are corrected up; blank rate counts as 0 %; water minus the total surface water (37.5)", () => {
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "2", { 3: "175", 4: "1025", 5: "125", 8: "1262.5" })]);
  });

  it("RULE-007 correction amount = corrected - rounded (water negative, aggregates positive, blank-rate aggregate 0)", () => {
    expect(rowsT(k.hyomensuiHoseiChi)).toEqual([row(1, "2", { 3: "-37.5", 4: "25", 5: "0", 8: "12.5" })]);
  });

  it("RULE-010 capacity change uses the corrected value where there is one, the rounded value otherwise (cement)", () => {
    expect(rowsT(k.yoryoHenko)).toEqual([row(1, "2", { 0: "750", 3: "350", 4: "2050", 5: "250", 8: "2525" })]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750", 3: "350", 4: "2050", 5: "250", 8: "2525" })]);
    expect(rowsT(k.setteiTanni)).toEqual([row(1, "2", { 0: "300", 3: "140", 4: "820", 5: "100", 8: "1010" })]);
  });
});

describe("keisan surface water: judgement (RULE-011, RULE-012)", () => {
  const k = keisan(scenario());

  it("RULE-011 unit amounts [A] and [B]; the total columns are sums of the rounded aggregate values", () => {
    expect(ts(k.tanniA)).toEqual(vec({ 0: "300", 3: "140", 4: "820", 5: "100", 7: "920", 8: "1010", 11: "1010" }));
    expect(ts(k.tanniB)).toEqual(vec({ 0: "304", 3: "140", 4: "820", 5: "104", 7: "924", 8: "1010", 11: "1010" }));
    expect(ts(k.keiryoKei)).toEqual(vec({ 0: "760", 3: "350", 4: "2050", 5: "260", 8: "2525" }));
  });

  it("RULE-012 difference and judgement only for cement, water and the two total columns (not for single aggregate columns)", () => {
    expect(ts(k.sa)).toEqual(vec({ 0: "1", 3: "0", 7: "0", 11: "0" }));
    expect(ts(k.hanteiKijun)).toEqual(vec({ 0: "1", 3: "1", 7: "3", 11: "3" }));
    expect(k.gohi).toEqual(gohiVec({ 0: true, 3: true, 7: true, 11: true }));
  });
});

describe("keisan surface water: reverse (RULE-008, RULE-028)", () => {
  const k = keisan(scenario());

  it("RULE-008 capacity change = measured / neri", () => {
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "380", 3: "175", 4: "1025", 5: "130", 8: "1262.5" })]);
  });

  it("RULE-028 aggregates have the surface water removed (blank rate = 0 %); water gets the removed total (37.5) back", () => {
    expect(rowsT(k.gyakuHyomensuiHosei)).toEqual([row(1, "2", { 3: "212.5", 4: "1000", 5: "130", 8: "1250" })]);
    expect(rowsT(k.gyakuHyomensuiHoseiChi)).toEqual([row(1, "2", { 3: "37.5", 4: "-25", 5: "0", 8: "-12.5" })]);
  });

  it("RULE-008 rounding, volume guarantee (divide by 1.25), second rounding", () => {
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "380", 3: "212.5", 4: "1000", 5: "130", 8: "1250" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2", { 0: "304", 3: "170", 4: "800", 5: "104", 8: "1000" })]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2", { 0: "304", 3: "170", 4: "800", 5: "104", 8: "1000" })]);
  });

  it("RULE-009 reverse mix value of a single batch equals its second-rounded value", () => {
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "304", 3: "170", 4: "800", 5: "104", 8: "1000" }));
  });
});

describe("keisan surface water: details", () => {
  it("RULE-007 water is reduced by the aggregates' surface water even when only one aggregate has a rate", () => {
    // C1 none. S1 800 * 1.25 = 1000 rate 4.0 -> hosei 1040, surface water 40 ; W1 170 * 1.25 = 212.5 -> 212.5 - 40 = 172.5
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(7, 3, 1), bin(4, 4, 0)],
        haigo: [hai(7, "170.0"), hai(4, "800")],
        dokaju: [dok(1, 7, { neri: "1" }), dok(1, 4, { neri: "1", hyo: "4.0" })],
      }),
    );
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "1", { 3: "172.5", 4: "1040" })]);
    expect(rowsT(k.hyomensuiHoseiChi)).toEqual([row(1, "1", { 3: "-40", 4: "40" })]);
  });

  it("RULE-007 each batch uses its own rates: batch 1 rate 2.0 %, batch 2 rate 3.0 % (S1 only, no water)", () => {
    // S1 haigo 800 * 1.25 = 1000: batch 1 -> 1020 ; batch 2 -> 1030
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(4, 4, 0)],
        haigo: [hai(4, "800")],
        dokaju: [dok(1, 4, { neri: "1", hyo: "2.0" }), dok(2, 4, { neri: "1", hyo: "3.0" })],
      }),
    );
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "1", { 4: "1020" }), row(2, "1", { 4: "1030" })]);
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "1", { 4: "2" }), row(2, "1", { 4: "3" })]);
  });

  it("RULE-028 reverse: water is not corrected when the water column has no measured value", () => {
    // W1 measured null -> y null -> no hosei for water. S1 measured 1025 / neri 1 = 1025 -> 1000
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(7, 3, 1), bin(4, 4, 0)],
        haigo: [hai(7, "170.0"), hai(4, "800")],
        dokaju: [dok(1, 7, { neri: "1", settei: "100" }), dok(1, 4, { neri: "1", keiryo: "1025", hyo: "2.5" })],
      }),
    );
    expect(rowsT(k.gyakuHyomensuiHosei)).toEqual([row(1, "1", { 4: "1000" })]);
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "1", { 4: "1025" })]);
  });
});
