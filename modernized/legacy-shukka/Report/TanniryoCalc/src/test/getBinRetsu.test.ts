// getBinRetsu / getBinRetsuMei: which bin goes to which of the 15 columns.   RULE-155, RULE-035
// Legacy: TanniryoCalc.cs:98-149.
// Algorithm read from the C#: eligible bins = used (Shiyo) AND class in 1..6, first row per bin no wins (the filter comes
// BEFORE the grouping); haigo bins = given nos that are eligible, distinct, ascending; tsuika bins = eligible, distinct,
// ascending, not already in haigo; haigo then tsuika are packed into the class columns in that order; a bin that finds
// the class full goes to afureBinNo (haigo overflow first, then tsuika overflow) instead of a column.
import { describe, expect, it } from "vitest";
import { getBinRetsu, getBinRetsuMei } from "../main/index";
import { bin, deepFreeze, sampleBins, snap, sortedEntries } from "./support";

const SAMPLE = sampleBins();

function cols(bins: Parameters<typeof getBinRetsu>[0], haigo: Iterable<number>, tsuika?: Iterable<number>): [number, number][] {
  return sortedEntries(getBinRetsu(bins, haigo, tsuika).retsu);
}

describe("getBinRetsu: packing order (RULE-155)", () => {
  it("RULE-155 empty input gives no columns and no overflow", () => {
    const r = getBinRetsu(SAMPLE, []);
    expect(r.retsu.size).toBe(0);
    expect(r.afureBinNo).toEqual([]);
  });

  it("RULE-155 sample mix A04163 (C1 W1 S1 S2 S3 G1 G2 AE1 AE2): one column per class slot", () => {
    expect(cols(SAMPLE, [8, 7, 4, 5, 6, 1, 2, 11, 12])).toEqual([
      [1, 8], // G1  -> 粗骨材①
      [2, 9], // G2  -> 粗骨材②
      [4, 4], // S1  -> 細骨材①
      [5, 5], // S2  -> 細骨材②
      [6, 6], // S3  -> 細骨材③
      [7, 3], // W1  -> 水
      [8, 0], // C1  -> セメント
      [11, 12], // AE1 -> 混和剤①
      [12, 13], // AE2 -> 混和剤②
    ]);
  });

  it("RULE-155 bins are packed upwards in ascending bin number: S1 and S3 -> 細骨材①②", () => {
    expect(cols(SAMPLE, [4, 6])).toEqual([
      [4, 4],
      [6, 5],
    ]);
  });

  it("RULE-155 input order of haigoBinNos does not matter, bin number does", () => {
    expect(cols(SAMPLE, [6, 4, 5])).toEqual([
      [4, 4],
      [5, 5],
      [6, 6],
    ]);
    expect(cols(SAMPLE, [5, 6])).toEqual([
      [5, 4],
      [6, 5],
    ]);
  });

  it("RULE-155 every class has its own column range: 混和材 -> 1,2 ; 粗骨材 -> 8,9,10 ; 混和剤 -> 12,13,14", () => {
    expect(cols(SAMPLE, [9, 10, 1, 2, 3, 11, 12, 13])).toEqual([
      [1, 8],
      [2, 9],
      [3, 10],
      [9, 1],
      [10, 2],
      [11, 12],
      [12, 13],
      [13, 14],
    ]);
  });

  it("RULE-155 duplicates in haigoBinNos count once", () => {
    const r = getBinRetsu(SAMPLE, [4, 4, 5, 4]);
    expect(sortedEntries(r.retsu)).toEqual([
      [4, 4],
      [5, 5],
    ]);
    expect(r.afureBinNo).toEqual([]);
  });

  it("RULE-155 accepts any iterable (Set, generator), not only arrays", () => {
    expect(cols(SAMPLE, new Set([6, 4]))).toEqual([
      [4, 4],
      [6, 5],
    ]);
    function* gen(): Generator<number> {
      yield 5;
      yield 4;
    }
    expect(cols(SAMPLE, gen(), new Set([6]))).toEqual([
      [4, 4],
      [5, 5],
      [6, 6],
    ]);
  });
});

describe("getBinRetsu: bins that never get a column (RULE-155)", () => {
  it("RULE-155 a bin switched off (Shiyo=false) is skipped and does not take a column", () => {
    const bins = [bin(4, 4, 0, { shiyo: false }), bin(5, 4), bin(6, 4)];
    const r = getBinRetsu(bins, [4, 5, 6]);
    expect(sortedEntries(r.retsu)).toEqual([
      [5, 4],
      [6, 5],
    ]);
    expect(r.afureBinNo).toEqual([]);
  });

  it("RULE-155 a bin that is not in M_BIN is skipped", () => {
    expect(cols(SAMPLE, [4, 99, 5])).toEqual([
      [4, 4],
      [5, 5],
    ]);
  });

  it.each([0, 7, -1, 99])("RULE-155 a bin of invalid class %i is skipped (and is not counted as overflow)", (kbn) => {
    const bins = [bin(4, 4), bin(20, kbn)];
    const r = getBinRetsu(bins, [4, 20]);
    expect(sortedEntries(r.retsu)).toEqual([[4, 4]]);
    expect(r.afureBinNo).toEqual([]);
  });
});

describe("getBinRetsu: overflow (RULE-155)", () => {
  it("RULE-155 the 4th fine-aggregate bin does not fit in 3 columns: goes to afureBinNo, no error", () => {
    const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4)];
    const r = getBinRetsu(bins, [14, 6, 5, 4]);
    expect(sortedEntries(r.retsu)).toEqual([
      [4, 4],
      [5, 5],
      [6, 6],
    ]);
    expect(r.afureBinNo).toEqual([14]);
  });

  it("RULE-155 capacity per class: cement 1, water 1, 混和材 2 (the extra bin of each overflows, in bin order)", () => {
    const bins = [bin(8, 1), bin(15, 1), bin(7, 3), bin(16, 3), bin(9, 2), bin(10, 2), bin(17, 2)];
    const r = getBinRetsu(bins, [17, 16, 15, 10, 9, 8, 7]);
    expect(sortedEntries(r.retsu)).toEqual([
      [7, 3],
      [8, 0],
      [9, 1],
      [10, 2],
    ]);
    // overflow list follows the ascending bin order of the packing loop: 15 (cement), 16 (water), 17 (混和材)
    expect(r.afureBinNo).toEqual([15, 16, 17]);
  });

  it("RULE-155 overflow of haigo bins is listed before overflow of tsuika bins", () => {
    const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4), bin(1, 5), bin(2, 5), bin(3, 5), bin(16, 5)];
    // haigo: 4,5,6,14 (14 overflows). tsuika: 1,2,3,16 (16 overflows). The next test proves the order with swapped numbers.
    const r = getBinRetsu(bins, [4, 5, 6, 14], [16, 3, 2, 1]);
    expect(r.afureBinNo).toEqual([14, 16]);
    expect(sortedEntries(r.retsu)).toEqual([
      [1, 8],
      [2, 9],
      [3, 10],
      [4, 4],
      [5, 5],
      [6, 6],
    ]);
  });

  it("RULE-155 haigo overflow comes first even when the tsuika overflow bin has the smaller number", () => {
    const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(30, 4), bin(1, 5), bin(2, 5), bin(3, 5), bin(10, 5)];
    const r = getBinRetsu(bins, [4, 5, 6, 30], [1, 2, 3, 10]);
    expect(r.afureBinNo).toEqual([30, 10]);
  });

  it("RULE-155 a haigo bin takes a column before a lower-numbered tsuika bin; the tsuika bin overflows", () => {
    const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4)];
    const r = getBinRetsu(bins, [5, 6, 14], [4]);
    // haigo sorted 5,6,14 -> 細骨材①②③ ; tsuika 4 finds the class full
    expect(sortedEntries(r.retsu)).toEqual([
      [5, 4],
      [6, 5],
      [14, 6],
    ]);
    expect(r.afureBinNo).toEqual([4]);
  });
});

describe("getBinRetsu: tsuika bins (values only in the dynamic load) (RULE-155)", () => {
  it("RULE-155 tsuika bins are put after the haigo bins, ascending: haigo [6], tsuika [5,4] -> 6=①, 4=②, 5=③", () => {
    expect(cols(SAMPLE, [6], [5, 4])).toEqual([
      [4, 5],
      [5, 6],
      [6, 4],
    ]);
  });

  it("RULE-155 a tsuika bin that is also a haigo bin is ignored (no second column, no overflow)", () => {
    const r = getBinRetsu(SAMPLE, [4], [4, 5]);
    expect(sortedEntries(r.retsu)).toEqual([
      [4, 4],
      [5, 5],
    ]);
    expect(r.afureBinNo).toEqual([]);
  });

  it("RULE-155 tsuika duplicates count once; unused / unknown / invalid-class tsuika bins are skipped", () => {
    const bins = [bin(4, 4), bin(5, 4, 0, { shiyo: false }), bin(6, 4), bin(20, 0)];
    const r = getBinRetsu(bins, [], [6, 6, 5, 99, 20, 4]);
    expect(sortedEntries(r.retsu)).toEqual([
      [4, 4],
      [6, 5],
    ]);
    expect(r.afureBinNo).toEqual([]);
  });

  it("RULE-155 omitting tsuikaBinNos equals passing an empty list", () => {
    expect(cols(SAMPLE, [4, 5])).toEqual(cols(SAMPLE, [4, 5], []));
  });
});

describe("getBinRetsu: duplicate rows of one bin number in M_BIN (RULE-155)", () => {
  it("RULE-155 when the same bin no appears twice, the first row wins", () => {
    const bins = [bin(5, 4), bin(5, 5)];
    expect(cols(bins, [5])).toEqual([[5, 4]]);
  });

  it("RULE-155 the first row that is eligible wins: an unused first row is skipped before grouping", () => {
    const bins = [bin(5, 4, 0, { shiyo: false }), bin(5, 5)];
    expect(cols(bins, [5])).toEqual([[5, 8]]);
  });

  it("RULE-155 an invalid-class first row is skipped before grouping", () => {
    const bins = [bin(5, 0), bin(5, 6)];
    expect(cols(bins, [5])).toEqual([[5, 12]]);
  });
});

describe("getBinRetsu: purity (RULE-155)", () => {
  it("RULE-155 does not modify its inputs (frozen arrays)", () => {
    const bins = deepFreeze(sampleBins());
    const haigo = Object.freeze([6, 4, 4]);
    const tsuika = Object.freeze([5]);
    const before = snap({ bins, haigo, tsuika });
    expect(() => getBinRetsu(bins, haigo, tsuika)).not.toThrow();
    expect(snap({ bins, haigo, tsuika })).toBe(before);
  });
});

describe("getBinRetsuMei (RULE-035)", () => {
  function mei(bins: Parameters<typeof getBinRetsuMei>[0], haigo: Iterable<number>): [number, string][] {
    return sortedEntries(getBinRetsuMei(bins, haigo));
  }

  it("RULE-035 sample mix A04163: bin -> column name", () => {
    expect(mei(SAMPLE, [8, 7, 4, 5, 6, 1, 2, 11, 12])).toEqual([
      [1, "粗骨材①"],
      [2, "粗骨材②"],
      [4, "細骨材①"],
      [5, "細骨材②"],
      [6, "細骨材③"],
      [7, "水"],
      [8, "セメント"],
      [11, "混和剤①"],
      [12, "混和剤②"],
    ]);
  });

  it("RULE-035 sample mix A05301 (S1,S3 / G1 / C1 W1 AE1 AE2): S3 is 細骨材②", () => {
    expect(mei(SAMPLE, [8, 7, 4, 6, 1, 11, 12])).toEqual([
      [1, "粗骨材①"],
      [4, "細骨材①"],
      [6, "細骨材②"],
      [7, "水"],
      [8, "セメント"],
      [11, "混和剤①"],
      [12, "混和剤②"],
    ]);
  });

  it("RULE-035 bins without a column (overflow, unused, unknown) have no name", () => {
    const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4), bin(9, 2, 0, { shiyo: false })];
    expect(mei(bins, [4, 5, 6, 14, 9, 99])).toEqual([
      [4, "細骨材①"],
      [5, "細骨材②"],
      [6, "細骨材③"],
    ]);
  });

  it("RULE-035 packing is the same as getBinRetsu (blank bin 2, bin 5 becomes ①)", () => {
    const bins = [bin(2, 5), bin(5, 5)];
    expect(mei(bins, [5])).toEqual([[5, "粗骨材①"]]);
  });
});
