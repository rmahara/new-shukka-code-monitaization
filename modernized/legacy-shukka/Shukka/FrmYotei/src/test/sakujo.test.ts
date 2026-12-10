// FrmYotei delete flow: isSonzai, getSakujoFukaRiyu, checkSakujoYotei, deleteYotei, and the guard against the sample data.
//   RULE-041 (plan with shipment results cannot be deleted; T_YOTEI_SHIJI is deleted with the plan in ONE transaction; guard re-checked inside it)
// Oracle: btnSakujo_Click Y:136-164, IsSonzai Y:419-422, GetSakujoFukaRiyu Y:547-561, DeleteYotei Y:567-579.
//
// Sample slips per plan were COUNTED BY HAND from Common/DbInitSample.cs:246-283 (36 rows; key text = "No-枝番-累計台数"):
//   12/01: 001-01 x2 (-01,-02) | 001-02 x3 (-01..-03) | 002-01 x2
//   12/02: 001-01 x3 | 002-01 x2 | 003-01 x2
//   12/03: 001-01 x3 | 002-01 x2 | 002-02 x2
//   12/04: 001-01 x3 | 002-01 x3 | 003-01 x2
//   12/07: 001-01 x2 | 002-01 x3 | 003-01 x2                                                   (sum 36)
// => EVERY one of the 15 sample plans has at least one slip, so no sample plan is deletable as shipped.
// T_YOTEI_SHIJI sample rows: only plan 12/01 001-01 (bin 7 "173.0", bin 4 "335"), DbInitSample.cs:226-231.
// T_DOKAJU sample rows exist for 12/01-12/03 slips (DbInitSample.cs:306-420...), e.g. 12/01 001-01-01 has 2 batches.
import { describe, expect, it } from "vitest";
import { execute, query } from "@domain/Common/DbAccess";
import { checkSakujoYotei, deleteYotei, getSakujoFukaRiyu, isSonzai } from "../main/index";
import {
  NEW_DAY, count, countFor, insDokaju, insJisseki, insShiji, insYotei, jissekiMessage, key, sampleDb, schemaDb, snapshot,
} from "./support";

const SELECT_FIRST = { field: "ichiran", message: "削除する出荷予定を一覧から選んでください。" };

// [date, No, branch, slips]
const SAMPLE_SLIPS: readonly (readonly [string, number, number, number])[] = [
  ["2026-12-01", 1, 1, 2], ["2026-12-01", 1, 2, 3], ["2026-12-01", 2, 1, 2],
  ["2026-12-02", 1, 1, 3], ["2026-12-02", 2, 1, 2], ["2026-12-02", 3, 1, 2],
  ["2026-12-03", 1, 1, 3], ["2026-12-03", 2, 1, 2], ["2026-12-03", 2, 2, 2],
  ["2026-12-04", 1, 1, 3], ["2026-12-04", 2, 1, 3], ["2026-12-04", 3, 1, 2],
  ["2026-12-07", 1, 1, 2], ["2026-12-07", 2, 1, 3], ["2026-12-07", 3, 1, 2],
];

/** A deletable plan: added by hand on NEW_DAY (no slip). */
function plain(db: ReturnType<typeof sampleDb>, no = 1, eda = 1) {
  const k = key(NEW_DAY, no, eda);
  insYotei(db, k, "K001", "A04163", "7.25", "08:20", "");
  return k;
}

describe("sample preconditions (hand count above)", () => {
  it("RULE-041 the hand table sums to 36 and equals the DB, plan by plan", () => {
    expect(SAMPLE_SLIPS.reduce((a, r) => a + r[3], 0)).toBe(36);
    const rows = query(
      sampleDb(),
      "SELECT SHUKKA_BI AS B, SHUKKA_NO AS N, EDABAN AS E, COUNT(*) AS C FROM T_JISSEKI GROUP BY SHUKKA_BI, SHUKKA_NO, EDABAN ORDER BY 1,2,3",
    ).map((r) => [r.B, r.N, r.E, r.C]);
    expect(rows).toEqual(SAMPLE_SLIPS.map((r) => [...r]));
  });

  it("RULE-041 T_YOTEI_SHIJI of the sample belongs to 12/01 001-01 only (2 rows)", () => {
    const db = sampleDb();
    expect(count(db, "T_YOTEI_SHIJI")).toBe(2);
    expect(countFor(db, "T_YOTEI_SHIJI", key("2026-12-01", 1, 1))).toBe(2);
  });
});

describe("isSonzai (Y:419-422)", () => {
  it("RULE-041 true for each sample plan, false for an unknown key", () => {
    const db = sampleDb();
    for (const [bi, no, eda] of SAMPLE_SLIPS) expect(isSonzai(db, key(bi, no, eda))).toBe(true);
    expect(isSonzai(db, key("2026-12-01", 1, 3))).toBe(false);
    expect(isSonzai(db, key("2026-12-08", 1, 1))).toBe(false);
    expect(isSonzai(schemaDb(), key("2026-12-01", 1, 1))).toBe(false);
  });
});

describe("getSakujoFukaRiyu (Y:547-561)", () => {
  it.each(SAMPLE_SLIPS)("RULE-041 sample plan %s %i-%i has %i slips -> refusal text with the count", (bi, no, eda, n) => {
    expect(getSakujoFukaRiyu(sampleDb(), key(bi, no, eda))).toBe(jissekiMessage(n));
  });

  it("RULE-041 no slip -> null", () => {
    const db = sampleDb();
    expect(getSakujoFukaRiyu(db, plain(db))).toBeNull();
  });

  it("RULE-041 one slip is enough: '（1 件）'", () => {
    const db = sampleDb();
    const k = plain(db);
    insJisseki(db, k, 1);
    expect(getSakujoFukaRiyu(db, k)).toBe("この予定には出荷実績（1 件）があるため、削除できません。");
  });

  it("RULE-041 slips are matched by the FULL key: slips of 001-02 do not block 001-01 and vice versa", () => {
    const db = sampleDb();
    const a = plain(db, 1, 1);
    const b = plain(db, 1, 2);
    insJisseki(db, b, 1);
    insJisseki(db, b, 2);
    expect(getSakujoFukaRiyu(db, a)).toBeNull();
    expect(getSakujoFukaRiyu(db, b)).toBe(jissekiMessage(2));
  });

  it("RULE-041 U-7 fact: only T_JISSEKI is read; weighing records (T_DOKAJU) alone do not block", () => {
    const db = sampleDb();
    const k = plain(db);
    insDokaju(db, k, 1, 1, 1);
    expect(getSakujoFukaRiyu(db, k)).toBeNull();
  });

  it("RULE-041 the count is read from the table, not from the plan row (a key that has no plan but has slips still reports them)", () => {
    const db = sampleDb();
    const orphan = key(NEW_DAY, 9, 1);
    insJisseki(db, orphan, 1);
    expect(getSakujoFukaRiyu(db, orphan)).toBe(jissekiMessage(1));
  });
});

describe("checkSakujoYotei (Y:140-155)", () => {
  it("RULE-041 nothing selected (key null) -> 'select from the list', focus the list", () => {
    expect(checkSakujoYotei(sampleDb(), null)).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-041 key not in T_YOTEI (deleted elsewhere) -> the same 'select from the list'", () => {
    expect(checkSakujoYotei(sampleDb(), key("2026-12-08", 1, 1))).toEqual({ ok: false, error: SELECT_FIRST });
    expect(checkSakujoYotei(schemaDb(), key("2026-12-01", 1, 1))).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-041 the 'not registered' test comes before the guard (orphan slips of a missing plan do not produce the guard text)", () => {
    const db = sampleDb();
    const orphan = key(NEW_DAY, 9, 1);
    insJisseki(db, orphan, 1);
    expect(checkSakujoYotei(db, orphan)).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it.each(SAMPLE_SLIPS)("RULE-041 sample plan %s %i-%i -> refused with %i slips, no focus move (field 'none', Y:149)", (bi, no, eda, n) => {
    expect(checkSakujoYotei(sampleDb(), key(bi, no, eda))).toEqual({ ok: false, error: { field: "none", message: jissekiMessage(n) } });
  });

  it("RULE-041 a plan without slips -> ok with the key and the confirm text (default button No, Y:152)", () => {
    const db = sampleDb();
    const k = plain(db, 12, 5);
    expect(checkSakujoYotei(db, k)).toEqual({
      ok: true, key: k, confirmMessage: "出荷日 2026-12-08 の出荷No 012-05 を削除します。よろしいですか？",
    });
  });

  it("RULE-041 the confirm text does not mention T_YOTEI_SHIJI even when the plan has instruction values (Y:152)", () => {
    const db = sampleDb();
    const k = plain(db);
    insShiji(db, k, 7, "173.0");
    const r = checkSakujoYotei(db, k);
    expect(r).toEqual({ ok: true, key: k, confirmMessage: "出荷日 2026-12-08 の出荷No 001-01 を削除します。よろしいですか？" });
  });

  it("RULE-041 after the slips are removed the same plan becomes deletable", () => {
    const db = sampleDb();
    execute(db, "DELETE FROM T_JISSEKI WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 3 AND EDABAN = 1");
    expect(checkSakujoYotei(db, key("2026-12-07", 3, 1))).toMatchObject({ ok: true });
  });

  it("RULE-041 the check never writes", () => {
    const db = sampleDb();
    const before = snapshot(db);
    checkSakujoYotei(db, key("2026-12-01", 1, 1));
    checkSakujoYotei(db, null);
    expect(snapshot(db)).toBe(before);
  });
});

describe("deleteYotei (Y:567-579)", () => {
  it("RULE-041 deletes the plan row and ALL its T_YOTEI_SHIJI rows; other plans and their instruction values stay", () => {
    const db = sampleDb();
    const k = plain(db);
    const other = plain(db, 1, 2);
    insShiji(db, k, 7, "173.0");
    insShiji(db, k, 4, "335");
    insShiji(db, other, 7, "170.0");
    deleteYotei(db, k);
    expect(countFor(db, "T_YOTEI", k)).toBe(0);
    expect(countFor(db, "T_YOTEI_SHIJI", k)).toBe(0);
    expect(countFor(db, "T_YOTEI", other)).toBe(1);
    expect(countFor(db, "T_YOTEI_SHIJI", other)).toBe(1);
    expect(count(db, "T_YOTEI")).toBe(16);
    expect(count(db, "T_YOTEI_SHIJI")).toBe(3);
  });

  it("RULE-041 sample plan 12/01 001-01 after its 2 slips are removed: plan and its 2 sample instruction values disappear", () => {
    const db = sampleDb();
    const k = key("2026-12-01", 1, 1);
    execute(db, "DELETE FROM T_JISSEKI WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1");
    deleteYotei(db, k);
    expect(count(db, "T_YOTEI")).toBe(14);
    expect(count(db, "T_YOTEI_SHIJI")).toBe(0);
    expect(count(db, "T_JISSEKI")).toBe(34);
  });

  it("RULE-041 U-7 fact: T_DOKAJU is neither read nor deleted — its rows stay as orphans", () => {
    const db = sampleDb();
    const k = plain(db);
    insDokaju(db, k, 1, 1, 1);
    insDokaju(db, k, 1, 1, 2);
    const total = count(db, "T_DOKAJU");
    expect(() => deleteYotei(db, k)).not.toThrow();
    expect(countFor(db, "T_YOTEI", k)).toBe(0);
    expect(count(db, "T_DOKAJU")).toBe(total);
    expect(countFor(db, "T_DOKAJU", k)).toBe(2);
  });

  it("RULE-041 a plan with no instruction values deletes fine (T_YOTEI_SHIJI delete affects 0 rows)", () => {
    const db = sampleDb();
    const k = plain(db);
    deleteYotei(db, k);
    expect(count(db, "T_YOTEI")).toBe(15);
  });

  it("RULE-041 a key that is not there: no error, nothing changes (the DELETE statements just match 0 rows)", () => {
    const db = sampleDb();
    const before = snapshot(db);
    expect(() => deleteYotei(db, key("2026-12-08", 1, 1))).not.toThrow();
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-041 the guard is re-checked INSIDE the delete: a slip added after the screen check -> exception with the guard text, nothing deleted", () => {
    const db = sampleDb();
    const k = plain(db);
    insShiji(db, k, 7, "173.0");
    expect(checkSakujoYotei(db, k)).toMatchObject({ ok: true });
    insJisseki(db, k, 1); // "another PC" adds a slip between the check and the delete
    const before = snapshot(db);
    expect(() => deleteYotei(db, k)).toThrow(new Error(jissekiMessage(1)));
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-041 sample plan with slips: deleteYotei itself refuses (the service is not only a UI guard); T_YOTEI_SHIJI of 12/01 001-01 stays", () => {
    const db = sampleDb();
    expect(() => deleteYotei(db, key("2026-12-01", 1, 1))).toThrow(new Error(jissekiMessage(2)));
    expect(count(db, "T_YOTEI")).toBe(15);
    expect(count(db, "T_YOTEI_SHIJI")).toBe(2);
  });

  it("RULE-116 one transaction: if the T_YOTEI delete fails, the already-executed T_YOTEI_SHIJI delete is rolled back", () => {
    const db = sampleDb();
    const k = plain(db);
    insShiji(db, k, 7, "173.0");
    insShiji(db, k, 4, "335");
    execute(db, "CREATE TRIGGER trg_block_del BEFORE DELETE ON T_YOTEI BEGIN SELECT RAISE(ABORT, 'boom'); END");
    const before = snapshot(db);
    expect(() => deleteYotei(db, k)).toThrow(/boom/);
    expect(snapshot(db)).toBe(before);
    expect(countFor(db, "T_YOTEI_SHIJI", k)).toBe(2);
  });

  it("RULE-041 deleting by the typed key does not Trim or normalise anything (date compared as given)", () => {
    const db = sampleDb();
    const k = plain(db);
    deleteYotei(db, key(` ${NEW_DAY}`, 1, 1));
    expect(countFor(db, "T_YOTEI", k)).toBe(1);
  });
});
