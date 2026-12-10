// FrmKeiyaku delete flow: checkSakujoKeiyaku, deleteKeiyaku, and the guard against the sample data.
//   RULE-044 (contract deletion blocked when in use)
// Oracle: btnSakujo_Click KC:120-149, IsSonzai KC:285-289, GetSakujoFukaRiyu KC:325-340, DeleteKeiyaku KC:343-346.
//
// Sample usage counts were COUNTED BY HAND from Common/DbInitSample.cs (no .NET run):
//   T_YOTEI (InsertYotei :192-209, 15 plans, KEIYAKU_CD per (出荷日, 出荷No, 枝番)):
//     K001: 12/01 1-1, 12/01 1-2, 12/03 1-1, 12/04 1-1 = 4      K002: 12/02 2-1, 12/07 1-1 = 2
//     K003: 12/02 3-1, 12/03 2-1, 12/03 2-2 = 3                K004: 12/04 2-1, 12/07 2-1 = 2
//     K005: 12/01 2-1, 12/07 3-1 = 2                            K006: 12/02 1-1, 12/04 3-1 = 2          (sum 15)
//   T_JISSEKI (InsertJisseki :246-284, 36 slips; each slip copies KEIYAKU_CD from its plan "No-枝番-累計"):
//     12/01: 001-01 x2 + 001-02 x3 -> K001 5 ; 002-01 x2 -> K005 2
//     12/02: 001-01 x3 -> K006 3 ; 002-01 x2 -> K002 2 ; 003-01 x2 -> K003 2
//     12/03: 001-01 x3 -> K001 3 ; 002-01 x2 + 002-02 x2 -> K003 4
//     12/04: 001-01 x3 -> K001 3 ; 002-01 x3 -> K004 3 ; 003-01 x2 -> K006 2
//     12/07: 001-01 x2 -> K002 2 ; 002-01 x3 -> K004 3 ; 003-01 x2 -> K005 2
//     K001 11, K002 4, K003 6, K004 6, K005 4, K006 5 (sum 36)
import { describe, expect, it } from "vitest";
import { query, execute, type Db } from "@domain/Common/DbAccess";
import { checkSakujoKeiyaku, deleteKeiyaku, getKeiyakuIchiran } from "../main/index";
import { countKeiyaku, insKeiyaku, rawRow, sampleDb, schemaDb, snapshotKeiyaku } from "./support";

const IDEOGRAPHIC_SPACE = "　";
const SELECT_FIRST = { field: "ichiran", message: "削除する契約を一覧から選んでください。" };

const JISSEKI_COUNTS = { K001: 11, K002: 4, K003: 6, K004: 6, K005: 4, K006: 5 } as const;
const YOTEI_COUNTS = { K001: 4, K002: 2, K003: 3, K004: 2, K005: 2, K006: 2 } as const;
const SAMPLE_CODES = ["K001", "K002", "K003", "K004", "K005", "K006"] as const;

const jissekiMessage = (n: number): string => `この契約は出荷実績（${n} 件）で使われているため、削除できません。`;
const yoteiMessage = (n: number): string => `この契約は出荷予定（${n} 件）で使われているため、削除できません。`;

/** The guard returns the message only; the focus target of a guard error is "none" in the legacy (KC:133 passes null), so field is not pinned here (report Q2). */
function guardMessage(db: Db, cd: string): string | null {
  const r = checkSakujoKeiyaku(db, cd);
  return r.ok ? null : r.error.message;
}

function deleteAllJisseki(db: Db, cd: string): void {
  execute(db, "DELETE FROM T_JISSEKI WHERE KEIYAKU_CD = @CD", { CD: cd });
}

function deleteAllYotei(db: Db, cd: string): void {
  execute(db, "DELETE FROM T_YOTEI WHERE KEIYAKU_CD = @CD", { CD: cd });
}

describe("sample data preconditions (hand count above)", () => {
  it("RULE-044 the sample DB has the hand-counted rows per contract in T_JISSEKI (36) and T_YOTEI (15)", () => {
    const db = sampleDb();
    const j = query(db, "SELECT KEIYAKU_CD AS CD, COUNT(*) AS N FROM T_JISSEKI GROUP BY KEIYAKU_CD ORDER BY KEIYAKU_CD");
    const y = query(db, "SELECT KEIYAKU_CD AS CD, COUNT(*) AS N FROM T_YOTEI GROUP BY KEIYAKU_CD ORDER BY KEIYAKU_CD");
    expect(j.map((r) => `${String(r.CD)}:${String(r.N)}`)).toEqual(["K001:11", "K002:4", "K003:6", "K004:6", "K005:4", "K006:5"]);
    expect(y.map((r) => `${String(r.CD)}:${String(r.N)}`)).toEqual(["K001:4", "K002:2", "K003:3", "K004:2", "K005:2", "K006:2"]);
  });
});

describe("checkSakujoKeiyaku: nothing selected / not registered (KC:124-129)", () => {
  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["tab / newline only", "\t\n"],
  ])("RULE-044 blank code (%s) -> 'select from the list', focus the list", (_label, raw) => {
    expect(checkSakujoKeiyaku(sampleDb(), raw)).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-044 code not in the table -> 'select from the list', focus the list", () => {
    expect(checkSakujoKeiyaku(sampleDb(), "K999")).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-044 lookup is exact BINARY match: 'k001' is not registered even though 'K001' is", () => {
    expect(checkSakujoKeiyaku(sampleDb(), "k001")).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-044 empty table -> 'select from the list'", () => {
    expect(checkSakujoKeiyaku(schemaDb(), "K001")).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-044 the 'not registered' test comes before the usage guard (no usage message for a code nobody owns)", () => {
    const db = sampleDb();
    execute(db, "DELETE FROM M_KEIYAKU WHERE KEIYAKU_CD = 'K001'"); // T_JISSEKI / T_YOTEI still reference K001
    expect(checkSakujoKeiyaku(db, "K001")).toEqual({ ok: false, error: SELECT_FIRST });
  });
});

describe("checkSakujoKeiyaku: usage guard on the sample data (GetSakujoFukaRiyu KC:325-340)", () => {
  it.each(SAMPLE_CODES)("RULE-044 sample %s is used by results -> results message with its hand-counted number", (cd) => {
    expect(guardMessage(sampleDb(), cd)).toBe(jissekiMessage(JISSEKI_COUNTS[cd]));
  });

  it("RULE-044 K001 literal: '…出荷実績（11 件）…' (full-width brackets, one space before 件)", () => {
    expect(guardMessage(sampleDb(), "K001")).toBe("この契約は出荷実績（11 件）で使われているため、削除できません。");
  });

  it("RULE-044 K001 is also used by plans (4) but only the FIRST reason (results) is reported", () => {
    const msg = guardMessage(sampleDb(), "K001");
    expect(msg).toBe(jissekiMessage(11));
    expect(msg).not.toContain("出荷予定");
  });

  it.each(SAMPLE_CODES)("RULE-044 sample %s with all its results removed -> plans message with its hand-counted number", (cd) => {
    const db = sampleDb();
    deleteAllJisseki(db, cd);
    expect(guardMessage(db, cd)).toBe(yoteiMessage(YOTEI_COUNTS[cd]));
  });

  it("RULE-044 K002 plans literal: '…出荷予定（2 件）…'", () => {
    const db = sampleDb();
    deleteAllJisseki(db, "K002");
    expect(guardMessage(db, "K002")).toBe("この契約は出荷予定（2 件）で使われているため、削除できません。");
  });

  it("RULE-044 guard error does not delete or change anything", () => {
    const db = sampleDb();
    const before = snapshotKeiyaku(db);
    checkSakujoKeiyaku(db, "K001");
    expect(snapshotKeiyaku(db)).toBe(before);
    expect(countKeiyaku(db)).toBe(6);
  });

  it("RULE-044 a contract used by neither table (K006: results and plans removed) -> deletable", () => {
    const db = sampleDb();
    deleteAllJisseki(db, "K006");
    deleteAllYotei(db, "K006");
    expect(checkSakujoKeiyaku(db, "K006")).toEqual({
      ok: true,
      keiyakuCd: "K006",
      confirmMessage: "契約コード K006 を削除します。よろしいですか？",
    });
  });

  it("RULE-044 results removed from only ONE contract does not free the others (K003 stays blocked)", () => {
    const db = sampleDb();
    deleteAllJisseki(db, "K002");
    expect(guardMessage(db, "K003")).toBe(jissekiMessage(6));
  });
});

describe("checkSakujoKeiyaku: hand-made cases", () => {
  it("RULE-044 unused new contract -> ok with trimmed code and the confirm text", () => {
    const db = sampleDb();
    insKeiyaku(db, "K900", "S", "G");
    expect(checkSakujoKeiyaku(db, "K900")).toEqual({
      ok: true,
      keiyakuCd: "K900",
      confirmMessage: "契約コード K900 を削除します。よろしいですか？",
    });
  });

  it("RULE-044 the code is trimmed (KC:124): '  K900 ' -> ok, keiyakuCd 'K900', confirm uses the trimmed code", () => {
    const db = sampleDb();
    insKeiyaku(db, "K900", "S", "G");
    expect(checkSakujoKeiyaku(db, `  K900${IDEOGRAPHIC_SPACE}`)).toEqual({
      ok: true,
      keiyakuCd: "K900",
      confirmMessage: "契約コード K900 を削除します。よろしいですか？",
    });
  });

  it("RULE-044 only plans use the contract (3 plans, no results) -> plans message", () => {
    const db = schemaDb();
    insKeiyaku(db, "P001", "S", "G");
    for (const eda of [1, 2, 3]) {
      execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD) VALUES ('2026-12-01', 1, @E, 'P001')", { E: eda });
    }
    expect(guardMessage(db, "P001")).toBe(yoteiMessage(3));
  });

  it("RULE-044 both tables use the contract -> results message first (plans 1 row, results 2 rows)", () => {
    const db = schemaDb();
    insKeiyaku(db, "B001", "S", "G");
    execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD) VALUES ('2026-12-01', 1, 1, 'B001')");
    for (const ru of [1, 2]) {
      execute(
        db,
        "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD) VALUES ('2026-12-01', 1, 1, @R, 'B001')",
        { R: ru },
      );
    }
    expect(guardMessage(db, "B001")).toBe(jissekiMessage(2));
  });

  it("RULE-044 count has no thousands separator: 1000 results -> '（1000 件）' (string concatenation of a long, KC:331)", () => {
    const db = schemaDb();
    insKeiyaku(db, "M001", "S", "G");
    db.transaction(() => {
      for (let ru = 1; ru <= 1000; ru += 1) {
        execute(
          db,
          "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD) VALUES ('2026-12-01', 1, 1, @R, 'M001')",
          { R: ru },
        );
      }
    })();
    expect(guardMessage(db, "M001")).toBe("この契約は出荷実績（1000 件）で使われているため、削除できません。");
  });

  it("RULE-044 rows with another / NULL KEIYAKU_CD do not count: 'K9' is free while 'K90' and NULL are used (exact match)", () => {
    const db = schemaDb();
    insKeiyaku(db, "K9", "S", "G");
    insKeiyaku(db, "K90", "S", "G");
    execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD) VALUES ('2026-12-01', 1, 1, 'K90')");
    execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD) VALUES ('2026-12-01', 2, 1, NULL)");
    expect(checkSakujoKeiyaku(db, "K9")).toEqual({
      ok: true,
      keiyakuCd: "K9",
      confirmMessage: "契約コード K9 を削除します。よろしいですか？",
    });
    expect(guardMessage(db, "K90")).toBe(yoteiMessage(1));
  });

  it("RULE-044 there is no 'new-entry state' input: any registered, unused code passes (legacy fact KC:124-125: _isShinki is not consulted)", () => {
    const db = schemaDb();
    insKeiyaku(db, "N001", "S", "G");
    expect(checkSakujoKeiyaku(db, "N001").ok).toBe(true);
  });
});

describe("deleteKeiyaku (SQL-5, KC:343-346: no checks)", () => {
  it("RULE-044 removes exactly the row and keeps the other contracts", () => {
    const db = sampleDb();
    insKeiyaku(db, "K900", "S", "G");

    deleteKeiyaku(db, "K900");

    expect(rawRow(db, "K900")).toBeUndefined();
    expect(getKeiyakuIchiran(db).map((r) => r.keiyakuCd)).toEqual(["K001", "K002", "K003", "K004", "K005", "K006"]);
  });

  it("RULE-044 check -> delete -> list: the list no longer shows the deleted contract", () => {
    const db = sampleDb();
    execute(db, "DELETE FROM T_JISSEKI WHERE KEIYAKU_CD = 'K006'");
    execute(db, "DELETE FROM T_YOTEI WHERE KEIYAKU_CD = 'K006'");
    const check = checkSakujoKeiyaku(db, " K006 ");
    expect(check.ok).toBe(true);
    if (!check.ok) return;

    deleteKeiyaku(db, check.keiyakuCd);

    expect(getKeiyakuIchiran(db).map((r) => r.keiyakuCd)).toEqual(["K001", "K002", "K003", "K004", "K005"]);
  });

  it("RULE-044 deleting an unregistered code does nothing and does not throw", () => {
    const db = sampleDb();
    const before = snapshotKeiyaku(db);
    expect(() => deleteKeiyaku(db, "K999")).not.toThrow();
    expect(snapshotKeiyaku(db)).toBe(before);
  });

  it("RULE-044 exact BINARY match: 'k001' deletes nothing", () => {
    const db = sampleDb();
    deleteKeiyaku(db, "k001");
    expect(countKeiyaku(db)).toBe(6);
  });

  it("RULE-044 the code is NOT trimmed by deleteKeiyaku (KC:345 passes the parameter as is; the screen passes the trimmed code)", () => {
    const db = sampleDb();
    insKeiyaku(db, "K900", "S", "G");
    deleteKeiyaku(db, " K900 ");
    expect(rawRow(db, "K900")).toBeDefined();
  });

  it("RULE-044 deleteKeiyaku itself does NOT consult the guard: K001 (11 results) is removed and T_JISSEKI / T_YOTEI keep their rows (no FK, DbAccess.cs:33)", () => {
    const db = sampleDb();

    deleteKeiyaku(db, "K001");

    expect(rawRow(db, "K001")).toBeUndefined();
    expect(Number(query(db, "SELECT COUNT(*) AS N FROM T_JISSEKI WHERE KEIYAKU_CD = 'K001'")[0]?.N)).toBe(11);
    expect(Number(query(db, "SELECT COUNT(*) AS N FROM T_YOTEI WHERE KEIYAKU_CD = 'K001'")[0]?.N)).toBe(4);
  });

  it("RULE-044 after the delete, the same code can be registered again as new (the guard no longer sees it)", () => {
    const db = sampleDb();
    insKeiyaku(db, "K900", "S", "G");
    deleteKeiyaku(db, "K900");
    expect(checkSakujoKeiyaku(db, "K900")).toEqual({ ok: false, error: SELECT_FIRST });
  });
});
