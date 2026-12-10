// Characterization tests for legacy Master/HaigoHanei.cs : HaneiKbn() distribution step.   RULE-003
//
// Oracle trace (C# read by hand):
//   total = sum(HaigoRyo ?? 0) over ALL bins of the class (bins without ratio included)
//   ratio bins in BinNo order b[0..n-1]; for i < n-1: ryo = Marume.Round(total * Hiritsu / 100, b.Keta)  (half away from zero)
//   last ratio bin: ryo = total - sum(already assigned)          (NOT rounded; may have more decimals than its Keta)
//   bins without a ratio -> null
import { describe, expect, it } from "vitest";
import { hanei } from "../main/index";
import { nyu, pairs } from "./support";

describe("Hanei distribution: rounding and remainder (RULE-003)", () => {
  it("RULE-003 card example: 100.3 split 50/50, bin1 keta 1, bin2 keta 0 -> 50.2 and 50.1", () => {
    // bin1 = round(100.3 * 50 / 100 = 50.15, 1) = 50.2 (tie, away from zero); bin2 = 100.3 - 50.2 = 50.1 (one more decimal than keta 0)
    const result = hanei([nyu(1, 4, 1, "50", "100.3"), nyu(2, 4, 0, "50", null)]);
    expect(pairs(result)).toEqual([[1, "50.2"], [2, "50.1"]]);
  });

  it("RULE-003 exact .5 rounds up: 101 x 50% keta 0 -> 51 and 50", () => {
    // 101 * 50 / 100 = 50.5 -> 51 ; last = 101 - 51 = 50
    const result = hanei([nyu(1, 5, 0, "50", "101"), nyu(2, 5, 0, "50", null)]);
    expect(pairs(result)).toEqual([[1, "51"], [2, "50"]]);
  });

  it("RULE-003 three ratio bins: first two rounded, last is the remainder (33.3/33.3/33.4 of 100, keta 0)", () => {
    // 100*33.3/100 = 33.3 -> 33 ; again 33 ; last = 100 - 66 = 34 (rounding 33.4 would give 33)
    const result = hanei([nyu(1, 4, 0, "33.3", "100"), nyu(2, 4, 0, "33.3", null), nyu(3, 4, 0, "33.4", null)]);
    expect(pairs(result)).toEqual([[1, "33"], [2, "33"], [3, "34"]]);
  });

  it("RULE-003 each non-last bin uses its OWN keta; the last bin is not rounded (keta 2/1/0 of 10)", () => {
    // 10*33.33/100 = 3.333 -> keta 2 -> 3.33 ; 3.333 -> keta 1 -> 3.3 ; last = 10 - 3.33 - 3.3 = 3.37 (2 decimals though keta 0)
    const result = hanei([nyu(1, 3, 2, "33.33", "10"), nyu(2, 3, 1, "33.33", null), nyu(3, 3, 0, "33.34", null)]);
    expect(pairs(result)).toEqual([[1, "3.33"], [2, "3.3"], [3, "3.37"]]);
  });

  it("RULE-003 keta 2 water-like bins: 172.45 split 50/50 -> 86.23 and 86.22", () => {
    // 172.45 * 50 / 100 = 86.225 -> half up (not half even, which would give 86.22) = 86.23 ; last = 172.45 - 86.23 = 86.22
    const result = hanei([nyu(1, 3, 2, "50", "172.45"), nyu(2, 3, 2, "50", null)]);
    expect(pairs(result)).toEqual([[1, "86.23"], [2, "86.22"]]);
  });

  it("RULE-003 single ratio bin (100) gets the whole total, unrounded", () => {
    // last bin = 12.345 - 0 = 12.345 although keta is 1
    const result = hanei([nyu(1, 5, 1, "100", "12.345")]);
    expect(pairs(result)).toEqual([[1, "12.345"]]);
  });

  it("RULE-003 values typed in several ratio bins are summed: 50.5 + 49.5, ratios 40/60 -> 40 and 60", () => {
    // total 100 ; 100*40/100 = 40 ; last = 100 - 40 = 60
    const result = hanei([nyu(1, 4, 0, "40", "50.5"), nyu(2, 4, 0, "60", "49.5")]);
    expect(pairs(result)).toEqual([[1, "40"], [2, "60"]]);
  });

  it("RULE-003 PINNED by sample: 843 split 40/35/25 keta 0 -> 337, 295, 211", () => {
    // 843*40/100 = 337.2 -> 337 ; 843*35/100 = 295.05 -> 295 ; last = 843 - 337 - 295 = 211
    const result = hanei([nyu(4, 4, 0, "40", "843"), nyu(5, 4, 0, "35", null), nyu(6, 4, 0, "25", null)]);
    expect(pairs(result)).toEqual([[4, "337"], [5, "295"], [6, "211"]]);
  });
});

describe("Hanei distribution: bins without a ratio (RULE-003)", () => {
  it("RULE-003 a no-ratio bin's typed value joins the total and is then blanked (200 + 100 = 300; 60/40 -> 180/120)", () => {
    // total = 200 (bin1, no ratio) + 100 (bin2) = 300 ; bin2 = 300*60/100 = 180 ; bin3 (last ratio bin) = 300 - 180 = 120 ; bin1 -> null
    const result = hanei([nyu(1, 4, 0, null, "200"), nyu(2, 4, 0, "60", "100"), nyu(3, 4, 0, "40", null)]);
    expect(pairs(result)).toEqual([[1, null], [2, "180"], [3, "120"]]);
  });

  it("RULE-003 the remainder goes to the last RATIO bin even if a no-ratio bin has a higher binNo", () => {
    // bins 1 (30), 2 (70), 3 (no ratio): 100*30/100 = 30 ; bin2 = 100 - 30 = 70 ; bin3 null
    const result = hanei([nyu(1, 4, 0, "30", "100"), nyu(2, 4, 0, "70", null), nyu(3, 4, 0, null, null)]);
    expect(pairs(result)).toEqual([[1, "30"], [2, "70"], [3, null]]);
  });

  it("RULE-003 ratio 100 + a no-ratio bin holding 20 of the total: ratio bin gets 80 + 20 = 100, other is null", () => {
    const result = hanei([nyu(1, 4, 0, "100", "80"), nyu(2, 4, 0, null, "20")]);
    expect(pairs(result)).toEqual([[1, "100"], [2, null]]);
  });
});

describe("Hanei distribution: zero and negative values the code clearly defines (RULE-003)", () => {
  it("RULE-003 typed 0 (not null) with ratios 50/50 -> 0 and 0, not null", () => {
    // total 0 ; 0*50/100 = 0 ; last = 0 - 0 = 0 ; haigoRyo 0 counts as 'not blank'
    const result = hanei([nyu(1, 4, 0, "50", "0"), nyu(2, 4, 0, "50", null)]);
    expect(pairs(result)).toEqual([[1, "0"], [2, "0"]]);
  });

  it("RULE-003 ratio 0 bin first: 0 for it, whole total to the last bin (0/100 of 10)", () => {
    // bin1 = round(10*0/100) = 0 ; bin2 (last) = 10 - 0 = 10
    const result = hanei([nyu(1, 4, 0, "0", "10"), nyu(2, 4, 0, "100", null)]);
    expect(pairs(result)).toEqual([[1, "0"], [2, "10"]]);
  });

  it("RULE-003 ratio 0 bin last: first takes everything, last = 10 - 10 = 0", () => {
    const result = hanei([nyu(1, 4, 0, "100", "10"), nyu(2, 4, 0, "0", null)]);
    expect(pairs(result)).toEqual([[1, "10"], [2, "0"]]);
  });

  it("RULE-003 negative total rounds away from zero: -101 x 50% -> -51 and -50", () => {
    // -101*50/100 = -50.5 -> AwayFromZero -> -51 ; last = -101 - (-51) = -50
    const result = hanei([nyu(1, 4, 0, "50", "-101"), nyu(2, 4, 0, "50", null)]);
    expect(pairs(result)).toEqual([[1, "-51"], [2, "-50"]]);
  });
});
