// FrmBin list: getBinIchiran (GetIchiran BD:51-65) and the sample data it is built from (DbInitSample.cs:80-92).
//   RULE-120 (bin in-use flag shown as 使用 / 未使用), RULE-121 (list shown in BIN_NO order), RULE-110 (stored columns)
// Oracle: C# read by hand. SQL = SELECT BIN_NO, BIN_KIGO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG FROM M_BIN ORDER BY BIN_NO (BD:54-56);
//   ZAIRYO_KBN_MEI = ZairyoKbn.GetMei(kbn ?? 0), "" outside 1..6 (ZairyoKbn.cs:33-36);
//   SHIYO_MEI = SHIYO_FLG == 1 ? "使用" : "未使用" (BD:62: strictly 1, so 0, 2 and NULL are all 未使用).
import { describe, expect, it } from "vitest";
import { getBinIchiran, type BinRow } from "../main/index";
import { countBin, insBin, sampleDb, SAMPLE_BINS, schemaDb } from "./support";

// Every sample bin has SHIYO_FLG = 1 (DS:98 inserts the literal 1).
const SAMPLE_ROWS: readonly BinRow[] = SAMPLE_BINS.map((b) => ({
  binNo: b.no,
  binKigo: b.kigo,
  zairyoKbn: b.kbn,
  zairyoKbnMei: b.kbnMei,
  zairyoMei: b.mei,
  keiryoKeta: b.keta,
  shiyoFlg: 1,
  shiyoMei: "使用",
}));

describe("getBinIchiran (BD:51-65)", () => {
  it("RULE-121 sample DB -> 13 rows in bin-number order with the derived columns (literal first and last rows)", () => {
    const rows = getBinIchiran(sampleDb());
    expect(rows).toHaveLength(13);
    expect(rows[0]).toEqual({
      binNo: 1,
      binKigo: "G1",
      zairyoKbn: 5,
      zairyoKbnMei: "粗骨材",
      zairyoMei: "砕石2005",
      keiryoKeta: 0,
      shiyoFlg: 1,
      shiyoMei: "使用",
    });
    expect(rows[12]).toEqual({
      binNo: 13,
      binKigo: "AE3",
      zairyoKbn: 6,
      zairyoKbnMei: "混和剤",
      zairyoMei: "高性能AE減水剤",
      keiryoKeta: 2,
      shiyoFlg: 1,
      shiyoMei: "使用",
    });
  });

  it("RULE-121 sample DB -> all 13 rows equal the hand-copied sample table (DS:80-92)", () => {
    expect(getBinIchiran(sampleDb())).toEqual(SAMPLE_ROWS);
  });

  it("RULE-110 sample DB: keta is 1 for water (bin 7), 2 for the three 混和剤 bins (11-13), 0 for the other nine", () => {
    const ketas = getBinIchiran(sampleDb()).map((r) => r.keiryoKeta);
    expect(ketas).toEqual([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 2, 2]);
  });

  it("RULE-121 empty table -> empty list", () => {
    expect(getBinIchiran(schemaDb())).toEqual([]);
  });

  it("RULE-121 order is numeric on BIN_NO (INTEGER PRIMARY KEY): 10 comes after 9, not after 1", () => {
    const db = schemaDb();
    for (const no of [10, 2, 13, 1, 9]) insBin(db, no, 5, "x", 0, 1, `X${no}`);
    expect(getBinIchiran(db).map((r) => r.binNo)).toEqual([1, 2, 9, 10, 13]);
  });

  it("RULE-120 SHIYO_MEI: flag 1 -> 使用; flag 0 -> 未使用; any other value (2) -> 未使用 (BD:62 compares with == 1)", () => {
    const db = schemaDb();
    insBin(db, 1, 5, "a", 0, 1, "A1");
    insBin(db, 2, 5, "b", 0, 0, "A2");
    insBin(db, 3, 5, "c", 0, 2, "A3");
    expect(getBinIchiran(db).map((r) => [r.shiyoFlg, r.shiyoMei])).toEqual([
      [1, "使用"],
      [0, "未使用"],
      [2, "未使用"],
    ]);
  });

  it("RULE-121 ZAIRYO_KBN_MEI is '' outside 1..6 (kinds 0, 7 and 99 stored directly)", () => {
    const db = schemaDb();
    insBin(db, 1, 0, "a", 0, 1, "A1");
    insBin(db, 2, 7, "b", 0, 1, "A2");
    insBin(db, 3, 99, "c", 0, 1, "A3");
    expect(getBinIchiran(db).map((r) => [r.zairyoKbn, r.zairyoKbnMei])).toEqual([
      [0, ""],
      [7, ""],
      [99, ""],
    ]);
  });

  it("RULE-121 each kind 1..6 maps to its name (ZairyoKbn.cs:27)", () => {
    const db = schemaDb();
    for (let k = 1; k <= 6; k += 1) insBin(db, k, k, "m", 0, 1, `K${k}`);
    expect(getBinIchiran(db).map((r) => r.zairyoKbnMei)).toEqual(["セメント", "混和材", "水", "細骨材", "粗骨材", "混和剤"]);
  });

  it("RULE-110 NULL ZAIRYO_MEI / BIN_KIGO come back as '' (the screen shows them through DbAccess.ToStr, B:223,225; see report Q4)", () => {
    const db = schemaDb();
    insBin(db, 1, 5, null, 0, 1, null);
    expect(getBinIchiran(db)).toEqual([
      { binNo: 1, binKigo: "", zairyoKbn: 5, zairyoKbnMei: "粗骨材", zairyoMei: "", keiryoKeta: 0, shiyoFlg: 1, shiyoMei: "使用" },
    ]);
  });

  it("RULE-121 does not write anything", () => {
    const db = sampleDb();
    getBinIchiran(db);
    expect(countBin(db)).toBe(13);
  });
});

describe("sample data preconditions (hand-copied from DS:80-92)", () => {
  it("RULE-079 the 13 symbols are distinct case-insensitively (G1-3, S1-3, W1, C1, F1-2, AE1-3)", () => {
    const upper = SAMPLE_BINS.map((b) => b.kigo.toUpperCase());
    expect(new Set(upper).size).toBe(13);
  });

  it("RULE-083 bins per kind in the sample: kind 1 -> 1, 2 -> 2, 3 -> 1, 4 -> 3, 5 -> 3, 6 -> 3 (sum 13): every kind is exactly full", () => {
    const perKbn = [1, 2, 3, 4, 5, 6].map((k) => getBinIchiran(sampleDb()).filter((r) => r.zairyoKbn === k).length);
    expect(perKbn).toEqual([1, 2, 1, 3, 3, 3]);
  });
});
