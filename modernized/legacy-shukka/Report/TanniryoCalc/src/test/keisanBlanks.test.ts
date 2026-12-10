// keisan: missing / non-positive volume markup and manufactured quantity.   RULE-094, RULE-010, RULE-008, RULE-011
// Legacy: TanniryoCalc.cs:352 (warimashi = YosekiWarimashi when > 0, else null), :507-519 (Warukazu: SeizoRyo > 0 AND
//         YosekiWarimashi > 0, else null), TanniryoCalc.Junsan.cs (everything forward needs warimashi; reverse needs it only
//         from the volume-guarantee row on).
//
// Common input: bins 8 C1 (class 1, KETA 0), 7 W1 (class 3, KETA 1), 4 S1 (class 4, KETA 0); haigo C1 300, W1 170.0, S1 800.
//   one batch, neri 2: settei C1 750 / W1 350.0 / S1 2050 ; measured C1 760 / W1 345.0 / S1 2050 ; S1 surface water 2.5 %.
//
// Reverse (does not depend on the volume markup up to the first rounding):
//   y = measured / 2 : C1 380 | W1 172.5 | S1 1025 ; S1 = 1025 / 1.025 = 1000 (removed 25) ; W1 = 172.5 + 25 = 197.5
//   HoseiChi = hosei - y : W1 25 | S1 -25 ; Marume = Round(hosei ?? y, KETA) : C1 380 | W1 197.5 | S1 1000
// Case A (markup null / 0 / negative): forward blank, [A] [B] blank (Warukazu null), reverse stops after Marume.
// Case B (markup 1.25, SeizoRyo null / 0 / negative): [A] [B] and everything derived blank; forward and reverse complete:
//   Marume 375 | 212.5 | 1000 ; hosei S1 1000 * 1.025 = 1025, water 212.5 - 25 = 187.5 ; y = 750 | 375 | 2050 ;
//   setting 750 | 375 | 2050 ; unit = 750/2/1.25 = 300 | 375/2/1.25 = 150 | 2050/2/1.25 = 820
//   reverse: Marume2 = Round(Marume / 1.25) : C1 304 | W1 158 (197.5/1.25) | S1 800 ; mix value the same (one batch)
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, gohiVec, hai, hdr, nyu, row, rowsT, ts, vec } from "./support";

function base(seizo: string | null, warimashi: string | null) {
  return nyu({
    header: hdr(seizo, warimashi),
    bins: [bin(8, 1, 0, { kigo: "C1" }), bin(7, 3, 1, { kigo: "W1" }), bin(4, 4, 0, { kigo: "S1" })],
    haigo: [hai(8, "300"), hai(7, "170.0"), hai(4, "800")],
    dokaju: [
      dok(1, 8, { neri: "2", settei: "750", keiryo: "760" }),
      dok(1, 7, { neri: "2", settei: "350.0", keiryo: "345.0" }),
      dok(1, 4, { neri: "2", settei: "2050", keiryo: "2050", hyo: "2.5" }),
    ],
  });
}

describe("RULE-094 volume markup null / 0 / negative", () => {
  it.each([[null], ["0"], ["0.0"], ["-1.015"], ["-0.001"]])("RULE-094 markup %s: forward blank from the volume guarantee on", (w) => {
    const k = keisan(base("2", w));
    expect(ts(k.haigoKeikakuChi)).toEqual(vec({ 0: "300", 3: "170", 4: "800" }));
    expect(ts(k.shukkaShijiChi)).toEqual(vec({ 0: "300", 3: "170", 4: "800" }));
    expect(ts(k.yosekiHosho)).toEqual(vec());
    expect(ts(k.junsanMarume)).toEqual(vec());
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "2", { 4: "2.5" })]);
    expect(rowsT(k.hyomensuiHoseiChi)).toEqual([row(1, "2")]);
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "2")]);
    expect(rowsT(k.yoryoHenko)).toEqual([row(1, "2")]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([row(1, "2")]);
    expect(rowsT(k.setteiTanni)).toEqual([row(1, "2")]);
  });

  it.each([[null], ["0"], ["-1.015"]])("RULE-094 markup %s: [A], [B], difference and judgement are blank, measured data stays", (w) => {
    const k = keisan(base("2", w));
    expect(ts(k.tanniA)).toEqual(vec());
    expect(ts(k.tanniB)).toEqual(vec());
    expect(ts(k.sa)).toEqual(vec());
    expect(ts(k.hanteiKijun)).toEqual(vec());
    expect(k.gohi).toEqual(gohiVec());
    expect(rowsT(k.setteiChi)).toEqual([row(1, "2", { 0: "750", 3: "350", 4: "2050" })]);
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "2", { 0: "760", 3: "345", 4: "2050" })]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 0: "760", 3: "345", 4: "2050" }));
  });

  it.each([[null], ["0"], ["-1.015"]])("RULE-094 markup %s: reverse is computed up to the first rounding, blank from the volume guarantee row on", (w) => {
    const k = keisan(base("2", w));
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "380", 3: "172.5", 4: "1025" })]);
    expect(rowsT(k.gyakuHyomensuiHosei)).toEqual([row(1, "2", { 3: "197.5", 4: "1000" })]);
    expect(rowsT(k.gyakuHyomensuiHoseiChi)).toEqual([row(1, "2", { 3: "25", 4: "-25" })]);
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "380", 3: "197.5", 4: "1000" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2")]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2")]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec());
  });
});

describe("RULE-011 manufactured quantity null / 0 / negative", () => {
  it.each([[null], ["0"], ["0.00"], ["-2"], ["-0.01"]])("RULE-011 SeizoRyo %s: [A], [B], difference, criterion and judgement are blank", (s) => {
    const k = keisan(base(s, "1.25"));
    expect(ts(k.tanniA)).toEqual(vec());
    expect(ts(k.tanniB)).toEqual(vec());
    expect(ts(k.sa)).toEqual(vec());
    expect(ts(k.hanteiKijun)).toEqual(vec());
    expect(k.gohi).toEqual(gohiVec());
  });

  it.each([[null], ["0"], ["-2"]])("RULE-010 / RULE-008 SeizoRyo %s: forward and reverse are complete (they use the markup only)", (s) => {
    const k = keisan(base(s, "1.25"));
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "375", 3: "212.5", 4: "1000" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "375", 3: "212.5", 4: "1000" }));
    expect(rowsT(k.hyomensuiHosei)).toEqual([row(1, "2", { 3: "187.5", 4: "1025" })]);
    expect(rowsT(k.hyomensuiHoseiChi)).toEqual([row(1, "2", { 3: "-25", 4: "25" })]);
    expect(rowsT(k.yoryoHenko)).toEqual([row(1, "2", { 0: "750", 3: "375", 4: "2050" })]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750", 3: "375", 4: "2050" })]);
    expect(rowsT(k.setteiTanni)).toEqual([row(1, "2", { 0: "300", 3: "150", 4: "820" })]);
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "380", 3: "197.5", 4: "1000" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2", { 0: "304", 3: "158", 4: "800" })]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2", { 0: "304", 3: "158", 4: "800" })]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "304", 3: "158", 4: "800" }));
  });

  it("RULE-011 the smallest positive SeizoRyo still calculates: SeizoRyo 0.01, markup 1 -> [A] = Round(750 / 0.01, 1) = 75000", () => {
    const k = keisan(base("0.01", "1"));
    expect(ts(k.tanniA)).toEqual(vec({ 0: "75000", 3: "35000", 4: "205000", 7: "205000" }));
  });
});
