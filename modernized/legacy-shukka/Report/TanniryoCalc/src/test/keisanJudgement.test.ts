// keisan: difference and pass/fail judgement, [A]/[B] rounding, total columns.   RULE-012, RULE-011
// Legacy: TanniryoCalc.cs:525-588 (TanniRyo, KubunGoukei, IsSaKeisanRetsu, Kyoyosa, ZeroSeiki).
//
// Rules read from the code:
//   [A] = Round(sum of T_DOKAJU settei / (SeizoRyo * Warimashi), KEIRYO_KETA + 1) ; [B] the same with measured values
//   Sa  = ZeroSeiki(Round((B - A) / A * 100, GosaInjiKeta)) using the ROUNDED [A] and [B]; -0 becomes 0
//   Gohi = -k <= Sa <= k with the ROUNDED Sa (both borders pass). Not computed when A is null or 0, or B is null.
//   Only cement, 混和材, water, 混和剤 columns and the two total columns get Sa; single aggregate columns do not.
//   criterion k = HanteiKijun[class of the column]; no entry -> Kijun null and Gohi null (Sa is still computed).
// Most cases use SeizoRyo 1 and Warimashi 1, so Warukazu = 1 and [A] = Round(settei, 1).
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, gohiVec, hai, hdr, nyu, t, ts, vec } from "./support";

/** cement bin 8 (KETA 0) with one batch; returns the cement column's [A], [B], Sa, Kijun, Gohi. */
function cement(settei: string | null, keiryo: string | null, o: { seizo?: string; gosa?: number; kijun?: Record<number, string> } = {}) {
  const k = keisan(
    nyu({
      header: hdr(o.seizo ?? "1", "1"),
      bins: [bin(8, 1, 0)],
      haigo: [hai(8, "100")],
      dokaju: [dok(1, 8, { neri: "1", settei, keiryo })],
      gosa: o.gosa ?? 0,
      ...(o.kijun ? { kijun: o.kijun } : {}),
    }),
  );
  return { k, a: t(k.tanniA[0] ?? null), b: t(k.tanniB[0] ?? null), sa: t(k.sa[0] ?? null), kijun: t(k.hanteiKijun[0] ?? null), gohi: k.gohi[0] ?? null };
}

describe("RULE-012 border values (criterion cement = 1)", () => {
  // [settei, measured, GosaInjiKeta, expected Sa, expected pass]
  it.each([
    ["1000", "1010", 0, "1", true], // exactly +1: pass
    ["1000", "990", 0, "-1", true], // exactly -1: pass
    ["1000", "1011", 1, "1.1", false], // +1.1 > 1
    ["1000", "989", 1, "-1.1", false], // -1.1 < -1
    ["1000", "1014", 0, "1", true], // +1.4 -> rounded 1 -> pass (judged on the rounded value)
    ["1000", "1015", 0, "2", false], // +1.5 -> rounded 2 (away from zero) -> fail
    ["1000", "985", 0, "-2", false], // -1.5 -> -2 (away from zero) -> fail
    ["1000", "986", 0, "-1", true], // -1.4 -> -1 -> pass
    ["1000", "1000", 0, "0", true],
  ] as const)("RULE-012 settei %s measured %s keta %i -> Sa %s pass=%s", (settei, keiryo, gosa, sa, pass) => {
    const r = cement(settei, keiryo, { gosa });
    expect(r.sa).toBe(sa);
    expect(r.kijun).toBe("1");
    expect(r.gohi).toBe(pass);
  });

  it("RULE-012 criterion 0: Sa 0 passes, Sa 1 fails (the criterion entry exists, so Kijun is 0 not null)", () => {
    const zero = cement("1000", "1000", { kijun: { 1: "0" } });
    expect([zero.sa, zero.kijun, zero.gohi]).toEqual(["0", "0", true]);
    const one = cement("1000", "1010", { kijun: { 1: "0" } });
    expect([one.sa, one.kijun, one.gohi]).toEqual(["1", "0", false]);
  });

  it("RULE-012 decimal criterion 2.5 with 2 digits: Sa 2.5 passes, Sa 2.51 fails", () => {
    const pass = cement("1000", "1025", { gosa: 2, kijun: { 1: "2.5" } });
    expect([pass.sa, pass.kijun, pass.gohi]).toEqual(["2.5", "2.5", true]);
    const fail = cement("10000", "10251", { gosa: 2, kijun: { 1: "2.5" } });
    expect([fail.sa, fail.kijun, fail.gohi]).toEqual(["2.51", "2.5", false]);
  });
});

describe("RULE-012 minus zero", () => {
  it.each([0, 1])("RULE-012 a tiny negative difference rounds to -0 and is stored as 0 (not negative), GosaInjiKeta %i", (gosa) => {
    // A = 1000, B = Round(999.9, 1) = 999.9 -> (999.9 - 1000) / 1000 * 100 = -0.01 -> Round(-0.01, gosa) = -0 -> 0
    const r = cement("1000", "999.9", { gosa });
    expect(r.sa).toBe("0");
    const sa = r.k.sa[0];
    expect(sa).not.toBeNull();
    expect(sa!.isNegative()).toBe(false); // decimal.js: isNegative() is true for -0
    expect(Object.is(sa!.toNumber(), -0)).toBe(false);
    expect(r.gohi).toBe(true);
  });

  it("RULE-012 a tiny positive difference is 0 as well", () => {
    const r = cement("1000", "1000.1", { gosa: 0 });
    expect(r.sa).toBe("0");
    expect(r.k.sa[0]!.isNegative()).toBe(false);
  });
});

describe("RULE-012 no difference is calculated", () => {
  it("RULE-012 [A] is 0 -> blank Sa, Kijun and Gohi ([A] and [B] themselves are still shown)", () => {
    const r = cement("0", "5");
    expect([r.a, r.b]).toEqual(["0", "5"]);
    expect([r.sa, r.kijun, r.gohi]).toEqual([null, null, null]);
  });

  it("RULE-012 [A] is blank (no settei value) -> blank Sa, Kijun and Gohi", () => {
    const r = cement(null, "5");
    expect([r.a, r.b]).toEqual([null, "5"]);
    expect([r.sa, r.kijun, r.gohi]).toEqual([null, null, null]);
  });

  it("RULE-012 [B] is blank (no measured value) -> blank Sa, Kijun and Gohi", () => {
    const r = cement("1000", null);
    expect([r.a, r.b]).toEqual(["1000", null]);
    expect([r.sa, r.kijun, r.gohi]).toEqual([null, null, null]);
  });

  it("RULE-012 a class without a criterion gets Sa but Kijun and Gohi stay blank (empty map, and a map with other classes only)", () => {
    for (const kijun of [{}, { 4: "3", 5: "3" }] as Record<number, string>[]) {
      const r = cement("1000", "1010", { kijun });
      expect([r.sa, r.kijun, r.gohi]).toEqual(["1", null, null]);
    }
  });
});

describe("RULE-011 [A] and [B] rounding", () => {
  it("RULE-011 Round to KEIRYO_KETA + 1 with ties away from zero: 100.25 -> 100.3 (a banker's rounding would give 100.2)", () => {
    // settei 100.25, measured 100.35 -> A 100.3, B 100.4 ; Sa = Round((100.4 - 100.3) / 100.3 * 100, 2) = Round(0.0997.., 2) = 0.1
    const r = cement("100.25", "100.35", { gosa: 2 });
    expect([r.a, r.b, r.sa]).toEqual(["100.3", "100.4", "0.1"]);
  });

  it("RULE-011 Sa uses the rounded [A] and [B], not the raw totals", () => {
    // SeizoRyo 3: A = Round(100 / 3, 1) = 33.3 ; B = Round(101.4 / 3, 1) = 33.8
    // Sa = Round((33.8 - 33.3) / 33.3 * 100, 0) = Round(1.5015.., 0) = 2 -> fail (raw 100 vs 101.4 would give 1.4 -> 1 -> pass)
    const r = cement("100", "101.4", { seizo: "3" });
    expect([r.a, r.b, r.sa, r.gohi]).toEqual(["33.3", "33.8", "2", false]);
  });

  it("RULE-011 the number of digits follows the column's KEIRYO_KETA: water KETA 1 -> 2 digits, additive KETA 2 -> 3 digits", () => {
    const k = keisan(
      nyu({
        header: hdr("3", "1"),
        bins: [bin(7, 3, 1), bin(11, 6, 2)],
        haigo: [hai(7, "10.0"), hai(11, "1.00")],
        dokaju: [dok(1, 7, { neri: "1", settei: "100", keiryo: "101" }), dok(1, 11, { neri: "1", settei: "10", keiryo: "11" })],
      }),
    );
    // water: 100 / 3 = 33.333.. -> 33.33 ; 101 / 3 = 33.666.. -> 33.67 ; additive: 10 / 3 -> 3.333 ; 11 / 3 -> 3.667
    expect(ts(k.tanniA)).toEqual(vec({ 3: "33.33", 12: "3.333" }));
    expect(ts(k.tanniB)).toEqual(vec({ 3: "33.67", 12: "3.667" }));
  });
});

describe("RULE-011 / RULE-012 total columns (細骨材計 / 粗骨材計)", () => {
  function sands(settei: [string, string], keiryo: [string, string], gosa: number) {
    return keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4, 0), bin(5, 4, 0)],
        haigo: [hai(4, "100"), hai(5, "100")],
        dokaju: [
          dok(1, 4, { neri: "1", settei: settei[0], keiryo: keiryo[0] }),
          dok(1, 5, { neri: "1", settei: settei[1], keiryo: keiryo[1] }),
        ],
        gosa,
      }),
    );
  }

  it("RULE-011 total = sum of the ROUNDED aggregate values: 100.04 + 100.04 -> 100.0 + 100.0 = 200 (not Round(200.08) = 200.1); 100.06 x2 -> 100.1 + 100.1 = 200.2", () => {
    const k = sands(["100.04", "100.04"], ["100.06", "100.06"], 1);
    expect(ts(k.tanniA)).toEqual(vec({ 4: "100", 5: "100", 7: "200" }));
    expect(ts(k.tanniB)).toEqual(vec({ 4: "100.1", 5: "100.1", 7: "200.2" }));
    // Sa of the total = Round((200.2 - 200) / 200 * 100, 1) = 0.1 ; criterion class 4 = 3 -> pass. Single aggregate columns have no Sa.
    expect(ts(k.sa)).toEqual(vec({ 7: "0.1" }));
    expect(ts(k.hanteiKijun)).toEqual(vec({ 7: "3" }));
    expect(k.gohi).toEqual(gohiVec({ 7: true }));
  });

  it.each([
    ["103", "103", "3", true], // 206 vs 200 -> +3 : boundary passes
    ["104", "104", "4", false], // +4 > 3
    ["97", "97", "-3", true], // -3 : boundary passes
    ["96", "96", "-4", false],
  ] as const)("RULE-012 total column: measured %s + %s against 100 + 100 -> Sa %s pass=%s (criterion 3)", (m1, m2, sa, pass) => {
    const k = sands(["100", "100"], [m1, m2], 0);
    expect(ts(k.tanniA)).toEqual(vec({ 4: "100", 5: "100", 7: "200" }));
    expect(t(k.sa[7] ?? null)).toBe(sa);
    expect(k.gohi[7]).toBe(pass);
    expect(k.sa[4]).toBeNull();
    expect(k.sa[5]).toBeNull();
    expect(k.gohi[4]).toBeNull();
  });

  it("RULE-012 the coarse total uses the criterion of class 5, the fine total that of class 4 (4 -> 3 %, 5 -> 2 %), same 2.5 % deviation", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4, 0), bin(5, 4, 0), bin(1, 5, 0), bin(2, 5, 0)],
        haigo: [hai(4, "1"), hai(5, "1"), hai(1, "1"), hai(2, "1")],
        dokaju: [4, 5, 1, 2].map((n) => dok(1, n, { neri: "1", settei: "1000", keiryo: "1025" })),
        kijun: { 4: "3", 5: "2" },
        gosa: 1,
      }),
    );
    expect(ts(k.sa)).toEqual(vec({ 7: "2.5", 11: "2.5" }));
    expect(ts(k.hanteiKijun)).toEqual(vec({ 7: "3", 11: "2" }));
    expect(k.gohi).toEqual(gohiVec({ 7: true, 11: false }));
  });

  it("RULE-012 total column when only one aggregate has a value: total = that value", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(4, 4, 0), bin(5, 4, 0)],
        haigo: [hai(4, "1"), hai(5, "1")],
        dokaju: [dok(1, 4, { neri: "1", settei: "100", keiryo: "100" }), dok(1, 5, { neri: "1" })],
      }),
    );
    expect(ts(k.tanniA)).toEqual(vec({ 4: "100", 7: "100" }));
    expect(ts(k.tanniB)).toEqual(vec({ 4: "100", 7: "100" }));
  });
});

describe("RULE-012 criterion of every class", () => {
  it("RULE-012 each column reads the criterion of its own class: 1 cement, 2 混和材, 3 water, 4 細骨材計, 5 粗骨材計, 6 混和剤", () => {
    const k = keisan(
      nyu({
        header: hdr("1", "1"),
        bins: [bin(8, 1, 0), bin(9, 2, 0), bin(7, 3, 1), bin(4, 4, 0), bin(1, 5, 0), bin(11, 6, 2)],
        haigo: [hai(8, "1"), hai(9, "1"), hai(7, "1.0"), hai(4, "1"), hai(1, "1"), hai(11, "1.00")],
        dokaju: [8, 9, 7, 4, 1, 11].map((n) => dok(1, n, { neri: "1", settei: "100", keiryo: "100" })),
        kijun: { 1: "11", 2: "22", 3: "33", 4: "44", 5: "55", 6: "66" },
      }),
    );
    // columns: cement 0, 混和材① 1, water 3, 細骨材① 4 (total 7), 粗骨材① 8 (total 11), 混和剤① 12
    expect(ts(k.hanteiKijun)).toEqual(vec({ 0: "11", 1: "22", 3: "33", 7: "44", 11: "55", 12: "66" }));
    expect(ts(k.sa)).toEqual(vec({ 0: "0", 1: "0", 3: "0", 7: "0", 11: "0", 12: "0" }));
    expect(k.gohi).toEqual(gohiVec({ 0: true, 1: true, 3: true, 7: true, 11: true, 12: true }));
  });
});
