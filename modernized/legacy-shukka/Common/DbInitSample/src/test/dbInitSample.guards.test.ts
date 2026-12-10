// D2 (deliberate deviation): a slip whose parent T_YOTEI row is missing is an error, not a silent 0-row insert.
// Legacy RULE-141 inserts nothing in that case; the real data never hits it, so it is pinned here directly.
import { describe, expect, it } from "vitest";
import { query } from "@domain/Common/DbAccess";
import { denpyoKeyFromText, insertJisseki, insertYotei } from "../main/insertSchedule";
import { schemaDb } from "./support";

describe("DbInitSample guards (D2, RULE-141)", () => {
  it("insertJisseki throws when no parent schedule exists, and inserts nothing", () => {
    const db = schemaDb();
    expect(() => insertJisseki(db)).toThrow(/親の出荷予定がない/);
    expect(query(db, "SELECT * FROM T_JISSEKI")).toHaveLength(0);
  });

  it("insertJisseki throws when only one schedule row is missing", () => {
    const db = schemaDb();
    insertYotei(db);
    db.prepare("DELETE FROM T_YOTEI WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 3 AND EDABAN = 1").run();
    expect(() => insertJisseki(db)).toThrow(/2026-12-07 003-01-01/);
  });

  it("denpyoKeyFromText rejects a malformed slip key", () => {
    expect(() => denpyoKeyFromText("2026-12-01", "bad")).toThrow(/伝票のキーの形が違います/);
    expect(denpyoKeyFromText("2026-12-01", "001-02-03")).toEqual({
      shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 2, ruikeiDaisu: 3,
    });
  });
});
