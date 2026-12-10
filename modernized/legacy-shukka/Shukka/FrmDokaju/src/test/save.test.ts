// FrmDokaju save: saveDokaju(db, input, rows, isShinki) -> { ok: true, denpyoKey, batchNo }, or THROWS an Error (message = the legacy
// InvalidOperationException text; the screen shows "登録できませんでした。\n\n詳細: {message}").
//   RULE-128 (replace-all of the batch's bin rows, batch-level values on every row), RULE-162 (rows with blank settei are not saved),
//   RULE-099 / RULE-100 (re-check inside the transaction), RULE-112 (new vs update), RULE-134 / U-9, U-1 / U-2 (displayed, rounded values are what gets saved),
//   U-4 (rows of bins that are not in M_BIN disappear), RULE-116-style atomicity (one transaction).
// Oracle: SaveBatch DD:163-186, CheckBatchBangou DD:191-213, GetBatchData D:667-677, GetMeisaiData D:682-701 (rows with blank settei skipped),
// DbAccess.P DA:58-69 (decimal -> its own text, scale kept; null -> NULL), NC:85-102 ToDecimal / ToInt, RunInTransaction DA:167-181.
// The service does NOT re-run the screen checks (V1-V21): like the legacy it expects them to have been run by kakuninTorokuDokaju (README).
// Storage forms: SETTEI/KEIRYO/HYOMENSUI/NERI = decimal.Parse(text) printed back (leading zeros vanish, written scale kept); RUIKEI_BATCH_NO and BATCH_NO INTEGER;
// KEIRYO_JIKOKU the Trim-ed text; blank rate -> NULL.
import { describe, expect, it } from "vitest";
import { getBatch, getBatchIchiran, getNextRuikeiBatchNo, kakuninTorokuDokaju, saveDokaju } from "../main/index";
import { SAMPLE_BATCHES } from "./sampleExpected";
import {
  BI, countDokaju, grid, input, insBatch, insBin, insJisseki, miniDb, MINI_BINS, mk, rawBatch, rawGyo, sampleDb, snapshotAll, snapshotExcept,
} from "./support";

const H0101 = "出荷No 001-01 の伝票No 1";

describe("saveDokaju: new batch (INSERT of one row per bin with input)", () => {
  it("RULE-128 stores the batch-level values on every row, only for bins with settei, and returns the saved key", () => {
    const db = sampleDb();
    const rows = grid({
      8: { setteiChi: "614", keiryoChi: "614" }, 7: { setteiChi: "273.1", keiryoChi: "269.7" },
      4: { setteiChi: "698", keiryoChi: "693", hyomensuiRitsu: "2.6" }, 11: { setteiChi: "6.14", keiryoChi: "6.08" },
    });
    expect(saveDokaju(db, input(), rows, true)).toEqual({ ok: true, denpyoKey: "001-01-01", batchNo: 3 });
    expect(rawBatch(db, BI, "001-01-01", 3)).toEqual([
      { BIN_NO: 4, RUIKEI_BATCH_NO: 14, KEIRYO_JIKOKU: "09:30", NERI_RYO: "1.50", SETTEI_CHI: "698", KEIRYO_CHI: "693", HYOMENSUI_RITSU: "2.6" },
      { BIN_NO: 7, RUIKEI_BATCH_NO: 14, KEIRYO_JIKOKU: "09:30", NERI_RYO: "1.50", SETTEI_CHI: "273.1", KEIRYO_CHI: "269.7", HYOMENSUI_RITSU: null },
      { BIN_NO: 8, RUIKEI_BATCH_NO: 14, KEIRYO_JIKOKU: "09:30", NERI_RYO: "1.50", SETTEI_CHI: "614", KEIRYO_CHI: "614", HYOMENSUI_RITSU: null },
      { BIN_NO: 11, RUIKEI_BATCH_NO: 14, KEIRYO_JIKOKU: "09:30", NERI_RYO: "1.50", SETTEI_CHI: "6.14", KEIRYO_CHI: "6.08", HYOMENSUI_RITSU: null },
    ]);
    expect(countDokaju(db)).toBe(536 + 4);
  });
  it("RULE-128 other batches and the vouchers are untouched", () => {
    const db = sampleDb();
    const before = snapshotExcept(db, BI, "001-01-01", 3);
    saveDokaju(db, input(), grid({ 4: { setteiChi: "1", keiryoChi: "1" } }), true);
    expect(snapshotExcept(db, BI, "001-01-01", 3)).toBe(before);
  });
  it("RULE-128 storage forms: numbers in their decimal.ToString form (zeros dropped, scale kept), INTEGER numbers, trimmed time, blank rate -> NULL", () => {
    const db = miniDb();
    const rows = grid({
      1: { setteiChi: "0614", keiryoChi: "614.0", hyomensuiRitsu: "02" },
      4: { setteiChi: "5", keiryoChi: " 5 ", hyomensuiRitsu: "2.0" },
      7: { setteiChi: "300.5", keiryoChi: "0.0", hyomensuiRitsu: " " },
      11: { setteiChi: "6.10", keiryoChi: "6.1", hyomensuiRitsu: "0" },
    }, MINI_BINS);
    saveDokaju(db, input({ ruikeiBatchNo: "014", batchNo: " 03 ", keiryoJikoku: " 09:30 ", neriRyo: "01.5" }), rows, true);
    expect(rawGyo(db, BI, "001-01-01", 3)).toEqual([
      [1, "614", "614.0", "2"], [4, "5", "5", "2.0"], [7, "300.5", "0.0", null], [11, "6.10", "6.1", "0"],
    ]);
    const r = rawBatch(db, BI, "001-01-01", 3)[0];
    expect([r?.RUIKEI_BATCH_NO, r?.KEIRYO_JIKOKU, r?.NERI_RYO]).toEqual([14, "09:30", "1.5"]);
  });
  it.each([["2", "2"], ["2.00", "2.00"], ["02.5", "2.5"], ["0.05", "0.05"], ["99.99", "99.99"]])("RULE-128 amount '%s' is stored as '%s'", (typed, stored) => {
    const db = miniDb();
    saveDokaju(db, input({ ruikeiBatchNo: "1", batchNo: "1", neriRyo: typed }), grid({ 4: { setteiChi: "1", keiryoChi: "1" } }, MINI_BINS), true);
    expect(rawBatch(db, BI, "001-01-01", 1)[0]?.NERI_RYO).toBe(stored);
  });
  it("RULE-162 a row whose settei is blank is not saved even if it holds a rate", () => {
    const db = miniDb();
    saveDokaju(db, input({ ruikeiBatchNo: "1", batchNo: "1" }), grid({ 1: { setteiChi: "9", keiryoChi: "9" }, 4: { hyomensuiRitsu: "2.5" } }, MINI_BINS), true);
    expect(rawGyo(db, BI, "001-01-01", 1)).toEqual([[1, "9", "9", null]]);
  });
  it("RULE-112 after saving, the batch is in the list at its time position and can be read back", () => {
    const db = sampleDb();
    saveDokaju(db, input({ keiryoJikoku: "08:00" }), grid({ 4: { setteiChi: "698", keiryoChi: "693" } }), true);
    const ichiran = getBatchIchiran(db, BI);
    expect(ichiran).toHaveLength(14);
    expect([ichiran[0]?.denpyoKey, ichiran[0]?.batchNo, ichiran[0]?.ruikeiBatchNo, ichiran[0]?.neriRyo]).toEqual(["001-01-01", 3, 14, "1.50"]);
    const h = getBatch(db, BI, "001-01-01", 3);
    expect([h.ruikeiBatchNo, h.keiryoJikoku, h.neriRyo, h.rows.find((r) => r.binNo === 4)?.setteiChi]).toEqual(["14", "08:00", "1.50", "698"]);
    expect(getNextRuikeiBatchNo(db, BI)).toBe(15);
  });
});

describe("saveDokaju: update = replace all rows of the batch (RULE-128)", () => {
  it("RULE-128 rows blanked on the screen disappear; remaining rows get the new batch-level values", () => {
    const db = sampleDb(); // 001-01-01 batch 1 had 9 bins
    expect(rawGyo(db, BI, "001-01-01", 1)).toHaveLength(9);
    const before = snapshotExcept(db, BI, "001-01-01", 1);
    const rows = grid({ 4: { setteiChi: "700", keiryoChi: "695", hyomensuiRitsu: "2.6" }, 8: { setteiChi: "615", keiryoChi: "614" } });
    const i = input({ batchNo: "1", ruikeiBatchNo: "1", keiryoJikoku: "08:13", neriRyo: "2.25" });
    expect(saveDokaju(db, i, rows, false)).toEqual({ ok: true, denpyoKey: "001-01-01", batchNo: 1 });
    expect(rawBatch(db, BI, "001-01-01", 1)).toEqual([
      { BIN_NO: 4, RUIKEI_BATCH_NO: 1, KEIRYO_JIKOKU: "08:13", NERI_RYO: "2.25", SETTEI_CHI: "700", KEIRYO_CHI: "695", HYOMENSUI_RITSU: "2.6" },
      { BIN_NO: 8, RUIKEI_BATCH_NO: 1, KEIRYO_JIKOKU: "08:13", NERI_RYO: "2.25", SETTEI_CHI: "615", KEIRYO_CHI: "614", HYOMENSUI_RITSU: null },
    ]);
    expect(snapshotExcept(db, BI, "001-01-01", 1)).toBe(before);
  });
  it("RULE-128 changing the cumulative number rewrites it on every row (3 -> 20)", () => {
    const db = sampleDb();
    const i = input({ batchNo: "1", ruikeiBatchNo: "20" });
    saveDokaju(db, i, grid({ 4: { setteiChi: "1", keiryoChi: "1" }, 8: { setteiChi: "2", keiryoChi: "2" } }), false);
    expect(rawBatch(db, BI, "001-01-01", 1).map((r) => r.RUIKEI_BATCH_NO)).toEqual([20, 20]);
  });
  it("RULE-128 every one of the 66 sample batches survives 'load -> save unchanged' byte for byte (display text = stored text)", () => {
    const db = sampleDb();
    for (const b of SAMPLE_BATCHES) {
      const before = JSON.stringify(rawBatch(db, b[0], b[1], b[2]));
      const h = getBatch(db, b[0], b[1], b[2]);
      const i = { shukkaBi: b[0], denpyoKey: b[1], ruikeiBatchNo: h.ruikeiBatchNo, batchNo: h.batchNo, keiryoJikoku: h.keiryoJikoku, neriRyo: h.neriRyo };
      expect(kakuninTorokuDokaju(db, i, h.rows, false).ok).toBe(true);
      saveDokaju(db, i, h.rows, false);
      expect(JSON.stringify(rawBatch(db, b[0], b[1], b[2]))).toBe(before);
    }
    expect(countDokaju(db)).toBe(536);
  });
  it("U-4 a registered row of a bin that is not in M_BIN is not shown, so saving what is shown deletes it", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[4, "5", "5", null], [30, "9", "9", null]]); // bin 30: no M_BIN row
    const h = getBatch(db, BI, "001-01-01", 1);
    expect(h.rows.map((r) => r.binNo)).toEqual([...MINI_BINS]);
    saveDokaju(db, { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: "1", batchNo: "1", keiryoJikoku: "08:00", neriRyo: "1.00" }, h.rows, false);
    expect(rawGyo(db, BI, "001-01-01", 1)).toEqual([[4, "5", "5", null]]);
  });
  it("U-1 / U-2 the rounded display text is what is saved: stored rate 2.34 and amount 1.754 become 2.3 and 1.75", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.754", [[1, "9", "9", "2.34"]]);
    const h = getBatch(db, BI, "001-01-01", 1);
    saveDokaju(db, { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: h.ruikeiBatchNo, batchNo: "1", keiryoJikoku: h.keiryoJikoku, neriRyo: h.neriRyo }, h.rows, false);
    const r = rawBatch(db, BI, "001-01-01", 1)[0];
    expect([r?.HYOMENSUI_RITSU, r?.NERI_RYO]).toEqual(["2.3", "1.75"]);
  });
  it("U-9 a rate stored on a non-aggregate bin (read-only cell) is shown and saved back unchanged", () => {
    const db = miniDb();
    insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[8, "300", "301", "2.5"]]);
    const h = getBatch(db, BI, "001-01-01", 1);
    saveDokaju(db, { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: "1", batchNo: "1", keiryoJikoku: "08:00", neriRyo: "1.00" }, h.rows, false);
    expect(rawGyo(db, BI, "001-01-01", 1)).toEqual([[8, "300", "301", "2.5"]]);
  });
  it("RULE-112 'update' of a batch that does not exist inserts it (the delete finds nothing; no existence check in the update path)", () => {
    const db = sampleDb();
    saveDokaju(db, input(), grid({ 4: { setteiChi: "1", keiryoChi: "1" } }), false);
    expect(rawGyo(db, BI, "001-01-01", 3)).toEqual([[4, "1", "1", null]]);
  });
  it("RULE-100 update with the cumulative number unchanged is not re-checked although another batch holds the same number (old DB)", () => {
    const db = miniDb();
    insJisseki(db, BI, "001-01-02");
    insBatch(db, BI, "001-01-01", 1, 7, "08:00", "1.00", [[4, "1", "1", null]]);
    insBatch(db, BI, "001-01-02", 1, 7, "08:05", "1.00", [[4, "1", "1", null]]);
    const i = input({ batchNo: "1", ruikeiBatchNo: "7", neriRyo: "2.00" });
    expect(saveDokaju(db, i, grid({ 4: { setteiChi: "2", keiryoChi: "2" } }, MINI_BINS), false).ok).toBe(true);
    expect(rawBatch(db, BI, "001-01-01", 1)[0]?.NERI_RYO).toBe("2.00");
  });
});

describe("saveDokaju: the transaction re-checks (throw, nothing written)", () => {
  const okRows = () => grid({ 4: { setteiChi: "698", keiryoChi: "693" } });
  const throwsUnchanged = (db: ReturnType<typeof sampleDb>, message: string, run: () => unknown) => {
    const before = snapshotAll(db);
    expect(run).toThrow(message);
    expect(snapshotAll(db)).toBe(before);
  };

  it("RULE-099 no voucher in T_JISSEKI for the key -> '…（出荷日 …）の出荷実績がありません。'", () => {
    const db = sampleDb();
    throwsUnchanged(db, "出荷No 009-01 の伝票No 1（出荷日 2026-12-01）の出荷実績がありません。", () =>
      saveDokaju(db, input({ denpyoKey: "009-01-01" }), okRows(), true));
  });
  it("RULE-099 the voucher check also applies to an update (no vouchers on that date)", () => {
    const db = sampleDb();
    throwsUnchanged(db, "出荷No 001-01 の伝票No 1（出荷日 2026-12-05）の出荷実績がありません。", () =>
      saveDokaju(db, input({ shukkaBi: "2026-12-05" }), okRows(), false));
  });
  it("RULE-099 new batch whose number is already in the voucher", () => {
    const db = sampleDb();
    throwsUnchanged(db, `バッチ数 1 は、${H0101} ですでに使っています。`, () => saveDokaju(db, input({ batchNo: "1" }), okRows(), true));
  });
  it("RULE-100 cumulative number used by another batch of the date (new)", () => {
    const db = sampleDb();
    throwsUnchanged(db, "当日累計バッチ数 5 は、同じ出荷日の 出荷No 001-02 の伝票No 1 で使っています。", () =>
      saveDokaju(db, input({ ruikeiBatchNo: "5" }), okRows(), true));
  });
  it("RULE-100 cumulative number changed to a used one (update)", () => {
    const db = sampleDb();
    throwsUnchanged(db, "当日累計バッチ数 11 は、同じ出荷日の 出荷No 001-02 の伝票No 3 で使っています。", () =>
      saveDokaju(db, input({ batchNo: "1", ruikeiBatchNo: "11" }), okRows(), false));
  });
  it("RULE-099 order inside the transaction: voucher missing, then batch number, then cumulative number", () => {
    const db = sampleDb();
    throwsUnchanged(db, "の出荷実績がありません。", () => saveDokaju(db, input({ denpyoKey: "009-01-01", batchNo: "1", ruikeiBatchNo: "5" }), okRows(), true));
    throwsUnchanged(db, "バッチ数 1 は、", () => saveDokaju(db, input({ batchNo: "1", ruikeiBatchNo: "5" }), okRows(), true));
  });
  it("RULE-099 the message uses the parsed numbers ('01' -> 1, '005' -> 5)", () => {
    const db = sampleDb();
    throwsUnchanged(db, "バッチ数 1 は、", () => saveDokaju(db, input({ batchNo: "01" }), okRows(), true));
    throwsUnchanged(db, "当日累計バッチ数 5 は、", () => saveDokaju(db, input({ ruikeiBatchNo: "005" }), okRows(), true));
  });
  it("RULE-128 no row with a settei -> '登録するビンがありません。', raised before the transaction (even for a missing voucher)", () => {
    const db = sampleDb();
    throwsUnchanged(db, "登録するビンがありません。", () => saveDokaju(db, input(), grid(), true));
    throwsUnchanged(db, "登録するビンがありません。", () => saveDokaju(db, input({ denpyoKey: "009-01-01" }), grid(), true));
  });
  it("RULE-099 the check at confirm time and the check at save time are separate: a batch registered in between is caught at save", () => {
    const db = sampleDb();
    expect(kakuninTorokuDokaju(db, input(), okRows(), true).ok).toBe(true);
    insBatch(db, BI, "001-01-01", 3, 14, "09:00", "1.00", [[4, "1", "1", null]]); // someone else saves batch 3 meanwhile
    throwsUnchanged(db, `バッチ数 3 は、${H0101} ですでに使っています。`, () => saveDokaju(db, input(), okRows(), true));
  });
  it("RULE-128 delete + insert is one transaction: an INSERT failure (same bin twice) rolls back the delete, the old batch stays intact", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const dup = [mk(4, { setteiChi: "1", keiryoChi: "1" }), mk(4, { setteiChi: "2", keiryoChi: "2" })];
    expect(() => saveDokaju(db, input({ batchNo: "1", ruikeiBatchNo: "1" }), dup, false)).toThrow();
    expect(snapshotAll(db)).toBe(before);
    expect(rawGyo(db, BI, "001-01-01", 1)).toHaveLength(9);
  });
  it("RULE-128 a bin without an M_BIN row can be saved (no master check at save; the PK is the only constraint)", () => {
    const db = miniDb();
    insBin(db, 40, 4, "新砂", 0, 1, "S9");
    saveDokaju(db, { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: "1", batchNo: "1", keiryoJikoku: "08:00", neriRyo: "1.00" },
      [mk(99, { setteiChi: "1", keiryoChi: "1" })], true);
    expect(rawGyo(db, BI, "001-01-01", 1)).toEqual([[99, "1", "1", null]]);
  });
});
