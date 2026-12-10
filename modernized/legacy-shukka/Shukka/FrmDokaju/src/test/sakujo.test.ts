// FrmDokaju delete: checkSakujoDokaju(db, { shukkaBi, denpyoKey, batchNo }, isShinki) -> { ok:true, denpyoKey, batchNo, confirmMessage } | { ok:false, error }
//                   deleteDokaju(db, shukkaBi, denpyoKey, batchNo): void   (one DELETE statement, no guard, no transaction)
//   RULE-113 (delete guard), RULE-128 (the whole batch's rows go), RULE-112 (after delete: first batch or state A)
// Oracle: Sakujo D:227-243, DeleteBatch DD:216-219 (DbAccess.Execute, single statement, auto-commit), IsBatchSonzai DD:120-126 (SELECT COUNT(*) FROM T_DOKAJU only),
// NC:48-52 / 55-58 IsSeisu (Trim, ASCII digits, <= 2 digits), NC:98-102 ToInt, DenpyoKey.Parse SK:152-169 (null for a malformed key).
// The guard looks at the INPUT BOXES (new-state flag, combo value, batch-number text), not at the grid selection (U-5; RULE-113 text says "selected from the list").
// Confirm text is shown with the default button "No" (D:236 isDefaultNo = true): screen-layer handover, see README.
import { describe, expect, it } from "vitest";
import { checkSakujoDokaju, deleteDokaju, getNextRuikeiBatchNo, getShukkaBi } from "../main/index";
import { BI, countDokaju, insBatch, miniDb, MSG, rawGyo, sakujoConfirm, sampleDb, snapshotExcept } from "./support";

const H0101 = "出荷No 001-01 の伝票No 1";
const refuse = { ok: false, error: { field: "ichiran", message: MSG.sakujoSelect } };
const sel = (over: Partial<{ shukkaBi: string; denpyoKey: string; batchNo: string }> = {}) => ({ shukkaBi: BI, denpyoKey: "001-01-01", batchNo: "1", ...over });

describe("checkSakujoDokaju (V23)", () => {
  it("RULE-113 registered batch in update state -> ok with the confirm text (default button No)", () => {
    expect(checkSakujoDokaju(sampleDb(), sel(), false)).toEqual({
      ok: true, denpyoKey: "001-01-01", batchNo: 1, confirmMessage: sakujoConfirm(H0101, 1),
    });
    expect(sakujoConfirm(H0101, 1)).toBe("出荷No 001-01 の伝票No 1 のバッチ数 1 のバッチを削除します。よろしいですか？");
  });
  it("RULE-113 the batch number is parsed (' 01 ' -> 1, trimmed) and printed as an int", () => {
    expect(checkSakujoDokaju(sampleDb(), sel({ batchNo: " 01 " }), false)).toMatchObject({ ok: true, batchNo: 1, confirmMessage: sakujoConfirm(H0101, 1) });
  });
  it("RULE-113 another voucher / batch of the sample: 001-02-03 batch 1, 002-01-02 batch 2", () => {
    expect(checkSakujoDokaju(sampleDb(), sel({ denpyoKey: "001-02-03", batchNo: "1" }), false)).toMatchObject({ ok: true, batchNo: 1 });
    expect(checkSakujoDokaju(sampleDb(), sel({ denpyoKey: "002-01-02", batchNo: "2" }), false)).toMatchObject({
      ok: true, confirmMessage: sakujoConfirm("出荷No 002-01 の伝票No 2", 2),
    });
  });

  it("RULE-113 new-entry state is always refused, even if the batch exists", () => {
    expect(checkSakujoDokaju(sampleDb(), sel(), true)).toEqual(refuse);
  });
  it.each(["", "  ", "xx", "001-01", "001-01-01-01", "000-01-01", "001-00-01", "abc-01-01"])("RULE-113 voucher key '%s' empty / malformed -> refused", (key) => {
    expect(checkSakujoDokaju(sampleDb(), sel({ denpyoKey: key }), false)).toEqual(refuse);
  });
  it.each(["", " ", "abc", "100", "-1", "1.0", "１", "1a", "0", "00", "9", "3"])("RULE-113 batch number '%s' (not 1-2 ASCII digits, 0, or not registered) -> refused", (text) => {
    expect(checkSakujoDokaju(sampleDb(), sel({ batchNo: text }), false)).toEqual(refuse);
  });
  it("RULE-113 a voucher without that batch -> refused (001-02-03 has no batch 2)", () => {
    expect(checkSakujoDokaju(sampleDb(), sel({ denpyoKey: "001-02-03", batchNo: "2" }), false)).toEqual(refuse);
  });
  it("RULE-113 existence is per date: the same key and batch on a date without it -> refused", () => {
    expect(checkSakujoDokaju(sampleDb(), sel({ shukkaBi: "2026-12-05" }), false)).toEqual(refuse);
  });
  it("U-5 existence = T_DOKAJU only: a batch whose voucher is missing from T_JISSEKI is deletable by the service", () => {
    const db = miniDb();
    insBatch(db, BI, "009-01-01", 1, 1, "08:00", "1.00", [[4, "1", "1", null]]);
    expect(checkSakujoDokaju(db, sel({ denpyoKey: "009-01-01" }), false)).toMatchObject({
      ok: true, confirmMessage: sakujoConfirm("出荷No 009-01 の伝票No 1", 1),
    });
  });
  it("RULE-113 the guard writes nothing", () => {
    const db = sampleDb();
    checkSakujoDokaju(db, sel(), false);
    expect(countDokaju(db)).toBe(536);
  });
});

describe("deleteDokaju", () => {
  it("RULE-128 removes every row of exactly that batch (001-01-01 batch 1 had 9 bins); nothing else changes", () => {
    const db = sampleDb();
    const before = snapshotExcept(db, BI, "001-01-01", 1);
    deleteDokaju(db, BI, "001-01-01", 1);
    expect(rawGyo(db, BI, "001-01-01", 1)).toEqual([]);
    expect(countDokaju(db)).toBe(536 - 9);
    expect(snapshotExcept(db, BI, "001-01-01", 1)).toBe(before);
    expect(rawGyo(db, BI, "001-01-01", 2)).toHaveLength(9); // the sibling batch of the same voucher stays
  });
  it("RULE-113 deleting a batch that does not exist is a no-op (no guard inside the delete, no error)", () => {
    const db = sampleDb();
    deleteDokaju(db, BI, "001-01-01", 9);
    deleteDokaju(db, "2026-12-05", "001-01-01", 1);
    expect(countDokaju(db)).toBe(536);
  });
  it("RULE-113 deletes the batch of the given date only (same voucher key and batch number on 2026-12-02 stays)", () => {
    const db = sampleDb();
    const n = rawGyo(db, "2026-12-02", "001-01-01", 1).length;
    deleteDokaju(db, BI, "001-01-01", 1);
    expect(rawGyo(db, "2026-12-02", "001-01-01", 1)).toHaveLength(n);
  });
  it("RULE-112 afterwards the list has one row less and the screen shows the first remaining batch (state C)", () => {
    const db = sampleDb();
    deleteDokaju(db, BI, "001-01-01", 1);
    const r = getShukkaBi(db, BI);
    expect(r.ichiran).toHaveLength(12);
    expect([r.batch.isShinki, r.batch.denpyoKey, r.batch.batchNo]).toEqual([false, "001-01-01", "2"]);
  });
  it("RULE-112 deleting the last batch of the date -> state A (empty inputs), vouchers still in the combo", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[4, "1", "1", null]]);
    deleteDokaju(db, BI, "001-01-01", 1);
    const r = getShukkaBi(db, BI);
    expect(r.ichiran).toEqual([]);
    expect(r.shukkaList).toHaveLength(1);
    expect(r.batch).toMatchObject({ isShinki: false, denpyoKey: "", batchNo: "", ruikeiBatchNo: "", rows: [] });
    expect(r.batch.controls).toEqual({ denpyoEnabled: false, batchNoReadOnly: true, ruikeiBatchNoReadOnly: true, keiryoJikokuReadOnly: false, neriRyoReadOnly: false });
  });
  it("RULE-033 after deleting the day's last number (13) the next cumulative number is 13 again; the deleted batch can no longer be deleted", () => {
    const db = sampleDb();
    deleteDokaju(db, BI, "002-01-02", 2); // cumulative 13 was the day's max
    expect(checkSakujoDokaju(db, sel({ denpyoKey: "002-01-02", batchNo: "2" }), false)).toEqual(refuse);
    expect(getNextRuikeiBatchNo(db, BI)).toBe(13);
    expect(getShukkaBi(db, BI).ichiran).toHaveLength(12);
  });
});
