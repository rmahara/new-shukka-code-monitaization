// FrmJisseki delete flow: getSakujoFukaRiyu, checkSakujoJisseki, deleteJisseki, and the guard against the sample data.
//   RULE-058 (delete: select-first check, confirm text), RULE-101 (refused while dynamic-load batches exist; checked twice),
//   RULE-001 (no renumbering after a delete)
// Oracle: btnSakujo_Click F:192-220, IsSonzai FD:75-78, GetSakujoFukaRiyu FD:132-151, DeleteJisseki FD:153-169.
//
// Dynamic-load batches per slip were COUNTED BY HAND from the InsertBatch calls of Common/DbInitSample.cs:302-616 (no .NET run).
// COUNT(DISTINCT BATCH_NO) of a slip = its number of InsertBatch calls (BATCH_NO 1..n; each batch has 7-9 bin rows, so the row count differs).
//   12/01 (DS:306-360): 001-01-01 x2, 001-01-02 x2, 001-02-01 x2, 001-02-02 x2, 002-01-01 x2, 001-02-03 x1, 002-01-02 x2   = 13 batches
//   12/02 (DS:367-417): 001-01-01 x2, 001-01-02 x2, 002-01-01 x2, 001-01-03 x2, 002-01-02 x2, 003-01-01 x1, 003-01-02 x1   = 12
//   12/03 (DS:424-478): 001-01-01 x2, 002-01-01 x1, 001-01-02 x2, 002-01-02 x2, 001-01-03 x2, 002-02-01 x2, 002-02-02 x2   = 13
//   12/04 (DS:492-555): 001-01-01..03 x2 each, 002-01-01 x2, 002-01-02 x2, 002-01-03 x1, 003-01-01 x2, 003-01-02 x2          = 15
//   12/07 (DS:562-616): 001-01-01 x2, 002-01-01 x2, 001-01-02 x2, 002-01-02 x2, 003-01-01 x2, 002-01-03 x1, 003-01-02 x2   = 13
//   total 66 batches over 36 slips (7 + 7 + 7 + 8 + 7); every slip has at least one batch.
import { describe, expect, it } from "vitest";
import { checkSakujoJisseki, deleteJisseki, getNextRuikeiDaisu, getNextTojitsuRuikeiDaisu, getSakujoFukaRiyu, saveJisseki } from "../main/index";
import { query } from "@domain/Common/DbAccess";
import {
  D01,
  D02,
  D03,
  D04,
  D07,
  MSG_SELECT_DENPYO,
  clearDokaju,
  count,
  dk,
  dokajuMessage,
  insDokaju,
  insJisseki,
  insYotei,
  rawJisseki,
  sampleDb,
  schemaDb,
  shinki,
  snapshotAll,
  thrownMessage,
  valid,
  yk,
} from "./support";

// [date, shukkaNo, edaban, ruikeiDaisu, hand-counted batches]
const SAMPLE_BATCHES: readonly (readonly [string, number, number, number, number])[] = [
  [D01, 1, 1, 1, 2], [D01, 1, 1, 2, 2], [D01, 1, 2, 1, 2], [D01, 1, 2, 2, 2], [D01, 2, 1, 1, 2], [D01, 1, 2, 3, 1], [D01, 2, 1, 2, 2],
  [D02, 1, 1, 1, 2], [D02, 1, 1, 2, 2], [D02, 2, 1, 1, 2], [D02, 1, 1, 3, 2], [D02, 2, 1, 2, 2], [D02, 3, 1, 1, 1], [D02, 3, 1, 2, 1],
  [D03, 1, 1, 1, 2], [D03, 2, 1, 1, 1], [D03, 1, 1, 2, 2], [D03, 2, 1, 2, 2], [D03, 1, 1, 3, 2], [D03, 2, 2, 1, 2], [D03, 2, 2, 2, 2],
  [D04, 1, 1, 1, 2], [D04, 1, 1, 2, 2], [D04, 1, 1, 3, 2], [D04, 2, 1, 1, 2], [D04, 2, 1, 2, 2], [D04, 2, 1, 3, 1], [D04, 3, 1, 1, 2], [D04, 3, 1, 2, 2],
  [D07, 1, 1, 1, 2], [D07, 2, 1, 1, 2], [D07, 1, 1, 2, 2], [D07, 2, 1, 2, 2], [D07, 3, 1, 1, 2], [D07, 2, 1, 3, 1], [D07, 3, 1, 2, 2],
];

const PLAN = yk(D07, 1, 1);

/** A DB with one plan and slips 1..3 (tojitsu 1..3), no dynamic load. */
function threeSlipDb() {
  const db = schemaDb();
  insYotei(db, D07, 1, 1, "K001", "H001");
  for (const n of [1, 2, 3]) insJisseki(db, dk(D07, 1, 1, n), { tojitsu: n });
  return db;
}

describe("sample data preconditions (hand count above, cross-checked against the DB)", () => {
  it("RULE-101 the table has 36 slips: 7 + 7 + 7 + 8 + 7 per date, total 66 batches", () => {
    expect(SAMPLE_BATCHES).toHaveLength(36);
    expect(SAMPLE_BATCHES.reduce((a, r) => a + r[4], 0)).toBe(66);
    const perDate = (bi: string) => SAMPLE_BATCHES.filter((r) => r[0] === bi).length;
    expect([D01, D02, D03, D04, D07].map(perDate)).toEqual([7, 7, 7, 8, 7]);
    expect([D01, D02, D03, D04, D07].map((bi) => SAMPLE_BATCHES.filter((r) => r[0] === bi).reduce((a, r) => a + r[4], 0))).toEqual([13, 12, 13, 15, 13]);
  });

  it("RULE-101 the sample DB has exactly those slips and those distinct batch counts in T_DOKAJU", () => {
    const db = sampleDb();
    const rows = query(
      db,
      "SELECT SHUKKA_BI AS B, SHUKKA_NO AS N, EDABAN AS E, RUIKEI_DAISU AS R, COUNT(DISTINCT BATCH_NO) AS C FROM T_DOKAJU " +
        "GROUP BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU",
    ).map((r) => [String(r.B), Number(r.N), Number(r.E), Number(r.R), Number(r.C)]);
    const expected = [...SAMPLE_BATCHES].map((r) => [...r]).sort((a, b) => String(a[0]).localeCompare(String(b[0])) || Number(a[1]) - Number(b[1]) || Number(a[2]) - Number(b[2]) || Number(a[3]) - Number(b[3]));
    expect(rows).toEqual(expected);
    expect(count(db, "T_JISSEKI")).toBe(36);
  });
});

describe("getSakujoFukaRiyu (FD:136-151)", () => {
  it("RULE-101 no dynamic load -> null", () => {
    expect(getSakujoFukaRiyu(threeSlipDb(), dk(D07, 1, 1, 2))).toBeNull();
  });

  it("RULE-101 one batch with 5 bins -> '（1 バッチ）' (distinct batches, not rows)", () => {
    const db = threeSlipDb();
    for (const bin of [1, 2, 3, 4, 5]) insDokaju(db, dk(D07, 1, 1, 2), 1, bin);
    expect(getSakujoFukaRiyu(db, dk(D07, 1, 1, 2))).toBe(dokajuMessage(1));
  });

  it("RULE-101 three batches with 2-3 bins each -> '（3 バッチ）'", () => {
    const db = threeSlipDb();
    const k = dk(D07, 1, 1, 2);
    for (const bin of [1, 2, 3]) insDokaju(db, k, 1, bin);
    for (const bin of [1, 2]) insDokaju(db, k, 2, bin);
    for (const bin of [1, 2, 3]) insDokaju(db, k, 3, bin);
    expect(getSakujoFukaRiyu(db, k)).toBe(dokajuMessage(3));
  });

  it("RULE-101 literal text with n = 2 (two lines joined by LF, full-width brackets, one space before バッチ)", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 2), 1, 1);
    insDokaju(db, dk(D07, 1, 1, 2), 2, 1);
    expect(getSakujoFukaRiyu(db, dk(D07, 1, 1, 2))).toBe(
      "この出荷実績には動荷重（2 バッチ）が登録されているため、削除できません。\n先に「動荷重（表面水含む）」の画面でバッチを削除してください。",
    );
  });

  it("RULE-101 batches of ANOTHER slip (other slip number, other plan, other date) do not block this slip", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 1), 1, 1); // same plan, other slip
    insDokaju(db, dk(D07, 1, 2, 2), 1, 1); // same slip number, other plan (edaban)
    insDokaju(db, dk("2026-12-08", 1, 1, 2), 1, 1); // same plan and number, other date
    expect(getSakujoFukaRiyu(db, dk(D07, 1, 1, 2))).toBeNull();
  });
});

describe("checkSakujoJisseki (F:196-207, 208)", () => {
  it("RULE-058 new-entry state -> 'select from the list', focus the list, even if the key exists", () => {
    expect(checkSakujoJisseki(threeSlipDb(), true, dk(D07, 1, 1, 2))).toEqual({
      ok: false,
      error: { field: "ichiran", message: MSG_SELECT_DENPYO },
    });
  });

  it("RULE-058 no slip shown (key null) -> 'select from the list'", () => {
    expect(checkSakujoJisseki(threeSlipDb(), false, null)).toEqual({
      ok: false,
      error: { field: "ichiran", message: MSG_SELECT_DENPYO },
    });
  });

  it("RULE-058 the shown slip is no longer in the DB (deleted elsewhere) -> 'select from the list'", () => {
    expect(checkSakujoJisseki(threeSlipDb(), false, dk(D07, 1, 1, 9))).toEqual({
      ok: false,
      error: { field: "ichiran", message: MSG_SELECT_DENPYO },
    });
  });

  it("RULE-058 the existence test comes before the batch guard: batches of a slip that does not exist -> 'select from the list'", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 9), 1, 1);
    expect(checkSakujoJisseki(db, false, dk(D07, 1, 1, 9))).toEqual({
      ok: false,
      error: { field: "ichiran", message: MSG_SELECT_DENPYO },
    });
  });

  it("RULE-101 batches exist -> guard text, no focus change (field 'none'; F:205 passes null)", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 2), 1, 1);
    insDokaju(db, dk(D07, 1, 1, 2), 2, 1);
    expect(checkSakujoJisseki(db, false, dk(D07, 1, 1, 2))).toEqual({
      ok: false,
      error: { field: "none", message: dokajuMessage(2) },
    });
  });

  it("RULE-058 deletable -> confirm text '出荷No 001-01 の伝票No 2 を削除します。よろしいですか？' (screen default button: No)", () => {
    expect(checkSakujoJisseki(threeSlipDb(), false, dk(D07, 1, 1, 2))).toEqual({
      ok: true,
      key: dk(D07, 1, 1, 2),
      confirmMessage: "出荷No 001-01 の伝票No 2 を削除します。よろしいですか？",
    });
  });

  it("RULE-058 it does not write anything", () => {
    const db = threeSlipDb();
    const before = snapshotAll(db);
    checkSakujoJisseki(db, false, dk(D07, 1, 1, 2));
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("deleteJisseki (FD:158-169)", () => {
  it("RULE-058 deletes exactly one row; plan and other slips stay, nothing is renumbered (middle slip 2 of 1..3)", () => {
    const db = threeSlipDb();
    deleteJisseki(db, dk(D07, 1, 1, 2));
    expect(rawJisseki(db, dk(D07, 1, 1, 2))).toBeUndefined();
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ RUIKEI_DAISU: 1, TOJITSU_RUIKEI_DAISU: 1 });
    expect(rawJisseki(db, dk(D07, 1, 1, 3))).toMatchObject({ RUIKEI_DAISU: 3, TOJITSU_RUIKEI_DAISU: 3 });
    expect(count(db, "T_JISSEKI")).toBe(2);
    expect(count(db, "T_YOTEI")).toBe(1);
  });

  it("RULE-001 after deleting a MIDDLE slip the next numbers are max + 1 (4 / 4): the gap stays", () => {
    const db = threeSlipDb();
    deleteJisseki(db, dk(D07, 1, 1, 2));
    expect(getNextRuikeiDaisu(db, PLAN)).toBe(4);
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(4);
  });

  it("RULE-001 after deleting the HIGHEST slip the next registration reuses its numbers (3 / 3)", () => {
    const db = threeSlipDb();
    deleteJisseki(db, dk(D07, 1, 1, 3));
    expect(getNextRuikeiDaisu(db, PLAN)).toBe(3);
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(3);
    const r = saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(r.ok && r.key).toEqual(dk(D07, 1, 1, 3));
    expect(rawJisseki(db, dk(D07, 1, 1, 3))?.TOJITSU_RUIKEI_DAISU).toBe(3);
  });

  it("RULE-058 no cascade: batches of OTHER slips and the plan stay", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 1), 1, 1);
    insDokaju(db, dk(D07, 1, 1, 3), 1, 1);
    deleteJisseki(db, dk(D07, 1, 1, 2));
    expect(count(db, "T_DOKAJU")).toBe(2);
  });

  it("RULE-058 deleting a key that is not stored -> no error, nothing changes (the count of deleted rows is not checked)", () => {
    const db = threeSlipDb();
    const before = snapshotAll(db);
    expect(thrownMessage(() => deleteJisseki(db, dk(D07, 1, 1, 9)))).toBeNull();
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-101 second guard inside the delete: the screen check passed, then another PC added a batch -> exception with the guard text, row stays", () => {
    const db = threeSlipDb();
    const k = dk(D07, 1, 1, 2);
    expect(checkSakujoJisseki(db, false, k).ok).toBe(true);
    insDokaju(db, k, 1, 1); // added by another PC after the screen check
    const msg = thrownMessage(() => deleteJisseki(db, k));
    expect(msg).toBe(dokajuMessage(1));
    expect(rawJisseki(db, k)).toBeDefined();
    expect(count(db, "T_JISSEKI")).toBe(3);
  });

  it("RULE-101 delete is refused for a slip with batches even when called directly (no screen check)", () => {
    const db = threeSlipDb();
    insDokaju(db, dk(D07, 1, 1, 2), 1, 1);
    insDokaju(db, dk(D07, 1, 1, 2), 2, 1);
    expect(thrownMessage(() => deleteJisseki(db, dk(D07, 1, 1, 2)))).toBe(dokajuMessage(2));
    expect(count(db, "T_JISSEKI")).toBe(3);
  });
});

describe("sample data: all 36 slips have dynamic-load batches, so none can be deleted (RULE-101)", () => {
  it.each(SAMPLE_BATCHES.map((r) => [`${r[0]} ${String(r[1]).padStart(3, "0")}-${String(r[2]).padStart(2, "0")} No ${r[3]}`, ...r] as const))(
    "RULE-101 %s: guard text with its hand-counted batches, screen check refuses, delete throws, row stays",
    (_label, bi, no, eda, ruikei, batches) => {
      const db = sampleDb();
      const k = dk(bi, no, eda, ruikei);
      expect(getSakujoFukaRiyu(db, k)).toBe(dokajuMessage(batches));
      expect(checkSakujoJisseki(db, false, k)).toEqual({ ok: false, error: { field: "none", message: dokajuMessage(batches) } });
      expect(thrownMessage(() => deleteJisseki(db, k))).toBe(dokajuMessage(batches));
      expect(count(db, "T_JISSEKI")).toBe(36);
    },
  );

  it("RULE-101 literal: sample 12/01 slip 001-01 No 1 has 2 batches; 12/01 001-02 No 3 has 1 batch", () => {
    const db = sampleDb();
    expect(getSakujoFukaRiyu(db, dk(D01, 1, 1, 1))).toContain("動荷重（2 バッチ）");
    expect(getSakujoFukaRiyu(db, dk(D01, 1, 2, 3))).toContain("動荷重（1 バッチ）");
  });

  it("RULE-101 after the slip's batches are removed in the dynamic-load screen it becomes deletable: 12/07 003-01 No 2 (highest number, highest same-day count 7)", () => {
    const db = sampleDb();
    const k = dk(D07, 3, 1, 2);
    clearDokaju(db, k);
    expect(getSakujoFukaRiyu(db, k)).toBeNull();
    expect(checkSakujoJisseki(db, false, k)).toEqual({
      ok: true,
      key: k,
      confirmMessage: "出荷No 003-01 の伝票No 2 を削除します。よろしいですか？",
    });

    deleteJisseki(db, k);

    expect(count(db, "T_JISSEKI")).toBe(35);
    expect(getNextRuikeiDaisu(db, yk(D07, 3, 1))).toBe(2); // 003-01 had slips 1, 2 -> 2 is handed out again
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(7); // 12/07 had counts 1..7 -> 7 is handed out again
  });

  it("RULE-001 deleting the FIRST slip of a plan renumbers nothing: 12/07 001-01 No 1 removed -> No 2 stays 2 with count 3; next numbers unchanged 3 / 8", () => {
    const db = sampleDb();
    const k = dk(D07, 1, 1, 1);
    clearDokaju(db, k);
    deleteJisseki(db, k);
    expect(rawJisseki(db, dk(D07, 1, 1, 2))).toMatchObject({ RUIKEI_DAISU: 2, TOJITSU_RUIKEI_DAISU: 3, SHA_BAN: "889" });
    expect(getNextRuikeiDaisu(db, yk(D07, 1, 1))).toBe(3);
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(8);
  });
});
