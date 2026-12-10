// keisan round trip: plan value -> forward (setting value) -> pretend that was weighed -> reverse -> plan value again.
//   RULE-010 (forward), RULE-007 / RULE-008 (surface water both ways), RULE-009 (weighted reverse mix value)
//
// Scenario A (hand-calculated, same numbers as keisanSurfaceWater.test.ts): header SeizoRyo 2, YosekiWarimashi 1.25,
//   bins 8 C1 (kbn 1, keta 0), 7 W1 (kbn 3, keta 1), 4 S1 / 5 S2 (kbn 4, keta 0), 1 G1 (kbn 5, keta 0)
//   haigo 300 / 170.0 / 800 / 100 / 1000, neri 2, surface-water rates S1 2.5 %, S2 blank, G1 1.0 %.
//   forward setting values: C1 750, W1 350, S1 2050, S2 250, G1 2525  (see keisanSurfaceWater.test.ts)
//   reverse of the same values (measured = setting): y = v / 2 = 375 | 175 | 1025 | 125 | 1262.5
//     S1 1025/1.025 = 1000, S2 125/1 = 125, G1 1262.5/1.01 = 1250, returned surface water 25 + 0 + 12.5 = 37.5, W1 175 + 37.5 = 212.5
//     / 1.25 -> C1 300, W1 170, S1 800, S2 100, G1 1000   => equal to the plan values.
// Scenario B (hand-calculated): cement 300 and water 170.0 only, YosekiWarimashi 1.25, two batches with neri 2 and 4.
//   forward: C1 375 * 2 = 750, * 4 = 1500 ; W1 212.5 * 2 = 425, * 4 = 850
//   reverse: 750/2 = 375, 1500/4 = 375 -> /1.25 = 300 ; 425/2 = 212.5, 850/4 = 212.5 -> /1.25 = 170
//   weighted mean over the two batches: (300*2 + 300*4) / 6 = 300 ; (170*2 + 170*4) / 6 = 170
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, hai, hdr, nyu, row, rowsT, ts, vec } from "./support";
import type { DokOpt } from "./support";

function nyuA(per: (binNo: number, base: DokOpt) => DokOpt) {
  const rows: [number, DokOpt][] = [
    [8, { neri: "2" }],
    [7, { neri: "2" }],
    [4, { neri: "2", hyo: "2.5" }],
    [5, { neri: "2" }],
    [1, { neri: "2", hyo: "1.0" }],
  ];
  return nyu({
    header: hdr("2", "1.25"),
    bins: [bin(8, 1, 0), bin(7, 3, 1), bin(4, 4, 0), bin(5, 4, 0), bin(1, 5, 0)],
    haigo: [hai(8, "300"), hai(7, "170.0"), hai(4, "800"), hai(5, "100"), hai(1, "1000")],
    dokaju: rows.map(([binNo, base]) => dok(1, binNo, per(binNo, base))),
  });
}

describe("keisan round trip (RULE-007 / 008 / 009 / 010)", () => {
  it("scenario A: forward setting values, fed back as measured values, give the plan values again (surface water both ways)", () => {
    const forward = keisan(nyuA((_b, base) => base));
    expect(rowsT(forward.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750", 3: "350", 4: "2050", 5: "250", 8: "2525" })]);

    const settei = forward.junsanSetteiChi[0]!.atai;
    const back = keisan(nyuA((binNo, base) => ({ ...base, keiryo: settei[{ 8: 0, 7: 3, 4: 4, 5: 5, 1: 8 }[binNo]!]!.toFixed() })));
    expect(ts(back.gyakusanHaigoChi)).toEqual(vec({ 0: "300", 3: "170", 4: "800", 5: "100", 8: "1000" }));
    expect(ts(back.gyakusanHaigoChi)).toEqual(ts(forward.shukkaShijiChi));
  });

  it("scenario B: two batches with different neri give the plan values again (weighted mean of equal values)", () => {
    const bins = [bin(8, 1, 0), bin(7, 3, 1)];
    const haigo = [hai(8, "300"), hai(7, "170.0")];
    const planned = (extra: (batchNo: number, binNo: number) => DokOpt) =>
      nyu({
        header: hdr("2", "1.25"),
        bins,
        haigo,
        dokaju: [1, 2].flatMap((b) => [8, 7].map((n) => dok(b, n, { neri: b === 1 ? "2" : "4", ...extra(b, n) }))),
      });

    const forward = keisan(planned(() => ({})));
    expect(rowsT(forward.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750", 3: "425" }), row(2, "4", { 0: "1500", 3: "850" })]);

    const back = keisan(
      planned((b, n) => ({ keiryo: forward.junsanSetteiChi[b - 1]!.atai[n === 8 ? 0 : 3]!.toFixed() })),
    );
    expect(rowsT(back.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "375", 3: "212.5" }), row(2, "4", { 0: "375", 3: "212.5" })]);
    expect(ts(back.gyakusanHaigoChi)).toEqual(vec({ 0: "300", 3: "170" }));
  });
});
