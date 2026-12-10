// keisan: several batches, weighted average of the reverse mix value, batch rows.   RULE-009, RULE-029, RULE-008, RULE-010
// Legacy: TanniryoCalc.cs:337 (batch numbers), :391-396 (BatchJikoku), :476-505 (MakeBatchGyo, Goukei),
//         TanniryoCalc.Junsan.cs:46-50 (Neri), :216-232 (GyakusanHaigo).
//
// Hand case 3: cement only (bin 8, KETA 0), haigo 300, SeizoRyo 2, YosekiWarimashi 1.25 -> Warukazu 2.5.
//   batch  neri   settei  measured
//     1     2      760     760
//     2     1      380     392
//     3    null    null    500       neri missing   -> unusable
//     4     0      null    600       neri 0         -> unusable (needs > 0)
//     5    -1      null    700       neri negative  -> unusable
//   forward: Marume 375 ; batch 1: y 750, setting 750, unit 750/2/1.25 = 300 ; batch 2: y 375, setting 375, unit 375/1/1.25 = 300
//            batches 3-5: blank (no usable neri)
//   [A] = Round((760 + 380) / 2.5, 1) = Round(456, 1) = 456   (all batches that have a value are summed, usable neri or not)
//   [B] = Round((760 + 392 + 500 + 600 + 700) / 2.5, 1) = Round(2952 / 2.5, 1) = 1180.8
//   Sa = Round((1180.8 - 456) / 456 * 100, 0) = Round(158.947..., 0) = 159 ; criterion 1 -> fail
//   reverse: batch 1: y 380, Marume 380, /1.25 = 304, Marume2 304 ; batch 2: y 392, Marume 392, /1.25 = 313.6, Marume2 Round(313.6, 0) = 314
//            batches 3-5 blank
//   reverse mix value = Round((304 * 2 + 314 * 1) / (2 + 1), 0) = Round(922 / 3, 0) = Round(307.33.., 0) = 307
//     (a plain average of 304 and 314 would give 309; including batches without usable neri would change it as well)
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, gohiVec, hai, hdr, nyu, row, rowsT, ts, vec } from "./support";

function weighted() {
  return nyu({
    header: hdr("2", "1.25"),
    bins: [bin(8, 1, 0, { kigo: "C1" })],
    haigo: [hai(8, "300")],
    dokaju: [
      dok(1, 8, { neri: "2", settei: "760", keiryo: "760" }),
      dok(2, 8, { neri: "1", settei: "380", keiryo: "392" }),
      dok(3, 8, { neri: null, keiryo: "500" }),
      dok(4, 8, { neri: "0", keiryo: "600" }),
      dok(5, 8, { neri: "-1", keiryo: "700" }),
    ],
  });
}

describe("keisan weighted average (RULE-009)", () => {
  const k = keisan(weighted());

  it("RULE-009 reverse mix value is the neri-weighted average of the second-rounded values: 307 (not 309)", () => {
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "307" }));
  });

  it("RULE-009 per-batch second-rounded values: batch 1 = 304, batch 2 = 314, batches without usable neri are blank", () => {
    expect(rowsT(k.gyakuMarume2)).toEqual([
      row(1, "2", { 0: "304" }),
      row(2, "1", { 0: "314" }),
      row(3, null),
      row(4, "0"),
      row(5, "-1"),
    ]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([
      row(1, "2", { 0: "304" }),
      row(2, "1", { 0: "313.6" }),
      row(3, null),
      row(4, "0"),
      row(5, "-1"),
    ]);
  });

  it("RULE-008 reverse capacity change and first rounding: neri null / 0 / negative give blank rows", () => {
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "380" }), row(2, "1", { 0: "392" }), row(3, null), row(4, "0"), row(5, "-1")]);
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "380" }), row(2, "1", { 0: "392" }), row(3, null), row(4, "0"), row(5, "-1")]);
  });

  it("RULE-010 forward rows exist for every batch, but only batches with neri > 0 have values", () => {
    expect(rowsT(k.yoryoHenko)).toEqual([row(1, "2", { 0: "750" }), row(2, "1", { 0: "375" }), row(3, null), row(4, "0"), row(5, "-1")]);
    expect(rowsT(k.junsanSetteiChi)).toEqual([row(1, "2", { 0: "750" }), row(2, "1", { 0: "375" }), row(3, null), row(4, "0"), row(5, "-1")]);
    expect(rowsT(k.setteiTanni)).toEqual([row(1, "2", { 0: "300" }), row(2, "1", { 0: "300" }), row(3, null), row(4, "0"), row(5, "-1")]);
  });

  it("RULE-029 actual settings / measured values are listed per batch (null stays null), totals sum every batch", () => {
    expect(rowsT(k.setteiChi)).toEqual([row(1, "2", { 0: "760" }), row(2, "1", { 0: "380" }), row(3, null), row(4, "0"), row(5, "-1")]);
    expect(rowsT(k.keiryoChi)).toEqual([
      row(1, "2", { 0: "760" }),
      row(2, "1", { 0: "392" }),
      row(3, null, { 0: "500" }),
      row(4, "0", { 0: "600" }),
      row(5, "-1", { 0: "700" }),
    ]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 0: "2952" }));
  });

  it("RULE-011 / RULE-012 [A] = 456, [B] = 1180.8, difference 159, criterion 1, fail", () => {
    expect(ts(k.tanniA)).toEqual(vec({ 0: "456" }));
    expect(ts(k.tanniB)).toEqual(vec({ 0: "1180.8" }));
    expect(ts(k.sa)).toEqual(vec({ 0: "159" }));
    expect(k.gohi).toEqual(gohiVec({ 0: false }));
  });
});

describe("keisan weighted average: more cases (RULE-009)", () => {
  it("RULE-009 a batch with a measured value but no neri does not enter the average (two usable batches only)", () => {
    // cement KETA 0, Warimashi 1: batch 1 neri 1 measured 100 -> m2 100 ; batch 2 neri 3 measured 300 (100 per m3) -> y 100
    // batch 3 neri null measured 999: excluded. average = (100*1 + 100*3) / 4 = 100
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "100" }), dok(2, 8, { neri: "3", keiryo: "300" }), dok(3, 8, { neri: null, keiryo: "999" })],
      }),
    );
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "100" }));
  });

  it("RULE-009 average is rounded to KEIRYO_KETA once at the end: KETA 1, values 10.1 (neri 1) and 10.2 (neri 2) -> 10.1666.. -> 10.2", () => {
    // water-class bin 7 (KETA 1), Warimashi 1: measured per batch 10.1 and 20.4 (y = 10.2); Marume2 10.1 / 10.2
    // (10.1 * 1 + 10.2 * 2) / 3 = 30.5 / 3 = 10.1666... -> Round(.., 1) = 10.2
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(7, 3, 1)],
        haigo: [hai(7, "10.0")],
        dokaju: [dok(1, 7, { neri: "1", keiryo: "10.1" }), dok(2, 7, { neri: "2", keiryo: "20.4" })],
      }),
    );
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "1", { 3: "10.1" }), row(2, "2", { 3: "10.2" })]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 3: "10.2" }));
  });

  it("RULE-009 no batch with a usable value for a column -> that column's reverse mix value is blank", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0), bin(4, 4, 0)],
        haigo: [hai(8, "100"), hai(4, "100")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "100" }), dok(1, 4, { neri: "1" })],
      }),
    );
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "100" }));
  });
});

describe("keisan reverse: every rounding step (RULE-008)", () => {
  it("RULE-008 measured 761 / neri 2 = 380.5 -> Round 381 (away from zero) -> / 1.25 = 304.8 -> Round 305 -> mix value 305", () => {
    // cement KETA 0, Warimashi 1.25. y = 761 / 2 = 380.5 ; Marume = Round(380.5, 0) = 381 ; YosekiHosho = 381 / 1.25 = 304.8 ;
    // Marume2 = Round(304.8, 0) = 305 ; mix value = Round(305 * 2 / 2, 0) = 305
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "300")],
        dokaju: [dok(1, 8, { neri: "2", keiryo: "761" })],
      }),
    );
    expect(rowsT(k.gyakuYoryoHenko)).toEqual([row(1, "2", { 0: "380.5" })]);
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 0: "381" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2", { 0: "304.8" })]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2", { 0: "305" })]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 0: "305" }));
  });

  it("RULE-008 the rounding of each step uses the column's KEIRYO_KETA (water KETA 1): measured 21.3 / neri 2 = 10.65 -> 10.7 ; / 1.25 = 8.56 -> 8.6", () => {
    // water-class bin 7 (KETA 1): y = 10.65 ; no aggregates -> hosei = y ; Marume = Round(10.65, 1) = 10.7 ; 10.7 / 1.25 = 8.56 ; Marume2 = Round(8.56, 1) = 8.6
    const k = keisan(
      nyu({
        header: hdr("1", "1.25"),
        bins: [bin(7, 3, 1)],
        haigo: [hai(7, "10.0")],
        dokaju: [dok(1, 7, { neri: "2", keiryo: "21.3" })],
      }),
    );
    expect(rowsT(k.gyakuMarume)).toEqual([row(1, "2", { 3: "10.7" })]);
    expect(rowsT(k.gyakuYosekiHosho)).toEqual([row(1, "2", { 3: "8.56" })]);
    expect(rowsT(k.gyakuMarume2)).toEqual([row(1, "2", { 3: "8.6" })]);
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec({ 3: "8.6" }));
  });

  it("RULE-008 each batch uses its own surface-water rate in the reverse correction (S1: 2.5 % then 0 %)", () => {
    // S1 KETA 0, Warimashi 1, neri 1: batch 1 measured 1025 / (1 + 2.5/100) = 1000 ; batch 2 rate 0 -> 1025 stays
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4, 0)],
        haigo: [hai(4, "1000")],
        dokaju: [dok(1, 4, { neri: "1", keiryo: "1025", hyo: "2.5" }), dok(2, 4, { neri: "1", keiryo: "1025", hyo: "0" })],
      }),
    );
    expect(rowsT(k.gyakuHyomensuiHosei)).toEqual([row(1, "1", { 4: "1000" }), row(2, "1", { 4: "1025" })]);
  });
});

describe("keisan batch rows (RULE-029)", () => {
  it("RULE-029 batches are listed in ascending batch number whatever the input order, one row per distinct batch", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [dok(3, 8, { neri: "1", keiryo: "30" }), dok(1, 8, { neri: "1", keiryo: "10" }), dok(2, 8, { neri: "1", keiryo: "20" })],
      }),
    );
    expect(rowsT(k.keiryoChi).map((r) => r.batchNo)).toEqual([1, 2, 3]);
    expect(rowsT(k.keiryoChi).map((r) => r.atai[0])).toEqual(["10", "20", "30"]);
    expect(ts(k.keiryoKei)).toEqual(vec({ 0: "60" }));
  });

  it("RULE-029 the neri of a batch is the first non-null NeriRyo among ALL rows of the batch (also rows of bins without a column)", () => {
    // batch 1: bin 99 (not in M_BIN) neri 3 comes first, bin 8 neri 2 second -> 3
    // batch 2: bin 8 neri null, then bin 99 neri 1.5 -> 1.5 ; batch 3: only nulls -> null
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [
          dok(1, 99, { neri: "3", keiryo: "5" }),
          dok(1, 8, { neri: "2", keiryo: "100" }),
          dok(2, 8, { neri: null, keiryo: "100" }),
          dok(2, 99, { neri: "1.5" }),
          dok(3, 8, { neri: null, keiryo: "100" }),
        ],
      }),
    );
    expect(rowsT(k.keiryoChi).map((r) => r.neriRyo)).toEqual(["3", "1.5", null]);
    expect(rowsT(k.hyomensuiRitsu).map((r) => r.neriRyo)).toEqual(["3", "1.5", null]);
  });

  it("RULE-029 a batch that only exists through a bin without a column still gets a (blank) row", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [dok(1, 8, { neri: "1", keiryo: "100" }), dok(2, 99, { neri: "2", keiryo: "7" })],
      }),
    );
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "1", { 0: "100" }), row(2, "2")]);
  });

  it("RULE-029 batch time = first non-empty time among all rows of the batch (rows of columnless bins count); empty if none", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [
          dok(2, 8, { neri: "1", keiryo: "1", jikoku: "09:20" }),
          dok(1, 99, { neri: "1", keiryo: "1", jikoku: "" }),
          dok(1, 8, { neri: "1", keiryo: "1", jikoku: "09:10" }),
          dok(1, 8, { neri: "1", keiryo: "1", jikoku: "09:11" }),
          dok(3, 8, { neri: "1", keiryo: "1", jikoku: "" }),
          dok(4, 99, { neri: "1", keiryo: "1", jikoku: "10:00" }),
        ],
      }),
    );
    expect(k.batchJikoku).toEqual(["09:10", "09:20", "", "10:00"]);
  });

  it("RULE-029 two rows for the same batch and bin: the later row overwrites the earlier one (neri comes from the first non-null)", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0)],
        haigo: [hai(8, "100")],
        dokaju: [dok(1, 8, { neri: "2", settei: "100", keiryo: "110" }), dok(1, 8, { neri: "5", settei: "200", keiryo: "220" })],
      }),
    );
    expect(rowsT(k.setteiChi)).toEqual([row(1, "2", { 0: "200" })]);
    expect(rowsT(k.keiryoChi)).toEqual([row(1, "2", { 0: "220" })]);
  });

  it("RULE-029 without any T_DOKAJU row: no batch rows at all, no batch times, but plan / volume-guarantee columns still exist", () => {
    const k = keisan(nyu({ header: hdr("2", "1.25"), bins: [bin(8, 1, 0)], haigo: [hai(8, "300")], dokaju: [] }));
    expect(k.batchJikoku).toEqual([]);
    for (const b of [k.hyomensuiRitsu, k.hyomensuiHoseiChi, k.hyomensuiHosei, k.yoryoHenko, k.junsanSetteiChi, k.setteiTanni, k.setteiChi, k.keiryoChi, k.gyakuYoryoHenko, k.gyakuHyomensuiHoseiChi, k.gyakuHyomensuiHosei, k.gyakuMarume, k.gyakuYosekiHosho, k.gyakuMarume2]) {
      expect(b).toEqual([]);
    }
    expect(ts(k.haigoKeikakuChi)).toEqual(vec({ 0: "300" }));
    expect(ts(k.yosekiHosho)).toEqual(vec({ 0: "375" }));
    expect(ts(k.junsanMarume)).toEqual(vec({ 0: "375" }));
    expect(ts(k.keiryoKei)).toEqual(vec());
    expect(ts(k.tanniA)).toEqual(vec());
    expect(ts(k.tanniB)).toEqual(vec());
    expect(ts(k.sa)).toEqual(vec());
    expect(k.gohi).toEqual(gohiVec());
    expect(ts(k.gyakusanHaigoChi)).toEqual(vec());
  });
});
