// FrmDokaju duplicate checks and the whole pre-confirm sequence.
//   checkBatchNoJufuku(db, input, isShinki)          V20  (new only)           RULE-099
//   checkRuikeiBatchNoJufuku(db, input, isShinki)    V21                      RULE-100
//   kakuninTorokuDokaju(db, input, rows, isShinki) -> { ok:true, confirmMessage } | { ok:false, error }   RULE-112, 055, 056, 057, 099, 100
// Oracle: Toroku D:197-222 (order V1 -> header -> grid -> V20 -> V21 -> Confirm default Yes), CheckBatchNoJufuku D:522-538,
// CheckRuikeiBatchNoJufuku D:544-562, SQL S7/S8/S9/S10/S11 (DD:80-143), DenpyoKey.Hyoji SK:96-97.
// Sample facts (hand-read from DIS:304-618): on 2026-12-01 the cumulative numbers 1..13 are used; voucher 001-01-01 has batches 1,2;
// number 5 belongs to 001-02-01 batch 1, number 11 to 001-02-03 batch 1; the next cumulative number is 14.
import { describe, expect, it } from "vitest";
import { checkBatchNoJufuku, checkRuikeiBatchNoJufuku, kakuninTorokuDokaju } from "../main/index";
import {
  batchJufukuMessage, BI, grid, input, insBatch, insJisseki, miniDb, MSG, okGrid, ruikeiJufukuMessage, sampleDb, snapshotAll, torokuConfirm,
  type Gyo,
} from "./support";

const H0101 = "出荷No 001-01 の伝票No 1";

describe("V20 batch number already used in the voucher (new only)", () => {
  it("RULE-099 new, 001-01-01 batch 1 exists -> message with the voucher name and the next number 3", () => {
    expect(checkBatchNoJufuku(sampleDb(), input({ batchNo: "1" }), true)).toEqual({
      field: "batchNo", message: batchJufukuMessage(H0101, 1, 3),
    });
  });
  it("RULE-099 the number in the message is the parsed int ('02' -> 2)", () => {
    expect(checkBatchNoJufuku(sampleDb(), input({ batchNo: "02" }), true)?.message).toBe(batchJufukuMessage(H0101, 2, 3));
  });
  it("RULE-099 a free batch number passes", () => {
    expect(checkBatchNoJufuku(sampleDb(), input({ batchNo: "3" }), true)).toBeNull();
  });
  it("RULE-099 the same batch number on ANOTHER voucher is fine (001-01-02 also has batch 1; 001-02-03 has only batch 1 -> 2 is free)", () => {
    expect(checkBatchNoJufuku(sampleDb(), input({ denpyoKey: "001-02-03", batchNo: "2" }), true)).toBeNull();
  });
  it("RULE-099 update state: never checked, even when the batch exists (it is the batch being edited)", () => {
    expect(checkBatchNoJufuku(sampleDb(), input({ batchNo: "1" }), false)).toBeNull();
  });
  it("RULE-033 the 'next number' is max + 1, gaps are not filled (batches 1 and 3 -> next 4)", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[4, "1", "1", null]]);
    insBatch(db, BI, "001-01-01", 3, 2, "08:10", "1.00", [[4, "1", "1", null]]);
    expect(checkBatchNoJufuku(db, input({ batchNo: "3" }), true)?.message).toBe(batchJufukuMessage(H0101, 3, 4));
    expect(checkBatchNoJufuku(db, input({ batchNo: "2" }), true)).toBeNull();
  });
});

describe("V21 cumulative batch number already used by another batch of the same date", () => {
  it("RULE-100 new batch, number 5 is used by 001-02-01 -> names that voucher, next number 14", () => {
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ ruikeiBatchNo: "5" }), true)).toEqual({
      field: "ruikeiBatchNo", message: ruikeiJufukuMessage(5, "出荷No 001-02 の伝票No 1", 14),
    });
  });
  it("RULE-100 number 11 belongs to 001-02-03 (voucher No 3)", () => {
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ ruikeiBatchNo: "11" }), true)?.message).toBe(ruikeiJufukuMessage(11, "出荷No 001-02 の伝票No 3", 14));
  });
  it("RULE-100 the number in the message is the parsed int ('005' -> 5)", () => {
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ ruikeiBatchNo: "005" }), true)?.message).toBe(ruikeiJufukuMessage(5, "出荷No 001-02 の伝票No 1", 14));
  });
  it("RULE-100 a free number (14) passes; 13 (the last used) does not", () => {
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ ruikeiBatchNo: "14" }), true)).toBeNull();
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ ruikeiBatchNo: "13" }), true)?.message).toBe(ruikeiJufukuMessage(13, "出荷No 002-01 の伝票No 2", 14));
  });
  it("RULE-100 the check is per shipment date: 2026-12-02 uses 1..12, so 13 is free there", () => {
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ shukkaBi: "2026-12-02", ruikeiBatchNo: "13" }), true)).toBeNull();
    expect(checkRuikeiBatchNoJufuku(sampleDb(), input({ shukkaBi: "2026-12-02", ruikeiBatchNo: "12" }), true)?.message).toBe(
      ruikeiJufukuMessage(12, "出荷No 003-01 の伝票No 2", 13),
    );
  });

  describe("old-DB situation: several batches share a number (custom DB)", () => {
    // A = 001-01-01 batch 1 (7), B = 001-01-02 batch 1 (7), C = 001-01-02 batch 2 (9), D = 001-01-01 batch 2 (no number)
    const g: readonly Gyo[] = [[4, "1", "1", null]];
    const setup = () => {
      const db = miniDb();
      insJisseki(db, BI, "001-01-02", { keiyaku: "K001", haigo: "A04163" });
      insBatch(db, BI, "001-01-01", 1, 7, "08:00", "1.00", g);
      insBatch(db, BI, "001-01-02", 1, 7, "08:05", "1.00", g);
      insBatch(db, BI, "001-01-02", 2, 9, "08:10", "1.00", g);
      insBatch(db, BI, "001-01-01", 2, null, "08:15", "1.00", g);
      return db;
    };
    const A = { denpyoKey: "001-01-01", batchNo: "1" };

    it("RULE-100 update, number unchanged (still 7 in the DB) -> not checked although B also uses 7", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "7" }), false)).toBeNull();
    });
    it("RULE-100 update, number changed to a free one (8) -> passes", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "8" }), false)).toBeNull();
    });
    it("RULE-100 update, number changed to one used by C (9) -> error naming C, next 10", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "9" }), false)?.message).toBe(
        ruikeiJufukuMessage(9, "出荷No 001-01 の伝票No 2", 10),
      );
    });
    it("RULE-100 update, '007' equals the stored 7 (compared as int) -> not checked", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "007" }), false)).toBeNull();
    });
    it("RULE-100 update, the batch's stored number is NULL: a typed number is always checked (NULL never equals it)", () => {
      const d = { denpyoKey: "001-01-01", batchNo: "2" };
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...d, ruikeiBatchNo: "7" }), false)?.message).toBe(
        ruikeiJufukuMessage(7, "出荷No 001-01 の伝票No 1", 10),
      );
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...d, ruikeiBatchNo: "20" }), false)).toBeNull();
    });
    it("RULE-100 new: when several batches use the number, the first by (SHUKKA_NO, EDABAN, RUIKEI_DAISU) is named (A, not B)", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ denpyoKey: "001-01-02", batchNo: "5", ruikeiBatchNo: "7" }), true)?.message).toBe(
        ruikeiJufukuMessage(7, "出荷No 001-01 の伝票No 1", 10),
      );
    });
    it("RULE-100 new: the batch with the same (voucher, batch number) is excluded from the count (it is 'myself'), the others are not", () => {
      // new input = A's key + batch 1 with number 7: A excluded, B still uses 7 -> names B (voucher No 2)
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "7" }), true)?.message).toBe(
        ruikeiJufukuMessage(7, "出荷No 001-01 の伝票No 2", 10),
      );
    });
    it("RULE-100 another date has no conflict with the same number", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ shukkaBi: "2026-12-02", ruikeiBatchNo: "7" }), true)).toBeNull();
    });
    it("RULE-033 next cumulative number = max + 1 = 10 (gap 8 not filled); a day without batches -> 1", () => {
      expect(checkRuikeiBatchNoJufuku(setup(), input({ ...A, ruikeiBatchNo: "9" }), false)?.message).toContain("次の番号は 10）");
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 5, "08:00", "1.00", g);
      expect(checkRuikeiBatchNoJufuku(db, input({ batchNo: "2", ruikeiBatchNo: "5" }), true)?.message).toContain("次の番号は 6）");
    });
  });
});

describe("kakuninTorokuDokaju: order V1 -> header -> grid -> V20 -> V21 -> confirm text", () => {
  const rows = okGrid();
  it("RULE-112 new batch, everything valid -> confirm text (default button Yes)", () => {
    expect(kakuninTorokuDokaju(sampleDb(), input(), rows, true)).toEqual({ ok: true, confirmMessage: torokuConfirm(H0101, 3, 14, true) });
    expect(torokuConfirm(H0101, 3, 14, true)).toBe("出荷No 001-01 の伝票No 1 にバッチ数 3（当日累計 14）を追加します。よろしいですか？");
  });
  it("RULE-112 update of a registered batch -> '…の…を更新します'", () => {
    const i = input({ batchNo: "1", ruikeiBatchNo: "1" });
    expect(kakuninTorokuDokaju(sampleDb(), i, rows, false)).toEqual({
      ok: true, confirmMessage: "出荷No 001-01 の伝票No 1 のバッチ数 1（当日累計 1）を更新します。よろしいですか？",
    });
  });
  it("RULE-112 leading zeros are dropped in the message ('03' / '014' -> 3 / 14); spaces are trimmed", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ batchNo: " 03 ", ruikeiBatchNo: "014" }), rows, true);
    expect(r).toEqual({ ok: true, confirmMessage: torokuConfirm(H0101, 3, 14, true) });
  });
  it("RULE-112 update of a batch that is not in the DB passes V20 (not checked) and V21 (current number NULL, 14 is free)", () => {
    expect(kakuninTorokuDokaju(sampleDb(), input(), rows, false)).toEqual({ ok: true, confirmMessage: torokuConfirm(H0101, 3, 14, false) });
  });
  it("RULE-055 V1 first: no voucher chosen (state A) -> error on the combo even if everything else is wrong", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ denpyoKey: "", ruikeiBatchNo: "" }), grid(), true);
    expect(r).toEqual({ ok: false, error: { field: "denpyoKey", message: MSG.denpyoRequired } });
  });
  it("RULE-056 header error beats a grid error", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ neriRyo: "0" }), grid(), true);
    expect(r).toEqual({ ok: false, error: { field: "neriRyo", message: MSG.neriPositive } });
  });
  it("RULE-057 grid error beats V20 and V21 (batch 1 and number 5 are both taken)", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ batchNo: "1", ruikeiBatchNo: "5" }), grid(), true);
    expect(r).toEqual({ ok: false, error: { field: "meisai", message: MSG.noInput, row: 0, column: "setteiChi" } });
  });
  it("RULE-099 V20 beats V21 (both taken)", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ batchNo: "1", ruikeiBatchNo: "5" }), rows, true);
    expect(r).toEqual({ ok: false, error: { field: "batchNo", message: batchJufukuMessage(H0101, 1, 3) } });
  });
  it("RULE-100 V21 alone", () => {
    const r = kakuninTorokuDokaju(sampleDb(), input({ ruikeiBatchNo: "5" }), rows, true);
    expect(r).toEqual({ ok: false, error: { field: "ruikeiBatchNo", message: ruikeiJufukuMessage(5, "出荷No 001-02 の伝票No 1", 14) } });
  });
  it("RULE-112 declined/failed checks write nothing", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    kakuninTorokuDokaju(db, input({ batchNo: "1" }), rows, true);
    kakuninTorokuDokaju(db, input(), rows, true);
    expect(snapshotAll(db)).toBe(before);
  });
});
