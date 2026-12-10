// keisan: column information (Retsu), KEIRYO_KETA of the total columns, plan / instructed values, per-column rounding.
//   RULE-155, RULE-035, RULE-154, RULE-010
// Legacy: TanniryoCalc.cs:449-474 (MakeRetsu, MakeKeiRetsu), :593-608 (HaigoTanni), TanniryoCalc.Junsan.cs:65-77.
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, hai, hdr, nyu, retsuTuple, rowsT, ts, vec } from "./support";

describe("RULE-155 full column table of a mixed mix", () => {
  // M_BIN: 8 C1 (class 1, KETA 0) | 9 F1 (2, KETA 1) | 7 W1 (3, KETA 1) | 4 S1 (4, KETA 2) | 6 S3 (4, KETA 1) | 2 G2 (5, KETA 0) | 11 AE1 (6, KETA 2)
  // packing: C1 -> 0 ; F1 -> 1 ; W1 -> 3 ; S1 -> 4 ; S3 -> 5 (second fine bin) ; G2 -> 8 ; AE1 -> 12
  // total columns: KEIRYO_KETA of the first USED bin of the class in column order: fine total = S1's 2, coarse total = G2's 0
  it("RULE-155 / RULE-035 all 15 column records", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [
          bin(8, 1, 0, { kigo: "C1" }),
          bin(9, 2, 1, { kigo: "F1" }),
          bin(7, 3, 1, { kigo: "W1" }),
          bin(4, 4, 2, { kigo: "S1" }),
          bin(6, 4, 1, { kigo: "S3" }),
          bin(2, 5, 0, { kigo: "G2" }),
          bin(11, 6, 2, { kigo: "AE1" }),
        ],
        haigo: [hai(8, "1"), hai(9, "1.0"), hai(7, "1.0"), hai(4, "1.00"), hai(6, "1.0"), hai(2, "1"), hai(11, "1.00")],
        dokaju: [],
      }),
    );
    expect(k.retsu.map(retsuTuple)).toEqual([
      [0, 8, 1, "セメント", false, true, 0, "C1"],
      [1, 9, 2, "混和材①", false, true, 1, "F1"],
      [2, null, 0, "混和材②", false, false, 0, ""],
      [3, 7, 3, "水", false, true, 1, "W1"],
      [4, 4, 4, "細骨材①", false, true, 2, "S1"],
      [5, 6, 4, "細骨材②", false, true, 1, "S3"],
      [6, null, 0, "細骨材③", false, false, 0, ""],
      [7, null, 4, "細骨材計", true, true, 2, ""],
      [8, 2, 5, "粗骨材①", false, true, 0, "G2"],
      [9, null, 0, "粗骨材②", false, false, 0, ""],
      [10, null, 0, "粗骨材③", false, false, 0, ""],
      [11, null, 5, "粗骨材計", true, true, 0, ""],
      [12, 11, 6, "混和剤①", false, true, 2, "AE1"],
      [13, null, 0, "混和剤②", false, false, 0, ""],
      [14, null, 0, "混和剤③", false, false, 0, ""],
    ]);
  });
});

describe("RULE-155 KEIRYO_KETA of the total columns", () => {
  const totals = (bins: ReturnType<typeof bin>[], haigoNos: number[]) => {
    const k = keisan(nyu({ header: hdr("1", "1"), bins, haigo: haigoNos.map((n) => hai(n, "1")), dokaju: [] }));
    return [retsuTuple(k.retsu[7]!), retsuTuple(k.retsu[11]!)];
  };

  it("RULE-155 fine total takes the KETA of the first used fine bin in column order: S1 (2) before S3 (1) -> 2", () => {
    expect(totals([bin(4, 4, 2), bin(6, 4, 1)], [4, 6])[0]).toEqual([7, null, 4, "細骨材計", true, true, 2, ""]);
  });

  it("RULE-155 only S3 in the mix: it sits in 細骨材① -> KETA 1", () => {
    expect(totals([bin(4, 4, 2), bin(6, 4, 1)], [6])[0]).toEqual([7, null, 4, "細骨材計", true, true, 1, ""]);
  });

  it("RULE-155 column order, not M_BIN list order: M_BIN lists S3 (1) before S1 (2) -> still 2", () => {
    expect(totals([bin(6, 4, 1), bin(4, 4, 2)], [4, 6])[0]).toEqual([7, null, 4, "細骨材計", true, true, 2, ""]);
  });

  it("RULE-155 the first bin's KETA, not the largest: S1 (0), S2 (3) -> 0", () => {
    expect(totals([bin(4, 4, 0), bin(5, 4, 3)], [4, 5])[0]).toEqual([7, null, 4, "細骨材計", true, true, 0, ""]);
  });

  it("RULE-155 an unused first bin is skipped: S1 off (KETA 2), S2 on (KETA 1) -> 1", () => {
    expect(totals([bin(4, 4, 2, { shiyo: false }), bin(5, 4, 1)], [4, 5])[0]).toEqual([7, null, 4, "細骨材計", true, true, 1, ""]);
  });

  it("RULE-155 no fine bin in use: total column unused, class 4 kept, KETA 0 (the default), name kept", () => {
    expect(totals([bin(8, 1, 0)], [8])[0]).toEqual([7, null, 4, "細骨材計", true, false, 0, ""]);
  });

  it("RULE-155 coarse total follows its own bins: G1 (3), G2 (1) -> 3 ; fine total from S1 (0) -> 0", () => {
    const [fine, coarse] = totals([bin(4, 4, 0), bin(1, 5, 3), bin(2, 5, 1)], [4, 1, 2]);
    expect(fine).toEqual([7, null, 4, "細骨材計", true, true, 0, ""]);
    expect(coarse).toEqual([11, null, 5, "粗骨材計", true, true, 3, ""]);
  });

  it("RULE-155 coarse total unused when only fine bins are in the mix", () => {
    expect(totals([bin(4, 4, 0)], [4])[1]).toEqual([11, null, 5, "粗骨材計", true, false, 0, ""]);
  });
});

describe("RULE-154 plan value and instructed value", () => {
  // Header: SeizoRyo 1, Warimashi 1.25. bins 8 C1 (KETA 0) | 7 W1 (KETA 1) | 4 S1 (KETA 0) | 5 S2 (KETA 0)
  // haigo rows: 8 plan 300 instructed 309.2 | 4 plan 800 no instruction | 7 plan BLANK instructed 170.0 | 5 both blank | 99 plan 5 instructed 6
  // dynamic load: only bin 7 has a value (measured 100) -> bin 7 reaches a column (水, column 3) through the dynamic load
  // columns: 4 -> 4 (細骨材①), 8 -> 0 ; bin 5 (blank plan) and bin 99 (not in M_BIN) get no column
  //   plan values       : C1 300 | S1 800                         (W1 blank: its plan value is blank)
  //   instructed values : C1 309.2 | W1 170.0 | S1 800            (no instruction -> plan value; instruction without plan value is kept)
  //   YosekiHosho       : 309.2 * 1.25 = 386.5 | 170.0 * 1.25 = 212.5 | 800 * 1.25 = 1000
  //   JunsanMarume      : Round(386.5, 0) = 387 (away from zero) | Round(212.5, 1) = 212.5 | 1000
  const scenario = () =>
    keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(8, 1, 0), bin(7, 3, 1), bin(4, 4, 0), bin(5, 4, 0)],
        haigo: [hai(8, "300", "309.2"), hai(4, "800", null), hai(7, null, "170.0"), hai(5, null, null), hai(99, "5", "6")],
        dokaju: [dok(1, 7, { neri: "1", keiryo: "100" })],
      }),
    );

  it("RULE-154 plan values only where the plan value exists and the bin has a column", () => {
    expect(ts(scenario().haigoKeikakuChi)).toEqual(vec({ 0: "300", 4: "800" }));
  });

  it("RULE-154 instructed value falls back to the plan value; an instruction without a plan value is still shown", () => {
    expect(ts(scenario().shukkaShijiChi)).toEqual(vec({ 0: "309.2", 3: "170", 4: "800" }));
  });

  it("RULE-010 volume guarantee uses the instructed value; rounding goes away from zero at the tie (386.5 -> 387)", () => {
    const k = scenario();
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "386.5", 3: "212.5", 4: "1000" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "387", 3: "212.5", 4: "1000" }));
  });

  it("RULE-154 two haigo rows for one bin: the later row overwrites (plan and instructed)", () => {
    const k = keisan(nyu({ header: hdr("1", "1"), bins: [bin(8, 1, 0)], haigo: [hai(8, "300", "301"), hai(8, "310", null)], dokaju: [] }));
    expect(ts(k.haigoKeikakuChi)).toEqual(vec({ 0: "310" }));
    expect(ts(k.shukkaShijiChi)).toEqual(vec({ 0: "310" }));
  });

  it("RULE-154 plan value 0 is a value (bin gets a column, plan 0, volume guarantee 0, rounded 0)", () => {
    const k = keisan(nyu({ header: hdr("1", "1.25"), bins: [bin(8, 1, 0)], haigo: [hai(8, "0")], dokaju: [] }));
    expect(ts(k.haigoKeikakuChi)).toEqual(vec({ 0: "0" }));
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "0" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "0" }));
  });
});

describe("RULE-010 rounding digits follow the column's KEIRYO_KETA", () => {
  // Warimashi 1.25, SeizoRyo 1, neri 1, no surface water.
  // C1 (KETA 0): 309.2 * 1.25 = 386.5 -> 387 ; W1 (KETA 1): 170.04 * 1.25 = 212.55 -> 212.6 ; AE1 (KETA 2): 2.612 * 1.25 = 3.265 -> 3.27
  // (a banker's rounding would give 386 / 212.6 / 3.26). Setting = Round(marume * 1, KETA) = marume.
  it("RULE-010 C1 KETA 0, W1 KETA 1, AE1 KETA 2: ties go away from zero", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(8, 1, 0), bin(7, 3, 1), bin(11, 6, 2)],
        haigo: [hai(8, "309.2"), hai(7, "170.04"), hai(11, "2.612")],
        dokaju: [dok(1, 8, { neri: "1" })],
      }),
    );
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "386.5", 3: "212.55", 12: "3.265" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "387", 3: "212.6", 12: "3.27" }));
    expect(rowsT(k.junsanSetteiChi)).toEqual([{ batchNo: 1, neriRyo: "1", atai: vec({ 0: "387", 3: "212.6", 12: "3.27" }) }]);
  });

  it("RULE-010 setting = Round(capacity change, KETA): neri 1.5 * 387 = 580.5 -> 581 ; setting unit amount = 581 / 1.5 / 1.25", () => {
    // marume 387, capacity change 387 * 1.5 = 580.5, setting Round(580.5, 0) = 581, unit amount = 581 / 1.5 / 1.25 = 309.8666...
    const k = keisan(nyu({ header: hdr("1", "1.25"), bins: [bin(8, 1, 0)], haigo: [hai(8, "309.2")], dokaju: [dok(1, 8, { neri: "1.5" })] }));
    expect(rowsT(k.yoryoHenko)).toEqual([{ batchNo: 1, neriRyo: "1.5", atai: vec({ 0: "580.5" }) }]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([{ batchNo: 1, neriRyo: "1.5", atai: vec({ 0: "581" }) }]);
    const unit = k.setteiTanni[0]!.atai[0]!;
    expect(unit.toDecimalPlaces(10).toFixed()).toBe("309.8666666667"); // 581 / 1.5 = 387.3333.. / 1.25 = 309.86666..
  });
});
