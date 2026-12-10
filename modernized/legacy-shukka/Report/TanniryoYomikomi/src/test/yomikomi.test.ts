// Characterization tests for legacy Report/TanniryoCalc.cs  Yomikomi / YomikomiHeader / Sakusei  (lines 194-252)
//   RULE-090: a slip that is not in T_JISSEKI is an error (estimated from the rule title; the cited code is NonyushoData.cs)
//   RULE-135: the slip carries contract and mix design of its plan (T_JISSEKI.KEIYAKU_CD / HAIGO_NO) -> header text (estimated from the title)
//   RULE-010 / RULE-011: the header seizoRyo (production volume) and yosekiWarimashi (markup) are the inputs of the forward calculation
//   RULE-015: decimals are read tolerantly (null / blank = null)
//   RULE-なし(読込): everything else of the DB reading.
// Rule ids other than RULE-010 / 011 are ESTIMATED from the headings of BUSINESS_RULES.md (see README.md).
//
// Oracle: the C# read by hand (the .NET SDK was NOT run). Hand-made DBs: createTables only, rows inserted by the test.
import { describe, expect, it } from "vitest";
import type { Db } from "@domain/Common/DbAccess";
import { execute, scalar } from "@domain/Common/DbAccess";
import { keisan } from "@domain/Report/TanniryoCalc";
import { sakusei, yomikomi } from "../main/index";
import { deepFreeze, dk, insBin, insDokaju, insHaigo, insJisseki, insKeiyaku, insShiji, insTanni, insYotei, schemaDb, snap, t } from "./support";

const KEY = dk("2026-12-01", 12, 3, 2);

function errorOf(fn: () => unknown): Error {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(Error);
    return e as Error;
  }
  throw new Error("expected an error but none was thrown");
}

/** One complete slip: contract, mix, slip row. */
function fullDb(): Db {
  const db = schemaDb();
  insKeiyaku(db, "K001", "架空建設", "架空ビル新築");
  insHaigo(db, "H1", "普通 21-15-20 N", "1.015");
  insJisseki(db, KEY, { keiyaku: "K001", haigo: "H1", shaBan: "318", seizo: "3.75", hatsu: "08:20" });
  return db;
}

describe("yomikomi: header, every field (RULE-135, RULE-010, RULE-011)", () => {
  it("RULE-135 all 11 header fields of a complete slip", () => {
    const h = yomikomi(fullDb(), KEY).header;
    expect({
      shukkaBi: h.shukkaBi,
      shukkaNo: h.shukkaNo,
      sekoshaMei: h.sekoshaMei,
      genbaMei: h.genbaMei,
      haigoNo: h.haigoNo,
      yobikata: h.yobikata,
      shaBan: h.shaBan,
      seizoRyo: t(h.seizoRyo),
      ruikeiDaisu: h.ruikeiDaisu,
      hatsuJikoku: h.hatsuJikoku,
      yosekiWarimashi: t(h.yosekiWarimashi),
    }).toEqual({
      shukkaBi: "2026-12-01",
      shukkaNo: "012-03",
      sekoshaMei: "架空建設",
      genbaMei: "架空ビル新築",
      haigoNo: "H1",
      yobikata: "普通 21-15-20 N",
      shaBan: "318",
      seizoRyo: "3.75",
      ruikeiDaisu: 2,
      hatsuJikoku: "08:20",
      yosekiWarimashi: "1.015",
    });
  });

  it("RULE-063 header.shukkaNo is the plan key text 'NNN-EE' of the KEY (not the slip key): No 1 edaban 1 -> '001-01'", () => {
    const db = schemaDb();
    const k = dk("2026-12-01", 1, 1, 7);
    insJisseki(db, k, { keiyaku: "K001", haigo: "H1" });
    const h = yomikomi(db, k).header;
    expect(h.shukkaNo).toBe("001-01");
    expect(h.ruikeiDaisu).toBe(7);
  });

  it("RULE-063 an overflowing Shipping No keeps its width: No 1000 edaban 100 -> '1000-100'", () => {
    const db = schemaDb();
    const k = dk("2026-12-01", 1000, 100, 1);
    insJisseki(db, k);
    expect(yomikomi(db, k).header.shukkaNo).toBe("1000-100");
  });

  it("RULE-015 NULL texts are '' and NULL decimals are null (a slip row with nothing but the key)", () => {
    const db = schemaDb();
    insJisseki(db, KEY);
    const h = yomikomi(db, KEY).header;
    expect([h.shukkaBi, h.shukkaNo, h.sekoshaMei, h.genbaMei, h.haigoNo, h.yobikata, h.shaBan, h.hatsuJikoku]).toEqual([
      "2026-12-01",
      "012-03",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
    expect([h.seizoRyo, h.yosekiWarimashi]).toEqual([null, null]);
    expect(h.ruikeiDaisu).toBe(2);
  });

  it("RULE-015 an empty / blank decimal text is null (not 0); '3.50' keeps the value 3.5", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "S", "G");
    insHaigo(db, "H1", "Y", "  ");
    insJisseki(db, KEY, { keiyaku: "K001", haigo: "H1", seizo: "" });
    const h = yomikomi(db, KEY).header;
    expect(h.seizoRyo).toBeNull();
    expect(h.yosekiWarimashi).toBeNull();
    const db2 = schemaDb();
    insJisseki(db2, KEY, { seizo: "3.50" });
    expect(t(yomikomi(db2, KEY).header.seizoRyo)).toBe("3.5");
  });

  it("RULE-010 zero and negative volumes are read as they are (no clamping at the reading stage)", () => {
    const db = schemaDb();
    insJisseki(db, KEY, { seizo: "0" });
    insJisseki(db, dk("2026-12-01", 12, 3, 3), { seizo: "-1.5" });
    expect(t(yomikomi(db, KEY).header.seizoRyo)).toBe("0");
    expect(t(yomikomi(db, dk("2026-12-01", 12, 3, 3)).header.seizoRyo)).toBe("-1.5");
  });
});

describe("yomikomi: a missing slip is an error (RULE-090)", () => {
  const MESSAGE = "出荷日 2026-12-01 の出荷No 012-03 の伝票No 2 の出荷実績がありません。";

  it("an empty DB: Error with the exact message '出荷日 {日} の出荷No {NNN-EE} の伝票No {n} の出荷実績がありません。'", () => {
    const e = errorOf(() => yomikomi(schemaDb(), KEY));
    expect(e.message).toBe(MESSAGE);
  });

  it("the slip number in the message is the plain number (no zero padding): slip 12 -> '伝票No 12', No 1 edaban 2 -> '001-02'", () => {
    const e = errorOf(() => yomikomi(schemaDb(), dk("2025-01-31", 1, 2, 12)));
    expect(e.message).toBe("出荷日 2025-01-31 の出荷No 001-02 の伝票No 12 の出荷実績がありません。");
  });

  it("other slips exist, but not this one: another slip number of the same plan", () => {
    const db = fullDb();
    expect(errorOf(() => yomikomi(db, dk("2026-12-01", 12, 3, 1))).message).toBe(
      "出荷日 2026-12-01 の出荷No 012-03 の伝票No 1 の出荷実績がありません。",
    );
  });

  it("other slips exist, but not this one: another day, another No, another branch", () => {
    const db = fullDb();
    expect(errorOf(() => yomikomi(db, dk("2026-12-02", 12, 3, 2))).message).toContain("出荷日 2026-12-02 の");
    expect(errorOf(() => yomikomi(db, dk("2026-12-01", 13, 3, 2))).message).toContain("出荷No 013-03 の");
    expect(errorOf(() => yomikomi(db, dk("2026-12-01", 12, 4, 2))).message).toContain("出荷No 012-04 の");
  });

  it("a plan (T_YOTEI) without a slip is still an error", () => {
    const db = schemaDb();
    insYotei(db, "2026-12-01", 12, 3);
    expect(errorOf(() => yomikomi(db, KEY)).message).toBe(MESSAGE);
  });

  it("sakusei of a missing slip throws the same error", () => {
    expect(errorOf(() => sakusei(schemaDb(), KEY)).message).toBe(MESSAGE);
  });
});

describe("yomikomi: LEFT JOIN of contract and mix (RULE-135)", () => {
  it("the contract is not in M_KEIYAKU: still read, sekoshaMei and genbaMei are ''; the mix part is intact", () => {
    const db = schemaDb();
    insHaigo(db, "H1", "普通", "1.015");
    insJisseki(db, KEY, { keiyaku: "K-NONE", haigo: "H1", shaBan: "318" });
    const h = yomikomi(db, KEY).header;
    expect([h.sekoshaMei, h.genbaMei, h.haigoNo, h.yobikata, t(h.yosekiWarimashi), h.shaBan]).toEqual(["", "", "H1", "普通", "1.015", "318"]);
  });

  it("the slip has no contract code (NULL): same", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "S", "G");
    insHaigo(db, "H1", "普通", "1.015");
    insJisseki(db, KEY, { haigo: "H1" });
    const h = yomikomi(db, KEY).header;
    expect([h.sekoshaMei, h.genbaMei]).toEqual(["", ""]);
  });

  it("the mix is not in M_HAIGO: still read, yobikata '' and yosekiWarimashi null, haigoNo is the slip's; the contract part is intact", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "架空建設", "架空ビル");
    insJisseki(db, KEY, { keiyaku: "K001", haigo: "H-NONE" });
    const h = yomikomi(db, KEY).header;
    expect([h.sekoshaMei, h.genbaMei, h.haigoNo, h.yobikata, h.yosekiWarimashi]).toEqual(["架空建設", "架空ビル", "H-NONE", "", null]);
  });

  it("neither contract nor mix exist: still read", () => {
    const db = schemaDb();
    insJisseki(db, KEY, { keiyaku: "K-NONE", haigo: "H-NONE", seizo: "2" });
    const y = yomikomi(db, KEY);
    expect([y.header.sekoshaMei, y.header.yobikata, t(y.header.seizoRyo)]).toEqual(["", "", "2"]);
  });

  it("a contract with NULL names gives '' (not 'null')", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", null, null);
    insJisseki(db, KEY, { keiyaku: "K001" });
    expect([yomikomi(db, KEY).header.sekoshaMei, yomikomi(db, KEY).header.genbaMei]).toEqual(["", ""]);
  });

  it("the header is read from THIS slip only: two slips of one plan with different vehicle numbers", () => {
    const db = fullDb();
    insJisseki(db, dk("2026-12-01", 12, 3, 3), { keiyaku: "K001", haigo: "H1", shaBan: "777" });
    expect(yomikomi(db, KEY).header.shaBan).toBe("318");
    expect(yomikomi(db, dk("2026-12-01", 12, 3, 3)).header.shaBan).toBe("777");
  });
});

describe("yomikomi: assembling the whole input (RULE-なし(読込))", () => {
  /** A small complete case: 3 bins, mix with 2 rows, one instruction, 2 dynamic-load rows, settings. */
  function parts(): Db {
    const db = fullDb();
    insBin(db, 8, 1, "普通ポルトランド", 0, 1, "C1");
    insBin(db, 7, 3, "上水道水", 1, 1, "W1");
    insTanni(db, "H1", 8, "302");
    insTanni(db, "H1", 7, "172.0");
    insShiji(db, "2026-12-01", 12, 3, 7, "173.0");
    insDokaju(db, KEY, 1, 8, { neri: "2.00", settei: "604", keiryo: "603", hyo: null, jikoku: "08:12" });
    insDokaju(db, KEY, 1, 7, { neri: "2.00", settei: "344", keiryo: "346", hyo: null, jikoku: "08:12" });
    execute(db, "INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('HANTEI_KIJUN_1', '1')");
    execute(db, "INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('HANTEI_KIJUN_3', '1.5')");
    execute(db, "INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('GOSA_INJI_KETA', '2')");
    return db;
  }

  it("the five parts together: bins by BIN_NO, mix rows with the instructed value only where one exists, dynamic load, criteria, decimals", () => {
    const y = yomikomi(parts(), KEY);
    expect(y.bins.map((b) => [b.binNo, b.zairyoKbn, b.zairyoMei, b.keiryoKeta, b.shiyo, b.binKigo])).toEqual([
      [7, 3, "上水道水", 1, true, "W1"],
      [8, 1, "普通ポルトランド", 0, true, "C1"],
    ]);
    expect(y.haigoTanni.map((h) => [h.binNo, t(h.tanniRyo), t(h.shijiRyo)])).toEqual([
      [7, "172", "173"],
      [8, "302", null],
    ]);
    expect(y.dokaju.map((d) => [d.batchNo, d.binNo, t(d.neriRyo), t(d.setteiChi), t(d.keiryoChi), t(d.hyomensuiRitsu), d.keiryoJikoku])).toEqual([
      [1, 7, "2", "344", "346", null, "08:12"],
      [1, 8, "2", "604", "603", null, "08:12"],
    ]);
    expect(Array.from(y.hanteiKijun.entries()).map(([k, v]) => [k, v.toFixed()])).toEqual([
      [1, "1"],
      [2, "0"],
      [3, "1.5"],
      [4, "0"],
      [5, "0"],
      [6, "0"],
    ]);
    expect(y.gosaInjiKeta).toBe(2);
  });

  it("the instructed value comes from the PLAN key: a second slip of the same plan sees the same instruction", () => {
    const db = parts();
    const second = dk("2026-12-01", 12, 3, 3);
    insJisseki(db, second, { keiyaku: "K001", haigo: "H1" });
    expect(yomikomi(db, second).haigoTanni.map((h) => [h.binNo, t(h.shijiRyo)])).toEqual([
      [7, "173"],
      [8, null],
    ]);
  });

  it("the input is not changed: a frozen key stays equal, the DB is unchanged, and two reads give equal results", () => {
    const db = parts();
    const key = deepFreeze({ ...KEY });
    const rowCounts = (): unknown[] =>
      ["T_JISSEKI", "T_DOKAJU", "M_BIN", "M_HAIGO_TANNI", "T_YOTEI_SHIJI", "M_SETTEI"].map((n) => scalar(db, `SELECT count(*) FROM ${n}`));
    const before = rowCounts();
    const first = yomikomi(db, key);
    const second = yomikomi(db, key);
    expect(key).toEqual(KEY);
    expect(rowCounts()).toEqual(before);
    expect(snap(second)).toBe(snap(first));
  });

  it("the result of yomikomi has exactly the six properties of TanniryoNyuryoku", () => {
    expect(Object.keys(yomikomi(parts(), KEY)).sort()).toEqual(["bins", "dokaju", "gosaInjiKeta", "haigoTanni", "hanteiKijun", "header"]);
  });
});

describe("sakusei = keisan(yomikomi(...))", () => {
  it("RULE-010 RULE-011 sakusei equals keisan applied to the yomikomi result (text snapshot)", () => {
    const db = fullDb();
    insBin(db, 8, 1, "普通ポルトランド", 0, 1, "C1");
    insTanni(db, "H1", 8, "302");
    insDokaju(db, KEY, 1, 8, { neri: "2.00", settei: "604", keiryo: "603", jikoku: "08:12" });
    const direct = sakusei(db, KEY);
    const viaKeisan = keisan(yomikomi(db, KEY));
    expect(snap(direct)).toBe(snap(viaKeisan));
    expect(direct.header.shukkaNo).toBe("012-03");
    expect(direct.retsu.length).toBe(15);
  });

  it("RULE-010 sakusei of a slip without bins / mix / dynamic load still calculates (blank report, header kept)", () => {
    const db = schemaDb();
    insJisseki(db, KEY, { seizo: "1" });
    const k = sakusei(db, KEY);
    expect(k.header.shaBan).toBe("");
    expect(k.batchJikoku).toEqual([]);
  });
});
