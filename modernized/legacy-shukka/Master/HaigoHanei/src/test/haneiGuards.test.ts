// Characterization tests for legacy Master/HaigoHanei.cs : Hanei() flow control and error text.
//   RULE-003 (Distribute unit quantity by blend ratio per material class). RULE-043 (registration-time caller check) is Phase 3, not here.
//
// Oracle: the C# read by hand (no .NET run). Trace of Hanei / HaneiKbn:
//   Hanei  : all HaigoRyo null -> every bin null, no error (even with ratios, even for []).
//            else classes in ascending ZairyoKbn, bins in a class by BinNo (LINQ OrderBy is stable);
//            first error aborts the whole call; result = input.Select(n => kekkaByBin[n.BinNo]) (lookup by BinNo).
//   HaneiKbn: (1) no ratio in class -> copy HaigoRyo as is. (2) ratios but all HaigoRyo null -> all null, sum NOT checked.
//             (3) sum(Hiritsu ?? 0) != 100 -> error text. (4) distribution (see haneiDistribution.test.ts).
//   Error text: GetMei(kbn) + "の比率の合計が 100 になっていません（合計 " + sum.ToString("0.#") + "）。比率を直してください。"
//   GetMei: 1 セメント 2 混和材 3 水 4 細骨材 5 粗骨材 6 混和剤, anything else "".
//
// Deviation: C# returns string? + out kekka (empty on error); the port returns { ok:false, error } with no kekka.
//
// NOT pinned (.NET decimal.ToString("0.#") unverifiable here): exact ties such as 99.95 / 100.05 (x.x5),
//   negative sums (-0.04 might print "-0" or "0"), and -0 in general. Sums used below are never ties.
import { describe, expect, it } from "vitest";
import { hanei } from "../main/index";
import { errorOf, freezeAll, nyu, pairs, snap, sumError } from "./support";

describe("Hanei: all bins blank (RULE-003)", () => {
  it("RULE-003 empty input -> ok with an empty result", () => {
    const result = hanei([]);
    expect(result).toEqual({ ok: true, kekka: [] });
  });

  it("RULE-003 every haigoRyo null -> every tanniRyo null even with ratios summing to 75", () => {
    // class 4 ratios 40+35 = 75 would be an error if checked; all HaigoRyo null -> returns before any check
    const result = hanei([nyu(4, 4, 0, "40", null), nyu(5, 4, 0, "35", null), nyu(8, 1, 0, null, null)]);
    expect(pairs(result)).toEqual([[4, null], [5, null], [8, null]]);
  });

  it("RULE-003 all blank with a copy-class value null stays null, result keeps input order", () => {
    const result = hanei([nyu(9, 2, 0, null, null), nyu(3, 1, 0, null, null)]);
    expect(pairs(result)).toEqual([[9, null], [3, null]]);
  });
});

describe("Hanei: class without any ratio copies HaigoRyo (RULE-003)", () => {
  it("RULE-003 copies typed values as is, null stays null, trailing zeros are not kept (Dec)", () => {
    // class 1: 302 -> 302 ; class 3: 172.0 -> 172 (value equal) ; class 3 bin 2 null stays null
    const result = hanei([nyu(8, 1, 0, null, "302"), nyu(7, 3, 1, null, "172.0"), nyu(6, 3, 1, null, null)]);
    expect(pairs(result)).toEqual([[8, "302"], [7, "172"], [6, null]]);
  });

  it("RULE-003 copy is NOT rounded to the bin's keta (3.456 with keta 1 stays 3.456)", () => {
    const result = hanei([nyu(11, 6, 1, null, "3.456")]);
    expect(pairs(result)).toEqual([[11, "3.456"]]);
  });

  it("RULE-003 a ratio-less class is not sum-checked even when another class is distributed", () => {
    const result = hanei([nyu(8, 1, 0, null, "330"), nyu(4, 4, 0, "100", "10")]);
    expect(pairs(result)).toEqual([[8, "330"], [4, "10"]]);
  });
});

describe("Hanei: ratios present but every haigoRyo of the class blank (RULE-003)", () => {
  it("RULE-003 class 4 ratios 50+40 = 90 and all blank -> all null, sum not checked", () => {
    const result = hanei([nyu(4, 4, 0, "50", null), nyu(5, 4, 0, "40", null), nyu(8, 1, 0, null, "300")]);
    expect(pairs(result)).toEqual([[4, null], [5, null], [8, "300"]]);
  });

  it("RULE-003 ratio 0 (not null) still counts as 'has a ratio': all blank -> null and no error", () => {
    const result = hanei([nyu(4, 4, 0, "0", null), nyu(8, 1, 0, null, "300")]);
    expect(pairs(result)).toEqual([[4, null], [8, "300"]]);
  });
});

describe("Hanei: ratio total must be 100 (RULE-003)", () => {
  // each case: ratios of the class's bins (null = no ratio), expected text of the sum ("0.#"). Every bin carries haigoRyo "10".
  const cases: readonly (readonly [readonly (string | null)[], string])[] = [
    [["50", "49"], "99"],
    [["50", "49.5"], "99.5"],
    [["50", "40"], "90"],
    [["50.02", "50.02"], "100"], // 100.04 -> "0.#" -> "100"
    [["49.77", "49.77"], "99.5"], // 99.54 -> 99.5
    [["49.78", "49.78"], "99.6"], // 99.56 -> 99.6
    [["60", "60"], "120"],
    [["0"], "0"], // ratio 0 counts as a ratio; sum 0
    [["60", null], "60"], // null ratio counts as 0 in the sum
  ];

  it.each(cases)("RULE-003 class 4 ratios %j -> error with sum %s", (ratios, text) => {
    const bins = ratios.map((r, i) => nyu(i + 1, 4, 0, r, "10"));
    const result = hanei(bins);
    expect(result).toEqual({ ok: false, error: sumError("細骨材", text) });
  });

  it.each([
    [1, "セメント"],
    [2, "混和材"],
    [3, "水"],
    [4, "細骨材"],
    [5, "粗骨材"],
    [6, "混和剤"],
    [0, ""], // GetMei out of range -> ""
    [7, ""],
  ])("RULE-003 class %i is named '%s' in the error", (kbn, mei) => {
    const result = hanei([nyu(1, kbn, 0, "50", "10"), nyu(2, kbn, 0, "49", "10")]);
    expect(errorOf(result)).toBe(`${mei}の比率の合計が 100 になっていません（合計 99）。比率を直してください。`);
  });

  it("RULE-003 the error result carries no kekka at all (earlier classes' results are discarded)", () => {
    // class 1 is fine (100/100) and processed first; class 2 fails -> whole call fails
    const result = hanei([nyu(1, 1, 0, "100", "50"), nyu(2, 2, 0, "100", "10"), nyu(3, 2, 0, "10", "10")]);
    expect(result).toEqual({ ok: false, error: sumError("混和材", "110") });
    expect("kekka" in result).toBe(false);
  });

  it("RULE-003 lowest failing class is reported first even if it comes last in the input", () => {
    // input order: class 5 (bad), class 3 (bad), class 2 (bad): ascending check -> 混和材
    const result = hanei([
      nyu(10, 5, 0, "50", "10"), nyu(11, 5, 0, "40", "10"),
      nyu(7, 3, 0, "50", "10"), nyu(8, 3, 0, "40", "10"),
      nyu(9, 2, 0, "50", "10"), nyu(12, 2, 0, "40", "10"),
    ]);
    expect(errorOf(result)).toBe(sumError("混和材", "90"));
  });

  it("RULE-003 a bad class that comes before a good one by class number still fails the call", () => {
    const result = hanei([nyu(1, 6, 0, "100", "1.5"), nyu(2, 1, 0, "50", "10"), nyu(3, 1, 0, "40", "10")]);
    expect(errorOf(result)).toBe(sumError("セメント", "90"));
  });

  it("RULE-003 sum 100 reached with a null-ratio bin (null = 0) passes", () => {
    const result = hanei([nyu(1, 4, 0, "100", "80"), nyu(2, 4, 0, null, "20")]);
    expect(pairs(result)).toEqual([[1, "100"], [2, null]]);
  });
});

describe("Hanei: ordering and duplicate bin numbers (RULE-003)", () => {
  it("RULE-003 results come back in input order; classes/bins are processed ascending (shuffled input)", () => {
    // class 4: bins 2 (ratio 60) and 3 (ratio 40), total 100 typed in bin 2 -> 60, 40 (last = 100 - 60)
    // class 5: bins 5 and 9 (ratio 50/50), total 101 typed in bin 5. Sorted by binNo: bin 5 first = round(50.5, 0) = 51, last bin 9 = 101 - 51 = 50
    //   (if input order were used instead, bin 9 would be first: 51 and bin 5: 50)
    const result = hanei([
      nyu(9, 5, 0, "50", null),
      nyu(2, 4, 0, "60", "100"),
      nyu(5, 5, 0, "50", "101"),
      nyu(3, 4, 0, "40", null),
    ]);
    expect(pairs(result)).toEqual([[9, "50"], [2, "60"], [5, "51"], [3, "40"]]);
  });

  it("RULE-003 duplicate binNo in one class: both rows processed, the last assignment wins, both rows return it", () => {
    // class 1, two rows with binNo 1, ratios 30/70, haigo 100/null, keta 0. Stable sort keeps input order.
    // row1 = round(100*30/100) = 30 ; row2 (last) = 100 - 30 = 70 ; dictionary[1] ends as 70 ; both rows -> 70
    const result = hanei([nyu(1, 1, 0, "30", "100"), nyu(1, 1, 0, "70", null)]);
    expect(pairs(result)).toEqual([[1, "70"], [1, "70"]]);
  });

  it("RULE-003 same binNo in two classes: the higher class (processed later) overwrites the lookup", () => {
    // class 1 copy 7 first, then class 2 copy 5 -> dictionary[1] = 5 -> both rows 5
    const result = hanei([nyu(1, 2, 0, null, "5"), nyu(1, 1, 0, null, "7")]);
    expect(pairs(result)).toEqual([[1, "5"], [1, "5"]]);
  });
});

describe("Hanei: inputs are not mutated (RULE-003)", () => {
  it("RULE-003 frozen inputs are accepted, stay unchanged, and the result array is new", () => {
    const input = freezeAll([nyu(2, 4, 0, "60", "100"), nyu(3, 4, 0, "40", null), nyu(8, 1, 0, null, "300")]);
    const before = snap(input);
    const first = hanei(input);
    const second = hanei(input);
    expect(snap(input)).toBe(before);
    expect(pairs(first)).toEqual([[2, "60"], [3, "40"], [8, "300"]]);
    expect(snap(first)).toBe(snap(second));
    if (first.ok && second.ok) {
      expect(first.kekka).not.toBe(second.kekka);
      expect(first.kekka).not.toBe(input);
    }
  });

  it("RULE-003 the all-blank shortcut also returns a new array and leaves the input alone", () => {
    const input = freezeAll([nyu(1, 1, 0, "50", null)]);
    const before = snap(input);
    const result = hanei(input);
    expect(snap(input)).toBe(before);
    expect(result.ok && result.kekka !== (input as unknown)).toBe(true);
  });
});
