// getNonyushoData(db, denpyoKey): the 22 printed strings of one slip.
//   RULE-004 (cumulative), RULE-005 (water/cement), RULE-006 (water/binder), RULE-023 (symbols), RULE-024 (mix columns),
//   RULE-025 (maker name inputs), RULE-090 (slip must exist), RULE-178 (header / remarks / blank fields)
// Oracle: NonyushoData.cs (ND) Yomikomi ND:132-169, Kumitate ND:196-229, KeisanRuikei ND:235-248, KeisanMizuCementHi ND:253-260,
// KeisanMizuKetsugozaiHi ND:266-280, columns ND:285-324, FormatNonyuBi ND:327-334; TanniryoCalc.FormatSuchi (TC.Inji:75-82),
// GetBinRetsu (TC:122-149), Marume.Round (Mar:15-18, AwayFromZero); Common/DbInitSample.cs (Smp) for the sample facts.
// Spec used as a summary only (the source wins): analysis/legacy-shukka/specs/nonyusho.md sections 3 and 6.
//
// The two hand-calculated examples of the spec (section 6) are pinned first; the 36 sample slips are in nonyushoSample.test.ts.
import { describe, expect, it } from "vitest";
import { getNonyushoData } from "../main/index";
import { dkey, errorMessageOf, insSlip, setTanni, snapshot, sql, sampleDb } from "./support";

const EX1 = dkey("2026-12-01", 1, 1, 2);
const EX2 = dkey("2026-12-02", 3, 1, 2);

describe("RULE-004/005/006/023/024/178 hand-calculated example 1: 2026-12-01 001-01 slip 2 (spec 6, Smp:194,248-249,153-155)", () => {
  it("all 22 items", () => {
    expect(getNonyushoData(sampleDb(), EX1)).toEqual({
      denpyoNo: "2",
      nonyuBi: "2026年12月1日",
      atesaki: "架空開発株式会社 殿",
      kaishaMei: "架空生コンクリート株式会社",
      kojoMei: "架空工場",
      nonyuBasho: "架空中央倉庫新築工事",
      shaBan: "526",
      hatsuJikoku: "08:42",
      chakuJikoku: "",
      nonyuYoseki: "3.50",
      ruikei: "7.25", // 3.75 (08:20) + 3.50 (08:42)
      yobikataKigo: "普通",
      yobiKyodo: "21",
      slump: "15",
      saidaiSunpo: "20",
      cementKigo: "N",
      haigoRetsu: [
        { midashi: "セメント", atai: "302" },
        { midashi: "混和材①", atai: "" },
        { midashi: "混和材②", atai: "" },
        { midashi: "水", atai: "172.0" }, // plan value 172.0, NOT the T_YOTEI_SHIJI value 173.0 (spec 7)
        { midashi: "細骨材①", atai: "337" }, // NOT the shiji value 335
        { midashi: "細骨材②", atai: "295" },
        { midashi: "細骨材③", atai: "211" },
        { midashi: "粗骨材①", atai: "541" },
        { midashi: "粗骨材②", atai: "443" },
        { midashi: "粗骨材③", atai: "" },
        { midashi: "混和剤①", atai: "3.02" },
        { midashi: "混和剤②", atai: "1.51" },
        { midashi: "混和剤③", atai: "" },
      ],
      mizuCementHi: "57.0", // 172.0 / 302 * 100 = 56.9536...
      mizuKetsugozaiHi: "", // no admixture -> blank
      saikotsuzaiRitsu: "47.0",
      sludgeKokeibunRitsu: "",
      biko: ["配合の種別: 標準配合", ""],
    });
  });
});

describe("RULE-004/005/006 hand-calculated example 2: 2026-12-02 003-01 slip 2 (spec 6, Smp:199,260-261,163-165)", () => {
  it("all 22 items", () => {
    expect(getNonyushoData(sampleDb(), EX2)).toEqual({
      denpyoNo: "2",
      nonyuBi: "2026年12月2日",
      atesaki: "試験土木株式会社 殿",
      kaishaMei: "架空生コンクリート株式会社",
      kojoMei: "架空工場",
      nonyuBasho: "試験川護岸工事",
      shaBan: "263",
      hatsuJikoku: "10:35",
      chakuJikoku: "",
      nonyuYoseki: "2.00",
      ruikei: "4.00",
      yobikataKigo: "早強",
      yobiKyodo: "24",
      slump: "12",
      saidaiSunpo: "20",
      cementKigo: "H",
      haigoRetsu: [
        { midashi: "セメント", atai: "380" },
        { midashi: "混和材①", atai: "30" },
        { midashi: "混和材②", atai: "" },
        { midashi: "水", atai: "175.0" },
        { midashi: "細骨材①", atai: "429" },
        { midashi: "細骨材②", atai: "351" },
        { midashi: "細骨材③", atai: "" },
        { midashi: "粗骨材①", atai: "960" }, // only G2 (bin 2) is used -> packed into the first coarse column
        { midashi: "粗骨材②", atai: "" },
        { midashi: "粗骨材③", atai: "" },
        { midashi: "混和剤①", atai: "3.80" },
        { midashi: "混和剤②", atai: "" },
        { midashi: "混和剤③", atai: "" },
      ],
      mizuCementHi: "46.1", // 175.0 / 380 * 100 = 46.0526...
      mizuKetsugozaiHi: "42.7", // 175.0 / (380 + 30) * 100 = 42.6829...
      saikotsuzaiRitsu: "46.0",
      sludgeKokeibunRitsu: "",
      biko: ["配合の種別: 標準配合", ""],
    });
  });

  it("RULE-005 boundary example: 2026-12-01 002-01 slip 1 (A01808, water 165.0 / cement 270) = 61.1 and no binder ratio (spec 6 note)", () => {
    const d = getNonyushoData(sampleDb(), dkey("2026-12-01", 2, 1, 1));
    expect(d.mizuCementHi).toBe("61.1");
    expect(d.mizuKetsugozaiHi).toBe("");
  });
});

describe("RULE-090 slip must exist (ND:143-146); RULE-124 text is added by the preview service", () => {
  it.each([
    [dkey("2026-12-01", 1, 1, 9), "出荷日 2026-12-01 の出荷No 001-01 の伝票No 9 の出荷実績がありません。"],
    [dkey("2026-12-09", 12, 3, 15), "出荷日 2026-12-09 の出荷No 012-03 の伝票No 15 の出荷実績がありません。"],
    [dkey("", 0, 0, 0), "出荷日  の出荷No 000-00 の伝票No 0 の出荷実績がありません。"], // the designer's empty key (FP:31-45)
  ])("%j -> throws with the original message", (key, message) => {
    expect(errorMessageOf(() => getNonyushoData(sampleDb(), key))).toBe(message);
  });

  it("the plan exists but the slip number does not: still not found (the key includes RUIKEI_DAISU)", () => {
    expect(() => getNonyushoData(sampleDb(), dkey("2026-12-01", 2, 1, 3))).toThrow("伝票No 3 の出荷実績がありません。");
  });
});

describe("read only: the DB is never changed (ND:132-229 has no write)", () => {
  it("snapshot of all 9 tables is identical before and after", () => {
    const db = sampleDb();
    const before = snapshot(db);
    getNonyushoData(db, EX1);
    getNonyushoData(db, EX2);
    expect(() => getNonyushoData(db, dkey("2026-12-01", 1, 1, 9))).toThrow();
    expect(snapshot(db)).toBe(before);
  });
});

describe("RULE-004 cumulative volume: order, ties, nulls (KeisanRuikei ND:235-248)", () => {
  /** Slips of one fresh plan; returns the printed ruikei / nonyuYoseki of slip n. */
  function ruikeiOf(slips: { n: number; jikoku: string | null; seizo: string | null }[], n: number) {
    const db = sampleDb();
    for (const s of slips) insSlip(db, dkey("2026-12-10", 1, 1, s.n), { jikoku: s.jikoku, seizo: s.seizo });
    const d = getNonyushoData(db, dkey("2026-12-10", 1, 1, n));
    return { ruikei: d.ruikei, yoseki: d.nonyuYoseki };
  }

  const ORDER = [
    { n: 1, jikoku: "10:00", seizo: "1.00" },
    { n: 2, jikoku: "09:00", seizo: "2.00" },
    { n: 3, jikoku: "09:00", seizo: "4.00" },
  ];

  it.each([
    [1, "7.00"], // 10:00 is last: 2.00 + 4.00 + 1.00
    [2, "2.00"], // 09:00 ties are ordered by slip number: 2 before 3
    [3, "6.00"],
  ])("sorted by departure time then slip number: slip %i -> %s", (n, expected) => {
    expect(ruikeiOf(ORDER, n).ruikei).toBe(expected);
  });

  it("a NULL departure time is '' and sorts first", () => {
    const slips = [
      { n: 1, jikoku: null, seizo: "8.00" },
      { n: 2, jikoku: "08:00", seizo: "1.00" },
    ];
    expect(ruikeiOf(slips, 1).ruikei).toBe("8.00");
    expect(ruikeiOf(slips, 2).ruikei).toBe("9.00");
  });

  it("the departure time is compared as ordinal TEXT: '10:15' sorts before '9:30' (legacy quirk, pinned as is)", () => {
    const slips = [
      { n: 1, jikoku: "9:30", seizo: "1.00" },
      { n: 2, jikoku: "10:15", seizo: "2.00" },
    ];
    expect(ruikeiOf(slips, 2).ruikei).toBe("2.00");
    expect(ruikeiOf(slips, 1).ruikei).toBe("3.00");
  });

  it("a NULL quantity counts as 0 but the slip is still a step; its own volume prints ''", () => {
    const slips = [
      { n: 1, jikoku: "08:00", seizo: null },
      { n: 2, jikoku: "09:00", seizo: "2.5" },
    ];
    expect(ruikeiOf(slips, 1)).toEqual({ ruikei: "0.00", yoseki: "" });
    expect(ruikeiOf(slips, 2)).toEqual({ ruikei: "2.50", yoseki: "2.50" });
  });

  it("only slips of the same date + shipment No + branch are summed", () => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { seizo: "1.00", jikoku: "08:00" });
    insSlip(db, dkey("2026-12-10", 1, 2, 1), { seizo: "10.00", jikoku: "07:00" }); // other branch, earlier
    insSlip(db, dkey("2026-12-10", 2, 1, 1), { seizo: "100.00", jikoku: "07:00" }); // other No
    insSlip(db, dkey("2026-12-11", 1, 1, 1), { seizo: "1000.00", jikoku: "07:00" }); // other day
    expect(getNonyushoData(db, dkey("2026-12-10", 1, 1, 1)).ruikei).toBe("1.00");
  });

  it("the slips after this one are not counted (slip 1 of a plan with 3 slips, in time order)", () => {
    expect(getNonyushoData(sampleDb(), dkey("2026-12-01", 1, 1, 1)).ruikei).toBe("3.75");
  });
});

describe("RULE-004/178 volume text: FormatSuchi(value, 2) = round half away from zero, fixed 2 decimals (TC.Inji:75-82)", () => {
  it.each([
    ["3.5", "3.50"],
    ["3.555", "3.56"],
    ["3.554", "3.55"],
    ["0", "0.00"],
    ["-0.004", "0.00"], // never "-0.00" (ZeroSeiki)
    [" 3.5 ", "3.50"], // ToDecimal trims
    ["", ""], // blank text = NULL
    [null, ""],
  ])("SEIZO_RYO %j -> %j", (stored, expected) => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { seizo: stored });
    expect(getNonyushoData(db, dkey("2026-12-10", 1, 1, 1)).nonyuYoseki).toBe(expected);
  });
});

describe("RULE-005 water/cement ratio (KeisanMizuCementHi ND:253-260): raw TANNI_RYO, x100, round half away to 1 decimal", () => {
  /** B02418 (water bin 7, cement bin 8, admixture bin 9) with replaced plan values; slip 003-01 No.2. */
  function ratios(set: [number, string | null][]) {
    const db = sampleDb();
    for (const [bin, v] of set) setTanni(db, "B02418", bin, v);
    const d = getNonyushoData(db, EX2);
    return { mc: d.mizuCementHi, mk: d.mizuKetsugozaiHi, haigo: d.haigoRetsu };
  }

  it("tie 41.25 rounds UP to 41.3 (165 / 400 * 100; bankers rounding would give 41.2)", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 7, "165");
    setTanni(db, "A04163", 8, "400");
    expect(getNonyushoData(db, EX1).mizuCementHi).toBe("41.3");
  });

  it("the ratio uses the raw value, not the printed one: water 172.098 prints 172.1 but 172.098 / 200 * 100 = 86.049 -> 86.0", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 7, "172.098");
    setTanni(db, "A04163", 8, "200");
    const d = getNonyushoData(db, EX1);
    expect(d.haigoRetsu[3]).toEqual({ midashi: "水", atai: "172.1" });
    expect(d.mizuCementHi).toBe("86.0");
  });

  it("water 0 -> '0.0'", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 7, "0");
    expect(getNonyushoData(db, EX1).mizuCementHi).toBe("0.0");
    expect(getNonyushoData(db, EX1).haigoRetsu[3]?.atai).toBe("0.0");
  });

  it("cement 0 -> '' (no division by zero); the cement cell still prints 0", () => {
    const r = ratios([[8, "0"]]);
    expect(r.mc).toBe("");
    expect(r.haigo[0]?.atai).toBe("0");
  });

  it("cement NULL (no value) -> ''", () => {
    expect(ratios([[8, null]]).mc).toBe("");
  });

  it("water NULL -> '' for both ratios", () => {
    const r = ratios([[7, null]]);
    expect(r.mc).toBe("");
    expect(r.mk).toBe("");
    expect(r.haigo[3]?.atai).toBe("");
  });

  it("a negative cement is calculated, not guarded: 175.0 / -350 * 100 = -50.0", () => {
    expect(ratios([[8, "-350"]]).mc).toBe("-50.0");
  });

  it("another sample mix (A05301: 171.5 / 360 * 100 = 47.6388 -> 47.6)", () => {
    expect(getNonyushoData(sampleDb(), dkey("2026-12-02", 2, 1, 1)).mizuCementHi).toBe("47.6");
  });
});

describe("RULE-006 water/binder ratio (KeisanMizuKetsugozaiHi ND:266-280)", () => {
  function ratios(set: [string, number, string | null][]) {
    const db = sampleDb();
    for (const [h, bin, v] of set) setTanni(db, h, bin, v);
    const d = getNonyushoData(db, EX2);
    return { mc: d.mizuCementHi, mk: d.mizuKetsugozaiHi };
  }

  it("tie 41.25 rounds up: water 165, cement 370 + admixture 30 -> 165 / 400 * 100 = 41.3", () => {
    expect(ratios([["B02418", 7, "165"], ["B02418", 8, "370"]])).toEqual({ mc: "44.6", mk: "41.3" });
  });

  it("admixture total 0 (bin 9 = 0) -> '' even though cement exists; the water-cement ratio is unaffected", () => {
    expect(ratios([["B02418", 9, "0"]])).toEqual({ mc: "46.1", mk: "" });
  });

  it("admixtures 30 + (-30) = 0 -> ''", () => {
    expect(ratios([["B02418", 10, "-30"]]).mk).toBe("");
  });

  it("admixture 1 and 2 are both summed: 30 + 20 -> 175.0 / (380 + 50) * 100 = 40.6976 -> 40.7", () => {
    expect(ratios([["B02418", 10, "20"]]).mk).toBe("40.7");
  });

  it("a negative admixture total that is not 0 is calculated: -10 -> 175.0 / 370 * 100 = 47.2973 -> 47.3", () => {
    expect(ratios([["B02418", 9, "-10"]]).mk).toBe("47.3");
  });

  it("cement NULL counts as 0 in the divisor: 175.0 / 30 * 100 = 583.333 -> 583.3 (water-cement ratio blank)", () => {
    expect(ratios([["B02418", 8, null]])).toEqual({ mc: "", mk: "583.3" });
  });

  it("cement 0 is the same: divisor 30 -> 583.3", () => {
    expect(ratios([["B02418", 8, "0"]])).toEqual({ mc: "", mk: "583.3" });
  });

  it("divisor 0 (cement -30 + admixture 30) -> '' ; the water-cement ratio is calculated: 175.0 / -30 * 100 = -583.3", () => {
    expect(ratios([["B02418", 8, "-30"]])).toEqual({ mc: "-583.3", mk: "" });
  });

  it("negative cement with admixture: 175.0 / (-350 + 30) * 100 = -54.6875 -> -54.7", () => {
    expect(ratios([["B02418", 8, "-350"]]).mk).toBe("-54.7");
  });

  it("water NULL with admixture present -> ''", () => {
    expect(ratios([["B02418", 7, null]]).mk).toBe("");
  });

  it("admixtures of admixture type (混和剤, bins 11-13) are not binder: A04163 with only AE agents -> ''", () => {
    expect(getNonyushoData(sampleDb(), EX1).mizuKetsugozaiHi).toBe("");
  });
});

describe("RULE-024 mix table: column assignment and display digits (MakeHaigoRetsu ND:311-324, GetBinRetsu TC:122-149)", () => {
  const baseline = () => getNonyushoData(sampleDb(), EX1).haigoRetsu;

  it("a bin with no value (NULL) is not placed, so later bins of the same kind move up: S2 NULL -> S3 becomes 細骨材②", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 5, null);
    const h = getNonyushoData(db, EX1).haigoRetsu;
    expect(h[4]).toEqual({ midashi: "細骨材①", atai: "337" });
    expect(h[5]).toEqual({ midashi: "細骨材②", atai: "211" });
    expect(h[6]).toEqual({ midashi: "細骨材③", atai: "" });
  });

  it("blank text is the same as NULL", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 5, "");
    expect(getNonyushoData(db, EX1).haigoRetsu[5]?.atai).toBe("211");
  });

  it("a bin switched off (SHIYO_FLG = 0) is not placed", () => {
    const db = sampleDb();
    sql(db, "UPDATE M_BIN SET SHIYO_FLG = 0 WHERE BIN_NO = 5");
    const h = getNonyushoData(db, EX1).haigoRetsu;
    expect(h[5]?.atai).toBe("211");
    expect(h[6]?.atai).toBe("");
  });

  it("the cement bin switched off: cement cell '' and both ratios ''", () => {
    const db = sampleDb();
    sql(db, "UPDATE M_BIN SET SHIYO_FLG = 0 WHERE BIN_NO = 8");
    const d = getNonyushoData(db, EX1);
    expect(d.haigoRetsu[0]?.atai).toBe("");
    expect(d.mizuCementHi).toBe("");
  });

  it("the third coarse bin fills 粗骨材③; a 4th coarse bin overflows and is dropped without any error or message", () => {
    const db = sampleDb();
    sql(db, "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (14, 5, 'x', 0, 1, 'G4')");
    setTanni(db, "A04163", 3, "100");
    setTanni(db, "A04163", 14, "111");
    const h = getNonyushoData(db, EX1).haigoRetsu;
    expect(h.map((c) => c.atai)).toEqual(["302", "", "", "172.0", "337", "295", "211", "541", "443", "100", "3.02", "1.51", ""]);
  });

  it("bins missing from M_BIN, and bins of an invalid kind (kind 9), are ignored", () => {
    const db = sampleDb();
    sql(db, "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (15, 9, 'x', 0, 1, 'X')");
    setTanni(db, "A04163", 99, "5");
    setTanni(db, "A04163", 15, "5");
    expect(getNonyushoData(db, EX1).haigoRetsu).toEqual(baseline());
  });

  it("the printed digits follow the bin's KEIRYO_KETA: cement bin 1 digit -> 302.0; water bin 0 digits -> 172 (ratio still from the raw 172.0)", () => {
    const db = sampleDb();
    sql(db, "UPDATE M_BIN SET KEIRYO_KETA = 1 WHERE BIN_NO = 8");
    sql(db, "UPDATE M_BIN SET KEIRYO_KETA = 0 WHERE BIN_NO = 7");
    const d = getNonyushoData(db, EX1);
    expect(d.haigoRetsu[0]?.atai).toBe("302.0");
    expect(d.haigoRetsu[3]?.atai).toBe("172");
    expect(d.mizuCementHi).toBe("57.0");
  });

  it("values are rounded half away from zero at the bin's digits: AE bin (2 digits) 3.025 -> 3.03", () => {
    const db = sampleDb();
    setTanni(db, "A04163", 11, "3.025");
    expect(getNonyushoData(db, EX1).haigoRetsu[10]?.atai).toBe("3.03");
  });

  it("the headings are always the 13 column names, also for a mix with no values at all (HAIGO_NO NULL)", () => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { haigo: null });
    const h = getNonyushoData(db, dkey("2026-12-10", 1, 1, 1)).haigoRetsu;
    expect(h.map((c) => c.midashi)).toEqual([
      "セメント", "混和材①", "混和材②", "水", "細骨材①", "細骨材②", "細骨材③", "粗骨材①", "粗骨材②", "粗骨材③", "混和剤①", "混和剤②", "混和剤③",
    ]);
    expect(h.every((c) => c.atai === "")).toBe(true);
  });

  it("the mix values come from M_HAIGO_TANNI even when M_HAIGO has no row for the mix", () => {
    const db = sampleDb();
    setTanni(db, "A99999", 8, "300");
    setTanni(db, "A99999", 7, "150.0");
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { haigo: "A99999" });
    const d = getNonyushoData(db, dkey("2026-12-10", 1, 1, 1));
    expect(d.haigoRetsu[0]?.atai).toBe("300");
    expect(d.haigoRetsu[3]?.atai).toBe("150.0");
    expect(d.mizuCementHi).toBe("50.0");
    expect(d.yobikataKigo).toBe("");
  });
});

describe("RULE-023 symbols from the mix designation (Kumitate ND:200,215,219; separators ND:73)", () => {
  function symbols(yobikata: string | null) {
    const db = sampleDb();
    sql(db, "UPDATE M_HAIGO SET YOBIKATA = @Y WHERE HAIGO_NO = 'A04163'", { Y: yobikata });
    const d = getNonyushoData(db, EX1);
    return [d.yobikataKigo, d.cementKigo];
  }

  it.each([
    ["普通 21-15-20 N", ["普通", "N"]],
    ["普通  21-15-20　N", ["普通", "N"]], // double space + U+3000
    ["普通\t21-15-20\tN", ["普通", "N"]],
    ["  普通 21-15-20 N  ", ["普通", "N"]], // empty pieces are dropped
    ["A B C D", ["A", "D"]], // the LAST word
    ["普通 N", ["普通", ""]], // 2 words: no cement symbol
    ["普通", ["普通", ""]],
    ["", ["", ""]],
    ["   ", ["", ""]],
    [null, ["", ""]],
  ])("YOBIKATA %j -> %j", (yobikata, expected) => {
    expect(symbols(yobikata)).toEqual(expected);
  });
});

describe("RULE-178 header, remarks and blank fields (Kumitate ND:196-229)", () => {
  const db1 = (fn: (db: ReturnType<typeof sampleDb>) => void) => {
    const db = sampleDb();
    fn(db);
    return getNonyushoData(db, EX1);
  };

  it("integer items print as plain digits; NULL -> ''; 0 -> '0'", () => {
    const d = db1((db) => sql(db, "UPDATE M_HAIGO SET YOBI_KYODO = NULL, SLUMP = 0, SAIDAI_SUNPO = NULL WHERE HAIGO_NO = 'A04163'"));
    expect([d.yobiKyodo, d.slump, d.saidaiSunpo]).toEqual(["", "0", ""]);
  });

  it.each([
    ["46.55", "46.6"],
    ["46.54", "46.5"],
    ["47", "47.0"],
    ["-0.04", "0.0"],
    ["", ""],
    [null, ""],
  ])("RULE-178 細骨材率 SAIKOTSUZAI_RITSU %j -> %j (1 decimal, half away from zero)", (stored, expected) => {
    const d = db1((db) => sql(db, "UPDATE M_HAIGO SET SAIKOTSUZAI_RITSU = @S WHERE HAIGO_NO = 'A04163'", { S: stored }));
    expect(d.saikotsuzaiRitsu).toBe(expected);
  });

  it("remarks: biko[0] is the fixed text, biko[1] is M_HAIGO.BIKO (NULL -> ''); always 2 elements", () => {
    expect(db1((db) => sql(db, "UPDATE M_HAIGO SET BIKO = '夏場配合' WHERE HAIGO_NO = 'A04163'")).biko).toEqual(["配合の種別: 標準配合", "夏場配合"]);
    expect(db1((db) => sql(db, "UPDATE M_HAIGO SET BIKO = NULL WHERE HAIGO_NO = 'A04163'")).biko).toEqual(["配合の種別: 標準配合", ""]);
  });

  it("no contract master row: addressee is ' 殿' (leading space kept, spec U-9) and the place is ''", () => {
    for (const keiyaku of [null, "K999"]) {
      const db = sampleDb();
      insSlip(db, dkey("2026-12-10", 1, 1, 1), { keiyaku });
      const d = getNonyushoData(db, dkey("2026-12-10", 1, 1, 1));
      expect([d.atesaki, d.nonyuBasho]).toEqual([" 殿", ""]);
    }
  });

  it("no mix master row (HAIGO_NO NULL): yobikata items, symbols, remarks 2 and the ratio of bins are all ''", () => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { haigo: null });
    const d = getNonyushoData(db, dkey("2026-12-10", 1, 1, 1));
    expect([d.yobikataKigo, d.yobiKyodo, d.slump, d.saidaiSunpo, d.cementKigo, d.mizuCementHi, d.mizuKetsugozaiHi, d.saikotsuzaiRitsu]).toEqual(
      ["", "", "", "", "", "", "", ""],
    );
    expect(d.biko).toEqual(["配合の種別: 標準配合", ""]);
  });

  it("NULL car number and NULL departure time -> ''", () => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 1), { shaBan: null, jikoku: null });
    const d = getNonyushoData(db, dkey("2026-12-10", 1, 1, 1));
    expect([d.shaBan, d.hatsuJikoku, d.chakuJikoku, d.sludgeKokeibunRitsu]).toEqual(["", "", "", ""]);
  });

  it("RULE-025 inputs: company / plant come from M_SETTEI KAISHA_MEI / KOJO_MEI; missing keys -> ''", () => {
    const changed = db1((db) => sql(db, "UPDATE M_SETTEI SET SETTEI_CHI = '第二工場' WHERE SETTEI_KEY = 'KOJO_MEI'"));
    expect([changed.kaishaMei, changed.kojoMei]).toEqual(["架空生コンクリート株式会社", "第二工場"]);
    const none = db1((db) => sql(db, "DELETE FROM M_SETTEI WHERE SETTEI_KEY IN ('KAISHA_MEI', 'KOJO_MEI')"));
    expect([none.kaishaMei, none.kojoMei]).toEqual(["", ""]);
  });

  it.each([
    ["2026-12-01", "2026年12月1日"],
    ["2026-10-09", "2026年10月9日"],
    ["2026-12-31", "2026年12月31日"],
    ["2024-02-29", "2024年2月29日"],
    ["2026-02-30", "2026-02-30"], // not a date: printed as it is
    ["2026-1-5", "2026-1-5"], // not zero padded: TryParseExact "yyyy-MM-dd" fails
    ["2026/12/01", "2026/12/01"],
  ])("RULE-178 納入年月日 SHUKKA_BI %j -> %j", (bi, expected) => {
    const db = sampleDb();
    insSlip(db, dkey(bi, 9, 1, 1)); // shukkaNo 9: never collides with the sample slips (001-01 etc.)
    expect(getNonyushoData(db, dkey(bi, 9, 1, 1)).nonyuBi).toBe(expected);
  });

  it("the slip number prints without zero padding: 'No.' = '2', 12 -> '12'", () => {
    const db = sampleDb();
    insSlip(db, dkey("2026-12-10", 1, 1, 12));
    expect(getNonyushoData(db, dkey("2026-12-10", 1, 1, 12)).denpyoNo).toBe("12");
    expect(getNonyushoData(db, EX1).denpyoNo).toBe("2");
  });
});
