// makeInjiGyo variants: where the aggregate (ketsugo) rows put their values, null values, batch order, headings, row counts.
// Rule id: RULE-なし(印字) (related: RULE-007..012 display digits, RULE-029 batch rows).
import { describe, expect, it } from "vitest";
import type { GyoShubetsu, TanniryoInjiGyo, TanniryoKekka } from "@domain/Report/TanniryoModel";
import { makeInjiGyo } from "../main/index";
import { bt, kekka, retsu15, vb, vd } from "./support";

const N = null;
const KETSUGO_KINDS: readonly GyoShubetsu[] = ["TanniA", "TanniB", "Sa", "HanteiKijun", "Hantei"];

function pick(rows: readonly TanniryoInjiGyo[], s: GyoShubetsu): TanniryoInjiGyo[] {
  return rows.filter((x) => x.shubetsu === s);
}
function one(rows: readonly TanniryoInjiGyo[], s: GyoShubetsu): TanniryoInjiGyo {
  const hit = pick(rows, s);
  expect(hit.length).toBe(1);
  return hit[0]!;
}
/** the five aggregate rows as [kind, atai]. */
function ketsugoRows(k: TanniryoKekka): (readonly [GyoShubetsu, (string | null)[]])[] {
  const rows = makeInjiGyo(k);
  return KETSUGO_KINDS.map((s) => [s, [...one(rows, s).atai]] as const);
}

describe("aggregate rows: no aggregate (cement, water, admixture only)", () => {
  const k = kekka({
    retsu: retsu15([
      { index: 0, kbn: 1, keta: 0 },
      { index: 3, kbn: 3, keta: 1 },
      { index: 7, kbn: 4, keta: 0, kei: true, shiyo: false },
      { index: 11, kbn: 5, keta: 0, kei: true, shiyo: false },
      { index: 12, kbn: 6, keta: 2 },
    ]),
    warimashi: "1.015",
    tanniA: vd({ 0: "302.44", 3: "136.095", 7: "1", 11: "1", 12: "3.0444" }),
    tanniB: vd({ 0: "301.94", 3: "140.134", 12: "3.0049" }),
    sa: vd({ 0: "-0.4", 3: "2.9686", 12: "0.5" }),
    hanteiKijun: vd({ 0: "1", 3: "1", 12: "3" }),
    gohi: vb({ 0: true, 3: false, 12: true }),
  });

  it("RULE-なし(印字) every printed column carries its own value; the total columns 7 / 11 are not used", () => {
    expect(ketsugoRows(k)).toEqual([
      ["TanniA", ["302.4", "136.10", "3.044"]],
      ["TanniB", ["301.9", "140.13", "3.005"]],
      ["Sa", ["0%", "+3%", "+1%"]],
      ["HanteiKijun", ["±1%", "±1%", "±3%"]],
      ["Hantei", ["合格", "不合格", "合格"]],
    ]);
  });

  it("RULE-なし(印字) the five aggregate rows have isKetsugo true, all other rows false", () => {
    const rows = makeInjiGyo(k);
    for (const x of rows) {
      expect([x.shubetsu, x.isKetsugo]).toEqual([x.shubetsu, KETSUGO_KINDS.includes(x.shubetsu)]);
    }
  });

  it("RULE-なし(印字) one batch: 9 single rows + 15 per-batch kinds = 24 rows", () => {
    expect(makeInjiGyo(k).length).toBe(24);
  });

  it("RULE-なし(印字) the difference uses GosaInjiKeta (2 digits): -0.004 -> 0.00%, 2.9686 -> +2.97%, 0.5 -> +0.50%", () => {
    const k2 = kekka({
      retsu: retsu15([{ index: 0, kbn: 1, keta: 0 }, { index: 3, kbn: 3, keta: 1 }, { index: 12, kbn: 6, keta: 2 }]),
      warimashi: null,
      gosaInjiKeta: 2,
      sa: vd({ 0: "-0.004", 3: "2.9686", 12: "0.5" }),
    });
    expect([...one(makeInjiGyo(k2), "Sa").atai]).toEqual(["0.00%", "+2.97%", "+0.50%"]);
  });
});

describe("aggregate rows: fine aggregate only", () => {
  const k = kekka({
    retsu: retsu15([
      { index: 0, kbn: 1, keta: 0 },
      { index: 4, kbn: 4, keta: 0 },
      { index: 5, kbn: 4, keta: 0 },
      { index: 7, kbn: 4, keta: 0, kei: true },
      { index: 11, kbn: 5, keta: 0, kei: true, shiyo: false },
    ]),
    warimashi: "1.015",
    tanniA: vd({ 0: "302.44", 4: "1", 5: "2", 7: "648.55" }),
    tanniB: vd({ 0: "301.94", 4: "3", 5: "4", 7: "640.4" }),
    sa: vd({ 0: "1", 4: "7", 5: "7", 7: "-1.5" }),
    hanteiKijun: vd({ 0: "1", 4: "8", 5: "8", 7: "3" }),
    gohi: vb({ 0: true, 4: false, 5: false, 7: true }),
  });

  it("RULE-なし(印字) printed [cement, S1, S2]: the value of total column 7 sits in S1 (the first column of the range), S2 is null", () => {
    expect(ketsugoRows(k)).toEqual([
      ["TanniA", ["302.4", "648.6", N]],
      ["TanniB", ["301.9", "640.4", N]],
      ["Sa", ["+1%", "-2%", N]],
      ["HanteiKijun", ["±1%", "±3%", N]],
      ["Hantei", ["合格", "合格", N]],
    ]);
  });
});

describe("aggregate rows: coarse aggregate only", () => {
  const k = kekka({
    retsu: retsu15([
      { index: 3, kbn: 3, keta: 1 },
      { index: 7, kbn: 4, keta: 0, kei: true, shiyo: false },
      { index: 8, kbn: 5, keta: 0 },
      { index: 9, kbn: 5, keta: 0 },
      { index: 10, kbn: 5, keta: 0 },
      { index: 11, kbn: 5, keta: 0, kei: true },
    ]),
    warimashi: "1.015",
    gosaInjiKeta: 1,
    tanniA: vd({ 3: "136.095", 8: "1", 9: "2", 10: "3", 11: "552.25" }),
    tanniB: vd({ 3: "140.134", 8: "4", 9: "5", 10: "6", 11: "560.95" }),
    sa: vd({ 3: "2", 8: "9", 9: "9", 10: "9", 11: "0.5" }),
    hanteiKijun: vd({ 3: "1", 8: "8", 11: "3" }),
    gohi: vb({ 3: false, 8: false, 9: false, 10: false, 11: true }),
  });

  it("RULE-なし(印字) printed [water, G1, G2, G3]: total column 11 sits in G1, G2 and G3 are null even though they hold values", () => {
    expect(ketsugoRows(k)).toEqual([
      ["TanniA", ["136.10", "552.3", N, N]],
      ["TanniB", ["140.13", "561.0", N, N]],
      ["Sa", ["+2.0%", "+0.5%", N, N]],
      ["HanteiKijun", ["±1%", "±3%", N, N]],
      ["Hantei", ["不合格", "合格", N, N]],
    ]);
  });
});

describe("aggregate rows: the total column's own KEIRYO_KETA decides the digits", () => {
  it("RULE-なし(印字) total column 7 has keta 2 while S1 has keta 0: [A] is printed with 2 + 1 = 3 digits (read from the code: Retsu[7].KeiryoKeta + 1)", () => {
    const k = kekka({
      retsu: retsu15([
        { index: 4, kbn: 4, keta: 0 },
        { index: 5, kbn: 4, keta: 0 },
        { index: 7, kbn: 4, keta: 2, kei: true },
      ]),
      warimashi: null,
      tanniA: vd({ 4: "1.2345", 5: "9", 7: "648.5555" }),
    });
    expect([...one(makeInjiGyo(k), "TanniA").atai]).toEqual(["648.556", N]);
  });
});

describe("aggregate rows: both aggregates are in hand case A (see makeInjiGyo.table.test.ts) - here one more layout with 3 + 3 columns", () => {
  it("RULE-なし(印字) printed [S1 S2 S3 G1 G2 G3]: S total in position 0, G total in position 3, the rest null", () => {
    const k = kekka({
      retsu: retsu15([
        { index: 4, kbn: 4, keta: 0 },
        { index: 5, kbn: 4, keta: 0 },
        { index: 6, kbn: 4, keta: 0 },
        { index: 7, kbn: 4, keta: 0, kei: true },
        { index: 8, kbn: 5, keta: 0 },
        { index: 9, kbn: 5, keta: 0 },
        { index: 10, kbn: 5, keta: 0 },
        { index: 11, kbn: 5, keta: 0, kei: true },
      ]),
      warimashi: null,
      tanniA: vd({ 4: "1", 5: "2", 6: "3", 7: "868.34", 8: "4", 9: "5", 10: "6", 11: "992.96" }),
    });
    expect([...one(makeInjiGyo(k), "TanniA").atai]).toEqual(["868.3", N, N, "993.0", N, N]);
  });
});

describe("null values stay null", () => {
  const retsuA = retsu15([
    { index: 0, kbn: 1, keta: 0 },
    { index: 3, kbn: 3, keta: 1 },
    { index: 4, kbn: 4, keta: 0 },
    { index: 5, kbn: 4, keta: 0 },
    { index: 7, kbn: 4, keta: 0, kei: true },
    { index: 8, kbn: 5, keta: 0 },
    { index: 11, kbn: 5, keta: 0, kei: true },
    { index: 12, kbn: 6, keta: 2 },
  ]);
  const k = kekka({ retsu: retsuA, warimashi: null, batchNos: [1, 2] });

  it("RULE-なし(印字) an all-null result gives 39 rows whose every atai entry is null (6 entries each), no \"null\" or \"0\" text", () => {
    const rows = makeInjiGyo(k);
    expect(rows.length).toBe(39);
    for (const x of rows) {
      expect(x.atai).toEqual([N, N, N, N, N, N]);
    }
  });

  it("RULE-なし(印字) markup null: headings are 容積保証 without a number, in rows e and u", () => {
    const rows = makeInjiGyo(k);
    expect(pick(rows, "YosekiHosho").map((x) => x.daimidashi)).toEqual(["e 容積保証", "e 容積保証"]);
    expect(pick(rows, "GyakuYosekiHosho").map((x) => x.daimidashi)).toEqual(["u 容積保証", "u 容積保証"]);
  });

  it("RULE-なし(印字) neri null: sub-heading is an empty string on j and q (not null, not \"(m3)\")", () => {
    const rows = makeInjiGyo(k);
    expect(pick(rows, "YoryoHenko").map((x) => x.shomidashi)).toEqual(["", ""]);
    expect(pick(rows, "GyakuYoryoHenko").map((x) => x.shomidashi)).toEqual(["", ""]);
  });

  it("RULE-なし(印字) a value in one column only: the other printed columns stay null", () => {
    const k2 = kekka({ retsu: retsuA, warimashi: null, junsanMarume: vd({ 3: "175.6" }), gohi: vb({ 3: false }) });
    const rows = makeInjiGyo(k2);
    expect(pick(rows, "Marume")[0]!.atai).toEqual([N, "175.6", N, N, N, N]);
    expect(one(rows, "Hantei").atai).toEqual([N, "不合格", N, N, N, N]);
  });
});

describe("headings", () => {
  const retsu1 = retsu15([{ index: 0, kbn: 1, keta: 0 }]);
  const kigoHeads = (w: string | null) => {
    const rows = makeInjiGyo(kekka({ retsu: retsu1, warimashi: w }));
    return [pick(rows, "YosekiHosho")[0]!.daimidashi, pick(rows, "GyakuYosekiHosho")[0]!.daimidashi, pick(rows, "Marume")[0]!.daimidashi];
  };

  it.each([
    ["1.015", "容積保証（1.015）"],
    ["1.018", "容積保証（1.018）"],
    ["1", "容積保証（1.000）"],
    ["1.2", "容積保証（1.200）"],
    ["1.0154", "容積保証（1.015）"],
    ["1.0155", "容積保証（1.016）"],
    ["0", "容積保証（0.000）"],
    [null, "容積保証"],
  ] as const)("RULE-なし(印字) markup %s -> headings e and u read %s (3 digits, half away from zero; null has no brackets)", (w, mei) => {
    const [e, u, f] = kigoHeads(w);
    expect(e).toBe("e " + mei);
    expect(u).toBe("u " + mei);
    expect(f).toBe("f 丸め");
  });

  it("RULE-なし(印字) neri sub-heading: 2 digits, half away from zero, \"m3\" ASCII: 2 -> (2.00m3), 0.125 -> (0.13m3), 0 -> (0.00m3), 10 -> (10.00m3), 1.754 -> (1.75m3)", () => {
    const k = kekka({
      retsu: retsu1,
      warimashi: null,
      batchNos: [1, 2, 3, 4, 5],
      hyomensuiRitsu: [bt(1, "2"), bt(2, "0.125"), bt(3, "0"), bt(4, "10"), bt(5, "1.754")],
    });
    const rows = makeInjiGyo(k);
    const want = ["(2.00m3)", "(0.13m3)", "(0.00m3)", "(10.00m3)", "(1.75m3)"];
    expect(pick(rows, "YoryoHenko").map((x) => x.shomidashi)).toEqual(want);
    expect(pick(rows, "GyakuYoryoHenko").map((x) => x.shomidashi)).toEqual(want);
  });

  it("RULE-なし(印字) only j (YoryoHenko) and q (GyakuYoryoHenko) carry a sub-heading; every other row has an empty one", () => {
    const k = kekka({ retsu: retsu1, warimashi: null, batchNos: [1, 2], hyomensuiRitsu: [bt(1, "2.00"), bt(2, "1.75")] });
    const withSho = makeInjiGyo(k).filter((x) => x.shomidashi !== "").map((x) => x.shubetsu);
    expect(withSho).toEqual(["YoryoHenko", "YoryoHenko", "GyakuYoryoHenko", "GyakuYoryoHenko"]);
  });

  it("RULE-なし(印字) batchNo is null on the 9 single rows and set on the 15 per-batch kinds", () => {
    const rows = makeInjiGyo(kekka({ retsu: retsu1, warimashi: null }));
    const singles = rows.filter((x) => x.batchNo === null).map((x) => x.shubetsu);
    expect(singles).toEqual([
      "HaigoKeikakuChi", "ShukkaShijiChi", "TanniA", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei", "GyakusanHaigoChi",
    ]);
    expect(rows.filter((x) => x.batchNo !== null).length).toBe(15);
  });
});

describe("batches", () => {
  const retsuG = retsu15([
    { index: 8, kbn: 5, keta: 0 },
    { index: 11, kbn: 5, keta: 0, kei: true },
  ]);
  const raw = (kind: number, batch: number): string => String(kind * 10 + batch);

  // value of kind K, batch B = "K*10+B" in the only printed column (8); the property lists are deliberately in different orders.
  const per = (kind: number, order: readonly number[]) => order.map((b) => bt(b, null, { 8: raw(kind, b) }));
  const k = kekka({
    retsu: retsuG,
    warimashi: "1.015",
    batchNos: [1, 2, 3],
    hyomensuiRitsu: [bt(3, "0.125", { 8: "3.14" }), bt(1, "2.00", { 8: "1.24" }), bt(2, "1.5", { 8: "2.66" })],
    hyomensuiHoseiChi: per(1, [2, 3, 1]),
    hyomensuiHosei: per(2, [3, 2, 1]),
    yoryoHenko: per(3, [1, 3, 2]),
    junsanSetteiChi: per(4, [2, 1, 3]),
    setteiTanni: per(5, [3, 1, 2]),
    keiryoChi: per(6, [2, 3, 1]),
    gyakuYoryoHenko: per(7, [3, 2, 1]),
    gyakuHyomensuiHoseiChi: per(8, [1, 3, 2]),
    gyakuHyomensuiHosei: per(9, [2, 1, 3]),
    gyakuMarume: per(10, [3, 1, 2]),
    gyakuYosekiHosho: per(11, [1, 2, 3]),
    gyakuMarume2: per(12, [3, 2, 1]),
  });
  const rows = makeInjiGyo(k);
  const BATCH_KINDS: readonly GyoShubetsu[] = [
    "YosekiHosho", "Marume", "HyomensuiRitsu", "HyomensuiHoseiChi", "HyomensuiHosei", "YoryoHenko", "SetteiChi", "SetteiTanni", "KeiryoChi",
    "GyakuYoryoHenko", "GyakuHyomensuiHoseiChi", "GyakuHyomensuiHosei", "GyakuMarume", "GyakuYosekiHosho", "GyakuMarume2",
  ];

  it("RULE-なし(印字) 3 batches: 9 + 15 x 3 = 54 rows", () => {
    expect(rows.length).toBe(54);
  });

  it("RULE-なし(印字) every per-batch kind lists batch 1, 2, 3 in ascending order even if hyomensuiRitsu is given as 3, 1, 2", () => {
    for (const s of BATCH_KINDS) {
      expect(pick(rows, s).map((x) => x.batchNo)).toEqual([1, 2, 3]);
    }
  });

  it("RULE-なし(印字) rows of one kind are consecutive and the kinds keep the legacy order (forward, judgement, reverse)", () => {
    const seq: GyoShubetsu[] = [];
    for (const x of rows) {
      if (seq[seq.length - 1] !== x.shubetsu) seq.push(x.shubetsu);
    }
    expect(seq).toEqual([
      "HaigoKeikakuChi", "ShukkaShijiChi", "YosekiHosho", "Marume", "HyomensuiRitsu", "HyomensuiHoseiChi", "HyomensuiHosei", "YoryoHenko",
      "SetteiChi", "SetteiTanni", "TanniA", "KeiryoChi", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei",
      "GyakuYoryoHenko", "GyakuHyomensuiHoseiChi", "GyakuHyomensuiHosei", "GyakuMarume", "GyakuYosekiHosho", "GyakuMarume2", "GyakusanHaigoChi",
    ]);
  });

  it("RULE-なし(印字) values are looked up by batch NUMBER, not by list position (the property lists are in other orders)", () => {
    // 4-digit middle values: kind 1 (h), 2 (i), 3 (j), 7 (q), 8 (r), 9 (s), 11 (u); plain digits: 4 (k), 6 (n), 10 (t), 12 (v); kind 5 (m) has keta + 1.
    const tochu = (kind: number): string[] => [1, 2, 3].map((b) => `${raw(kind, b)}.0000`);
    const plain = (kind: number): string[] => [1, 2, 3].map((b) => raw(kind, b));
    const vals = (s: GyoShubetsu): (string | null)[] => pick(rows, s).map((x) => x.atai[0] ?? null);
    expect(vals("HyomensuiRitsu")).toEqual(["1.2", "2.7", "3.1"]);
    expect(vals("HyomensuiHoseiChi")).toEqual(tochu(1));
    expect(vals("HyomensuiHosei")).toEqual(tochu(2));
    expect(vals("YoryoHenko")).toEqual(tochu(3));
    expect(vals("SetteiChi")).toEqual(plain(4));
    expect(vals("SetteiTanni")).toEqual([1, 2, 3].map((b) => `${raw(5, b)}.0`));
    expect(vals("KeiryoChi")).toEqual(plain(6));
    expect(vals("GyakuYoryoHenko")).toEqual(tochu(7));
    expect(vals("GyakuHyomensuiHoseiChi")).toEqual(tochu(8));
    expect(vals("GyakuHyomensuiHosei")).toEqual(tochu(9));
    expect(vals("GyakuMarume")).toEqual(plain(10));
    expect(vals("GyakuYosekiHosho")).toEqual(tochu(11));
    expect(vals("GyakuMarume2")).toEqual(plain(12));
  });

  it("RULE-なし(印字) neri sub-heading follows the batch number order: (2.00m3) (1.50m3) (0.13m3)", () => {
    expect(pick(rows, "YoryoHenko").map((x) => x.shomidashi)).toEqual(["(2.00m3)", "(1.50m3)", "(0.13m3)"]);
  });

  it("RULE-なし(印字) no batch at all (hyomensuiRitsu is empty): only the 9 single rows remain", () => {
    const k0 = kekka({ retsu: retsuG, warimashi: null, hyomensuiRitsu: [] });
    expect(makeInjiGyo(k0).map((x) => x.shubetsu)).toEqual([
      "HaigoKeikakuChi", "ShukkaShijiChi", "TanniA", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei", "GyakusanHaigoChi",
    ]);
  });

  it("RULE-なし(印字) a batch missing from one property list makes the call throw (legacy: First() on the batch list)", () => {
    const bad = kekka({ retsu: retsuG, warimashi: null, batchNos: [1, 2], junsanSetteiChi: [bt(1, null)] });
    expect(() => makeInjiGyo(bad)).toThrow();
  });
});

describe("digits per column", () => {
  it("RULE-なし(印字) each column uses its own KEIRYO_KETA (0, 1, 2) in the 丸め row, +1 in 設定値単位量, 4 digits in 容積保証, 1 digit in 表面水補正（%）", () => {
    const retsu = retsu15([{ index: 0, kbn: 1, keta: 0 }, { index: 3, kbn: 3, keta: 1 }, { index: 12, kbn: 6, keta: 2 }]);
    const v = { 0: "1.55", 3: "1.55", 12: "1.555" };
    const k = kekka({
      retsu,
      warimashi: null,
      junsanMarume: vd(v),
      yosekiHosho: vd(v),
      hyomensuiRitsu: [bt(1, null, v)],
      setteiTanni: [bt(1, null, v)],
      keiryoKei: vd(v),
    });
    const rows = makeInjiGyo(k);
    expect(one(rows, "Marume").atai).toEqual(["2", "1.6", "1.56"]);
    expect(one(rows, "YosekiHosho").atai).toEqual(["1.5500", "1.5500", "1.5550"]);
    expect(one(rows, "HyomensuiRitsu").atai).toEqual(["1.6", "1.6", "1.6"]);
    expect(one(rows, "SetteiTanni").atai).toEqual(["1.6", "1.55", "1.555"]);
    expect(one(rows, "KeiryoKei").atai).toEqual(["2", "1.6", "1.56"]);
  });
});
