// FrmDokaju lists: getShokiShukkaBi (S1), getShukkaList (S2), getBatchIchiran (S3), getNextRuikeiBatchNo (S8), getNextBatchNo (S9).
//   RULE-163 (date on open), RULE-033 (next number = max + 1), RULE-034 (kneading amount = numerically largest), RULE-112 (list reload)
// Oracle: ShokiHyoji D:252-255, FrmJisseki.GetSaishinShukkaBi FJ:51-54 (SELECT MAX(SHUKKA_BI) FROM T_JISSEKI, vouchers only), GU:243-252 ToHizuke,
// GetShukkaList DD:19-31, GetBatchIchiran DD:41-56, GetNeriRyo DD:80-85, GetNextRuikeiBatchNo DD:104-110, GetNextBatchNo DD:113-117,
// GetShukkaJoho D:298-306, NC:140-143 FormatSuchi. Full sample lists are in sample.test.ts.
// Shapes: IchiranRow = { keiryoJikoku, ruikeiBatchNo (number|null), denpyoKey, yoteiBangou, denpyoNo (number), batchNo (number), shaBan,
//   genbaMei, haigoNo, neriRyo ("0.00" text, "" for NULL) }; ShukkaItem = { denpyoKey, hyoji, shukkaJoho }. NULL text columns come back as "".
import { describe, expect, it } from "vitest";
import { getBatchIchiran, getNextBatchNo, getNextRuikeiBatchNo, getShokiShukkaBi, getShukkaList } from "../main/index";
import { BI, insBatch, insJisseki, insKeiyaku, miniDb, sampleDb, schemaDb } from "./support";

const SP = "　"; // U+3000, the separator of HYOJI (DD:23)
const G: [number, string, string, null][] = [[4, "1", "1", null]];

describe("getShokiShukkaBi: the date shown on open", () => {
  it("RULE-163 the latest voucher date of the sample data", () => {
    expect(getShokiShukkaBi(sampleDb(), "2026-12-09")).toBe("2026-12-07");
  });
  it("RULE-163 no vouchers at all -> the given 'today'", () => {
    expect(getShokiShukkaBi(schemaDb(), "2026-12-09")).toBe("2026-12-09");
  });
  it("RULE-163 the latest date comes from T_JISSEKI, not from T_DOKAJU (a later voucher without batches wins)", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", G);
    insJisseki(db, "2026-12-09", "001-01-01");
    expect(getShokiShukkaBi(db, "2026-12-20")).toBe("2026-12-09");
  });
  it("RULE-163 batches without any voucher do not count", () => {
    const db = schemaDb();
    insBatch(db, "2026-12-05", "001-01-01", 1, 1, "08:00", "1.00", G);
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-09");
  });
  it.each(["2026-13-45", "abc", "2026-02-30"])("RULE-163 a latest value that is not a date ('%s') -> today", (bad) => {
    const db = schemaDb();
    insJisseki(db, bad, "001-01-01");
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-09");
  });
});

describe("getShukkaList (voucher combo, S2)", () => {
  it("RULE-112 order: HATSU_JIKOKU (NULL first), SHUKKA_NO, EDABAN, RUIKEI_DAISU; text = HYOJI with U+3000 separators", () => {
    const db = schemaDb();
    insKeiyaku(db, "K9", "現場9");
    insJisseki(db, BI, "001-01-01", { keiyaku: "K9", haigo: "H1", seizo: "4", hatsu: "09:00" });
    insJisseki(db, BI, "001-01-02", { haigo: "H2" });
    insJisseki(db, BI, "001-02-01", { keiyaku: "K9", haigo: "H3", seizo: "2.5", hatsu: "08:00" });
    insJisseki(db, BI, "001-01-03", { keiyaku: "K9", haigo: "H4", seizo: "3.75", hatsu: "08:00" });
    expect(getShukkaList(db, BI)).toEqual([
      // NULL departure time and unknown contract: both parts are '' but the separators stay
      { denpyoKey: "001-01-02", hyoji: `001-01${SP}伝票No 2${SP}${SP}`, shukkaJoho: `配合 H2${SP}製造量  m³` },
      { denpyoKey: "001-01-03", hyoji: `001-01${SP}伝票No 3${SP}08:00${SP}現場9`, shukkaJoho: `配合 H4${SP}製造量 3.75 m³` },
      { denpyoKey: "001-02-01", hyoji: `001-02${SP}伝票No 1${SP}08:00${SP}現場9`, shukkaJoho: `配合 H3${SP}製造量 2.50 m³` },
      { denpyoKey: "001-01-01", hyoji: `001-01${SP}伝票No 1${SP}09:00${SP}現場9`, shukkaJoho: `配合 H1${SP}製造量 4.00 m³` },
    ]);
  });
  it("RULE-112 only the chosen date; a date without vouchers -> empty list", () => {
    const db = miniDb();
    expect(getShukkaList(db, "2026-12-02")).toEqual([]);
    expect(getShukkaList(db, BI)).toHaveLength(1);
  });
  it("RULE-112 NULL mix number -> '配合 ' with nothing after it", () => {
    const db = schemaDb();
    insJisseki(db, BI, "001-01-01", { seizo: "1" });
    expect(getShukkaList(db, BI)[0]?.shukkaJoho).toBe(`配合 ${SP}製造量 1.00 m³`);
  });
});

describe("getBatchIchiran (S3)", () => {
  const base = () => {
    const db = schemaDb();
    insKeiyaku(db, "K1", "現場1");
    for (const k of ["001-01-01", "001-01-02", "001-01-03", "002-01-01"]) {
      insJisseki(db, BI, k, { keiyaku: "K1", haigo: "H1", sha: "55" });
    }
    return db;
  };

  it("RULE-112 order: KEIRYO_JIKOKU ('' first for old batches), then cumulative number", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, 2, "09:00", "1.50", G);
    insBatch(db, BI, "001-01-02", 1, 1, "09:00", "1.50", G);
    insBatch(db, BI, "001-01-03", 1, 3, "08:00", "1.50", G);
    insBatch(db, BI, "002-01-01", 1, 4, null, "1.50", G);
    expect(getBatchIchiran(db, BI).map((r) => [r.keiryoJikoku, r.ruikeiBatchNo, r.denpyoKey])).toEqual([
      ["", 4, "002-01-01"], ["08:00", 3, "001-01-03"], ["09:00", 1, "001-01-02"], ["09:00", 2, "001-01-01"],
    ]);
  });
  it("RULE-112 ties on time and number: SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO", () => {
    const db = base();
    insBatch(db, BI, "001-01-02", 2, 5, "10:00", "1.50", G);
    insBatch(db, BI, "001-01-01", 3, 5, "10:00", "1.50", G);
    insBatch(db, BI, "001-01-01", 2, 5, "10:00", "1.50", G);
    expect(getBatchIchiran(db, BI).map((r) => [r.denpyoKey, r.batchNo])).toEqual([["001-01-01", 2], ["001-01-01", 3], ["001-01-02", 2]]);
  });
  it("RULE-112 valid HH:mm texts sort by the clock ('09:59' before '10:00')", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, 1, "10:00", "1.00", G);
    insBatch(db, BI, "001-01-02", 1, 2, "09:59", "1.00", G);
    expect(getBatchIchiran(db, BI).map((r) => r.keiryoJikoku)).toEqual(["09:59", "10:00"]);
  });
  it("RULE-034 one row per (voucher, batch); time = MAX, number = MAX, kneading amount = numerically largest ('10.25', not the text max '9.5')", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "9.5", [[1, "1", "1", null]]);
    insBatch(db, BI, "001-01-01", 1, 3, "08:10", "10.25", [[4, "1", "1", null]]);
    insBatch(db, BI, "001-01-01", 1, 2, null, "2", [[7, "1", "1", null]]);
    expect(getBatchIchiran(db, BI)).toEqual([
      {
        keiryoJikoku: "08:10", ruikeiBatchNo: 3, denpyoKey: "001-01-01", yoteiBangou: "001-01", denpyoNo: 1, batchNo: 1,
        shaBan: "55", genbaMei: "現場1", haigoNo: "H1", neriRyo: "10.25",
      },
    ]);
  });
  it("RULE-112 the kneading amount is shown as 0.00 (2 -> '2.00', 1.5 -> '1.50'); NULL -> ''", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "2", G);
    insBatch(db, BI, "001-01-02", 1, 2, "08:10", "1.5", G);
    insBatch(db, BI, "001-01-03", 1, 3, "08:20", null, G);
    expect(getBatchIchiran(db, BI).map((r) => r.neriRyo)).toEqual(["2.00", "1.50", ""]);
  });
  it("RULE-112 all numbers/times NULL -> '' time, null cumulative number", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, null, null, "1.00", G);
    const r = getBatchIchiran(db, BI)[0];
    expect([r?.keiryoJikoku, r?.ruikeiBatchNo]).toEqual(["", null]);
  });
  it("RULE-112 contract unknown / car NULL -> empty text (LEFT JOIN M_KEIYAKU, plain columns of T_JISSEKI)", () => {
    const db = schemaDb();
    insJisseki(db, BI, "001-01-01", { keiyaku: "NOPE", haigo: "H1" });
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", G);
    const r = getBatchIchiran(db, BI)[0];
    expect([r?.shaBan, r?.genbaMei, r?.haigoNo]).toEqual(["", "", "H1"]);
  });
  it("RULE-112 only the chosen date is listed", () => {
    const db = base();
    insJisseki(db, "2026-12-02", "001-01-01");
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", G);
    insBatch(db, "2026-12-02", "001-01-01", 1, 1, "08:00", "1.00", G);
    expect(getBatchIchiran(db, BI)).toHaveLength(1);
    expect(getBatchIchiran(db, "2026-12-03")).toEqual([]);
  });
  it("U-7 a batch whose voucher is missing from T_JISSEKI is NOT listed (inner join) -> it cannot be reached from the screen", () => {
    const db = base();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", G);
    insBatch(db, BI, "009-01-01", 1, 2, "08:10", "1.00", G); // orphan: no T_JISSEKI 009-01-01
    expect(getBatchIchiran(db, BI).map((r) => r.denpyoKey)).toEqual(["001-01-01"]);
    // ...but it still occupies its cumulative number and the day's max (S8 reads T_DOKAJU only)
    expect(getNextRuikeiBatchNo(db, BI)).toBe(3);
  });
});

describe("getNextRuikeiBatchNo / getNextBatchNo (max + 1)", () => {
  it("RULE-033 sample: 2026-12-01 -> 14; 12-02 -> 13; 12-03 -> 14; 12-04 -> 16; 12-07 -> 14", () => {
    const db = sampleDb();
    expect(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"].map((d) => getNextRuikeiBatchNo(db, d))).toEqual([14, 13, 14, 16, 14]);
  });
  it("RULE-033 a date without batches -> 1", () => {
    expect(getNextRuikeiBatchNo(sampleDb(), "2026-12-05")).toBe(1);
  });
  it("RULE-033 gaps are not filled (1, 2, 5 -> 6); cumulative numbers NULL everywhere -> 1", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1", G);
    insBatch(db, BI, "001-01-01", 2, 2, "08:01", "1", G);
    insBatch(db, BI, "001-01-01", 3, 5, "08:02", "1", G);
    expect(getNextRuikeiBatchNo(db, BI)).toBe(6);
    const old = miniDb();
    insBatch(old, BI, "001-01-01", 1, null, null, "1", G);
    expect(getNextRuikeiBatchNo(old, BI)).toBe(1);
  });
  it("RULE-033 cumulative number is compared as a number (9 < 10): 9 and 10 -> 11", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 9, "08:00", "1", G);
    insBatch(db, BI, "001-01-01", 2, 10, "08:01", "1", G);
    expect(getNextRuikeiBatchNo(db, BI)).toBe(11);
  });
  it("RULE-033 next batch number is per voucher: 001-01-01 has 1,2 -> 3; 001-02-03 has 1 -> 2; a voucher without batches -> 1", () => {
    const db = sampleDb();
    expect(getNextBatchNo(db, BI, "001-01-01")).toBe(3);
    expect(getNextBatchNo(db, BI, "001-02-03")).toBe(2);
    expect(getNextBatchNo(db, BI, "009-09-09")).toBe(1);
  });
  it("RULE-033 next batch number = max + 1 (1, 3 -> 4), and only within the same date", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1", G);
    insBatch(db, BI, "001-01-01", 3, 2, "08:01", "1", G);
    insBatch(db, "2026-12-02", "001-01-01", 7, 1, "08:01", "1", G);
    expect(getNextBatchNo(db, BI, "001-01-01")).toBe(4);
  });
});
