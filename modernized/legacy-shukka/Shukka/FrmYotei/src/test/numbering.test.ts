// FrmYotei key assignment and duplicate lookup: getJufukuKey, getFuriKey, and numbering through saveYotei.
//   RULE-013 (shipment No / branch auto assignment), RULE-046 (duplicate lookup SQL)
// Oracle: GetJufukuKey Y:425-442 (ORDER BY SHUKKA_NO, EDABAN LIMIT 1), GetFuriKey Y:448-479 (MIN(SHUKKA_NO) of same day+contract;
// else IFNULL(MAX(SHUKKA_NO),0)+1 of the day with branch 1; else IFNULL(MAX(EDABAN),0)+1 of that No), limits SK:17,20 (999 / 99).
// Sample plans: DbInitSample.cs:194-208 (12/01: 1-1 K001/A04163, 1-2 K001/A02418, 2-1 K005/A01808; 12/02: K006,K002,K003; 12/03: K001, K003 x2;
// 12/04: K001,K004,K006; 12/07: K002,K004,K005). BUSINESS_RULES RULE-013 example = the 12/01 rows.
import { describe, expect, it } from "vitest";
import { deleteYotei, getFuriKey, getJufukuKey, saveYotei, type YoteiInput } from "../main/index";
import { NEW_DAY, bangouOf, count, insYotei, key, sampleDb, schemaDb, snapshot, valid } from "./support";

/** Save a NEW plan and return its key (fails the test if the save is refused). */
function add(db: ReturnType<typeof sampleDb>, over: Partial<YoteiInput>) {
  const r = saveYotei(db, valid(over), null);
  if (!r.ok) throw new Error(`save refused: ${r.error.message}`);
  return r.key;
}

describe("getJufukuKey (Y:425-442)", () => {
  it.each([
    ["2026-12-01", "K001", "A04163", 1, 1],
    ["2026-12-01", "K001", "A02418", 1, 2],
    ["2026-12-01", "K005", "A01808", 2, 1],
    ["2026-12-03", "K003", "B02418", 2, 1],
    ["2026-12-03", "K003", "A01808", 2, 2],
    ["2026-12-07", "K004", "A02418", 2, 1],
  ])("RULE-046 %s %s %s -> key %i-%i (date echoed from the argument)", (bi, k, h, no, eda) => {
    expect(getJufukuKey(sampleDb(), bi, k, h)).toEqual(key(bi, no, eda));
  });

  it.each([
    ["other mix", "2026-12-01", "K001", "A01808"],
    ["other contract", "2026-12-01", "K002", "A04163"],
    ["other day", "2026-12-02", "K001", "A04163"],
    ["lower-case contract (BINARY compare, no COLLATE)", "2026-12-01", "k001", "A04163"],
    ["lower-case mix", "2026-12-01", "K001", "a04163"],
    ["empty strings", "", "", ""],
  ])("RULE-046 %s -> null", (_l, bi, k, h) => {
    expect(getJufukuKey(sampleDb(), bi, k, h)).toBeNull();
  });

  it("RULE-046 several matches (only possible with migrated data): the smallest (No, branch) is returned", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 2, 1), "K001", "A04163");
    insYotei(db, key(NEW_DAY, 1, 3), "K001", "A04163");
    insYotei(db, key(NEW_DAY, 1, 2), "K001", "A04163");
    expect(getJufukuKey(db, NEW_DAY, "K001", "A04163")).toEqual(key(NEW_DAY, 1, 2));
  });

  it("RULE-046 NULL contract/mix columns never match", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 1, 1), null, null);
    expect(getJufukuKey(db, NEW_DAY, "K001", "A04163")).toBeNull();
  });
});

describe("getFuriKey on the sample DB (Y:454-479; it only computes, never inserts)", () => {
  it.each([
    ["RULE-013 card example: same day+contract K001 -> No 1 (MIN), branch max 2 + 1", "2026-12-01", "K001", 1, 3],
    ["RULE-013 card example: new contract K002 -> No max 2 + 1 = 3, branch 1", "2026-12-01", "K002", 3, 1],
    ["RULE-013 K005 already has No 2 -> branch 2", "2026-12-01", "K005", 2, 2],
    ["RULE-013 12/03 K003 has No 2 with branches 1,2 -> branch 3", "2026-12-03", "K003", 2, 3],
    ["RULE-013 12/03 K001 has No 1 branch 1 -> branch 2", "2026-12-03", "K001", 1, 2],
    ["RULE-013 12/02 K001 is new that day (max No 3) -> 4-1", "2026-12-02", "K001", 4, 1],
    ["RULE-013 12/04 K004 has No 2 -> 2-2", "2026-12-04", "K004", 2, 2],
    ["RULE-013 12/07 K006 is new that day (max No 3) -> 4-1", "2026-12-07", "K006", 4, 1],
    ["RULE-013 a day with no plan starts at 1-1", "2026-12-05", "K001", 1, 1],
    ["RULE-013 contract existence in M_KEIYAKU is not checked here", "2026-12-01", "ZZZ", 3, 1],
  ])("%s", (_l, bi, k, no, eda) => {
    expect(getFuriKey(sampleDb(), bi, k)).toEqual(key(bi, no, eda));
  });

  it("RULE-013 empty T_YOTEI -> 1-1", () => {
    expect(getFuriKey(schemaDb(), "2026-12-01", "K001")).toEqual(key("2026-12-01", 1, 1));
  });

  it("RULE-013 the call does not change the DB", () => {
    const db = sampleDb();
    const before = snapshot(db);
    getFuriKey(db, "2026-12-01", "K001");
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-013 same contract on two Nos (migrated data, U-5): the MIN No is used and the branch is the max of THAT No + 1", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 3, 1), "K001", "A02418");
    insYotei(db, key(NEW_DAY, 3, 5), "K001", "A01808");
    insYotei(db, key(NEW_DAY, 1, 1), "K001", "A04163");
    expect(getFuriKey(db, NEW_DAY, "K001")).toEqual(key(NEW_DAY, 1, 2));
  });

  it("RULE-013 numbers do not fill gaps: max No 5 (No 2..4 missing) -> 6-1; branch max 4 (2,3 missing) -> 5", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 1, 1), "K001", "A04163");
    insYotei(db, key(NEW_DAY, 1, 4), "K001", "A02418");
    insYotei(db, key(NEW_DAY, 5, 1), "K002", "A04163");
    expect(getFuriKey(db, NEW_DAY, "K001")).toEqual(key(NEW_DAY, 1, 5));
    expect(getFuriKey(db, NEW_DAY, "K003")).toEqual(key(NEW_DAY, 6, 1));
  });
});

describe("getFuriKey limits (Y:463-477, SK:17,20)", () => {
  it("RULE-013 No 998 in use -> new contract gets 999-1 (999 itself is allowed)", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 998, 1), "K002", "A04163");
    expect(getFuriKey(db, NEW_DAY, "K001")).toEqual(key(NEW_DAY, 999, 1));
  });

  it("RULE-013 No 999 in use -> a NEW contract is refused with the original message", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 999, 1), "K002", "A04163");
    expect(() => getFuriKey(db, NEW_DAY, "K001")).toThrow(
      new Error("出荷日 2026-12-08 の出荷No は 999 まで使っているため、新しい契約の予定を追加できません。"),
    );
  });

  it("RULE-013 No 999 in use by the SAME contract still gets the next branch (the limit is only tested for new Nos)", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 999, 1), "K001", "A04163");
    expect(getFuriKey(db, NEW_DAY, "K001")).toEqual(key(NEW_DAY, 999, 2));
  });

  it("RULE-013 branch 98 in use -> 99 is allowed", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 7, 98), "K001", "A04163");
    expect(getFuriKey(db, NEW_DAY, "K001")).toEqual(key(NEW_DAY, 7, 99));
  });

  it("RULE-013 branch 99 in use -> refused; the No is written with 3 digits in the message", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 7, 99), "K001", "A04163");
    expect(() => getFuriKey(db, NEW_DAY, "K001")).toThrow(
      new Error("出荷日 2026-12-08 の出荷No 007 の枝番は 99 まで使っているため、この契約の予定を追加できません。"),
    );
  });
});

describe("numbering through saveYotei (RULE-013; assignment happens inside the add transaction)", () => {
  it("RULE-013 card example end to end on 12/08 (empty day): 1-1, 1-2, 2-1, then K001 again -> 1-3, new K002 -> 3-1", () => {
    const db = sampleDb();
    expect(add(db, { keiyakuCd: "K001", haigoNo: "A04163" })).toEqual(key(NEW_DAY, 1, 1));
    expect(add(db, { keiyakuCd: "K001", haigoNo: "A02418" })).toEqual(key(NEW_DAY, 1, 2));
    expect(add(db, { keiyakuCd: "K005", haigoNo: "A01808" })).toEqual(key(NEW_DAY, 2, 1));
    expect(add(db, { keiyakuCd: "K001", haigoNo: "A05301" })).toEqual(key(NEW_DAY, 1, 3));
    expect(add(db, { keiyakuCd: "K002", haigoNo: "A05301" })).toEqual(key(NEW_DAY, 3, 1));
    expect(bangouOf(db, NEW_DAY)).toEqual(["001-01", "001-02", "001-03", "002-01", "003-01"]);
  });

  it("RULE-013 adding to an existing sample day continues its numbers (12/01: K002 -> 003-01; K001 + new mix -> 001-03)", () => {
    const db = sampleDb();
    expect(add(db, { shukkaBi: "2026-12-01", keiyakuCd: "K002", haigoNo: "A05301" })).toEqual(key("2026-12-01", 3, 1));
    expect(add(db, { shukkaBi: "2026-12-01", keiyakuCd: "K001", haigoNo: "A05301" })).toEqual(key("2026-12-01", 1, 3));
    expect(count(db, "T_YOTEI")).toBe(17);
  });

  it("RULE-013 numbers restart per day: the first plan of 12/09 is 1-1 even though 12/08 has 3 Nos", () => {
    const db = sampleDb();
    add(db, { keiyakuCd: "K001" });
    add(db, { keiyakuCd: "K002" });
    add(db, { keiyakuCd: "K003" });
    expect(add(db, { shukkaBi: "2026-12-09", keiyakuCd: "K003" })).toEqual(key("2026-12-09", 1, 1));
  });

  it("RULE-013 the date is trimmed before numbering (' 2026-12-08 ' joins the same day)", () => {
    const db = sampleDb();
    add(db, { keiyakuCd: "K001" });
    expect(add(db, { shukkaBi: " 2026-12-08 ", keiyakuCd: "K002" })).toEqual(key(NEW_DAY, 2, 1));
  });

  it("RULE-013 contract typed as 'k002' is numbered as the master 'K002' (same No as an existing K002 plan)", () => {
    const db = sampleDb();
    add(db, { keiyakuCd: "K002", haigoNo: "A05301" });
    expect(add(db, { keiyakuCd: "k002", haigoNo: "a04163" })).toEqual(key(NEW_DAY, 1, 2));
  });

  it("RULE-013 U-3 fact: deleting the LAST No frees it, the next new contract gets the same number again", () => {
    const db = sampleDb();
    add(db, { keiyakuCd: "K001" });
    add(db, { keiyakuCd: "K005" });
    const last = add(db, { keiyakuCd: "K002" });
    expect(last).toEqual(key(NEW_DAY, 3, 1));
    deleteYotei(db, last);
    expect(add(db, { keiyakuCd: "K003" })).toEqual(key(NEW_DAY, 3, 1));
  });

  it("RULE-013 U-3 fact: deleting a MIDDLE No leaves a gap that is not filled (max + 1)", () => {
    const db = sampleDb();
    add(db, { keiyakuCd: "K001" });
    const mid = add(db, { keiyakuCd: "K005" });
    add(db, { keiyakuCd: "K002" });
    deleteYotei(db, mid);
    expect(add(db, { keiyakuCd: "K003" })).toEqual(key(NEW_DAY, 4, 1));
    expect(bangouOf(db, NEW_DAY)).toEqual(["001-01", "003-01", "004-01"]);
  });

  it("RULE-013 U-3 fact: deleting the LAST branch frees it; deleting a middle branch does not", () => {
    const db = sampleDb();
    add(db, { haigoNo: "A04163" });
    const b2 = add(db, { haigoNo: "A02418" });
    const b3 = add(db, { haigoNo: "A05301" });
    deleteYotei(db, b3);
    expect(add(db, { haigoNo: "A01808" })).toEqual(key(NEW_DAY, 1, 3));
    deleteYotei(db, b2);
    expect(add(db, { haigoNo: "B02418" })).toEqual(key(NEW_DAY, 1, 4));
  });

  it("RULE-013 deleting the first (smallest) No while another contract stays: next new contract is max + 1, not 1", () => {
    const db = sampleDb();
    const first = add(db, { keiyakuCd: "K001" });
    add(db, { keiyakuCd: "K005" });
    deleteYotei(db, first);
    expect(add(db, { keiyakuCd: "K002" })).toEqual(key(NEW_DAY, 3, 1));
  });

  it("RULE-013 No 999 in use: a new contract is refused by saveYotei with the original message and nothing is written", () => {
    const db = sampleDb();
    insYotei(db, key(NEW_DAY, 999, 1), "ZZZ", "A04163");
    const before = snapshot(db);
    expect(() => saveYotei(db, valid({ keiyakuCd: "K001" }), null)).toThrow(
      new Error("出荷日 2026-12-08 の出荷No は 999 まで使っているため、新しい契約の予定を追加できません。"),
    );
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-013 branch 99 in use: the same contract with another mix is refused by saveYotei; nothing is written", () => {
    const db = sampleDb();
    insYotei(db, key(NEW_DAY, 7, 99), "K001", "A02418");
    const before = snapshot(db);
    expect(() => saveYotei(db, valid({ keiyakuCd: "K001", haigoNo: "A04163" }), null)).toThrow(
      new Error("出荷日 2026-12-08 の出荷No 007 の枝番は 99 まで使っているため、この契約の予定を追加できません。"),
    );
    expect(snapshot(db)).toBe(before);
  });
});
