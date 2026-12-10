// Characterization tests for the DB readers of legacy Report/TanniryoCalc.cs  (lines 254-313)
//   YomikomiShukkaShiji (254-268)  RULE-154: instruction values come from T_YOTEI_SHIJI (SHIJI_RYO not null); a bin without a row has none
//   YomikomiBin         (270-283)  RULE-144 (estimated): M_BIN as BinJoho, ordered by BIN_NO; KEIRYO_KETA null = 0; SHIYO_FLG = 1 only
//   YomikomiHaigoTanni  (285-295)  RULE-003 / RULE-154 (estimated): M_HAIGO_TANNI of one mix, ordered by BIN_NO, shijiRyo not filled here
//   YomikomiDokaju      (297-313)  RULE-143 / RULE-029 (estimated): T_DOKAJU of one slip, ordered by BATCH_NO, BIN_NO (through yomikomi)
//   Settei reading in Yomikomi (219-221) RULE-062 / RULE-133 / RULE-142 (estimated): criteria for classes 1..6, difference digits
//   RULE-なし(読込) for what no rule names. Rule ids other than RULE-154 are ESTIMATED from the headings (see README.md).
//
// Oracle: the C# read by hand (the .NET SDK was NOT run).
// M_BIN.KEIRYO_KETA / SHIYO_FLG / ZAIRYO_KBN are NOT NULL in the current schema, so the NULL branches (`?? DEFAULT_KEIRYO_KETA`, `== 1`)
// cannot be reached with createTables; those tests rebuild M_BIN WITHOUT the NOT NULLs (as an older DB could have had it) to reach them.
import { describe, expect, it } from "vitest";
import { execute, type Db } from "@domain/Common/DbAccess";
import { Dec } from "@domain/Common/Marume";
import { yomikomi, yomikomiBin, yomikomiHaigoTanni, yomikomiShukkaShiji } from "../main/index";
import { dk, insBin, insDokaju, insHaigo, insJisseki, insShiji, insTanni, schemaDb, setSettei, t } from "./support";

const KEY = dk("2026-12-01", 1, 1, 1);
const YOTEI = { shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1 };

/** M_BIN without the NOT NULL / DEFAULT of the current schema (to reach the NULL branches). */
function relaxBin(db: Db): void {
  execute(db, "DROP TABLE M_BIN");
  execute(
    db,
    "CREATE TABLE M_BIN (BIN_NO INTEGER NOT NULL PRIMARY KEY, ZAIRYO_KBN INTEGER, ZAIRYO_MEI TEXT, KEIRYO_KETA INTEGER, SHIYO_FLG INTEGER, BIN_KIGO TEXT)",
  );
}

// ============================================================================================================
describe("yomikomiShukkaShiji (RULE-154)", () => {
  it("RULE-154 a null plan gives an empty map", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "173");
    const m = yomikomiShukkaShiji(db, null);
    expect(m.size).toBe(0);
  });

  it("RULE-154 bin number -> instructed value of that plan; bins without a row are not in the map", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "173.0");
    insShiji(db, "2026-12-01", 1, 1, 4, "335");
    const m = yomikomiShukkaShiji(db, YOTEI);
    expect(Array.from(m.entries()).map(([b, v]) => [b, t(v)]).sort((a, b) => Number(a[0]) - Number(b[0]))).toEqual([
      [4, "335"],
      [7, "173"],
    ]);
    expect(m.has(8)).toBe(false);
  });

  it("RULE-154 rows of other plans are not read (another branch, another No, another day)", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 2, 7, "1");
    insShiji(db, "2026-12-01", 2, 1, 7, "2");
    insShiji(db, "2026-12-02", 1, 1, 7, "3");
    insShiji(db, "2026-12-01", 1, 1, 9, "9");
    const m = yomikomiShukkaShiji(db, YOTEI);
    expect(Array.from(m.keys())).toEqual([9]);
  });

  it("RULE-154 a row with SHIJI_RYO NULL is ignored (the bin is not in the map)", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, null);
    insShiji(db, "2026-12-01", 1, 1, 4, "335");
    expect(Array.from(yomikomiShukkaShiji(db, YOTEI).keys())).toEqual([4]);
  });

  it("RULE-154 a zero instruction is a value (kept), not 'no instruction'", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "0");
    const m = yomikomiShukkaShiji(db, YOTEI);
    expect(m.has(7)).toBe(true);
    expect(t(m.get(7) ?? null)).toBe("0");
  });

  it("RULE-015 a blank-text instruction ('') is NOT NULL in SQL, so the bin IS in the map, with the value null (C# ToDecimal of blank is null)", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "");
    const m = yomikomiShukkaShiji(db, YOTEI);
    expect(m.has(7)).toBe(true);
    expect(m.get(7)).toBeNull();
  });

  it("the values are Dec (value equality, scale is not kept)", () => {
    const db = schemaDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "173.50");
    const v = yomikomiShukkaShiji(db, YOTEI).get(7);
    expect(v).toBeInstanceOf(Dec);
    expect(v?.equals(new Dec("173.5"))).toBe(true);
  });
});

// ============================================================================================================
describe("yomikomiBin (RULE-144, estimated)", () => {
  it("an empty M_BIN gives an empty list", () => {
    expect(yomikomiBin(schemaDb())).toEqual([]);
  });

  it("RULE-144 all six fields are mapped", () => {
    const db = schemaDb();
    insBin(db, 7, 3, "上水道水", 1, 1, "W1");
    expect(yomikomiBin(db)).toEqual([{ binNo: 7, zairyoKbn: 3, zairyoMei: "上水道水", keiryoKeta: 1, shiyo: true, binKigo: "W1" }]);
  });

  it("RULE-144 ordered by BIN_NO numerically (insert order 10, 2, 13, 1 -> 1, 2, 10, 13)", () => {
    const db = schemaDb();
    for (const n of [10, 2, 13, 1]) insBin(db, n, 1, `B${n}`, 0, 1, `K${n}`);
    expect(yomikomiBin(db).map((b) => b.binNo)).toEqual([1, 2, 10, 13]);
  });

  it("SHIYO_FLG: only 1 is 'in use'; 0 and 2 are not", () => {
    const db = schemaDb();
    insBin(db, 1, 1, "a", 0, 1, "");
    insBin(db, 2, 1, "b", 0, 0, "");
    insBin(db, 3, 1, "c", 0, 2, "");
    expect(yomikomiBin(db).map((b) => b.shiyo)).toEqual([true, false, false]);
  });

  it("SHIYO_FLG NULL is 'not in use' (reached with a relaxed M_BIN)", () => {
    const db = schemaDb();
    relaxBin(db);
    insBin(db, 1, 1, "a", 0, null, "");
    expect(yomikomiBin(db)[0]?.shiyo).toBe(false);
  });

  it("KEIRYO_KETA is read as it is (0, 1, 2)", () => {
    const db = schemaDb();
    insBin(db, 1, 1, "a", 0, 1, "");
    insBin(db, 2, 3, "b", 1, 1, "");
    insBin(db, 3, 6, "c", 2, 1, "");
    expect(yomikomiBin(db).map((b) => b.keiryoKeta)).toEqual([0, 1, 2]);
  });

  it("KEIRYO_KETA NULL becomes 0 (DEFAULT_KEIRYO_KETA; reached with a relaxed M_BIN); a stored 2 stays 2", () => {
    const db = schemaDb();
    relaxBin(db);
    insBin(db, 1, 1, "a", null, 1, "");
    insBin(db, 2, 1, "b", 2, 1, "");
    expect(yomikomiBin(db).map((b) => b.keiryoKeta)).toEqual([0, 2]);
  });

  it("ZAIRYO_KBN NULL becomes 0 (reached with a relaxed M_BIN)", () => {
    const db = schemaDb();
    relaxBin(db);
    insBin(db, 1, null, "a", 0, 1, "");
    expect(yomikomiBin(db)[0]?.zairyoKbn).toBe(0);
  });

  it("ZAIRYO_MEI and BIN_KIGO NULL become ''", () => {
    const db = schemaDb();
    insBin(db, 1, 1, null, 0, 1, null);
    const b = yomikomiBin(db)[0];
    expect([b?.zairyoMei, b?.binKigo]).toEqual(["", ""]);
  });

  it("ZAIRYO_KBN is read as given, also outside 1..6 (no validation at the reading stage)", () => {
    const db = schemaDb();
    insBin(db, 1, 9, "x", 0, 1, "");
    expect(yomikomiBin(db)[0]?.zairyoKbn).toBe(9);
  });
});

// ============================================================================================================
describe("yomikomiHaigoTanni (RULE-003 / RULE-154, estimated)", () => {
  it("an unknown mix gives an empty list", () => {
    const db = schemaDb();
    insTanni(db, "H1", 1, "100");
    expect(yomikomiHaigoTanni(db, "H-NONE")).toEqual([]);
  });

  it("only the rows of the given mix, ordered by BIN_NO numerically (insert 10, 2, 1), with shijiRyo = null", () => {
    const db = schemaDb();
    insTanni(db, "H1", 10, "10.5");
    insTanni(db, "H1", 2, "200");
    insTanni(db, "H2", 5, "999");
    insTanni(db, "H1", 1, "301");
    const rows = yomikomiHaigoTanni(db, "H1");
    expect(rows.map((r) => [r.binNo, t(r.tanniRyo), r.shijiRyo])).toEqual([
      [1, "301", null],
      [2, "200", null],
      [10, "10.5", null],
    ]);
  });

  it("shijiRyo stays null even when T_YOTEI_SHIJI has rows (the merge is done by yomikomi, not here)", () => {
    const db = schemaDb();
    insTanni(db, "H1", 7, "172.0");
    insShiji(db, "2026-12-01", 1, 1, 7, "173.0");
    expect(yomikomiHaigoTanni(db, "H1")[0]?.shijiRyo).toBeNull();
  });

  it("TANNI_RYO NULL and blank are null (the row is kept)", () => {
    const db = schemaDb();
    insTanni(db, "H1", 1, null);
    insTanni(db, "H1", 2, "");
    expect(yomikomiHaigoTanni(db, "H1").map((r) => [r.binNo, r.tanniRyo])).toEqual([
      [1, null],
      [2, null],
    ]);
  });

  it("the mix number is compared exactly (case and spaces count): 'h1' and 'H1 ' are other mixes", () => {
    const db = schemaDb();
    insTanni(db, "H1", 1, "1");
    expect(yomikomiHaigoTanni(db, "h1")).toEqual([]);
    expect(yomikomiHaigoTanni(db, "H1 ")).toEqual([]);
  });
});

// ============================================================================================================
describe("yomikomi: instruction values replace the plan values per bin (RULE-154)", () => {
  function mixDb(): Db {
    const db = schemaDb();
    insHaigo(db, "H1", "Y", "1.015");
    insJisseki(db, KEY, { haigo: "H1" });
    insTanni(db, "H1", 4, "337");
    insTanni(db, "H1", 7, "172.0");
    insTanni(db, "H1", 8, "302");
    return db;
  }

  it("RULE-154 no instruction rows: shijiRyo is null for every mix row (the plan value is used later by keisan)", () => {
    const y = yomikomi(mixDb(), KEY);
    expect(y.haigoTanni.map((h) => [h.binNo, t(h.tanniRyo), t(h.shijiRyo)])).toEqual([
      [4, "337", null],
      [7, "172", null],
      [8, "302", null],
    ]);
  });

  it("RULE-154 instructions on two bins: those bins carry the instructed value, the plan value stays in tanniRyo; the third bin has none", () => {
    const db = mixDb();
    insShiji(db, "2026-12-01", 1, 1, 4, "335");
    insShiji(db, "2026-12-01", 1, 1, 7, "173.0");
    const y = yomikomi(db, KEY);
    expect(y.haigoTanni.map((h) => [h.binNo, t(h.tanniRyo), t(h.shijiRyo)])).toEqual([
      [4, "337", "335"],
      [7, "172", "173"],
      [8, "302", null],
    ]);
  });

  it("RULE-154 an instruction for a bin that is not in the mix is dropped (no extra row appears)", () => {
    const db = mixDb();
    insShiji(db, "2026-12-01", 1, 1, 11, "5");
    expect(yomikomi(db, KEY).haigoTanni.map((h) => h.binNo)).toEqual([4, 7, 8]);
  });

  it("RULE-154 an instruction row with SHIJI_RYO NULL is ignored: shijiRyo stays null", () => {
    const db = mixDb();
    insShiji(db, "2026-12-01", 1, 1, 4, null);
    expect(yomikomi(db, KEY).haigoTanni[0]?.shijiRyo).toBeNull();
  });

  it("RULE-154 instructions of another plan (another branch / day) are not applied", () => {
    const db = mixDb();
    insShiji(db, "2026-12-01", 1, 2, 4, "1");
    insShiji(db, "2026-12-02", 1, 1, 4, "2");
    expect(yomikomi(db, KEY).haigoTanni.map((h) => t(h.shijiRyo))).toEqual([null, null, null]);
  });

  it("RULE-154 the instructed value is not the plan value even if equal text differs ('173.0' -> value 173)", () => {
    const db = mixDb();
    insShiji(db, "2026-12-01", 1, 1, 7, "173.0");
    const h = yomikomi(db, KEY).haigoTanni[1];
    expect(h?.shijiRyo?.equals(new Dec(173))).toBe(true);
    expect(h?.tanniRyo?.equals(new Dec(172))).toBe(true);
  });

  it("RULE-135 a slip without a mix number (NULL) reads the mix rows whose HAIGO_NO is '' (the C# turns NULL into '' and queries with it)", () => {
    const db = schemaDb();
    insJisseki(db, KEY);
    insTanni(db, "", 3, "11");
    insTanni(db, "H1", 4, "22");
    expect(yomikomi(db, KEY).haigoTanni.map((h) => [h.binNo, t(h.tanniRyo)])).toEqual([[3, "11"]]);
  });

  it("RULE-135 a slip without a mix number and no '' rows has an empty mix", () => {
    const db = schemaDb();
    insJisseki(db, KEY);
    insTanni(db, "H1", 4, "22");
    expect(yomikomi(db, KEY).haigoTanni).toEqual([]);
  });
});

// ============================================================================================================
describe("yomikomi: dynamic load rows (RULE-143, RULE-029, estimated)", () => {
  function slipDb(): Db {
    const db = schemaDb();
    insJisseki(db, KEY);
    return db;
  }

  it("a slip without dynamic load has an empty list", () => {
    expect(yomikomi(slipDb(), KEY).dokaju).toEqual([]);
  });

  it("RULE-143 ordered by BATCH_NO then BIN_NO, both numerically (insert (2,1) (1,3) (1,2) (10,1) (2,10))", () => {
    const db = slipDb();
    insDokaju(db, KEY, 2, 1);
    insDokaju(db, KEY, 1, 3);
    insDokaju(db, KEY, 1, 2);
    insDokaju(db, KEY, 10, 1);
    insDokaju(db, KEY, 2, 10);
    expect(yomikomi(db, KEY).dokaju.map((d) => [d.batchNo, d.binNo])).toEqual([
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 10],
      [10, 1],
    ]);
  });

  it("RULE-143 only the rows of this slip: other slip numbers, branches, Nos and days are not read", () => {
    const db = slipDb();
    insDokaju(db, KEY, 1, 1, { neri: "9" });
    insDokaju(db, dk("2026-12-01", 1, 1, 2), 1, 2);
    insDokaju(db, dk("2026-12-01", 1, 2, 1), 1, 3);
    insDokaju(db, dk("2026-12-01", 2, 1, 1), 1, 4);
    insDokaju(db, dk("2026-12-02", 1, 1, 1), 1, 5);
    const rows = yomikomi(db, KEY).dokaju;
    expect(rows.map((d) => [d.batchNo, d.binNo, t(d.neriRyo)])).toEqual([[1, 1, "9"]]);
  });

  it("RULE-143 all seven fields are mapped (decimals as values, time as text)", () => {
    const db = slipDb();
    insDokaju(db, KEY, 3, 4, { neri: "2.00", settei: "698", keiryo: "693.5", hyo: "2.6", jikoku: "08:12" });
    const d = yomikomi(db, KEY).dokaju[0];
    expect([d?.batchNo, d?.binNo, t(d?.neriRyo ?? null), t(d?.setteiChi ?? null), t(d?.keiryoChi ?? null), t(d?.hyomensuiRitsu ?? null), d?.keiryoJikoku]).toEqual([
      3,
      4,
      "2",
      "698",
      "693.5",
      "2.6",
      "08:12",
    ]);
  });

  it("RULE-015 NULL decimals are null and a NULL time is '' (the row is kept)", () => {
    const db = slipDb();
    insDokaju(db, KEY, 1, 1);
    const d = yomikomi(db, KEY).dokaju[0];
    expect([d?.neriRyo, d?.setteiChi, d?.keiryoChi, d?.hyomensuiRitsu, d?.keiryoJikoku]).toEqual([null, null, null, null, ""]);
  });

  it("RULE-015 negative and zero values are read as they are", () => {
    const db = slipDb();
    insDokaju(db, KEY, 1, 1, { settei: "0", keiryo: "-3.5" });
    const d = yomikomi(db, KEY).dokaju[0];
    expect([t(d?.setteiChi ?? null), t(d?.keiryoChi ?? null)]).toEqual(["0", "-3.5"]);
  });
});

// ============================================================================================================
describe("yomikomi: criteria and difference digits from M_SETTEI (RULE-062, RULE-133, RULE-142, estimated)", () => {
  function slipDb(): Db {
    const db = schemaDb();
    insJisseki(db, KEY);
    return db;
  }

  it("RULE-062 no settings: all six classes are 0 and the digits are 0", () => {
    const y = yomikomi(slipDb(), KEY);
    expect(Array.from(y.hanteiKijun.keys())).toEqual([1, 2, 3, 4, 5, 6]);
    expect(Array.from(y.hanteiKijun.values()).map((v) => v.toFixed())).toEqual(["0", "0", "0", "0", "0", "0"]);
    expect(y.gosaInjiKeta).toBe(0);
  });

  it("RULE-062 RULE-142 HANTEI_KIJUN_1..6 = 1,2,1,3,3,3 (the sample values) are read per class", () => {
    const db = slipDb();
    ["1", "2", "1", "3", "3", "3"].forEach((v, i) => setSettei(db, `HANTEI_KIJUN_${i + 1}`, v));
    expect(Array.from(yomikomi(db, KEY).hanteiKijun.entries()).map(([k, v]) => [k, v.toFixed()])).toEqual([
      [1, "1"],
      [2, "2"],
      [3, "1"],
      [4, "3"],
      [5, "3"],
      [6, "3"],
    ]);
  });

  it("RULE-062 a decimal criterion ('1.5') is read as a value; a class without a setting stays 0", () => {
    const db = slipDb();
    setSettei(db, "HANTEI_KIJUN_4", "1.5");
    const m = yomikomi(db, KEY).hanteiKijun;
    expect(m.get(4)?.toFixed()).toBe("1.5");
    expect(m.get(5)?.toFixed()).toBe("0");
  });

  it("RULE-133 GOSA_INJI_KETA '2' is 2 and '1' is 1", () => {
    const db = slipDb();
    setSettei(db, "GOSA_INJI_KETA", "2");
    expect(yomikomi(db, KEY).gosaInjiKeta).toBe(2);
    setSettei(db, "GOSA_INJI_KETA", "1");
    expect(yomikomi(db, KEY).gosaInjiKeta).toBe(1);
  });
});
