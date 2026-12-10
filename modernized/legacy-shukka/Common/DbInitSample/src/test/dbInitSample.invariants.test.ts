// Characterization tests for legacy Common/DbInitSample.cs: hand-checkable invariants of the sample data.
//   RULE-141: slip numbering. T_JISSEKI key = (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU); RUIKEI_DAISU counts the
//             vehicles of one schedule; TOJITSU_RUIKEI_DAISU numbers all slips of a day in departure order.
//   RULE-142: M_SETTEI tolerances HANTEI_KIJUN_1..6, GOSA_INJI_KETA.
//   RULE-143: T_DOKAJU batch records: one row per bin of the mix, batch-level values repeated on every bin row,
//             RUIKEI_BATCH_NO = daily production sequence, weighing before the slip's departure.
//   RULE-144: M_BIN categories, decimals, symbols (BIN_KIGO = ZairyoKbn symbol + sequence in the category).
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run). These invariants are written independently of
// the JSON fixture; every literal below was derived from the C# tuple lines (and re-checked with a throw-away
// script over the extracted rows).
//
// Corrections of the briefing, derived from the data: TOJITSU_RUIKEI_DAISU starts at 1 on EVERY day, including 12/04
//   (1..8) and 12/07 (1..7); RUIKEI_BATCH_NO also starts at 1 on every day. 12/04 has 8 slips, the other days 7.
//
// Not pinned: pass/fail verdicts quoted in the C# comments (not computed here).
import { describe, expect, it } from "vitest";
import { query, scalar, type Row } from "@domain/Common/DbAccess";
import { getKigo } from "@domain/Common/ZairyoKbn";
import { sampleDb } from "./support";

const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"] as const;
/** Slips per day (T_JISSEKI) = highest TOJITSU_RUIKEI_DAISU of the day (derived from the tuple lines). */
const SLIPS_PER_DAY: Readonly<Record<string, number>> = {
  "2026-12-01": 7,
  "2026-12-02": 7,
  "2026-12-03": 7,
  "2026-12-04": 8,
  "2026-12-07": 7,
};
/** Batches per day (InsertBatch calls) = highest RUIKEI_BATCH_NO of the day. */
const BATCHES_PER_DAY: Readonly<Record<string, number>> = {
  "2026-12-01": 13,
  "2026-12-02": 12,
  "2026-12-03": 13,
  "2026-12-04": 15,
  "2026-12-07": 13,
};

const hundredths = (text: unknown): number => Math.round(Number.parseFloat(String(text)) * 100);

describe("RULE-141: schedules (T_YOTEI)", () => {
  it("RULE-141 every T_YOTEI key (SHUKKA_BI, SHUKKA_NO, EDABAN) is unique", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN FROM T_YOTEI");
    const keys = new Set(rows.map((r) => `${r.SHUKKA_BI}/${r.SHUKKA_NO}/${r.EDABAN}`));
    expect(rows.length).toBe(15);
    expect(keys.size).toBe(15);
  });

  it("RULE-141 per day: SHUKKA_NO runs 1..n in order of first appearance, EDABAN 1..m, one contract per SHUKKA_NO, contracts distinct within a day", () => {
    const db = sampleDb();
    const expectedNos: Record<string, number[]> = {
      "2026-12-01": [1, 1, 2],
      "2026-12-02": [1, 2, 3],
      "2026-12-03": [1, 2, 2],
      "2026-12-04": [1, 2, 3],
      "2026-12-07": [1, 2, 3],
    };
    const expectedEda: Record<string, number[]> = {
      "2026-12-01": [1, 2, 1],
      "2026-12-02": [1, 1, 1],
      "2026-12-03": [1, 1, 2],
      "2026-12-04": [1, 1, 1],
      "2026-12-07": [1, 1, 1],
    };
    const expectedContracts: Record<string, string[]> = {
      "2026-12-01": ["K001", "K005"],
      "2026-12-02": ["K006", "K002", "K003"],
      "2026-12-03": ["K001", "K003"],
      "2026-12-04": ["K001", "K004", "K006"],
      "2026-12-07": ["K002", "K004", "K005"],
    };
    for (const day of DAYS) {
      const rows = query(db, "SELECT SHUKKA_NO, EDABAN, KEIYAKU_CD FROM T_YOTEI WHERE SHUKKA_BI = @D ORDER BY rowid", { D: day });
      expect(rows.map((r) => r.SHUKKA_NO)).toEqual(expectedNos[day]);
      expect(rows.map((r) => r.EDABAN)).toEqual(expectedEda[day]);
      const perNo = new Map<unknown, Set<unknown>>();
      for (const r of rows) perNo.set(r.SHUKKA_NO, (perNo.get(r.SHUKKA_NO) ?? new Set()).add(r.KEIYAKU_CD));
      expect([...perNo.values()].every((s) => s.size === 1)).toBe(true);
      expect([...perNo.values()].map((s) => [...s][0])).toEqual(expectedContracts[day]);
    }
  });

  it("RULE-141 every T_YOTEI contract exists in M_KEIYAKU and every mix in M_HAIGO", () => {
    const db = sampleDb();
    expect(
      scalar(db, "SELECT COUNT(*) FROM T_YOTEI Y WHERE Y.KEIYAKU_CD NOT IN (SELECT KEIYAKU_CD FROM M_KEIYAKU)"),
    ).toBe(0);
    expect(scalar(db, "SELECT COUNT(*) FROM T_YOTEI Y WHERE Y.HAIGO_NO NOT IN (SELECT HAIGO_NO FROM M_HAIGO)")).toBe(0);
  });
});

describe("RULE-141: slips (T_JISSEKI)", () => {
  it("RULE-141 every T_JISSEKI key (SHUKKA_BI, SHUKKA_NO, EDABAN) exists in T_YOTEI, with the parent's contract and mix", () => {
    const db = sampleDb();
    expect(
      scalar(
        db,
        "SELECT COUNT(*) FROM T_JISSEKI J WHERE NOT EXISTS (SELECT 1 FROM T_YOTEI Y WHERE Y.SHUKKA_BI = J.SHUKKA_BI " +
          "AND Y.SHUKKA_NO = J.SHUKKA_NO AND Y.EDABAN = J.EDABAN AND Y.KEIYAKU_CD = J.KEIYAKU_CD AND Y.HAIGO_NO = J.HAIGO_NO)",
      ),
    ).toBe(0);
    expect(scalar(db, "SELECT COUNT(*) FROM T_JISSEKI WHERE KEIYAKU_CD IS NULL OR HAIGO_NO IS NULL")).toBe(0);
  });

  it("RULE-141 RUIKEI_DAISU of one schedule is 1..k (vehicles of that schedule)", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, GROUP_CONCAT(RUIKEI_DAISU) AS L FROM " +
        "(SELECT * FROM T_JISSEKI ORDER BY RUIKEI_DAISU) GROUP BY SHUKKA_BI, SHUKKA_NO, EDABAN",
    );
    expect(rows.length).toBe(15);
    for (const r of rows) {
      const list = String(r.L).split(",").map(Number);
      expect(list).toEqual(Array.from({ length: list.length }, (_, i) => i + 1));
    }
  });

  it.each(DAYS)("RULE-141 %s: TOJITSU_RUIKEI_DAISU is exactly 1..n and follows HATSU_JIKOKU ascending", (day) => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT TOJITSU_RUIKEI_DAISU AS T, HATSU_JIKOKU AS H FROM T_JISSEKI WHERE SHUKKA_BI = @D ORDER BY TOJITSU_RUIKEI_DAISU",
      { D: day },
    );
    const n = SLIPS_PER_DAY[day] as number;
    expect(rows.map((r) => r.T)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    const times = rows.map((r) => r.H as string);
    expect(times).toEqual([...times].sort());
  });

  it("RULE-141 slips per schedule and quantity: the SEIZO_RYO of the slips add up to YOTEI_SURYO of the schedule (in hundredths)", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, Y.YOTEI_SURYO, GROUP_CONCAT(J.SEIZO_RYO) AS L FROM T_YOTEI Y " +
        "JOIN T_JISSEKI J ON J.SHUKKA_BI = Y.SHUKKA_BI AND J.SHUKKA_NO = Y.SHUKKA_NO AND J.EDABAN = Y.EDABAN " +
        "GROUP BY Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN",
    );
    expect(rows.length).toBe(15);
    for (const r of rows) {
      const sum = String(r.L).split(",").reduce((a, x) => a + hundredths(x), 0);
      expect(sum).toBe(hundredths(r.YOTEI_SURYO));
    }
  });

  it("RULE-141 the first slip of a schedule leaves at the schedule's start time, except 12/02 002-01 (09:10 vs 09:00) and 12/02 003-01 (10:05 vs 10:00)", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT Y.SHUKKA_BI AS D, Y.SHUKKA_NO AS N, Y.EDABAN AS E, Y.KAISHI_JIKOKU AS K, J.HATSU_JIKOKU AS H FROM T_YOTEI Y " +
        "JOIN T_JISSEKI J ON J.SHUKKA_BI = Y.SHUKKA_BI AND J.SHUKKA_NO = Y.SHUKKA_NO AND J.EDABAN = Y.EDABAN AND J.RUIKEI_DAISU = 1 " +
        "WHERE J.HATSU_JIKOKU <> Y.KAISHI_JIKOKU ORDER BY Y.rowid",
    );
    expect(rows).toEqual([
      { D: "2026-12-02", N: 2, E: 1, K: "09:00", H: "09:10" },
      { D: "2026-12-02", N: 3, E: 1, K: "10:00", H: "10:05" },
    ]);
  });
});

describe("RULE-143: batch records (T_DOKAJU)", () => {
  it("RULE-143 every T_DOKAJU slip key exists in T_JISSEKI and every slip has at least one batch row", () => {
    const db = sampleDb();
    expect(
      scalar(
        db,
        "SELECT COUNT(*) FROM T_DOKAJU D WHERE NOT EXISTS (SELECT 1 FROM T_JISSEKI J WHERE J.SHUKKA_BI = D.SHUKKA_BI " +
          "AND J.SHUKKA_NO = D.SHUKKA_NO AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU)",
      ),
    ).toBe(0);
    expect(
      scalar(
        db,
        "SELECT COUNT(*) FROM T_JISSEKI J WHERE NOT EXISTS (SELECT 1 FROM T_DOKAJU D WHERE J.SHUKKA_BI = D.SHUKKA_BI " +
          "AND J.SHUKKA_NO = D.SHUKKA_NO AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU)",
      ),
    ).toBe(0);
  });

  it("RULE-143 within one (slip, BATCH_NO) all bin rows share RUIKEI_BATCH_NO, KEIRYO_JIKOKU and NERI_RYO", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT COUNT(*) AS BINS, COUNT(DISTINCT RUIKEI_BATCH_NO) AS R, COUNT(DISTINCT KEIRYO_JIKOKU) AS K, COUNT(DISTINCT NERI_RYO) AS N " +
        "FROM T_DOKAJU GROUP BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO",
    );
    expect(rows.length).toBe(66);
    for (const r of rows) {
      expect([r.R, r.K, r.N]).toEqual([1, 1, 1]);
    }
  });

  it("RULE-143 each slip has batches 1..b (1 or 2) and the NERI_RYO of its batches add up to the slip's SEIZO_RYO", () => {
    const db = sampleDb();
    const slips = query(db, "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, SEIZO_RYO FROM T_JISSEKI");
    for (const s of slips) {
      const batches = query(
        db,
        "SELECT BATCH_NO, MIN(NERI_RYO) AS NERI FROM T_DOKAJU WHERE SHUKKA_BI = @B AND SHUKKA_NO = @N AND EDABAN = @E AND RUIKEI_DAISU = @R " +
          "GROUP BY BATCH_NO ORDER BY BATCH_NO",
        { B: s.SHUKKA_BI, N: s.SHUKKA_NO, E: s.EDABAN, R: s.RUIKEI_DAISU },
      );
      expect(batches.map((b) => b.BATCH_NO)).toEqual(batches.length === 2 ? [1, 2] : [1]);
      expect(batches.reduce((a, b) => a + hundredths(b.NERI), 0)).toBe(hundredths(s.SEIZO_RYO));
    }
  });

  it.each(DAYS)("RULE-143 %s: RUIKEI_BATCH_NO is 1..n consecutive in (slip daily order, BATCH_NO) order and KEIRYO_JIKOKU ascends with it", (day) => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT D.RUIKEI_BATCH_NO AS R, D.KEIRYO_JIKOKU AS K FROM T_DOKAJU D JOIN T_JISSEKI J ON J.SHUKKA_BI = D.SHUKKA_BI " +
        "AND J.SHUKKA_NO = D.SHUKKA_NO AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU " +
        "WHERE D.SHUKKA_BI = @D GROUP BY J.TOJITSU_RUIKEI_DAISU, D.BATCH_NO ORDER BY J.TOJITSU_RUIKEI_DAISU, D.BATCH_NO",
      { D: day },
    );
    const n = BATCHES_PER_DAY[day] as number;
    expect(rows.map((r) => r.R)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    const times = rows.map((r) => r.K as string);
    expect(times).toEqual([...times].sort());
    expect(new Set(times).size).toBe(n);
  });

  it("RULE-143 weighing time is before the slip's departure time on every row", () => {
    const db = sampleDb();
    expect(
      scalar(
        db,
        "SELECT COUNT(*) FROM T_DOKAJU D JOIN T_JISSEKI J ON J.SHUKKA_BI = D.SHUKKA_BI AND J.SHUKKA_NO = D.SHUKKA_NO " +
          "AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU WHERE NOT (D.KEIRYO_JIKOKU < J.HATSU_JIKOKU)",
      ),
    ).toBe(0);
  });

  it("RULE-143 each batch has one row per bin of the slip's mix, in the order of M_HAIGO_TANNI (row count per mix: A04163 9, A05301 7, B02418 7, A02418 9, A01808 7)", () => {
    const db = sampleDb();
    const binsPerMix = new Map<string, number[]>();
    for (const r of query(db, "SELECT HAIGO_NO, BIN_NO FROM M_HAIGO_TANNI ORDER BY rowid")) {
      const list = binsPerMix.get(r.HAIGO_NO as string) ?? [];
      list.push(r.BIN_NO as number);
      binsPerMix.set(r.HAIGO_NO as string, list);
    }
    expect([...binsPerMix].map(([k, v]) => [k, v.length])).toEqual([
      ["A04163", 9],
      ["A05301", 7],
      ["B02418", 7],
      ["A02418", 9],
      ["A01808", 7],
    ]);
    const batches = query(
      db,
      "SELECT J.HAIGO_NO AS H, GROUP_CONCAT(D.BIN_NO) AS BINS FROM (SELECT * FROM T_DOKAJU ORDER BY rowid) D JOIN T_JISSEKI J " +
        "ON J.SHUKKA_BI = D.SHUKKA_BI AND J.SHUKKA_NO = D.SHUKKA_NO AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU " +
        "GROUP BY D.SHUKKA_BI, D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO",
    );
    expect(batches.length).toBe(66);
    for (const b of batches) {
      expect(String(b.BINS).split(",").map(Number)).toEqual(binsPerMix.get(b.H as string));
    }
  });

  it("RULE-143 HYOMENSUI_RITSU is non-NULL exactly on aggregate bins (category 4 and 5)", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT B.ZAIRYO_KBN AS K, COUNT(*) AS N, COUNT(D.HYOMENSUI_RITSU) AS H FROM T_DOKAJU D JOIN M_BIN B ON B.BIN_NO = D.BIN_NO GROUP BY B.ZAIRYO_KBN",
    );
    for (const r of rows) {
      const aggregate = r.K === 4 || r.K === 5;
      expect(r.H).toBe(aggregate ? r.N : 0);
    }
    expect(rows.length).toBe(6);
  });
});

describe("RULE-144: M_BIN", () => {
  it("RULE-144 bins 1..13, all in use, decimals water 1 / chemical admixture 2 / others 0", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT BIN_NO, ZAIRYO_KBN, KEIRYO_KETA, SHIYO_FLG FROM M_BIN ORDER BY rowid");
    expect(rows.map((r) => r.BIN_NO)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(rows.map((r) => r.ZAIRYO_KBN)).toEqual([5, 5, 5, 4, 4, 4, 3, 1, 2, 2, 6, 6, 6]);
    expect(rows.map((r) => r.SHIYO_FLG)).toEqual(Array(13).fill(1));
    expect(rows.map((r) => r.KEIRYO_KETA)).toEqual([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 2, 2]);
    for (const r of rows) {
      expect(r.KEIRYO_KETA).toBe(r.ZAIRYO_KBN === 3 ? 1 : r.ZAIRYO_KBN === 6 ? 2 : 0);
    }
  });

  it("RULE-144 BIN_KIGO = ZairyoKbn symbol (getKigo) + sequence within the category in bin-number order", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT BIN_NO, ZAIRYO_KBN, BIN_KIGO FROM M_BIN ORDER BY BIN_NO");
    const seen = new Map<number, number>();
    const derived = rows.map((r) => {
      const kbn = r.ZAIRYO_KBN as number;
      const seq = (seen.get(kbn) ?? 0) + 1;
      seen.set(kbn, seq);
      return `${getKigo(kbn)}${seq}`;
    });
    expect(rows.map((r) => r.BIN_KIGO)).toEqual(derived);
    expect(derived).toEqual(["G1", "G2", "G3", "S1", "S2", "S3", "W1", "C1", "F1", "F2", "AE1", "AE2", "AE3"]);
  });

  it("RULE-144 the material names of bins 1, 7, 8, 11 (literal)", () => {
    const db = sampleDb();
    const name = (bin: number) => scalar(db, "SELECT ZAIRYO_MEI FROM M_BIN WHERE BIN_NO = @B", { B: bin });
    expect([name(1), name(7), name(8), name(11)]).toEqual(["砕石2005", "上水道水", "普通ポルトランド", "AE減水剤"]);
  });
});

describe("M_HAIGO_TANNI / T_YOTEI_SHIJI consistency", () => {
  it("D1 every M_HAIGO_TANNI BIN_NO exists in M_BIN and every HAIGO_NO in M_HAIGO", () => {
    const db = sampleDb();
    expect(scalar(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE BIN_NO NOT IN (SELECT BIN_NO FROM M_BIN)")).toBe(0);
    expect(scalar(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO NOT IN (SELECT HAIGO_NO FROM M_HAIGO)")).toBe(0);
  });

  it("D1 ratio groups (mix x category): KONGO_HIRITSU sums to 100 and the head bin's HAIGO_RYO equals the TANNI_RYO total; ratio groups are exactly A04163 cat 4 and 5, A05301 cat 4, B02418 cat 4, A01808 cat 5", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT T.HAIGO_NO AS H, B.ZAIRYO_KBN AS K, COUNT(*) AS N, COUNT(T.KONGO_HIRITSU) AS R, " +
        "GROUP_CONCAT(COALESCE(T.KONGO_HIRITSU, '-')) AS HI, GROUP_CONCAT(COALESCE(T.HAIGO_RYO, '-')) AS HR, GROUP_CONCAT(T.TANNI_RYO) AS TR " +
        "FROM (SELECT * FROM M_HAIGO_TANNI ORDER BY rowid) T JOIN M_BIN B ON B.BIN_NO = T.BIN_NO GROUP BY T.HAIGO_NO, B.ZAIRYO_KBN",
    );
    const ratioGroups: string[] = [];
    for (const r of rows) {
      if (r.R === 0) continue;
      ratioGroups.push(`${r.H}/${r.K}`);
      expect(r.R).toBe(r.N); // all rows of a ratio group carry a ratio
      const ratios = String(r.HI).split(",").map(Number);
      expect(ratios.reduce((a, x) => a + x, 0)).toBe(100);
      const head = String(r.HR).split(",")[0];
      const total = String(r.TR).split(",").reduce((a, x) => a + hundredths(x), 0);
      expect(hundredths(head)).toBe(total);
      expect(String(r.HR).split(",").slice(1).every((x) => x === "-")).toBe(true);
    }
    expect(ratioGroups.sort()).toEqual(["A01808/5", "A04163/4", "A04163/5", "A05301/4", "B02418/4"]);
  });

  it("D1 a bin without a ratio carries its input quantity as it is (HAIGO_RYO = TANNI_RYO, same text)", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT HAIGO_RYO, TANNI_RYO FROM M_HAIGO_TANNI WHERE KONGO_HIRITSU IS NULL AND HAIGO_RYO IS NOT NULL");
    expect(rows.length).toBe(28);
    for (const r of rows as Row[]) {
      expect(r.HAIGO_RYO).toBe(r.TANNI_RYO);
    }
  });

  it("D1 T_YOTEI_SHIJI belongs to the schedule 12/01 001-01 (mix A04163) and its bins are bins of that mix", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO FROM T_YOTEI_SHIJI ORDER BY rowid");
    expect(rows).toEqual([
      { SHUKKA_BI: "2026-12-01", SHUKKA_NO: 1, EDABAN: 1, BIN_NO: 7 },
      { SHUKKA_BI: "2026-12-01", SHUKKA_NO: 1, EDABAN: 1, BIN_NO: 4 },
    ]);
    expect(
      scalar(db, "SELECT HAIGO_NO FROM T_YOTEI WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1"),
    ).toBe("A04163");
    expect(
      scalar(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO = 'A04163' AND BIN_NO IN (7, 4)"),
    ).toBe(2);
  });
});

describe("RULE-142: tolerances", () => {
  it("RULE-142 HANTEI_KIJUN_1..6 = 1,2,1,3,3,3 (cement, admixture, water, fine, coarse, chemical admixture) and GOSA_INJI_KETA 0", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT SETTEI_KEY, SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY LIKE 'HANTEI_KIJUN_%' OR SETTEI_KEY = 'GOSA_INJI_KETA' ORDER BY SETTEI_KEY");
    expect(rows).toEqual([
      { SETTEI_KEY: "GOSA_INJI_KETA", SETTEI_CHI: "0" },
      { SETTEI_KEY: "HANTEI_KIJUN_1", SETTEI_CHI: "1" },
      { SETTEI_KEY: "HANTEI_KIJUN_2", SETTEI_CHI: "2" },
      { SETTEI_KEY: "HANTEI_KIJUN_3", SETTEI_CHI: "1" },
      { SETTEI_KEY: "HANTEI_KIJUN_4", SETTEI_CHI: "3" },
      { SETTEI_KEY: "HANTEI_KIJUN_5", SETTEI_CHI: "3" },
      { SETTEI_KEY: "HANTEI_KIJUN_6", SETTEI_CHI: "3" },
    ]);
  });

  it("RULE-142 KAISHA_MEI and KOJO_MEI texts", () => {
    const db = sampleDb();
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KAISHA_MEI'")).toBe("架空生コンクリート株式会社");
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'")).toBe("架空工場");
  });
});
