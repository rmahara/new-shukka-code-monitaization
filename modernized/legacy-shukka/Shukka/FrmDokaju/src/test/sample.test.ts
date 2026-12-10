// FrmDokaju on the legacy sample data (DbInitSample.cs, new DB only): T_DOKAJU 66 batches / 536 rows, and what the lists show for each date.
//   RULE-112 (list), RULE-128 (batch-level values on every row), RULE-134 (rate only on aggregates in the sample), RULE-033 (numbers), RULE-034
// Oracle: DbInitSample.cs InsertDokaju1/2 (:304-618) + InsertBatch (:625-639) + BINS_* (:18-33), InsertJisseki (:222-285), InsertYotei (:189-207).
// The expected tables in sampleExpected.ts were produced by an independent Python reader of those literal tables (no .NET).
// Hand counts (cross-checked by Python): batches per date 13 / 12 / 13 / 15 / 13 (12-01, 02, 03, 04, 07) = 66; rows per date 109 / 96 / 103 / 127 / 101 = 536;
// rows per bin set: A04163 16 batches x 9 = 144, A02418 21 x 9 = 189, A05301 12 x 7 = 84, A01808 12 x 7 = 84, B02418 5 x 7 = 35 (sum 536);
// 284 rows carry a surface-water rate (all on bins of class 4/5), the others are NULL; 36 vouchers = all 36 T_JISSEKI rows have 1-2 batches.
import { describe, expect, it } from "vitest";
import { query } from "@domain/Common/DbAccess";
import { getBatchIchiran, getShukkaList } from "../main/index";
import { SAMPLE_BATCHES, SAMPLE_ICHIRAN, SAMPLE_SHUKKA_LIST } from "./sampleExpected";
import { parseKey, sampleDb, SAMPLE_BINS } from "./support";

const DATES = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"] as const;

describe("sample T_DOKAJU as stored (hand count)", () => {
  it("RULE-128 66 batches and 536 rows in total", () => {
    const db = sampleDb();
    expect(SAMPLE_BATCHES).toHaveLength(66);
    expect(SAMPLE_BATCHES.reduce((n, b) => n + b[6].length, 0)).toBe(536);
    expect(Number(query(db, "SELECT COUNT(*) AS N FROM T_DOKAJU")[0]?.N)).toBe(536);
    expect(Number(query(db, "SELECT COUNT(*) AS N FROM (SELECT DISTINCT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO FROM T_DOKAJU)")[0]?.N)).toBe(66);
  });
  it.each([
    ["2026-12-01", 13, 109], ["2026-12-02", 12, 96], ["2026-12-03", 13, 103], ["2026-12-04", 15, 127], ["2026-12-07", 13, 101],
  ] as const)("RULE-128 %s: %i batches, %i rows", (d, batches, rows) => {
    const db = sampleDb();
    const r = query(db, "SELECT COUNT(*) AS N, COUNT(DISTINCT SHUKKA_NO || '-' || EDABAN || '-' || RUIKEI_DAISU || '-' || BATCH_NO) AS B FROM T_DOKAJU WHERE SHUKKA_BI = @D", { D: d })[0];
    expect([Number(r?.B), Number(r?.N)]).toEqual([batches, rows]);
  });
  it("RULE-128 rows per bin count of the batch: 9 (A04163, A02418), 7 (A05301, A01808, B02418)", () => {
    const db = sampleDb();
    const per = query(db, "SELECT COUNT(*) AS N FROM T_DOKAJU GROUP BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO").map((r) => Number(r.N));
    expect(per.filter((n) => n === 9)).toHaveLength(37);
    expect(per.filter((n) => n === 7)).toHaveLength(29);
  });
  it("RULE-128 every stored cell equals the literal of the legacy table (TEXT with written scale; cumulative no. INTEGER; time / amount repeated on every row)", () => {
    const db = sampleDb();
    for (const [bi, key, batchNo, ruikei, jikoku, neri, bins, settei, keiryo, hyo] of SAMPLE_BATCHES) {
      const [no, eda, dai] = parseKey(key);
      const rows = query(
        db,
        "SELECT BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU FROM T_DOKAJU " +
          "WHERE SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA AND RUIKEI_DAISU = @DAI AND BATCH_NO = @B ORDER BY ROWID",
        { BI: bi, NO: no, EDA: eda, DAI: dai, B: batchNo },
      ).map((r) => [Number(r.BIN_NO), Number(r.RUIKEI_BATCH_NO), r.KEIRYO_JIKOKU, r.NERI_RYO, r.SETTEI_CHI, r.KEIRYO_CHI, r.HYOMENSUI_RITSU]);
      expect(rows).toEqual(bins.map((bin, i) => [bin, ruikei, jikoku, neri, settei[i], keiryo[i], hyo[i]]));
    }
  });
  it("RULE-134 284 rows have a surface-water rate and every one of them is on an aggregate bin (class 4 or 5)", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT BIN_NO FROM T_DOKAJU WHERE HYOMENSUI_RITSU IS NOT NULL").map((r) => Number(r.BIN_NO));
    expect(rows).toHaveLength(284);
    expect(rows.every((n) => [4, 5].includes(SAMPLE_BINS[n]?.zairyoKbn ?? 0))).toBe(true);
  });
  it("RULE-033 per date the cumulative numbers are 1..n without gaps and the time never goes backwards", () => {
    for (const d of DATES) {
      const bs = SAMPLE_BATCHES.filter((b) => b[0] === d);
      expect(bs.map((b) => b[3])).toEqual(bs.map((_, i) => i + 1));
      expect(bs.map((b) => b[4])).toEqual([...bs.map((b) => b[4])].sort());
    }
  });
});

describe("sample lists per date", () => {
  it.each(DATES)("RULE-112 %s: batch list = expected rows in the legacy order (time, cumulative no.)", (d) => {
    const got = getBatchIchiran(sampleDb(), d).map((r) => [
      r.keiryoJikoku, r.ruikeiBatchNo, r.denpyoKey, r.yoteiBangou, r.denpyoNo, r.batchNo, r.shaBan, r.genbaMei, r.haigoNo, r.neriRyo,
    ]);
    expect(got).toEqual(SAMPLE_ICHIRAN[d]?.map((r) => [...r]));
  });
  it.each(DATES)("RULE-112 %s: voucher combo = expected items in departure-time order", (d) => {
    const got = getShukkaList(sampleDb(), d).map((s) => [s.denpyoKey, s.hyoji, s.shukkaJoho]);
    expect(got).toEqual(SAMPLE_SHUKKA_LIST[d]?.map((r) => [...r]));
  });
  it("RULE-112 list sizes: 13 / 12 / 13 / 15 / 13 batches and 7 / 7 / 7 / 8 / 7 vouchers", () => {
    const db = sampleDb();
    expect(DATES.map((d) => getBatchIchiran(db, d).length)).toEqual([13, 12, 13, 15, 13]);
    expect(DATES.map((d) => getShukkaList(db, d).length)).toEqual([7, 7, 7, 8, 7]);
  });
  it("RULE-112 the very first combo item of 2026-12-01 (hand-read) and one list row (hand-read)", () => {
    const db = sampleDb();
    expect(getShukkaList(db, "2026-12-01")[0]).toEqual({
      denpyoKey: "001-01-01", hyoji: "001-01　伝票No 1　08:20　架空中央倉庫新築工事", shukkaJoho: "配合 A04163　製造量 3.75 m³",
    });
    expect(getBatchIchiran(db, "2026-12-01")[0]).toEqual({
      keiryoJikoku: "08:12", ruikeiBatchNo: 1, denpyoKey: "001-01-01", yoteiBangou: "001-01", denpyoNo: 1, batchNo: 1,
      shaBan: "318", genbaMei: "架空中央倉庫新築工事", haigoNo: "A04163", neriRyo: "2.00",
    });
  });
});
