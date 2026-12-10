// Characterization tests for the key SQL helpers of legacy Common/ShukkaKey.cs (not yet ported: src/main/keySql.ts)
//   YoteiKey.WHERE / Where(alias) / On(a, b) / BangouSql(alias) / P(...)            ShukkaKey.cs:22-23, 43-70
//   DenpyoKey.WHERE / Where(alias) / On(a, b) / BangouSql(alias) / HyojiSql / P(...)  ShukkaKey.cs:84-85, 115-143
//
// Rule ids: RULE-063 (key format: "001-01", "001-01-02", printf widths 3/2/2). The SQL text itself has no rule of its own:
// those tests are labelled "RULE-なし(キーSQL)".
//
// Oracle: the C# strings read character by character (the .NET SDK was NOT run). Every SQL text below is written out in full
// (no concatenation of the helpers' own output), so a one-character change in the port is red.
// SQL parameters follow the DbAccess convention of the port: an object whose keys have no "@" (SHUKKA_BI, ...), the SQL text has "@SHUKKA_BI".
//
// This file imports "../main/keySql" directly: until the file exists every test here fails with "Cannot find module" on purpose.
// A single test at the end checks that index.ts re-exports the helpers.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import * as keyIndex from "../main/index";
import { denpyoBangou, denpyoHyoji, formatBangou, type DenpyoKey, type YoteiKey } from "../main/index";
import {
  DENPYO_WHERE,
  YOTEI_WHERE,
  denpyoBangouSql,
  denpyoHyojiSql,
  denpyoOn,
  denpyoParams,
  denpyoWhere,
  yoteiBangouSql,
  yoteiOn,
  yoteiParams,
  yoteiWhere,
} from "../main/keySql";

// ---------- temp DB bookkeeping (closed and removed after every test) ----------
const openDbs: Db[] = [];
const tempDirs: string[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** A file DB in a temp dir with the 9 real tables (createTables), no rows. */
function schemaDb(): Db {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shukkakey-sql-"));
  tempDirs.push(dir);
  const db = openDatabase(path.join(dir, "test.db"));
  openDbs.push(db);
  createTables(db);
  return db;
}

function deepFreeze<T extends object>(value: T): T {
  return Object.freeze(value);
}

const Y: YoteiKey = deepFreeze({ shukkaBi: "2026-12-01", shukkaNo: 7, edaban: 3 });
const D: DenpyoKey = deepFreeze({ shukkaBi: "2026-12-01", shukkaNo: 7, edaban: 3, ruikeiDaisu: 5 });

// ============================================================================================================
// SQL text, character for character
// ============================================================================================================
describe("RULE-なし(キーSQL) YoteiKey SQL text (ShukkaKey.cs:22-23, 55-70)", () => {
  it("YOTEI_WHERE (no alias)", () => {
    expect(YOTEI_WHERE).toBe("SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN");
  });

  it("yoteiWhere('J') puts the alias before every column", () => {
    expect(yoteiWhere("J")).toBe("J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN");
  });

  it("yoteiWhere uses the alias text as given (multi-character alias)", () => {
    expect(yoteiWhere("T_YOTEI")).toBe(
      "T_YOTEI.SHUKKA_BI = @SHUKKA_BI AND T_YOTEI.SHUKKA_NO = @SHUKKA_NO AND T_YOTEI.EDABAN = @EDABAN",
    );
  });

  it("yoteiOn('Y', 'J') joins a (left) to b (right) on the three key columns, in the order BI, NO, EDABAN", () => {
    expect(yoteiOn("Y", "J")).toBe("Y.SHUKKA_BI = J.SHUKKA_BI AND Y.SHUKKA_NO = J.SHUKKA_NO AND Y.EDABAN = J.EDABAN");
  });

  it("yoteiOn is not symmetric in its text: swapping the arguments swaps the sides", () => {
    expect(yoteiOn("J", "Y")).toBe("J.SHUKKA_BI = Y.SHUKKA_BI AND J.SHUKKA_NO = Y.SHUKKA_NO AND J.EDABAN = Y.EDABAN");
  });

  it("yoteiBangouSql('J') is printf('%03d-%02d', J.SHUKKA_NO, J.EDABAN)", () => {
    expect(yoteiBangouSql("J")).toBe("printf('%03d-%02d', J.SHUKKA_NO, J.EDABAN)");
  });
});

describe("RULE-なし(キーSQL) DenpyoKey SQL text (ShukkaKey.cs:85, 122-143)", () => {
  it("DENPYO_WHERE = YOTEI_WHERE + ' AND RUIKEI_DAISU = @RUIKEI_DAISU'", () => {
    expect(DENPYO_WHERE).toBe(
      "SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU",
    );
  });

  it("denpyoWhere('J') = yoteiWhere('J') + alias-qualified RUIKEI_DAISU", () => {
    expect(denpyoWhere("J")).toBe(
      "J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN AND J.RUIKEI_DAISU = @RUIKEI_DAISU",
    );
  });

  it("denpyoOn('J', 'D') adds the RUIKEI_DAISU equality last", () => {
    expect(denpyoOn("J", "D")).toBe(
      "J.SHUKKA_BI = D.SHUKKA_BI AND J.SHUKKA_NO = D.SHUKKA_NO AND J.EDABAN = D.EDABAN AND J.RUIKEI_DAISU = D.RUIKEI_DAISU",
    );
  });

  it("denpyoBangouSql('J') is printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU)", () => {
    expect(denpyoBangouSql("J")).toBe("printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU)");
  });

  it("denpyoHyojiSql('J') is printf('出荷No %03d-%02d の伝票No %d', ...) (ASCII spaces, ruikei with %d)", () => {
    expect(denpyoHyojiSql("J")).toBe("printf('出荷No %03d-%02d の伝票No %d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU)");
  });

  it("the alias is substituted wherever it appears (different alias on bangou / hyoji)", () => {
    expect(denpyoBangouSql("X1")).toBe("printf('%03d-%02d-%02d', X1.SHUKKA_NO, X1.EDABAN, X1.RUIKEI_DAISU)");
    expect(denpyoHyojiSql("X1")).toBe("printf('出荷No %03d-%02d の伝票No %d', X1.SHUKKA_NO, X1.EDABAN, X1.RUIKEI_DAISU)");
  });
});

// ============================================================================================================
// Parameters
// ============================================================================================================
describe("RULE-063 RULE-なし(キーSQL) yoteiParams / denpyoParams (ShukkaKey.cs:43-52, 115-119)", () => {
  it("yoteiParams: the three key values under names without '@'", () => {
    expect(yoteiParams(Y)).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3 });
  });

  it("yoteiParams: extra parameters are added after the key parameters", () => {
    const p = yoteiParams(Y, { BIN_NO: 4, HAIGO_NO: "A04163" });
    expect(p).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3, BIN_NO: 4, HAIGO_NO: "A04163" });
    expect(Object.keys(p)).toEqual(["SHUKKA_BI", "SHUKKA_NO", "EDABAN", "BIN_NO", "HAIGO_NO"]);
  });

  it("yoteiParams: extra values of any kind pass through unchanged (null, Dec, string)", () => {
    const dec = new Dec("3.30");
    const p = yoteiParams(Y, { A: null, B: dec, C: "x" });
    expect(p["A"]).toBeNull();
    expect(p["B"]).toBe(dec);
    expect(p["C"]).toBe("x");
  });

  it("yoteiParams: no extra argument and an empty extra give the same three keys only", () => {
    expect(Object.keys(yoteiParams(Y))).toEqual(["SHUKKA_BI", "SHUKKA_NO", "EDABAN"]);
    expect(Object.keys(yoteiParams(Y, {}))).toEqual(["SHUKKA_BI", "SHUKKA_NO", "EDABAN"]);
  });

  it("yoteiParams: a DenpyoKey passed as the key does not leak RUIKEI_DAISU (only the three key names)", () => {
    expect(yoteiParams(D)).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3 });
  });

  it("denpyoParams: the three key values plus RUIKEI_DAISU", () => {
    expect(denpyoParams(D)).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3, RUIKEI_DAISU: 5 });
  });

  it("denpyoParams: extra parameters are added; every key value is the original key's value", () => {
    const p = denpyoParams(D, { KEIYAKU_CD: "K001" });
    expect(p).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3, RUIKEI_DAISU: 5, KEIYAKU_CD: "K001" });
    expect(Object.keys(p).sort()).toEqual(["EDABAN", "KEIYAKU_CD", "RUIKEI_DAISU", "SHUKKA_BI", "SHUKKA_NO"]);
  });

  it("denpyoParams: no camelCase field of the key (shukkaBi, ruikeiDaisu, ...) appears as a parameter", () => {
    const keys = Object.keys(denpyoParams(D, { X: 1 }));
    expect(keys.filter((k) => k !== k.toUpperCase())).toEqual([]);
  });

  it("the key and the extra object are not changed (frozen inputs, a second call gives equal results)", () => {
    const extra = Object.freeze({ BIN_NO: 4 });
    const first = yoteiParams(Y, extra);
    const second = yoteiParams(Y, extra);
    expect(second).toEqual(first);
    expect(Y).toEqual({ shukkaBi: "2026-12-01", shukkaNo: 7, edaban: 3 });
    const d1 = denpyoParams(D, extra);
    expect(denpyoParams(D, extra)).toEqual(d1);
    expect(D).toEqual({ shukkaBi: "2026-12-01", shukkaNo: 7, edaban: 3, ruikeiDaisu: 5 });
    expect(extra).toEqual({ BIN_NO: 4 });
  });

  it("the returned object is a new object each call (changing one result does not change the next)", () => {
    const a = yoteiParams(Y) as Record<string, unknown>;
    a["SHUKKA_NO"] = 99;
    expect(yoteiParams(Y)).toEqual({ SHUKKA_BI: "2026-12-01", SHUKKA_NO: 7, EDABAN: 3 });
    const b = denpyoParams(D) as Record<string, unknown>;
    b["RUIKEI_DAISU"] = 99;
    expect(denpyoParams(D)["RUIKEI_DAISU"]).toBe(5);
  });
});

// ============================================================================================================
// Against a real SQLite (the same engine as the legacy: printf and the WHERE / ON text run as written)
// ============================================================================================================
interface YoteiRow {
  readonly bi: string;
  readonly no: number;
  readonly eda: number;
  readonly cd: string;
}

/** 5 plans: 3 on 2026-12-01 (001-01, 001-02, 002-01), 2 on 2026-12-02 (001-01 = same No/edaban as a plan of the day before, 002-01). */
const YOTEI_ROWS: readonly YoteiRow[] = [
  { bi: "2026-12-01", no: 1, eda: 1, cd: "K-1201-001-01" },
  { bi: "2026-12-01", no: 1, eda: 2, cd: "K-1201-001-02" },
  { bi: "2026-12-01", no: 2, eda: 1, cd: "K-1201-002-01" },
  { bi: "2026-12-02", no: 1, eda: 1, cd: "K-1202-001-01" },
  { bi: "2026-12-02", no: 2, eda: 1, cd: "K-1202-002-01" },
];

/** Slips: (plan, ruikei). 12-01 001-01 has 1..2, 001-02 has 1, 002-01 has 1..2; 12-02 001-01 has 1..2; 002-01 has none; one orphan (no plan). */
const JISSEKI_ROWS: readonly (readonly [string, number, number, number])[] = [
  ["2026-12-01", 1, 1, 1],
  ["2026-12-01", 1, 1, 2],
  ["2026-12-01", 1, 2, 1],
  ["2026-12-01", 2, 1, 1],
  ["2026-12-01", 2, 1, 2],
  ["2026-12-02", 1, 1, 1],
  ["2026-12-02", 1, 1, 2],
  ["2026-12-03", 9, 9, 1], // orphan: no T_YOTEI row
];

function seededDb(): Db {
  const db = schemaDb();
  for (const r of YOTEI_ROWS) {
    execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD) VALUES (@BI, @NO, @EDA, @CD)", {
      BI: r.bi,
      NO: r.no,
      EDA: r.eda,
      CD: r.cd,
    });
  }
  for (const [bi, no, eda, ruikei] of JISSEKI_ROWS) {
    execute(
      db,
      "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, SHA_BAN) VALUES (@BI, @NO, @EDA, @RU, @SHA)",
      { BI: bi, NO: no, EDA: eda, RU: ruikei, SHA: `${bi}/${no}/${eda}/${ruikei}` },
    );
  }
  return db;
}

describe("RULE-なし(キーSQL) WHERE helpers hit exactly one row on SQLite", () => {
  it("YOTEI_WHERE + yoteiParams: 12-01 No 1 edaban 2 -> only K-1201-001-02 (same No on another day / other edaban is not hit)", () => {
    const db = seededDb();
    const rows = query(db, `SELECT KEIYAKU_CD FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams({ shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 2 }));
    expect(rows).toEqual([{ KEIYAKU_CD: "K-1201-001-02" }]);
  });

  it("YOTEI_WHERE: the same No + edaban on the other day is a different row (SHUKKA_BI part counts)", () => {
    const db = seededDb();
    const rows = query(db, `SELECT KEIYAKU_CD FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams({ shukkaBi: "2026-12-02", shukkaNo: 1, edaban: 1 }));
    expect(rows).toEqual([{ KEIYAKU_CD: "K-1202-001-01" }]);
  });

  it("YOTEI_WHERE: No 2 edaban 1 on 12-01 -> only that plan (SHUKKA_NO part counts)", () => {
    const db = seededDb();
    const rows = query(db, `SELECT KEIYAKU_CD FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams({ shukkaBi: "2026-12-01", shukkaNo: 2, edaban: 1 }));
    expect(rows).toEqual([{ KEIYAKU_CD: "K-1201-002-01" }]);
  });

  it("YOTEI_WHERE: a key that does not exist hits no row", () => {
    const db = seededDb();
    const rows = query(db, `SELECT KEIYAKU_CD FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams({ shukkaBi: "2026-12-01", shukkaNo: 3, edaban: 1 }));
    expect(rows).toEqual([]);
  });

  it("YOTEI_WHERE on T_JISSEKI (key columns only): the three-part key hits ALL slips of the plan (2 rows)", () => {
    const db = seededDb();
    const rows = query(
      db,
      `SELECT RUIKEI_DAISU FROM T_JISSEKI WHERE ${YOTEI_WHERE} ORDER BY RUIKEI_DAISU`,
      yoteiParams({ shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1 }),
    );
    expect(rows).toEqual([{ RUIKEI_DAISU: 1 }, { RUIKEI_DAISU: 2 }]);
  });

  it("yoteiWhere('Y'): the aliased form hits the same single row", () => {
    const db = seededDb();
    const rows = query(
      db,
      `SELECT Y.KEIYAKU_CD FROM T_YOTEI Y WHERE ${yoteiWhere("Y")}`,
      yoteiParams({ shukkaBi: "2026-12-02", shukkaNo: 2, edaban: 1 }),
    );
    expect(rows).toEqual([{ KEIYAKU_CD: "K-1202-002-01" }]);
  });

  it("DENPYO_WHERE + denpyoParams: 12-01 002-01 slip 2 -> exactly one T_JISSEKI row", () => {
    const db = seededDb();
    const rows = query(
      db,
      `SELECT SHA_BAN FROM T_JISSEKI WHERE ${DENPYO_WHERE}`,
      denpyoParams({ shukkaBi: "2026-12-01", shukkaNo: 2, edaban: 1, ruikeiDaisu: 2 }),
    );
    expect(rows).toEqual([{ SHA_BAN: "2026-12-01/2/1/2" }]);
  });

  it("DENPYO_WHERE: slip 2 of a plan that only has slip 1 hits nothing (RUIKEI_DAISU part counts)", () => {
    const db = seededDb();
    const rows = query(
      db,
      `SELECT SHA_BAN FROM T_JISSEKI WHERE ${DENPYO_WHERE}`,
      denpyoParams({ shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 2, ruikeiDaisu: 2 }),
    );
    expect(rows).toEqual([]);
  });

  it("denpyoWhere('J'): the aliased form hits exactly one row for every one of the 8 slips", () => {
    const db = seededDb();
    for (const [bi, no, eda, ruikei] of JISSEKI_ROWS) {
      const rows = query(
        db,
        `SELECT J.SHA_BAN FROM T_JISSEKI J WHERE ${denpyoWhere("J")}`,
        denpyoParams({ shukkaBi: bi, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei }),
      );
      expect(rows).toEqual([{ SHA_BAN: `${bi}/${no}/${eda}/${ruikei}` }]);
    }
  });

  it("extra parameters reach SQLite (an extra @HAIGO condition next to the key condition)", () => {
    const db = seededDb();
    execute(db, "UPDATE T_JISSEKI SET HAIGO_NO = 'A1' WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1");
    const key = { shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1, ruikeiDaisu: 1 };
    const hit = query(db, `SELECT SHA_BAN FROM T_JISSEKI J WHERE ${denpyoWhere("J")} AND J.HAIGO_NO = @HAIGO_NO`, denpyoParams(key, { HAIGO_NO: "A1" }));
    const miss = query(db, `SELECT SHA_BAN FROM T_JISSEKI J WHERE ${denpyoWhere("J")} AND J.HAIGO_NO = @HAIGO_NO`, denpyoParams(key, { HAIGO_NO: "A2" }));
    expect(hit.length).toBe(1);
    expect(miss.length).toBe(0);
  });
});

describe("RULE-なし(キーSQL) ON helpers join on the whole key on SQLite", () => {
  it("yoteiOn('Y','J'): T_YOTEI x T_JISSEKI gives 7 pairs (the orphan slip is dropped, no cross-day / cross-edaban pair)", () => {
    const db = seededDb();
    const rows = query(
      db,
      `SELECT Y.KEIYAKU_CD AS CD, J.RUIKEI_DAISU AS RU FROM T_YOTEI Y JOIN T_JISSEKI J ON ${yoteiOn("Y", "J")} ORDER BY Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, J.RUIKEI_DAISU`,
    );
    expect(rows).toEqual([
      { CD: "K-1201-001-01", RU: 1 },
      { CD: "K-1201-001-01", RU: 2 },
      { CD: "K-1201-001-02", RU: 1 },
      { CD: "K-1201-002-01", RU: 1 },
      { CD: "K-1201-002-01", RU: 2 },
      { CD: "K-1202-001-01", RU: 1 },
      { CD: "K-1202-001-01", RU: 2 },
    ]);
  });

  it("yoteiOn with the arguments swapped gives the same pairs (the join is symmetric in meaning)", () => {
    const db = seededDb();
    const rows = query(db, `SELECT count(*) AS N FROM T_JISSEKI J JOIN T_YOTEI Y ON ${yoteiOn("J", "Y")}`);
    expect(rows).toEqual([{ N: 7 }]);
  });

  it("denpyoOn('J','K'): self-join of T_JISSEKI on the full slip key pairs every slip only with itself (8 rows)", () => {
    const db = seededDb();
    const rows = query(db, `SELECT count(*) AS N FROM T_JISSEKI J JOIN T_JISSEKI K ON ${denpyoOn("J", "K")}`);
    expect(rows).toEqual([{ N: 8 }]);
  });

  it("yoteiOn('J','K'): self-join on the PLAN key pairs the slips of one plan with each other (2x2 + 1 + 2x2 + 2x2 + 1 = 14)", () => {
    // plans and slip counts: 12-01 001-01 (2), 001-02 (1), 002-01 (2); 12-02 001-01 (2); orphan 12-03 009-09 (1)
    // 4 + 1 + 4 + 4 + 1 = 14
    const db = seededDb();
    const rows = query(db, `SELECT count(*) AS N FROM T_JISSEKI J JOIN T_JISSEKI K ON ${yoteiOn("J", "K")}`);
    expect(rows).toEqual([{ N: 14 }]);
  });

  it("denpyoOn('J','D'): slips join their dynamic-load rows only on the same ruikei (T_DOKAJU of slip 1 is not seen by slip 2)", () => {
    const db = seededDb();
    const ins = (bi: string, no: number, eda: number, ruikei: number, batch: number, bin: number): void => {
      execute(
        db,
        "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO) VALUES (@BI, @NO, @EDA, @RU, @BA, @BI2)",
        { BI: bi, NO: no, EDA: eda, RU: ruikei, BA: batch, BI2: bin },
      );
    };
    ins("2026-12-01", 1, 1, 1, 1, 1);
    ins("2026-12-01", 1, 1, 1, 1, 2);
    ins("2026-12-01", 1, 1, 2, 1, 1); // slip 2 of the same plan: one row
    ins("2026-12-02", 1, 1, 1, 1, 1); // same No / edaban / ruikei on another day: one row
    const rows = query(
      db,
      `SELECT J.SHUKKA_BI AS BI, J.RUIKEI_DAISU AS RU, count(D.BIN_NO) AS N FROM T_JISSEKI J LEFT JOIN T_DOKAJU D ON ${denpyoOn("J", "D")} ` +
        `WHERE J.SHUKKA_NO = 1 AND J.EDABAN = 1 GROUP BY J.SHUKKA_BI, J.RUIKEI_DAISU ORDER BY J.SHUKKA_BI, J.RUIKEI_DAISU`,
    );
    expect(rows).toEqual([
      { BI: "2026-12-01", RU: 1, N: 2 },
      { BI: "2026-12-01", RU: 2, N: 1 },
      { BI: "2026-12-02", RU: 1, N: 1 },
      { BI: "2026-12-02", RU: 2, N: 0 },
    ]);
  });
});

describe("RULE-063 BangouSql / HyojiSql on SQLite agree with the TS functions", () => {
  /** Run the expression over one row holding the given numbers (T_JISSEKI has the 3 columns). */
  function sqlOf(expr: (alias: string) => string, no: number, eda: number, ruikei: number): string {
    const db = schemaDb();
    execute(db, "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU) VALUES ('2026-12-01', @NO, @EDA, @RU)", {
      NO: no,
      EDA: eda,
      RU: ruikei,
    });
    const rows = query(db, `SELECT ${expr("J")} AS V FROM T_JISSEKI J`);
    return String(rows[0]?.["V"]);
  }

  const CASES: readonly (readonly [number, number, number])[] = [
    [1, 1, 1],
    [1, 2, 3],
    [9, 9, 9],
    [10, 10, 10],
    [12, 34, 56],
    [99, 99, 99],
    [100, 1, 1],
    [999, 99, 99], // top of the declared range (3 / 2 / 2 digits)
    [1, 1, 100],
  ];

  it.each(CASES)("RULE-063 yoteiBangouSql(No %i, edaban %i) = formatBangou", (no, eda) => {
    expect(sqlOf(yoteiBangouSql, no, eda, 1)).toBe(formatBangou(no, eda));
  });

  it.each(CASES)("RULE-063 denpyoBangouSql(%i-%i-%i) = denpyoBangou", (no, eda, ruikei) => {
    const key: DenpyoKey = { shukkaBi: "2026-12-01", shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei };
    expect(sqlOf(denpyoBangouSql, no, eda, ruikei)).toBe(denpyoBangou(key));
  });

  it.each(CASES)("RULE-063 denpyoHyojiSql(%i-%i-%i) = denpyoHyoji", (no, eda, ruikei) => {
    const key: DenpyoKey = { shukkaBi: "2026-12-01", shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei };
    expect(sqlOf(denpyoHyojiSql, no, eda, ruikei)).toBe(denpyoHyoji(key));
  });

  it("RULE-063 literal values: 1,2,3 -> '001-02' / '001-02-03' / '出荷No 001-02 の伝票No 3'", () => {
    expect(sqlOf(yoteiBangouSql, 1, 2, 3)).toBe("001-02");
    expect(sqlOf(denpyoBangouSql, 1, 2, 3)).toBe("001-02-03");
    expect(sqlOf(denpyoHyojiSql, 1, 2, 3)).toBe("出荷No 001-02 の伝票No 3");
  });

  it("RULE-063 overflow is not cut: 1000 / 100 / 100 -> '1000-100' / '1000-100-100' (same text as the TS side)", () => {
    expect(sqlOf(yoteiBangouSql, 1000, 100, 1)).toBe("1000-100");
    expect(sqlOf(denpyoBangouSql, 1000, 100, 100)).toBe("1000-100-100");
    expect(sqlOf(denpyoHyojiSql, 1000, 100, 100)).toBe("出荷No 1000-100 の伝票No 100");
    expect(formatBangou(1000, 100)).toBe("1000-100");
  });

  it("RULE-063 Hyoji uses %d for the slip number: no zero padding (slip 7 -> '伝票No 7', not '07')", () => {
    expect(sqlOf(denpyoHyojiSql, 2, 1, 7)).toBe("出荷No 002-01 の伝票No 7");
    expect(sqlOf(denpyoBangouSql, 2, 1, 7)).toBe("002-01-07");
  });
});

describe("RULE-なし(キーSQL) index.ts re-exports the helpers", () => {
  it("index exports all 11 helpers (index.ts must export from keySql.ts)", () => {
    for (const name of [
      "YOTEI_WHERE",
      "yoteiWhere",
      "yoteiOn",
      "yoteiBangouSql",
      "yoteiParams",
      "DENPYO_WHERE",
      "denpyoWhere",
      "denpyoOn",
      "denpyoBangouSql",
      "denpyoHyojiSql",
      "denpyoParams",
    ]) {
      expect(Object.keys(keyIndex), name).toContain(name);
    }
  });

  it("the exported values are the same ones as in keySql.ts", () => {
    const idx = keyIndex as unknown as Record<string, unknown>;
    expect(idx["YOTEI_WHERE"]).toBe(YOTEI_WHERE);
    expect(idx["DENPYO_WHERE"]).toBe(DENPYO_WHERE);
    expect(idx["yoteiWhere"]).toBe(yoteiWhere);
    expect(idx["denpyoParams"]).toBe(denpyoParams);
  });
});
