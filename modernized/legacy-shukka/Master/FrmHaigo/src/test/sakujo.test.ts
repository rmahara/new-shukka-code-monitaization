// FrmHaigo delete flow: checkSakujoHaigo, deleteHaigo, and the guard against the sample data.
//   RULE-107 (select guard, results before plans, confirmation text, cascade), RULE-042 (guard + cascade in one transaction, no re-check)
// Oracle: btnSakujo_Click F:190-219, GetSakujoKakuninMsg F:441-450, IsSonzai FD:47-50, GetTanniKensu FD:69-72, GetSakujoFukaRiyu FD:205-219,
// GetJissekiKensu FD:196-199, DeleteHaigo FD:225-232.
//
// Counts below were COUNTED BY HAND from Common/DbInitSample.cs (no .NET run):
//   M_HAIGO_TANNI (InsertHaigo DS:150-176, 39 rows): A04163 9 {8,7,4,5,6,1,2,11,12}, A05301 7 {8,7,4,6,1,11,12}, B02418 7 {8,9,7,4,5,2,11},
//     A02418 9 {8,7,4,5,6,1,3,11,12}, A01808 7 {8,7,5,6,2,3,11}.
//   T_YOTEI (InsertYotei DS:192-209, 15 rows; the mix per (date, no, branch)):
//     12/01 A04163, A02418, A01808 | 12/02 A02418, A05301, B02418 | 12/03 A04163, B02418, A01808 | 12/04 A04163, A02418, A05301 | 12/07 A05301, A02418, A01808
//     -> A04163 3, A02418 4, A01808 3, A05301 3, B02418 2
//   T_JISSEKI (InsertJisseki DS:246-284, 36 rows; each result copies the mix of its plan "No-branch-n" via INSERT ... SELECT FROM T_YOTEI):
//     12/01 (001-01 A04163 x2, 001-02 A02418 x3, 002-01 A01808 x2) | 12/02 (001-01 A02418 x3, 002-01 A05301 x2, 003-01 B02418 x2)
//     12/03 (001-01 A04163 x3, 002-01 B02418 x2, 002-02 A01808 x2) | 12/04 (001-01 A04163 x3, 002-01 A02418 x3, 003-01 A05301 x2)
//     12/07 (001-01 A05301 x2, 002-01 A02418 x3, 003-01 A01808 x2)
//     -> A04163 2+3+3 = 8, A02418 3+3+3+3 = 12, A01808 2+2+2 = 6, A05301 2+2+2 = 6, B02418 2+2 = 4   (sum 36)
//   Every sample mix is used by results AND plans, so NONE of the five sample mixes can be deleted as is; the sample has no unused mix.
import { describe, expect, it } from "vitest";
import { query } from "@domain/Common/DbAccess";
import { checkSakujoHaigo, deleteHaigo, getHaigoIchiran } from "../main/index";
import {
  count, deleteJissekiOf, deleteYoteiOf, IDEOGRAPHIC_SPACE, insHaigo, insJisseki, insTanni, insYotei, jissekiGuardMessage, MSG, rawHaigo,
  sakujoConfirmMessage, sampleDb, snapshotAll, snapshotHaigoExcept, snapshotTanniExcept, tanniTuples, yoteiGuardMessage,
} from "./support";

const SELECT_FIRST = { ok: false, error: { field: "ichiran", message: MSG.selectFromList } };
const SAMPLE_MIXES = ["A01808", "A02418", "A04163", "A05301", "B02418"] as const;
const JISSEKI: Record<string, number> = { A04163: 8, A02418: 12, A01808: 6, A05301: 6, B02418: 4 };
const YOTEI: Record<string, number> = { A04163: 3, A02418: 4, A01808: 3, A05301: 3, B02418: 2 };
const TANNI: Record<string, number> = { A04163: 9, A05301: 7, B02418: 7, A02418: 9, A01808: 7 };

const guard = (no: string, message: string) => ({ ok: false, error: { field: "none", message } });

describe("sample data preconditions (hand count above)", () => {
  it("RULE-107 the sample DB has the hand-counted rows per mix in M_HAIGO_TANNI (39), T_YOTEI (15) and T_JISSEKI (36)", () => {
    const db = sampleDb();
    const by = (table: string) =>
      query(db, `SELECT HAIGO_NO AS H, COUNT(*) AS N FROM ${table} GROUP BY HAIGO_NO ORDER BY HAIGO_NO`).map((r) => `${String(r.H)}:${String(r.N)}`);
    expect(by("M_HAIGO_TANNI")).toEqual(["A01808:7", "A02418:9", "A04163:9", "A05301:7", "B02418:7"]);
    expect(by("T_YOTEI")).toEqual(["A01808:3", "A02418:4", "A04163:3", "A05301:3", "B02418:2"]);
    expect(by("T_JISSEKI")).toEqual(["A01808:6", "A02418:12", "A04163:8", "A05301:6", "B02418:4"]);
  });
});

describe("checkSakujoHaigo: nothing selected / not registered (F:194-199)", () => {
  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["tab / newline only", "\t\n"],
    ["a number nobody owns", "N999"],
    ["wrong case of an existing number (exact match)", "a04163"],
    ["a prefix of an existing number", "A0416"],
  ])("RULE-107 %s -> '削除する配合を一覧から選んでください。' focused on the list", (_label, raw) => {
    expect(checkSakujoHaigo(sampleDb(), raw)).toEqual(SELECT_FIRST);
  });

  it("RULE-107 the select test comes before the usage guard: a mix that is only referenced (no M_HAIGO row) gets the select message", () => {
    const db = sampleDb();
    insJisseki(db, "GHOST", 2);
    expect(checkSakujoHaigo(db, "GHOST")).toEqual(SELECT_FIRST);
  });
});

describe("checkSakujoHaigo: usage guard on the sample data (FD:205-219)", () => {
  it.each(SAMPLE_MIXES)("RULE-042 sample mix %s is used by results -> refused with its hand-counted result count, focus none", (no) => {
    expect(checkSakujoHaigo(sampleDb(), no)).toEqual(guard(no, jissekiGuardMessage(JISSEKI[no] as number)));
  });

  it("RULE-042 literal text for A04163: 'この配合は出荷実績（8 件）で使われているため、削除できません。' (full-width brackets, one space before 件)", () => {
    expect(checkSakujoHaigo(sampleDb(), "A04163")).toEqual({
      ok: false,
      error: { field: "none", message: "この配合は出荷実績（8 件）で使われているため、削除できません。" },
    });
  });

  it("RULE-042 A04163 is also in 3 plans, but only the FIRST reason (results) is reported", () => {
    const r = checkSakujoHaigo(sampleDb(), "A04163");
    expect(r.ok === false && r.error.message).toBe(jissekiGuardMessage(8));
    expect(r.ok === false && r.error.message).not.toContain("出荷予定");
  });

  it.each(SAMPLE_MIXES)("RULE-042 sample mix %s with its results removed -> refused by its hand-counted plans", (no) => {
    const db = sampleDb();
    deleteJissekiOf(db, no);
    expect(checkSakujoHaigo(db, no)).toEqual(guard(no, yoteiGuardMessage(YOTEI[no] as number)));
  });

  it("RULE-042 literal text for B02418 after removing its results: 'この配合は出荷予定（2 件）で使われているため、削除できません。'", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "B02418");
    expect(checkSakujoHaigo(db, "B02418")).toEqual({
      ok: false,
      error: { field: "none", message: "この配合は出荷予定（2 件）で使われているため、削除できません。" },
    });
  });

  it("RULE-042 results of OTHER mixes do not block: removing the results of A04163 only does not help A02418", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "A04163");
    expect(checkSakujoHaigo(db, "A02418")).toEqual(guard("A02418", jissekiGuardMessage(12)));
  });

  it("RULE-042 the number is Trim-ed: ' A04163 ' is A04163", () => {
    expect(checkSakujoHaigo(sampleDb(), " A04163 ")).toEqual(guard("A04163", jissekiGuardMessage(8)));
  });

  it("RULE-042 a single result or a single plan is enough (>= 1): counts print as 1", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    insJisseki(db, "N001", 1);
    expect(checkSakujoHaigo(db, "N001")).toEqual(guard("N001", jissekiGuardMessage(1)));
    deleteJissekiOf(db, "N001");
    insYotei(db, "N001", 1);
    expect(checkSakujoHaigo(db, "N001")).toEqual(guard("N001", yoteiGuardMessage(1)));
  });
});

describe("checkSakujoHaigo: deletable mixes and the confirmation text (F:206, 441-450)", () => {
  it.each(SAMPLE_MIXES)("RULE-107 sample mix %s once it has neither results nor plans -> ok with its hand-counted tanni count in the text", (no) => {
    const db = sampleDb();
    deleteJissekiOf(db, no);
    deleteYoteiOf(db, no);
    expect(checkSakujoHaigo(db, no)).toEqual({ ok: true, haigoNo: no, confirmMessage: sakujoConfirmMessage(no, TANNI[no] as number) });
  });

  it("RULE-107 literal text with the tanni line (A04163, 9 rows after clearing the guards)", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "A04163");
    deleteYoteiOf(db, "A04163");
    expect(checkSakujoHaigo(db, "A04163")).toEqual({
      ok: true,
      haigoNo: "A04163",
      confirmMessage: "配合番号 A04163 を削除します。\nこの配合の配合表単位量（9 件）もいっしょに削除します。\nよろしいですか？",
    });
  });

  it("RULE-107 a mix without unit-quantity rows: the middle line is left out", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    expect(checkSakujoHaigo(db, "N001")).toEqual({
      ok: true, haigoNo: "N001", confirmMessage: "配合番号 N001 を削除します。\nよろしいですか？",
    });
  });

  it("RULE-107 the count is every M_HAIGO_TANNI row of the mix, including rows of unused bins and of bins M_BIN does not have", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    insTanni(db, "N001", 4, "1", "1");
    insTanni(db, "N001", 10, null, null, "50"); // bin 10 exists; a ratio-only row counts too
    insTanni(db, "N001", 99, "1", "1"); // no such bin
    expect(checkSakujoHaigo(db, "N001")).toEqual({ ok: true, haigoNo: "N001", confirmMessage: sakujoConfirmMessage("N001", 3) });
  });

  it("RULE-107 the returned haigoNo is the trimmed number, and the existing-number test does not depend on any 'new state' (the API has none: F:195 ignores _isShinki)", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    expect(checkSakujoHaigo(db, "  N001  ")).toEqual({ ok: true, haigoNo: "N001", confirmMessage: sakujoConfirmMessage("N001", 0) });
  });

  it("RULE-107 checking never writes", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    const before = snapshotAll(db);
    checkSakujoHaigo(db, "N001");
    checkSakujoHaigo(db, "A04163");
    checkSakujoHaigo(db, "");
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("deleteHaigo (RULE-042 / RULE-107; FD:225-232)", () => {
  it("RULE-107 deletes the M_HAIGO row and ALL its M_HAIGO_TANNI rows; other mixes, results and plans are untouched", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    insTanni(db, "N001", 4, "1", "1");
    insTanni(db, "N001", 8, "2", "2");
    insTanni(db, "N001", 99, "3", "3");
    const others = [snapshotHaigoExcept(db, "N001"), snapshotTanniExcept(db, "N001")];
    deleteHaigo(db, "N001");
    expect(rawHaigo(db, "N001")).toBeUndefined();
    expect(tanniTuples(db, "N001")).toEqual([]);
    expect([snapshotHaigoExcept(db, "N001"), snapshotTanniExcept(db, "N001")]).toEqual(others);
    expect([count(db, "M_HAIGO"), count(db, "M_HAIGO_TANNI"), count(db, "T_YOTEI"), count(db, "T_JISSEKI")]).toEqual([5, 39, 15, 36]);
  });

  it("RULE-042 the match is exact: deleting 'N001' leaves 'N0010' alone", () => {
    const db = sampleDb();
    for (const no of ["N001", "N0010"]) {
      insHaigo(db, no);
      insTanni(db, no, 4, "1", "1");
    }
    deleteHaigo(db, "N001");
    expect(rawHaigo(db, "N0010")).toBeDefined();
    expect(tanniTuples(db, "N0010")).toEqual([[4, "1", "1", null]]);
  });

  it("RULE-042 the delete does not re-check the guard: A04163 (8 results, 3 plans) is removed with its 9 tanni rows when called directly; results and plans stay", () => {
    const db = sampleDb();
    deleteHaigo(db, "A04163");
    expect(rawHaigo(db, "A04163")).toBeUndefined();
    expect(count(db, "M_HAIGO")).toBe(4);
    expect(count(db, "M_HAIGO_TANNI")).toBe(30);
    expect(count(db, "T_JISSEKI", "A04163")).toBe(8);
    expect(count(db, "T_YOTEI", "A04163")).toBe(3);
  });

  it("RULE-042 deleting a number that does not exist changes nothing and does not throw", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    expect(() => deleteHaigo(db, "N999")).not.toThrow();
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-107 after a full delete the list no longer shows the mix and a second check says 'select from the list'", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    deleteHaigo(db, "N001");
    expect(getHaigoIchiran(db).map((r) => r.haigoNo)).toEqual(["A01808", "A02418", "A04163", "A05301", "B02418"]);
    expect(checkSakujoHaigo(db, "N001")).toEqual(SELECT_FIRST);
  });

  it("RULE-107 end to end on the sample: clear guards of A01808, check, delete -> 4 mixes and 32 tanni rows remain", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "A01808");
    deleteYoteiOf(db, "A01808");
    const r = checkSakujoHaigo(db, "A01808");
    expect(r.ok).toBe(true);
    deleteHaigo(db, "A01808");
    expect(count(db, "M_HAIGO")).toBe(4);
    expect(count(db, "M_HAIGO_TANNI")).toBe(32);
    expect(getHaigoIchiran(db).map((x) => x.haigoNo)).toEqual(["A02418", "A04163", "A05301", "B02418"]);
  });
});
