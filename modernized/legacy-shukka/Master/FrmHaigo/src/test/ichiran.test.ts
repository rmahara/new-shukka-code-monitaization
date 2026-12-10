// FrmHaigo list and grid loading: getHaigoIchiran, getMeisai.
//   RULE-109 (grid shows in-use bins only), RULE-051 (display digits that the row check later tolerates), RULE-111 (list of mixes)
// Oracle: GetIchiran FD:38-44, ShowSentakuGyo F:292-310, GetMeisai FD:56-66, ShowMeisai F:459-468, ShowHaigoRetsuMei F:474-490,
// AddGyo F:496-513, GamenUtil.SetSuchiCell GU:215-220, NyuryokuCheck.GetShosuKeta/GetHyojiKeta/FormatSuchi NC:114-143,
// DbAccess.ToStr/ToDecimal DA:198-224, TanniryoCalc.GetBinRetsuMei TC:98-101 / GetBinRetsu TC:122-149, sample data DS:78-176.
//
// Assumption (see README): HaigoRow carries only strings (the same nine keys as HaigoInput), exactly what the screen puts into the input boxes.
import { describe, expect, it } from "vitest";
import { execute } from "@domain/Common/DbAccess";
import { getHaigoIchiran, getMeisai, type MeisaiRow } from "../main/index";
import { insBin, insHaigo, insTanni, sampleDb, schemaDb, setBinShiyo } from "./support";

describe("getHaigoIchiran (FD:38-44, F:299-308)", () => {
  it("RULE-111 sample data: five mixes, ordered by HAIGO_NO, numbers as text, warimashi 0.000, saikotsuzai 0.0", () => {
    expect(getHaigoIchiran(sampleDb())).toEqual([
      { haigoNo: "A01808", yobikata: "普通 18-8-20 N", yobiKyodo: "18", slump: "8", saidaiSunpo: "20",
        cementShurui: "普通ポルトランドセメント", yosekiWarimashi: "1.015", biko: "", saikotsuzaiRitsu: "46.5" },
      { haigoNo: "A02418", yobikata: "普通 24-18-20 N", yobiKyodo: "24", slump: "18", saidaiSunpo: "20",
        cementShurui: "普通ポルトランドセメント", yosekiWarimashi: "1.015", biko: "", saikotsuzaiRitsu: "47.5" },
      { haigoNo: "A04163", yobikata: "普通 21-15-20 N", yobiKyodo: "21", slump: "15", saidaiSunpo: "20",
        cementShurui: "普通ポルトランドセメント", yosekiWarimashi: "1.015", biko: "", saikotsuzaiRitsu: "47.0" },
      { haigoNo: "A05301", yobikata: "普通 30-15-20 N", yobiKyodo: "30", slump: "15", saidaiSunpo: "20",
        cementShurui: "普通ポルトランドセメント", yosekiWarimashi: "1.015", biko: "", saikotsuzaiRitsu: "44.5" },
      { haigoNo: "B02418", yobikata: "早強 24-12-20 H", yobiKyodo: "24", slump: "12", saidaiSunpo: "20",
        cementShurui: "早強ポルトランドセメント", yosekiWarimashi: "1.015", biko: "", saikotsuzaiRitsu: "46.0" },
    ]);
  });

  it("RULE-111 an empty M_HAIGO gives an empty list", () => {
    expect(getHaigoIchiran(schemaDb())).toEqual([]);
  });

  it("RULE-111 order is plain TEXT ascending (binary): '-1' < '10' < '2' < 'A1' < 'B' < 'a1' (no collation in the SQL, FD:43)", () => {
    const db = schemaDb();
    for (const no of ["a1", "B", "2", "A1", "10", "-1"]) insHaigo(db, no);
    expect(getHaigoIchiran(db).map((r) => r.haigoNo)).toEqual(["-1", "10", "2", "A1", "B", "a1"]);
  });

  it("RULE-111 NULL integers / decimals / strings are shown as empty text (ToStr, ToDecimal -> null -> '', F:301-308)", () => {
    const db = schemaDb();
    execute(db, "INSERT INTO M_HAIGO (HAIGO_NO) VALUES ('N1')");
    expect(getHaigoIchiran(db)).toEqual([
      { haigoNo: "N1", yobikata: "", yobiKyodo: "", slump: "", saidaiSunpo: "", cementShurui: "", yosekiWarimashi: "", biko: "", saikotsuzaiRitsu: "" },
    ]);
  });

  it("RULE-111 stored '' for the decimal columns is also empty (ToDecimal treats '' as null, DA:219)", () => {
    const db = schemaDb();
    insHaigo(db, "N1", { YOSEKI_WARIMASHI: "", SAIKOTSUZAI_RITSU: "" });
    const row = getHaigoIchiran(db)[0];
    expect(row?.yosekiWarimashi).toBe("");
    expect(row?.saikotsuzaiRitsu).toBe("");
  });

  it.each([
    ["1.5", "1.500"],
    ["1", "1.000"],
    ["0.5", "0.500"],
    ["1.015", "1.015"],
    ["9.999", "9.999"],
  ])("RULE-111 stored yosekiWarimashi '%s' is shown with 3 decimals '%s' (NC:140-143, keta 3)", (stored, shown) => {
    const db = schemaDb();
    insHaigo(db, "N1", { YOSEKI_WARIMASHI: stored });
    expect(getHaigoIchiran(db)[0]?.yosekiWarimashi).toBe(shown);
  });

  it.each([
    ["47", "47.0"],
    ["47.5", "47.5"],
    ["0", "0.0"],
    ["100", "100.0"],
    ["46.50", "46.5"],
  ])("RULE-111 stored saikotsuzai '%s' is shown with 1 decimal '%s'", (stored, shown) => {
    const db = schemaDb();
    insHaigo(db, "N1", { SAIKOTSUZAI_RITSU: stored });
    expect(getHaigoIchiran(db)[0]?.saikotsuzaiRitsu).toBe(shown);
  });

  it("RULE-111 stored integers 0 and 007 are shown as '0' and '7' (INTEGER columns)", () => {
    const db = schemaDb();
    insHaigo(db, "N1", { YOBI_KYODO: 0, SLUMP: 7, SAIDAI_SUNPO: 999 });
    const row = getHaigoIchiran(db)[0];
    expect([row?.yobiKyodo, row?.slump, row?.saidaiSunpo]).toEqual(["0", "7", "999"]);
  });

  it("RULE-111 free text is returned as stored (no trimming on read)", () => {
    const db = schemaDb();
    insHaigo(db, "N1", { YOBIKATA: " 呼び方 ", CEMENT_SHURUI: "セ ", BIKO: "メモ\n2行目" });
    const row = getHaigoIchiran(db)[0];
    expect([row?.yobikata, row?.cementShurui, row?.biko]).toEqual([" 呼び方 ", "セ ", "メモ\n2行目"]);
  });
});

/** Rows of A04163 (DS:153-155) as [bin, kigo, mei, kbn, keta, hiritsu, haigoRyo, tanniRyo, haigoRetsuMei].
 *  Ratios print with 1 decimal (55 -> "55.0"); quantities with max(KEIRYO_KETA, real decimals): water 172.0 -> "172.0" (keta 1), AE 3.02 (keta 2).
 *  Retsu names: bins with a tanni value, packed per kind in bin order (TC:122-149); cement and water have one column so no circled digit. */
const A04163: readonly (readonly [number, string, string, number, number, string, string, string, string])[] = [
  [1, "G1", "砕石2005", 5, 0, "55.0", "984", "541", "粗骨材①"],
  [2, "G2", "砕石1505", 5, 0, "45.0", "", "443", "粗骨材②"],
  [3, "G3", "砕石4005", 5, 0, "", "", "", ""],
  [4, "S1", "陸砂", 4, 0, "40.0", "843", "337", "細骨材①"],
  [5, "S2", "砕砂", 4, 0, "35.0", "", "295", "細骨材②"],
  [6, "S3", "山砂", 4, 0, "25.0", "", "211", "細骨材③"],
  [7, "W1", "上水道水", 3, 1, "", "172.0", "172.0", "水"],
  [8, "C1", "普通ポルトランド", 1, 0, "", "302", "302", "セメント"],
  [9, "F1", "フライアッシュ", 2, 0, "", "", "", ""],
  [10, "F2", "高炉スラグ微粉末", 2, 0, "", "", "", ""],
  [11, "AE1", "AE減水剤", 6, 2, "", "3.02", "3.02", "混和剤①"],
  [12, "AE2", "AE剤", 6, 2, "", "1.51", "1.51", "混和剤②"],
  [13, "AE3", "高性能AE減水剤", 6, 2, "", "", "", ""],
];

const asRow = (t: (typeof A04163)[number]): MeisaiRow => ({
  binNo: t[0], binKigo: t[1], zairyoMei: t[2], zairyoKbn: t[3], keiryoKeta: t[4],
  hiritsu: t[5], haigoRyo: t[6], tanniRyo: t[7], haigoRetsuMei: t[8],
  hyoji: { hiritsu: t[5], haigoRyo: t[6], tanniRyo: t[7] },
});

describe("getMeisai on the sample data (FD:56-66, F:459-513)", () => {
  it("RULE-109 A04163: all 13 in-use bins in bin order with the hand-derived display strings, retsu names and hyoji = shown values", () => {
    expect(getMeisai(sampleDb(), "A04163")).toEqual(A04163.map(asRow));
  });

  it("RULE-109 A05301 (spot rows): ratio-less G1 940 is the only coarse bin -> 粗骨材①; S1/S3 60/40 -> 細骨材①/②; bin 5 stays blank", () => {
    const rows = getMeisai(sampleDb(), "A05301");
    const by = (n: number) => rows.find((r) => r.binNo === n);
    expect([by(1)?.hiritsu, by(1)?.haigoRyo, by(1)?.tanniRyo, by(1)?.haigoRetsuMei]).toEqual(["", "940", "940", "粗骨材①"]);
    expect([by(4)?.hiritsu, by(4)?.haigoRyo, by(4)?.tanniRyo, by(4)?.haigoRetsuMei]).toEqual(["60.0", "840", "504", "細骨材①"]);
    expect([by(5)?.hiritsu, by(5)?.haigoRyo, by(5)?.tanniRyo, by(5)?.haigoRetsuMei]).toEqual(["", "", "", ""]);
    expect([by(6)?.hiritsu, by(6)?.haigoRyo, by(6)?.tanniRyo, by(6)?.haigoRetsuMei]).toEqual(["40.0", "", "336", "細骨材②"]);
    expect([by(7)?.haigoRyo, by(7)?.tanniRyo]).toEqual(["171.5", "171.5"]);
    expect([by(11)?.haigoRyo, by(12)?.haigoRyo, by(13)?.haigoRyo]).toEqual(["3.24", "2.16", ""]);
  });

  it("RULE-109 A01808 (spot rows): fine aggregate S2/S3 by hand (no ratio), coarse G2/G3 by ratio 60/40 -> 粗骨材①/②, G1 blank", () => {
    const rows = getMeisai(sampleDb(), "A01808");
    const by = (n: number) => rows.find((r) => r.binNo === n);
    expect([by(1)?.hiritsu, by(1)?.tanniRyo, by(1)?.haigoRetsuMei]).toEqual(["", "", ""]);
    expect([by(2)?.hiritsu, by(2)?.haigoRyo, by(2)?.tanniRyo, by(2)?.haigoRetsuMei]).toEqual(["60.0", "1010", "606", "粗骨材①"]);
    expect([by(3)?.hiritsu, by(3)?.haigoRyo, by(3)?.tanniRyo, by(3)?.haigoRetsuMei]).toEqual(["40.0", "", "404", "粗骨材②"]);
    expect([by(5)?.haigoRyo, by(5)?.tanniRyo, by(5)?.haigoRetsuMei]).toEqual(["500", "500", "細骨材①"]);
    expect([by(6)?.haigoRyo, by(6)?.tanniRyo, by(6)?.haigoRetsuMei]).toEqual(["380", "380", "細骨材②"]);
    expect(by(4)?.haigoRetsuMei).toBe("");
  });

  it("RULE-109 '' (new mix) gives the 13 in-use bins with every value, retsu name and hyoji empty", () => {
    const rows = getMeisai(sampleDb(), "");
    expect(rows.map((r) => r.binNo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    for (const r of rows) {
      expect([r.hiritsu, r.haigoRyo, r.tanniRyo, r.haigoRetsuMei]).toEqual(["", "", "", ""]);
      expect(r.hyoji).toEqual({ hiritsu: "", haigoRyo: "", tanniRyo: "" });
    }
    expect(rows[6]).toMatchObject({ binNo: 7, binKigo: "W1", zairyoMei: "上水道水", zairyoKbn: 3, keiryoKeta: 1 });
  });

  it("RULE-109 an unregistered mix number behaves like '' (LEFT JOIN finds nothing)", () => {
    expect(getMeisai(sampleDb(), "ZZZ")).toEqual(getMeisai(sampleDb(), ""));
  });

  it("RULE-109 no bins in M_BIN -> no rows", () => {
    expect(getMeisai(schemaDb(), "")).toEqual([]);
  });
});

describe("getMeisai: which bins and which digits (FD:58-64, AddGyo F:496-513, GU:215-220)", () => {
  it("RULE-109 bins with SHIYO_FLG = 0 are not listed, even when the mix has a row for them (the row is only removed at save)", () => {
    const db = sampleDb();
    setBinShiyo(db, 2, 0);
    const rows = getMeisai(db, "A04163");
    expect(rows.map((r) => r.binNo)).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    // 粗骨材 packing sees only the in-use bin 1 now; the removed bin 2 no longer takes the 粗骨材② slot
    expect(rows.find((r) => r.binNo === 1)?.haigoRetsuMei).toBe("粗骨材①");
  });

  it("RULE-109 rows come in BIN_NO order whatever the insertion order, and NULL BIN_KIGO / ZAIRYO_MEI are shown as ''", () => {
    const db = schemaDb();
    insBin(db, 5, 4, null, 0, 1, null);
    insBin(db, 2, 4, "陸砂", 0, 1, "S1");
    const rows = getMeisai(db, "");
    expect(rows.map((r) => [r.binNo, r.binKigo, r.zairyoMei])).toEqual([[2, "S1", "陸砂"], [5, "", ""]]);
  });

  it("RULE-051 a stored quantity with more decimals than the bin's KEIRYO_KETA keeps them (water keta 1, stored 12.345 -> '12.345', not rounded)", () => {
    const db = sampleDb();
    insHaigo(db, "N1");
    insTanni(db, "N1", 7, "12.345", "12.345");
    const w = getMeisai(db, "N1").find((r) => r.binNo === 7);
    expect([w?.haigoRyo, w?.tanniRyo]).toEqual(["12.345", "12.345"]);
    expect(w?.hyoji).toEqual({ hiritsu: "", haigoRyo: "12.345", tanniRyo: "12.345" });
  });

  it("RULE-051 trailing zeros do not count as real decimals: stored '172.50' on keta 1 -> '172.5'; stored '5' on keta 2 -> '5.00'", () => {
    const db = sampleDb();
    insHaigo(db, "N1");
    insTanni(db, "N1", 7, "172.50", null);
    insTanni(db, "N1", 11, "5", null);
    const rows = getMeisai(db, "N1");
    expect(rows.find((r) => r.binNo === 7)?.haigoRyo).toBe("172.5");
    expect(rows.find((r) => r.binNo === 11)?.haigoRyo).toBe("5.00");
  });

  it("RULE-051 ratio: stored '55' -> '55.0'; '33.30' -> '33.3'; '12.34' (more than 1 decimal) -> '12.34'; '0.5' -> '0.5'", () => {
    const db = sampleDb();
    insHaigo(db, "N1");
    insTanni(db, "N1", 1, null, null, "55");
    insTanni(db, "N1", 2, null, null, "33.30");
    insTanni(db, "N1", 3, null, null, "12.34");
    insTanni(db, "N1", 4, null, null, "0.5");
    const rows = getMeisai(db, "N1");
    expect([1, 2, 3, 4].map((n) => rows.find((r) => r.binNo === n)?.hiritsu)).toEqual(["55.0", "33.3", "12.34", "0.5"]);
  });

  it("RULE-109 a stored '' (empty text, not NULL) is shown as empty and does not count as a tanni value for the retsu name", () => {
    const db = sampleDb();
    insHaigo(db, "N1");
    insTanni(db, "N1", 8, "", "");
    const c = getMeisai(db, "N1").find((r) => r.binNo === 8);
    expect([c?.haigoRyo, c?.tanniRyo, c?.haigoRetsuMei]).toEqual(["", "", ""]);
  });

  it("RULE-109 retsu names only for bins that have a tanni value: a row with only HAIGO_RYO or only a ratio gets no name", () => {
    const db = sampleDb();
    insHaigo(db, "N1");
    insTanni(db, "N1", 4, "100", null, "50");
    insTanni(db, "N1", 5, null, "40", null);
    const rows = getMeisai(db, "N1");
    expect(rows.find((r) => r.binNo === 4)?.haigoRetsuMei).toBe("");
    expect(rows.find((r) => r.binNo === 5)?.haigoRetsuMei).toBe("細骨材①");
  });

  it("RULE-109 retsu names: a second cement bin beyond the single cement column gets no name (overflow, TC:140-143)", () => {
    const db = sampleDb();
    insBin(db, 14, 1, "別セメント", 0, 1, "C2");
    insHaigo(db, "N1");
    insTanni(db, "N1", 8, "300", "300");
    insTanni(db, "N1", 14, "50", "50");
    const rows = getMeisai(db, "N1");
    expect(rows.find((r) => r.binNo === 8)?.haigoRetsuMei).toBe("セメント");
    expect(rows.find((r) => r.binNo === 14)?.haigoRetsuMei).toBe("");
  });
});
