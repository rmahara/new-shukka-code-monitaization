// Characterization tests for legacy Common/ComboList.cs  GetKeiyakuList / GetHaigoList
//   RULE-164: contract combo list: KEIYAKU_CD || U+3000 || IFNULL(GENBA_MEI,''), ORDER BY KEIYAKU_CD (ComboList.cs:10-17)
//   RULE-165: mix design combo list: HAIGO_NO || U+3000 || IFNULL(YOBIKATA,''), plus YOBIKATA, YOSEKI_WARIMASHI,
//             ORDER BY HAIGO_NO (ComboList.cs:19-27)
//
// Oracle: C# read by hand. Sample expectations are hand-derived from Common/DbInitSample.cs:104-148
// (InsertKeiyaku K001..K006, InsertHaigo 5 rows; YOSEKI_WARIMASHI = 1.015m stored as TEXT "1.015", line 17).
// Order is SQLite's default BINARY collation (no COLLATE in the SQL): upper case sorts before lower case.
// Values are read with toStr (NULL -> ""), as DbAccess.ToStr does.
import { afterEach, describe, expect, it } from "vitest";
import { execute, openDatabase, runInTransaction, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { getHaigoList, getKeiyakuList } from "../main/index";

const SP = "　"; // the ideographic space between code and name

const openDbs: Db[] = [];
afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the tables and NO rows (initDatabase closes its connection, so the pieces are used directly). */
function emptyDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

function sampleDb(): Db {
  const db = emptyDb();
  runInTransaction(db, (d) => insertSampleData(d));
  return db;
}

function addKeiyaku(db: Db, cd: string, genba: string | null): void {
  execute(db, "INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES (@CD, @G)", { CD: cd, G: genba });
}

function addHaigo(db: Db, no: string, yobikata: string | null, warimashi: string | null): void {
  execute(db, "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOSEKI_WARIMASHI) VALUES (@N, @Y, @W)", { N: no, Y: yobikata, W: warimashi });
}

describe("getKeiyakuList: sample data (RULE-164)", () => {
  it("RULE-164 six contracts in code order, hyoji = code + U+3000 + site name", () => {
    expect(getKeiyakuList(sampleDb())).toEqual([
      { code: "K001", hyoji: `K001${SP}架空中央倉庫新築工事` },
      { code: "K002", hyoji: `K002${SP}見本橋梁補修工事` },
      { code: "K003", hyoji: `K003${SP}試験川護岸工事` },
      { code: "K004", hyoji: `K004${SP}架空小学校体育館改築工事` },
      { code: "K005", hyoji: `K005${SP}見本町集合住宅新築工事` },
      { code: "K006", hyoji: `K006${SP}試験市浄水場機械基礎工事` },
    ]);
  });

  it("RULE-164 the separator is exactly one U+3000, not a half-width space", () => {
    const first = getKeiyakuList(sampleDb())[0];
    expect(first?.hyoji.charCodeAt(4)).toBe(0x3000);
    expect(first?.hyoji.startsWith("K001 ")).toBe(false);
  });
});

describe("getKeiyakuList: hand-made rows (RULE-164)", () => {
  it("RULE-164 no rows -> empty list", () => {
    expect(getKeiyakuList(emptyDb())).toEqual([]);
  });

  it("RULE-164 a NULL site name leaves only the code and the full-width space", () => {
    const db = emptyDb();
    addKeiyaku(db, "K9", null);
    expect(getKeiyakuList(db)).toEqual([{ code: "K9", hyoji: `K9${SP}` }]);
  });

  it("RULE-164 an empty site name gives the same display as NULL", () => {
    const db = emptyDb();
    addKeiyaku(db, "K9", "");
    expect(getKeiyakuList(db)).toEqual([{ code: "K9", hyoji: `K9${SP}` }]);
  });

  it("RULE-164 the name is not trimmed", () => {
    const db = emptyDb();
    addKeiyaku(db, "K9", " 現場 ");
    expect(getKeiyakuList(db)).toEqual([{ code: "K9", hyoji: `K9${SP} 現場 ` }]);
  });

  it("RULE-164 BINARY order: digits < upper case < lower case, and 'K10' < 'K2' (text order, not numeric)", () => {
    const db = emptyDb();
    for (const cd of ["k1", "K2", "K10", "K1", "9", "10", "B", "a"]) {
      addKeiyaku(db, cd, null);
    }
    expect(getKeiyakuList(db).map((r) => r.code)).toEqual(["10", "9", "B", "K1", "K10", "K2", "a", "k1"]);
  });

  it("RULE-164 codes that differ only in case are separate rows, upper case first", () => {
    const db = emptyDb();
    addKeiyaku(db, "ab", "小");
    addKeiyaku(db, "AB", "大");
    expect(getKeiyakuList(db)).toEqual([
      { code: "AB", hyoji: `AB${SP}大` },
      { code: "ab", hyoji: `ab${SP}小` },
    ]);
  });

  it("RULE-164 the list is independent of the insert order", () => {
    const db = emptyDb();
    addKeiyaku(db, "K3", "c");
    addKeiyaku(db, "K1", "a");
    addKeiyaku(db, "K2", "b");
    expect(getKeiyakuList(db).map((r) => r.code)).toEqual(["K1", "K2", "K3"]);
  });

  it("RULE-164 only code and hyoji are returned (no extra keys)", () => {
    const db = emptyDb();
    addKeiyaku(db, "K1", "a");
    expect(Object.keys(getKeiyakuList(db)[0] ?? {}).sort()).toEqual(["code", "hyoji"]);
  });
});

describe("getHaigoList: sample data (RULE-165)", () => {
  it("RULE-165 five mix designs in HAIGO_NO order with yobikata and the default markup '1.015'", () => {
    expect(getHaigoList(sampleDb())).toEqual([
      { code: "A01808", hyoji: `A01808${SP}普通 18-8-20 N`, yobikata: "普通 18-8-20 N", yosekiWarimashi: "1.015" },
      { code: "A02418", hyoji: `A02418${SP}普通 24-18-20 N`, yobikata: "普通 24-18-20 N", yosekiWarimashi: "1.015" },
      { code: "A04163", hyoji: `A04163${SP}普通 21-15-20 N`, yobikata: "普通 21-15-20 N", yosekiWarimashi: "1.015" },
      { code: "A05301", hyoji: `A05301${SP}普通 30-15-20 N`, yobikata: "普通 30-15-20 N", yosekiWarimashi: "1.015" },
      { code: "B02418", hyoji: `B02418${SP}早強 24-12-20 H`, yobikata: "早強 24-12-20 H", yosekiWarimashi: "1.015" },
    ]);
  });
});

describe("getHaigoList: hand-made rows (RULE-165)", () => {
  it("RULE-165 no rows -> empty list", () => {
    expect(getHaigoList(emptyDb())).toEqual([]);
  });

  it("RULE-165 NULL yobikata: hyoji is code + U+3000, yobikata is ''", () => {
    const db = emptyDb();
    addHaigo(db, "H1", null, "1.020");
    expect(getHaigoList(db)).toEqual([{ code: "H1", hyoji: `H1${SP}`, yobikata: "", yosekiWarimashi: "1.020" }]);
  });

  it("RULE-165 NULL YOSEKI_WARIMASHI -> '' (toStr of NULL)", () => {
    const db = emptyDb();
    addHaigo(db, "H1", "普通", null);
    expect(getHaigoList(db)).toEqual([{ code: "H1", hyoji: `H1${SP}普通`, yobikata: "普通", yosekiWarimashi: "" }]);
  });

  it("RULE-165 the markup text is returned as stored (trailing zero kept)", () => {
    const db = emptyDb();
    addHaigo(db, "H1", "普通", "1.100");
    expect(getHaigoList(db)[0]?.yosekiWarimashi).toBe("1.100");
  });

  it("RULE-165 empty yobikata gives the same display as NULL", () => {
    const db = emptyDb();
    addHaigo(db, "H1", "", "1.015");
    expect(getHaigoList(db)).toEqual([{ code: "H1", hyoji: `H1${SP}`, yobikata: "", yosekiWarimashi: "1.015" }]);
  });

  it("RULE-165 BINARY order of HAIGO_NO", () => {
    const db = emptyDb();
    for (const no of ["b2", "B2", "A10", "A9", "a1", "1"]) {
      addHaigo(db, no, null, null);
    }
    expect(getHaigoList(db).map((r) => r.code)).toEqual(["1", "A10", "A9", "B2", "a1", "b2"]);
  });

  it("RULE-165 returns exactly code, hyoji, yobikata, yosekiWarimashi", () => {
    const db = emptyDb();
    addHaigo(db, "H1", "x", "1.015");
    expect(Object.keys(getHaigoList(db)[0] ?? {}).sort()).toEqual(["code", "hyoji", "yobikata", "yosekiWarimashi"]);
  });
});
