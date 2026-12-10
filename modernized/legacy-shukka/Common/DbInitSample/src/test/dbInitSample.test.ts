// Characterization tests for legacy Common/DbInitSample.cs (InsertSampleData and its 9 Insert* methods)
//   RULE-141: slip numbering (T_JISSEKI: key + cumulative vehicles, daily sequence TOJITSU_RUIKEI_DAISU,
//             KEIYAKU_CD / HAIGO_NO copied from the T_YOTEI parent by INSERT ... SELECT)
//   RULE-142: M_SETTEI tolerances HANTEI_KIJUN_1..6 and GOSA_INJI_KETA
//   RULE-143: T_DOKAJU batch records (one row per bin used by the mix, InsertBatch)
//   RULE-144: M_BIN, 13 bins (category, decimals, symbol)
//   This file: exact content of all 9 tables, decimal text fidelity, re-run behaviour, initDatabase integration,
//   M_SETTEI INSERT OR REPLACE. Hand-written invariants are in dbInitSample.invariants.test.ts.
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run). The expected rows are NOT typed by hand:
//   tools/extract_expected.py parses DbInitSample.cs mechanically into src/test/fixtures/dbInitSample.expected.json
//   (rows in INSERTION order, all columns; decimals as JSON strings with the exact C# literal text, ints as
//   numbers, null as null). The row counts and a few cells are ALSO pinned by literal below so that a wrong
//   fixture cannot hide.
//
// Row counts of the extractor, cross-checked against the C# by counting tuple lines:
//   M_SETTEI 9, M_BIN 13, M_KEIYAKU 6, M_HAIGO 5 (counted by eye in the C# tables)
//   M_HAIGO_TANNI 39 (grep -o '("[AB]0....", ' over the tanni table), T_YOTEI 15 (tuple lines of InsertYotei),
//   T_YOTEI_SHIJI 2, T_JISSEKI 36 (tuple lines of InsertJisseki),
//   T_DOKAJU 536 = sum over the 66 `InsertBatch(cn, tran, "2026` calls (grep -c) of the bin-array length
//   (A04163 9, A05301 7, B02418 7, A02418 9, A01808 7).
//
// Decisions / deviations (the TS side differs from C# on purpose):
//   D1 (decimal text): every decimal is stored as TEXT with EXACTLY the C# literal text (47.0m -> "47.0",
//       320m -> "320", 3.30m -> "3.30", 1.015m -> "1.015"); ints in INTEGER columns; decimal? null -> NULL.
//   D2: T_JISSEKI copies KEIYAKU_CD / HAIGO_NO from the T_YOTEI parent (INSERT ... SELECT). If the parent is missing
//       the legacy inserted 0 rows silently; the port must throw an Error. Not reachable with the real data; the
//       only observable is that every T_JISSEKI row has the parent's (non-NULL) KEIYAKU_CD / HAIGO_NO.
//   D3: M_SETTEI is written with INSERT OR REPLACE (a KOJO_MEI row made by createTables is replaced by the sample's).
//
// NOT pinned: SQL error message texts, rowid values (only their relative order), the unparsable-key ArgumentException
//   (the keys are literals in the source, so the path is unreachable).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { execute, query, runInTransaction, scalar } from "@domain/Common/DbAccess";
import { initDatabase, KOJO_MEI_SHOKICHI } from "@domain/Common/DbInit";
import { insertSampleData } from "../main/index";
import {
  dump,
  loadExpected,
  openAt,
  sampleDb,
  schemaDb,
  snapshot,
  TABLES,
  tmpDir,
  type TableName,
} from "./support";

const expected = loadExpected();

/** Literal row counts (see header: cross-checked against the C# by counting lines). */
const ROW_COUNTS: Readonly<Record<TableName, number>> = {
  M_SETTEI: 9,
  M_BIN: 13,
  M_KEIYAKU: 6,
  M_HAIGO: 5,
  M_HAIGO_TANNI: 39,
  T_YOTEI: 15,
  T_YOTEI_SHIJI: 2,
  T_JISSEKI: 36,
  T_DOKAJU: 536,
};

function storageClass(v: unknown): string {
  if (v === null) return "null";
  if (typeof v === "string") return "text";
  if (typeof v === "number") return "integer";
  return typeof v;
}

describe("DbInitSample: fixture sanity (the fixture itself is pinned by literals)", () => {
  it.each(TABLES)("RULE-141..144 fixture %s has the literal row count", (table) => {
    expect(expected[table].length).toBe(ROW_COUNTS[table]);
  });
});

describe("DbInitSample: exact content of every table after insertSampleData", () => {
  it.each(TABLES)("RULE-141..144 %s has the expected number of rows", (table) => {
    const db = sampleDb();
    expect(scalar(db, `SELECT COUNT(*) FROM ${table}`)).toBe(ROW_COUNTS[table]);
  });

  it.each(TABLES)("RULE-141..144 %s rows equal the extracted rows (values, JS types, insertion order)", (table) => {
    const db = sampleDb();
    expect(dump(db, table)).toEqual(expected[table]);
  });

  it.each(TABLES)("RULE-141..144 %s storage classes (typeof) equal the extracted ones (TEXT vs INTEGER vs NULL)", (table) => {
    const db = sampleDb();
    const columns = Object.keys(expected[table][0] ?? {});
    const select = columns.map((c) => `typeof(${c}) AS ${c}`).join(", ");
    const actual = query(db, `SELECT ${select} FROM ${table} ORDER BY rowid`);
    const wanted = expected[table].map((row) =>
      Object.fromEntries(columns.map((c) => [c, storageClass(row[c])])),
    );
    expect(actual).toEqual(wanted);
  });

  it("RULE-141..144 the nine tables hold nothing else (no extra table has rows)", () => {
    const db = sampleDb();
    const names = query(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .map((r) => r.name as string)
      .sort();
    expect(names).toEqual([...TABLES].sort());
  });
});

describe("D1: decimal text fidelity (the exact C# literal text)", () => {
  it("D1 M_HAIGO.YOSEKI_WARIMASHI is '1.015' for all 5 mixes and SAIKOTSUZAI_RITSU keeps its scale", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT HAIGO_NO, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU FROM M_HAIGO ORDER BY rowid");
    expect(rows).toEqual([
      { HAIGO_NO: "A04163", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: "47.0" },
      { HAIGO_NO: "A05301", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: "44.5" },
      { HAIGO_NO: "B02418", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: "46.0" },
      { HAIGO_NO: "A02418", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: "47.5" },
      { HAIGO_NO: "A01808", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: "46.5" },
    ]);
  });

  it("D1 M_HAIGO_TANNI: A02418 bin 11 is '3.30'/'3.30', A04163 bin 7 is '172.0', A01808 bin 7 is '165.0', A04163 bin 4 is 843/337/40", () => {
    const db = sampleDb();
    const cell = (no: string, bin: number) =>
      query(db, "SELECT HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU FROM M_HAIGO_TANNI WHERE HAIGO_NO = @NO AND BIN_NO = @BIN", {
        NO: no,
        BIN: bin,
      });
    expect(cell("A02418", 11)).toEqual([{ HAIGO_RYO: "3.30", TANNI_RYO: "3.30", KONGO_HIRITSU: null }]);
    expect(cell("A04163", 7)).toEqual([{ HAIGO_RYO: "172.0", TANNI_RYO: "172.0", KONGO_HIRITSU: null }]);
    expect(cell("A01808", 7)).toEqual([{ HAIGO_RYO: "165.0", TANNI_RYO: "165.0", KONGO_HIRITSU: null }]);
    expect(cell("A04163", 4)).toEqual([{ HAIGO_RYO: "843", TANNI_RYO: "337", KONGO_HIRITSU: "40" }]);
    expect(cell("A04163", 5)).toEqual([{ HAIGO_RYO: null, TANNI_RYO: "295", KONGO_HIRITSU: "35" }]);
  });

  it("D1 T_YOTEI.YOTEI_SURYO keeps two decimals ('9.50', '7.00', '11.25')", () => {
    const db = sampleDb();
    const suryo = (bi: string, no: number, eda: number) =>
      scalar(db, "SELECT YOTEI_SURYO FROM T_YOTEI WHERE SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA", {
        BI: bi,
        NO: no,
        EDA: eda,
      });
    expect(suryo("2026-12-01", 1, 2)).toBe("9.50");
    expect(suryo("2026-12-01", 2, 1)).toBe("7.00");
    expect(suryo("2026-12-02", 1, 1)).toBe("11.25");
  });

  it("D1 T_YOTEI_SHIJI: 173.0 stays '173.0', 335 stays '335'", () => {
    const db = sampleDb();
    const rows = query(db, "SELECT BIN_NO, SHIJI_RYO, typeof(SHIJI_RYO) AS T FROM T_YOTEI_SHIJI ORDER BY rowid");
    expect(rows).toEqual([
      { BIN_NO: 7, SHIJI_RYO: "173.0", T: "text" },
      { BIN_NO: 4, SHIJI_RYO: "335", T: "text" },
    ]);
  });

  it("D1 T_DOKAJU 12/01 001-01-01 batch 1: water 273.1/269.7, S1 698/693 with 2.6, G1 hyomensui '0.6', AE1 '6.14'/'6.08' without hyomensui, NERI '2.00'", () => {
    const db = sampleDb();
    const row = (bin: number) =>
      query(
        db,
        "SELECT NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU, RUIKEI_BATCH_NO, KEIRYO_JIKOKU FROM T_DOKAJU " +
          "WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1 AND BATCH_NO = 1 AND BIN_NO = @BIN",
        { BIN: bin },
      );
    const common = { NERI_RYO: "2.00", RUIKEI_BATCH_NO: 1, KEIRYO_JIKOKU: "08:12" };
    expect(row(7)).toEqual([{ ...common, SETTEI_CHI: "273.1", KEIRYO_CHI: "269.7", HYOMENSUI_RITSU: null }]);
    expect(row(4)).toEqual([{ ...common, SETTEI_CHI: "698", KEIRYO_CHI: "693", HYOMENSUI_RITSU: "2.6" }]);
    expect(row(1)).toEqual([{ ...common, SETTEI_CHI: "1105", KEIRYO_CHI: "1102", HYOMENSUI_RITSU: "0.6" }]);
    expect(row(11)).toEqual([{ ...common, SETTEI_CHI: "6.14", KEIRYO_CHI: "6.08", HYOMENSUI_RITSU: null }]);
  });

  it("D1 T_DOKAJU keeps the trailing zero of a one-decimal value ('294.0') and of '60' (no decimals) in B02418", () => {
    const db = sampleDb();
    // 12/01 001-02-02 batch 1, water: set 294.2, measured 294.0
    expect(
      scalar(
        db,
        "SELECT KEIRYO_CHI FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 2 AND RUIKEI_DAISU = 2 AND BATCH_NO = 1 AND BIN_NO = 7",
      ),
    ).toBe("294.0");
    // 12/02 003-01-01 batch 1, F1 (bin 9): set 60 (literal 60m), measured 61
    expect(
      query(
        db,
        "SELECT SETTEI_CHI, KEIRYO_CHI FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-02' AND SHUKKA_NO = 3 AND EDABAN = 1 AND RUIKEI_DAISU = 1 AND BATCH_NO = 1 AND BIN_NO = 9",
      ),
    ).toEqual([{ SETTEI_CHI: "60", KEIRYO_CHI: "61" }]);
  });
});

describe("RULE-142: M_SETTEI rows (literal)", () => {
  it("RULE-142 the nine settings, in insertion order, with their notes", () => {
    const db = sampleDb();
    expect(dump(db, "M_SETTEI")).toEqual([
      { SETTEI_KEY: "KAISHA_MEI", SETTEI_CHI: "架空生コンクリート株式会社", BIKO: "帳票の会社名" },
      { SETTEI_KEY: "KOJO_MEI", SETTEI_CHI: "架空工場", BIKO: "帳票（納入書）の工場名" },
      { SETTEI_KEY: "HANTEI_KIJUN_1", SETTEI_CHI: "1", BIKO: "セメントの合否判定基準（±%）" },
      { SETTEI_KEY: "HANTEI_KIJUN_2", SETTEI_CHI: "2", BIKO: "混和材の合否判定基準（±%）" },
      { SETTEI_KEY: "HANTEI_KIJUN_3", SETTEI_CHI: "1", BIKO: "水の合否判定基準（±%）" },
      { SETTEI_KEY: "HANTEI_KIJUN_4", SETTEI_CHI: "3", BIKO: "細骨材の合否判定基準（±%）" },
      { SETTEI_KEY: "HANTEI_KIJUN_5", SETTEI_CHI: "3", BIKO: "粗骨材の合否判定基準（±%）" },
      { SETTEI_KEY: "HANTEI_KIJUN_6", SETTEI_CHI: "3", BIKO: "混和剤の合否判定基準（±%）" },
      { SETTEI_KEY: "GOSA_INJI_KETA", SETTEI_CHI: "0", BIKO: "差（%）の小数桁" },
    ]);
  });

  it("RULE-142 the KOJO_MEI sample value is the DbInit default constant (KOJO_MEI_SHOKICHI)", () => {
    const db = sampleDb();
    expect(KOJO_MEI_SHOKICHI).toBe("架空工場");
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'")).toBe(KOJO_MEI_SHOKICHI);
  });
});

describe("D3: M_SETTEI is INSERT OR REPLACE (the sample wins over pre-existing rows)", () => {
  it("D3 a custom pre-existing KOJO_MEI row (from createTables) is replaced by the sample's value and note", () => {
    const db = schemaDb();
    execute(db, "UPDATE M_SETTEI SET SETTEI_CHI = @CHI, BIKO = @BIKO WHERE SETTEI_KEY = 'KOJO_MEI'", {
      CHI: "カスタム工場",
      BIKO: "カスタム備考",
    });

    insertSampleData(db);

    expect(query(db, "SELECT SETTEI_CHI, BIKO FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'")).toEqual([
      { SETTEI_CHI: "架空工場", BIKO: "帳票（納入書）の工場名" },
    ]);
  });

  it("D3 a blank pre-existing KOJO_MEI is replaced too (createTables would have kept it blank)", () => {
    const db = schemaDb();
    execute(db, "UPDATE M_SETTEI SET SETTEI_CHI = '' WHERE SETTEI_KEY = 'KOJO_MEI'");

    insertSampleData(db);

    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'")).toBe("架空工場");
  });

  it("D3 a pre-existing KAISHA_MEI with a custom value is overwritten; an unrelated key survives; no duplicates", () => {
    const db = schemaDb();
    execute(db, "INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES ('KAISHA_MEI', 'カスタム会社', 'カスタム')");
    execute(db, "INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES ('OTHER_KEY', 'x', 'y')");

    insertSampleData(db);

    expect(query(db, "SELECT SETTEI_CHI, BIKO FROM M_SETTEI WHERE SETTEI_KEY = 'KAISHA_MEI'")).toEqual([
      { SETTEI_CHI: "架空生コンクリート株式会社", BIKO: "帳票の会社名" },
    ]);
    expect(query(db, "SELECT SETTEI_CHI, BIKO FROM M_SETTEI WHERE SETTEI_KEY = 'OTHER_KEY'")).toEqual([
      { SETTEI_CHI: "x", BIKO: "y" },
    ]);
    expect(scalar(db, "SELECT COUNT(*) FROM M_SETTEI")).toBe(ROW_COUNTS.M_SETTEI + 1);
  });

  it("D3 the other eight tables are filled exactly as on a bare schema (settei pre-state does not matter)", () => {
    const db = schemaDb();
    execute(db, "UPDATE M_SETTEI SET SETTEI_CHI = 'zzz' WHERE SETTEI_KEY = 'KOJO_MEI'");
    insertSampleData(db);
    for (const table of TABLES.filter((t) => t !== "M_SETTEI")) {
      expect(dump(db, table)).toEqual(expected[table]);
    }
  });
});

describe("D4: running the sample insert a second time", () => {
  it("D4 a second call on a DB that holds the sample throws (primary key violation) and the transaction rolls back", () => {
    const db = sampleDb();
    // Make the M_SETTEI replace observable: if the (non-throwing) first statement group were not rolled back,
    // this edited value would be overwritten by the sample's.
    execute(db, "UPDATE M_SETTEI SET SETTEI_CHI = 'edited' WHERE SETTEI_KEY = 'KAISHA_MEI'");
    const before = snapshot(db);

    expect(() => runInTransaction(db, (tx) => insertSampleData(tx))).toThrow();

    const after = snapshot(db);
    for (const table of TABLES) {
      expect(after[table].length).toBe(before[table].length);
    }
    expect(after).toEqual(before);
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KAISHA_MEI'")).toBe("edited");
  });

  it("D4 the throw comes from the first plain INSERT table (M_BIN): nothing of the 2nd run is left in any table", () => {
    const db = sampleDb();
    execute(db, "DELETE FROM T_DOKAJU");
    execute(db, "DELETE FROM T_JISSEKI");
    const before = snapshot(db);

    expect(() => runInTransaction(db, (tx) => insertSampleData(tx))).toThrow();

    expect(snapshot(db)).toEqual(before);
    expect(scalar(db, "SELECT COUNT(*) FROM T_JISSEKI")).toBe(0);
    expect(scalar(db, "SELECT COUNT(*) FROM T_DOKAJU")).toBe(0);
  });
});

describe("RULE-141 (D2): T_JISSEKI contract and mix come from the T_YOTEI parent", () => {
  it("D2 every T_JISSEKI row has a non-NULL KEIYAKU_CD / HAIGO_NO equal to its parent's", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, J.KEIYAKU_CD AS JK, J.HAIGO_NO AS JH, Y.KEIYAKU_CD AS YK, Y.HAIGO_NO AS YH " +
        "FROM T_JISSEKI J LEFT JOIN T_YOTEI Y ON Y.SHUKKA_BI = J.SHUKKA_BI AND Y.SHUKKA_NO = J.SHUKKA_NO AND Y.EDABAN = J.EDABAN",
    );
    expect(rows.length).toBe(ROW_COUNTS.T_JISSEKI);
    for (const r of rows) {
      expect(r.YK).not.toBeNull();
      expect(r.JK).not.toBeNull();
      expect(r.JH).not.toBeNull();
      expect(r.JK).toBe(r.YK);
      expect(r.JH).toBe(r.YH);
    }
  });

  it("RULE-141 12/01 001-01 second vehicle: daily sequence 2, departure 08:42, 3.50 m3 (the rule's own example)", () => {
    const db = sampleDb();
    expect(
      query(
        db,
        "SELECT * FROM T_JISSEKI WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 2",
      ),
    ).toEqual([
      {
        SHUKKA_BI: "2026-12-01",
        SHUKKA_NO: 1,
        EDABAN: 1,
        RUIKEI_DAISU: 2,
        KEIYAKU_CD: "K001",
        HAIGO_NO: "A04163",
        SHA_BAN: "526",
        SEIZO_RYO: "3.50",
        HATSU_JIKOKU: "08:42",
        TOJITSU_RUIKEI_DAISU: 2,
      },
    ]);
  });
});

describe("RULE-117 integration: initDatabase(file, insertSampleData)", () => {
  function newDbFile(): string {
    return path.join(tmpDir(), "sub", "shukka.db");
  }

  it("RULE-117 a new path gets the 9 tables with the full sample, and the file stays on disk", () => {
    const file = newDbFile();

    initDatabase(file, insertSampleData);

    expect(fs.existsSync(file)).toBe(true);
    const db = openAt(file);
    const names = query(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .map((r) => r.name as string)
      .sort();
    expect(names).toEqual([...TABLES].sort());
    for (const table of TABLES) {
      expect(scalar(db, `SELECT COUNT(*) FROM ${table}`)).toBe(ROW_COUNTS[table]);
      expect(dump(db, table)).toEqual(expected[table]);
    }
  });

  it("RULE-117 a second initDatabase on the same file adds and changes nothing (the sample is not inserted twice)", () => {
    const file = newDbFile();
    initDatabase(file, insertSampleData);
    const edit = openAt(file);
    execute(edit, "UPDATE M_SETTEI SET SETTEI_CHI = 'edited' WHERE SETTEI_KEY = 'KAISHA_MEI'");
    execute(edit, "DELETE FROM M_KEIYAKU WHERE KEIYAKU_CD = 'K006'");
    const before = snapshot(edit);
    edit.close();

    initDatabase(file, insertSampleData);

    expect(fs.existsSync(file)).toBe(true);
    const db = openAt(file);
    expect(snapshot(db)).toEqual(before);
    expect(scalar(db, "SELECT COUNT(*) FROM M_KEIYAKU")).toBe(ROW_COUNTS.M_KEIYAKU - 1);
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'KAISHA_MEI'")).toBe("edited");
  });

  it("RULE-117 initDatabase with a throwing sample rolls everything back (the sample runs inside the transaction)", () => {
    const file = newDbFile();
    const failing = (db: Parameters<typeof insertSampleData>[0]) => {
      insertSampleData(db);
      throw new Error("boom");
    };

    expect(() => initDatabase(file, failing)).toThrow("boom");

    const db = openAt(file);
    const tables = query(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
    expect(tables).toEqual([]);
  });
});
