// keisan: warnings (Keikoku) and bins that get no column.   RULE-095, RULE-155
// Legacy: TanniryoCalc.cs:398-443 (HasAtai, MakeKeikoku, AtaiBinNo, MishiyoKeikoku, AfureKeikoku), :329-336.
//
// Message texts are copied from the C# string literals. Mind the full-width parentheses （ ） and the space:
//   overflow : "ビン {n}（{区分名}）は{区分名}の列（{最大列数}列）に入りきらないため、帳票に出していません。"
//   unused   : "ビン {n}（{区分名}）は計量ビンマスタで未使用のため、帳票に出していません。"   (no （区分名） when the class name is empty)
//   missing  : "ビン {n} は計量ビンマスタにないため、帳票に出していません。"                 (a space before は)
// Order: overflow bins (haigo ones first, then tsuika ones) -> unused bins ascending -> bins missing from M_BIN ascending.
// "Has a value" = the dynamic-load row has a setting value OR a measured value; a surface-water rate alone does not count.
// Quirks pinned as read (comments in the C# speak of "動荷重に値があるのに", the code does not always require it):
//   * an overflow bin of the HAIGO list is reported even without any T_DOKAJU row
//   * a used bin with an invalid class that has values is dropped silently (no column, no warning)
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, hai, hdr, nyu, retsuTuple, row, rowsT, ts, vec } from "./support";

const W_AFURE_S14 = "ビン 14（細骨材）は細骨材の列（3列）に入りきらないため、帳票に出していません。";
const W_AFURE_G16 = "ビン 16（粗骨材）は粗骨材の列（3列）に入りきらないため、帳票に出していません。";

describe("RULE-095 overflow warning", () => {
  it.each([
    [1, "セメント", "ビン 2（セメント）はセメントの列（1列）に入りきらないため、帳票に出していません。"],
    [2, "混和材", "ビン 3（混和材）は混和材の列（2列）に入りきらないため、帳票に出していません。"],
    [3, "水", "ビン 2（水）は水の列（1列）に入りきらないため、帳票に出していません。"],
    [4, "細骨材", "ビン 4（細骨材）は細骨材の列（3列）に入りきらないため、帳票に出していません。"],
    [5, "粗骨材", "ビン 4（粗骨材）は粗骨材の列（3列）に入りきらないため、帳票に出していません。"],
    [6, "混和剤", "ビン 4（混和剤）は混和剤の列（3列）に入りきらないため、帳票に出していません。"],
  ] as const)("RULE-095 class %i (%s): the bin that does not fit is reported with the exact text", (kbn, _mei, text) => {
    // capacity: 1,2,1,3,3,3 -> bins 1..capacity+1 of that class, all in the haigo, the last one overflows
    const capacity = [0, 1, 2, 1, 3, 3, 3][kbn]!;
    const nos = Array.from({ length: capacity + 1 }, (_, i) => i + 1);
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: nos.map((n) => bin(n, kbn, 0)),
        haigo: nos.map((n) => hai(n, "10")),
        dokaju: [],
      }),
    );
    expect(k.keikoku).toEqual([text]);
  });

  it("RULE-095 an overflow bin of the haigo list is reported even when no dynamic-load row exists (code behaviour)", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4)],
        haigo: [hai(4, "1"), hai(5, "1"), hai(6, "1"), hai(14, "1")],
        dokaju: [],
      }),
    );
    expect(k.keikoku).toEqual([W_AFURE_S14]);
  });

  it("RULE-095 the overflowing bin gets no column and its values are in no result: totals and rows only hold the bins in columns", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4)],
        haigo: [hai(4, "1"), hai(5, "1"), hai(6, "1"), hai(14, "1")],
        dokaju: [4, 5, 6, 14].map((n) => dok(1, n, { neri: "1", settei: "10", keiryo: "20" })),
      }),
    );
    expect(k.retsu.filter((r) => r.binNo !== null).map((r) => r.binNo)).toEqual([4, 5, 6]);
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "1", { 4: "20", 5: "20", 6: "20" })]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 4: "20", 5: "20", 6: "20" }));
    expect(ts(k.tanniB)).toEqual(vec({ 4: "20", 5: "20", 6: "20", 7: "60" }));
    expect(k.keikoku).toEqual([W_AFURE_S14]);
  });
});

describe("RULE-095 unused bin warning", () => {
  it.each([
    ["keiryo only", { keiryo: "5" }, true],
    ["settei only", { settei: "5" }, true],
    ["both", { settei: "5", keiryo: "6" }, true],
    ["surface-water rate only", { hyo: "2.0" }, false],
    ["neri only", {}, false],
  ] as const)("RULE-095 unused bin 9 (混和材), row with %s -> warning: %s", (_label, o, warns) => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(9, 2, 0, { shiyo: false })],
        haigo: [hai(8, "10")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "1" }), dok(1, 9, { neri: "1", ...o })],
      }),
    );
    expect(k.keikoku).toEqual(warns ? ["ビン 9（混和材）は計量ビンマスタで未使用のため、帳票に出していません。"] : []);
  });

  it("RULE-095 values of an unused bin appear in no result (no column, [A]/[B] and batch rows ignore it)", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(5, 4, 0, { shiyo: false })],
        haigo: [hai(8, "10")],
        dokaju: [dok(1, 8, { neri: "1", settei: "10", keiryo: "11" }), dok(1, 5, { neri: "1", settei: "7", keiryo: "8", hyo: "1.5" })],
      }),
    );
    expect(k.retsu.filter((r) => r.binNo !== null).map((r) => r.binNo)).toEqual([8]);
    expect(rowsT(k.setteiChi)).toEqual([row(1, "1", { 0: "10" })]);
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "1", { 0: "11" })]);
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "1")]);
    expect(ts(k.tanniA)).toEqual(vec({ 0: "10" }));
    expect(k.keikoku).toEqual(["ビン 5（細骨材）は計量ビンマスタで未使用のため、帳票に出していません。"]);
  });

  it.each([0, 7, -1, 99])("RULE-095 unused bin whose class %i is invalid: the text has no （区分名） part", (kbn) => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(20, kbn, 0, { shiyo: false })],
        haigo: [hai(8, "10")],
        dokaju: [dok(1, 8, { neri: "1" }), dok(1, 20, { neri: "1", keiryo: "5" })],
      }),
    );
    expect(k.keikoku).toEqual(["ビン 20は計量ビンマスタで未使用のため、帳票に出していません。"]);
  });

  it("RULE-095 one warning per bin even when the bin has rows in several batches", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(9, 2, 0, { shiyo: false })],
        haigo: [hai(8, "10")],
        dokaju: [dok(1, 9, { neri: "1", keiryo: "5" }), dok(2, 9, { neri: "1", keiryo: "6" }), dok(3, 9, { neri: "1", settei: "7" })],
      }),
    );
    expect(k.keikoku).toEqual(["ビン 9（混和材）は計量ビンマスタで未使用のため、帳票に出していません。"]);
  });
});

describe("RULE-095 bin missing from M_BIN warning", () => {
  it("RULE-095 exact text with the space before は", () => {
    const k = keisan(nyu({ header: hdr("1", "1"), bins: [bin(8, 1)], haigo: [hai(8, "10")], dokaju: [dok(1, 99, { neri: "1", keiryo: "5" })] }));
    expect(k.keikoku).toEqual(["ビン 99 は計量ビンマスタにないため、帳票に出していません。"]);
  });

  it("RULE-095 a row with no setting and no measured value (rate only) does not warn", () => {
    const k = keisan(nyu({ header: hdr("1", "1"), bins: [bin(8, 1)], haigo: [hai(8, "10")], dokaju: [dok(1, 99, { neri: "1", hyo: "3.0" })] }));
    expect(k.keikoku).toEqual([]);
  });
});

describe("RULE-095 silent drops", () => {
  it.each([0, 7, -1])("RULE-095 a USED bin of invalid class %i with values: no column and no warning at all", (kbn) => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(20, kbn, 0)],
        haigo: [hai(8, "10"), hai(20, "5")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "1" }), dok(1, 20, { neri: "1", settei: "5", keiryo: "5" })],
      }),
    );
    expect(k.retsu.filter((r) => r.binNo !== null).map((r) => r.binNo)).toEqual([8]);
    expect(k.keikoku).toEqual([]);
  });

  it("RULE-155 / 8: a row with only a surface-water rate does not create a column for a bin that is not in the haigo", () => {
    const only = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1), bin(5, 4)],
        haigo: [hai(8, "10")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "1" }), dok(1, 5, { neri: "1", hyo: "3.0" })],
      }),
    );
    expect(only.retsu[4]!.binNo).toBeNull(); // 細骨材① stays empty
    expect(only.retsu[4]!.shiyo).toBe(false);
    expect(rowsT(only.hyomensuiRitsu)).toEqual([row(1, "1")]);
    expect(only.keikoku).toEqual([]);
  });

  it("RULE-155 / 8: the same bin WITH a measured value (or a setting value) does get a column behind the haigo bins", () => {
    for (const o of [{ keiryo: "9" }, { settei: "9" }] as const) {
      const k = keisan(
        nyu({
          header: hdr("1", "1"),
          bins: [bin(8, 1), bin(5, 4)],
          haigo: [hai(8, "10")],
          dokaju: [dok(1, 8, { neri: "1", keiryo: "1" }), dok(1, 5, { neri: "1", hyo: "3.0", ...o })],
        }),
      );
      expect(k.retsu[4]!.binNo).toBe(5);
      expect(k.retsu[4]!.shiyo).toBe(true);
      expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "1", { 4: "3" })]);
    }
  });

  it("RULE-155 / 8: a haigo bin whose plan value is blank is not a haigo bin: it gets a column only through a dynamic-load value", () => {
    const blank = keisan(nyu({ header: hdr("1", "1"), bins: [bin(8, 1), bin(4, 4)], haigo: [hai(8, "10"), hai(4, null)], dokaju: [] }));
    expect(blank.retsu[4]!.binNo).toBeNull();
    const via = keisan(
      nyu({ header: hdr("1", "1"), bins: [bin(8, 1), bin(4, 4)], haigo: [hai(8, "10"), hai(4, null)], dokaju: [dok(1, 4, { neri: "1", keiryo: "2" })] }),
    );
    expect(via.retsu[4]!.binNo).toBe(4);
  });
});

describe("RULE-095 order and mixture of warnings", () => {
  // bins: fine 4,5,6 (used) + 14 (used, overflows through the haigo) ; coarse 1,2,3 (used) + 16 (used, overflows through the dynamic load)
  //       9 (混和材, unused), 12 (混和剤, unused) ; bins 98 and 99 are not in M_BIN.
  // haigo: 4,5,6,14. dynamic-load rows (descending bin order on purpose, two batches):
  const bins = [bin(4, 4), bin(5, 4), bin(6, 4), bin(14, 4), bin(1, 5), bin(2, 5), bin(3, 5), bin(16, 5), bin(9, 2, 0, { shiyo: false }), bin(12, 6, 2, { shiyo: false })];
  const haigo = [hai(4, "1"), hai(5, "1"), hai(6, "1"), hai(14, "1")];
  const order = [99, 98, 16, 14, 12, 9, 6, 5, 4, 3, 2, 1];

  it("RULE-095 overflow (haigo bin 14, then tsuika bin 16) -> unused (9, 12 ascending) -> missing (98, 99 ascending)", () => {
    const dokaju = [
      ...order.map((n) => dok(1, n, { neri: "1", keiryo: "5" })),
      ...order.map((n) => dok(2, n, { neri: "1", settei: "5" })),
    ];
    const k = keisan(nyu({ header: hdr("1", "1"), bins, haigo, dokaju }));
    expect(k.keikoku).toEqual([
      W_AFURE_S14,
      W_AFURE_G16,
      "ビン 9（混和材）は計量ビンマスタで未使用のため、帳票に出していません。",
      "ビン 12（混和剤）は計量ビンマスタで未使用のため、帳票に出していません。",
      "ビン 98 は計量ビンマスタにないため、帳票に出していません。",
      "ビン 99 は計量ビンマスタにないため、帳票に出していません。",
    ]);
    // the coarse tsuika bins 1,2,3 took 粗骨材①②③ in bin order, 16 overflowed
    expect(k.retsu.filter((r) => r.binNo !== null).map((r) => [r.index, r.binNo])).toEqual([
      [4, 4],
      [5, 5],
      [6, 6],
      [8, 1],
      [9, 2],
      [10, 3],
    ]);
  });

  it("RULE-095 haigo overflow comes before tsuika overflow even if the tsuika bin has the lower number", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4), bin(5, 4), bin(6, 4), bin(30, 4), bin(1, 5), bin(2, 5), bin(3, 5), bin(10, 5)],
        haigo: [hai(4, "1"), hai(5, "1"), hai(6, "1"), hai(30, "1")],
        dokaju: [1, 2, 3, 10].map((n) => dok(1, n, { neri: "1", keiryo: "5" })),
      }),
    );
    expect(k.keikoku).toEqual([
      "ビン 30（細骨材）は細骨材の列（3列）に入りきらないため、帳票に出していません。",
      "ビン 10（粗骨材）は粗骨材の列（3列）に入りきらないため、帳票に出していません。",
    ]);
  });

  it("RULE-095 no warnings at all for a clean slip", () => {
    const k = keisan(nyu({ header: hdr("1", "1"), bins: [bin(8, 1)], haigo: [hai(8, "10")], dokaju: [dok(1, 8, { neri: "1", keiryo: "5" })] }));
    expect(k.keikoku).toEqual([]);
  });
});

describe("RULE-155 duplicate M_BIN rows: first row for the column information, first ELIGIBLE row for the column (legacy quirk, pinned as is)", () => {
  // bin 5 appears twice: first row = class 4, unused, KETA 0, symbol X ; second row = class 5, used, KETA 1, symbol G.
  //  GetBinRetsu filters first (used and valid class) -> uses the 2nd row -> column 8 (粗骨材①).
  //  MakeRetsu groups ALL rows and takes the FIRST -> the column info says class 4, not in use, KETA 0, symbol X.
  //  => column 8 is "not in use": no [A]/[B], no plan columns. The warning code looks at all rows too: bin 5 is "unused" -> warning
  //     with class name of the first row (細骨材).
  it("RULE-155 column 8 carries the first row's class / use / KETA / symbol", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(5, 4, 0, { shiyo: false, kigo: "X" }), bin(5, 5, 1, { kigo: "G" })],
        haigo: [hai(5, "100")],
        dokaju: [dok(1, 5, { neri: "1", keiryo: "50", hyo: "1.5" })],
      }),
    );
    expect(retsuTuple(k.retsu[8]!)).toEqual([8, 5, 4, "粗骨材①", false, false, 0, "X"]);
    expect(retsuTuple(k.retsu[7]!)).toEqual([7, null, 4, "細骨材計", true, false, 0, ""]);
    expect(retsuTuple(k.retsu[11]!)).toEqual([11, null, 5, "粗骨材計", true, false, 0, ""]);
    expect(ts(k.haigoKeikakuChi)).toEqual(vec());
    expect(ts(k.shukkaShijiChi)).toEqual(vec());
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "1", { 8: "50" })]);
    expect(rowsT(k.hyomensuiRitsu)).toEqual([row(1, "1", { 8: "1.5" })]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 8: "50" }));
    expect(ts(k.tanniB)).toEqual(vec());
    expect(k.keikoku).toEqual(["ビン 5（細骨材）は計量ビンマスタで未使用のため、帳票に出していません。"]);
  });
});
