// FrmDokaju screen states and what each state shows (the service returns the values, the screen layer applies them).
//   getShukkaBi(db, shukkaBi)                    Load / date change      -> state C (first batch) or state A
//   getBatch(db, shukkaBi, denpyoKey, batchNo)   list row selected / after save -> state C
//   getShinkiBatch(db, shukkaBi, denpyoKey)      「新規」                -> state B, or the V22 error
//   changeShinkiShukka(db, shukkaBi, denpyoKey, isShinki)  voucher combo changed by the user
//   RULE-112 (lifecycle, states), RULE-055 (V22), RULE-188 (bins shown), RULE-134 (rate cell read-only unless aggregate), RULE-033, RULE-034
// Oracle: ShowShukkaBi D:261-283, ShowBatch D:378-391, ShowShinkiBatch D:397-413, ChangeShinkiShukka D:418-426, ClearBatch D:429-442,
// ShowMeisai D:449-477, GetMeisai DD:62-71, GU:215-220 SetSuchiCell (display digits = max(KEIRYO_KETA, real decimals of the value); text kept as the "tag"),
// NC:140-143 FormatSuchi, btnShinki_Click D:143-159 (V22).
// controls (D / README): which inputs are locked. State A: voucher combo disabled, batch no + cumulative no read-only; time and amount boxes are
// NOT touched by ClearBatch (D:429-442) so they stay editable (U-10). State B: combo enabled, all boxes editable. State C: combo disabled,
// batch no read-only, cumulative no editable (D:380-388).
import { describe, expect, it } from "vitest";
import { changeShinkiShukka, getBatch, getShinkiBatch, getShukkaBi, kakuninTorokuDokaju, type MeisaiRow } from "../main/index";
import { SAMPLE_BATCHES, SAMPLE_ICHIRAN, type SampleBatch } from "./sampleExpected";
import {
  ALL_BINS, BI, deleteBin, grid, input, insBatch, insBin, insJisseki, miniDb, MINI_BINS, mk, MSG, sampleDb, SAMPLE_BINS, setBinShiyo, snapshotAll,
} from "./support";

const STATE_A = { denpyoEnabled: false, batchNoReadOnly: true, ruikeiBatchNoReadOnly: true, keiryoJikokuReadOnly: false, neriRyoReadOnly: false };
const STATE_B = { denpyoEnabled: true, batchNoReadOnly: false, ruikeiBatchNoReadOnly: false, keiryoJikokuReadOnly: false, neriRyoReadOnly: false };
const STATE_C = { denpyoEnabled: false, batchNoReadOnly: true, ruikeiBatchNoReadOnly: false, keiryoJikokuReadOnly: false, neriRyoReadOnly: false };

const EMPTY_BATCH = {
  isShinki: false, controls: STATE_A, denpyoKey: "", shukkaJoho: "", batchNo: "", ruikeiBatchNo: "", keiryoJikoku: "", neriRyo: "", rows: [],
};

/** The 13 rows the screen shows for a sample batch (blank for bins the batch does not use). Display text = stored text in the sample (digits match the bins). */
function sampleRows(b: SampleBatch): MeisaiRow[] {
  return ALL_BINS.map((bin) => {
    const i = b[6].indexOf(bin);
    return mk(bin, i < 0 ? {} : { setteiChi: b[7][i] ?? "", keiryoChi: b[8][i] ?? "", hyomensuiRitsu: b[9][i] ?? "" });
  });
}
const sampleBatch = (bi: string, key: string, n: number): SampleBatch =>
  SAMPLE_BATCHES.find((b) => b[0] === bi && b[1] === key && b[2] === n) as SampleBatch;

describe("state A: a date without batches (RULE-112: 'opening a date with no batches clears and disables the inputs')", () => {
  it("RULE-112 date without vouchers or batches (sample 2026-12-05)", () => {
    expect(getShukkaBi(sampleDb(), "2026-12-05")).toEqual({ shukkaBi: "2026-12-05", shukkaList: [], ichiran: [], batch: EMPTY_BATCH });
  });
  it("RULE-112 vouchers but no batches: the combo list is filled, the list is empty, inputs are in state A", () => {
    const r = getShukkaBi(miniDb(), BI);
    expect(r.shukkaList.map((s) => s.denpyoKey)).toEqual(["001-01-01"]);
    expect(r.ichiran).toEqual([]);
    expect(r.batch).toEqual(EMPTY_BATCH);
  });
  it("U-10 state A leaves the time and amount boxes editable (not read-only); only combo / batch no / cumulative no are locked", () => {
    const c = getShukkaBi(miniDb(), BI).batch.controls;
    expect(c).toEqual(STATE_A);
    expect([c.keiryoJikokuReadOnly, c.neriRyoReadOnly]).toEqual([false, false]);
  });
  it("RULE-055 registering from state A stops at V1 (no voucher selected), whatever was typed", () => {
    const r = kakuninTorokuDokaju(miniDb(), input({ denpyoKey: "", ruikeiBatchNo: "1", batchNo: "1" }), grid({ 4: { setteiChi: "1", keiryoChi: "1" } }), false);
    expect(r).toEqual({ ok: false, error: { field: "denpyoKey", message: MSG.denpyoRequired } });
  });
  it("U-16 list has a row but its voucher key cannot be parsed (SHUKKA_NO = 0 -> '000-01-01') -> state A although the list is not empty", () => {
    const db = miniDb();
    insJisseki(db, BI, "000-01-01");
    insBatch(db, BI, "000-01-01", 1, 1, "08:00", "1.00", [[4, "1", "1", null]]);
    const r = getShukkaBi(db, BI);
    expect(r.ichiran).toHaveLength(1);
    expect(r.batch).toEqual(EMPTY_BATCH);
  });
});

describe("state C on load / date change: the earliest batch of the date is shown", () => {
  it("RULE-112 2026-12-07: first row 001-01-01 batch 1 (08:21, cumulative 1, 1.50 m3) with all 13 bins, voucher text, state C", () => {
    const r = getShukkaBi(sampleDb(), "2026-12-07");
    expect(r.ichiran).toHaveLength(13);
    expect(r.batch).toEqual({
      isShinki: false, controls: STATE_C, denpyoKey: "001-01-01", shukkaJoho: "配合 A05301　製造量 3.00 m³", batchNo: "1", ruikeiBatchNo: "1",
      keiryoJikoku: "08:21", neriRyo: "1.50", rows: sampleRows(sampleBatch("2026-12-07", "001-01-01", 1)),
    });
  });
  it.each(Object.keys(SAMPLE_ICHIRAN))("RULE-112 %s: the batch shown is the first row of the list", (d) => {
    const first = (SAMPLE_ICHIRAN[d] ?? [])[0];
    const r = getShukkaBi(sampleDb(), d);
    expect([r.batch.denpyoKey, r.batch.batchNo, r.batch.ruikeiBatchNo, r.batch.keiryoJikoku, r.batch.neriRyo]).toEqual([
      first?.[2], String(first?.[5]), String(first?.[1]), first?.[0], first?.[9],
    ]);
  });
  it("RULE-112 the list and the combo are the same data as getBatchIchiran / getShukkaList", () => {
    const r = getShukkaBi(sampleDb(), "2026-12-03");
    expect(r.ichiran).toHaveLength(13);
    expect(r.shukkaList).toHaveLength(7);
  });
});

describe("getBatch: state C of one registered batch", () => {
  it("RULE-112 every sample batch shows its own rows, values and header (66 batches)", () => {
    const db = sampleDb();
    for (const b of SAMPLE_BATCHES) {
      const h = getBatch(db, b[0], b[1], b[2]);
      expect([h.isShinki, h.denpyoKey, h.batchNo, h.ruikeiBatchNo, h.keiryoJikoku, h.neriRyo]).toEqual([false, b[1], String(b[2]), String(b[3]), b[4], b[5]]);
      expect(h.rows).toEqual(sampleRows(b));
    }
  });
  it("RULE-134 the rate cell is editable only for the aggregates (kbn 4, 5); others are read-only", () => {
    const rows = getBatch(sampleDb(), BI, "001-01-01", 1).rows;
    expect(rows.map((r) => [r.binNo, r.zairyoKbn, r.hyomensuiReadOnly])).toEqual(
      ALL_BINS.map((n) => [n, SAMPLE_BINS[n]?.zairyoKbn, SAMPLE_BINS[n]?.zairyoKbn !== 4 && SAMPLE_BINS[n]?.zairyoKbn !== 5]),
    );
  });
  it("RULE-112 rows carry the bin master data (symbol, material name, class, digits) in bin order", () => {
    const r = getBatch(sampleDb(), BI, "001-01-01", 1).rows;
    expect(r[6]).toMatchObject({ binNo: 7, binKigo: "W1", zairyoMei: "上水道水", zairyoKbn: 3, keiryoKeta: 1, setteiChi: "273.1", keiryoChi: "269.7", hyomensuiRitsu: "" });
    expect(r[10]).toMatchObject({ binNo: 11, binKigo: "AE1", keiryoKeta: 2, setteiChi: "6.14", keiryoChi: "6.08" });
  });
  it("RULE-112 'hyoji' (the shown text, used for the tolerated digits) equals the shown settei / keiryo", () => {
    const r = getBatch(sampleDb(), BI, "001-01-01", 1).rows;
    expect(r.every((x) => x.hyoji.setteiChi === x.setteiChi && x.hyoji.keiryoChi === x.keiryoChi)).toBe(true);
  });

  describe("bins shown (RULE-188, S4) and display digits (C4/C6) on a custom DB", () => {
    const rowsOf = (db: ReturnType<typeof miniDb>) => getBatch(db, BI, "001-01-01", 1).rows;
    it("RULE-188 in-use bins + bins registered in this batch; an unused unregistered bin is hidden; a bin missing from M_BIN is hidden (U-4)", () => {
      const db = miniDb();
      insBin(db, 20, 4, "旧砂", 0, 0, "S9"); // SHIYO_FLG 0 but registered below -> shown
      insBin(db, 21, 4, "旧砂2", 0, 0, "S10"); // SHIYO_FLG 0, not registered -> hidden
      setBinShiyo(db, 8, 0); // in-use turned off, not registered -> hidden
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[4, "1", "1", null], [20, "2", "2", null], [30, "3", "3", null]]); // 30: no M_BIN row
      expect(rowsOf(db).map((r) => r.binNo)).toEqual([1, 4, 7, 11, 20]);
      expect(rowsOf(db).find((r) => r.binNo === 20)).toMatchObject({ setteiChi: "2", keiryoChi: "2", zairyoMei: "旧砂" });
    });
    it("RULE-188 a registered bin that is also turned off in M_BIN stays shown; deleting it from M_BIN hides it", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[8, "300", "301", null]]);
      setBinShiyo(db, 8, 0);
      expect(rowsOf(db).map((r) => r.binNo)).toEqual([1, 4, 7, 8, 11]);
      deleteBin(db, 8);
      expect(rowsOf(db).map((r) => r.binNo)).toEqual([1, 4, 7, 11]);
    });
    it("C4 digits = max(bin keta, real decimals): '12.345' on keta 0 stays; '6.70' -> '6.7' (trailing zero not counted); '5' on keta 2 -> '5.00'; keta-1 '298.0' stays", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [
        [1, "12.345", "6.70", null], [4, "5", "5", null], [7, "300", "298.0", null], [11, "5", "5.1", null],
      ]);
      const r = rowsOf(db);
      expect(r.map((x) => [x.binNo, x.setteiChi, x.keiryoChi])).toEqual([
        [1, "12.345", "6.7"], [4, "5", "5"], [7, "300.0", "298.0"], [8, "", ""], [11, "5.00", "5.10"],
      ]);
      expect(r.map((x) => [x.hyoji.setteiChi, x.hyoji.keiryoChi])).toEqual(r.map((x) => [x.setteiChi, x.keiryoChi]));
    });
    it("U-1 the rate is shown with 1 decimal (rounded: '2.34' -> '2.3', '2.36' -> '2.4', '2' -> '2.0'); NULL -> ''", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[1, "1", "1", "2.34"], [4, "1", "1", "2.36"], [7, "1", "1", null]]);
      expect(rowsOf(db).map((x) => x.hyomensuiRitsu)).toEqual(["2.3", "2.4", "", "", ""]);
      const db2 = miniDb();
      insBatch(db2, BI, "001-01-01", 1, 1, "08:00", "1.00", [[1, "1", "1", "2"]]);
      expect(rowsOf(db2)[0]?.hyomensuiRitsu).toBe("2.0");
    });
    it("U-9 a non-aggregate bin with a stored rate shows the value although its cell is read-only", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "1.00", [[8, "300", "301", "2.5"]]);
      const cement = rowsOf(db).find((x) => x.binNo === 8);
      expect([cement?.hyomensuiRitsu, cement?.hyomensuiReadOnly]).toEqual(["2.5", true]);
    });
    it("U-2 the kneading amount is shown with 2 decimals (rounded: '1.754' -> '1.75', '1.756' -> '1.76', '3' -> '3.00')", () => {
      for (const [stored, shown] of [["1.754", "1.75"], ["1.756", "1.76"], ["3", "3.00"], ["1.5", "1.50"]] as const) {
        const db = miniDb();
        insBatch(db, BI, "001-01-01", 1, 1, "08:00", stored, [[4, "1", "1", null]]);
        expect(getBatch(db, BI, "001-01-01", 1).neriRyo).toBe(shown);
      }
    });
    it("RULE-034 rows with different amounts -> the numerically largest ('10.25' not '9.5'); time and number are the MAX of the rows", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, 1, "08:00", "9.5", [[1, "1", "1", null]]);
      insBatch(db, BI, "001-01-01", 1, 3, "08:10", "10.25", [[4, "1", "1", null]]);
      insBatch(db, BI, "001-01-01", 1, 2, null, "2", [[7, "1", "1", null]]);
      const h = getBatch(db, BI, "001-01-01", 1);
      expect([h.neriRyo, h.keiryoJikoku, h.ruikeiBatchNo]).toEqual(["10.25", "08:10", "3"]);
    });
    it("RULE-112 old batch with NULL cumulative number / time / amount -> empty texts; other batches of the voucher are not mixed in", () => {
      const db = miniDb();
      insBatch(db, BI, "001-01-01", 1, null, null, null, [[4, "1", "1", null]]);
      insBatch(db, BI, "001-01-01", 2, 7, "09:00", "2", [[1, "9", "9", null]]);
      const h = getBatch(db, BI, "001-01-01", 1);
      expect([h.ruikeiBatchNo, h.keiryoJikoku, h.neriRyo]).toEqual(["", "", ""]);
      expect(h.rows.map((r) => r.setteiChi)).toEqual(["", "1", "", "", ""]);
    });
    it("RULE-112 a batch that does not exist -> state C with blank values and the in-use bins (reading never fails)", () => {
      const h = getBatch(miniDb(), BI, "001-01-01", 9);
      expect([h.isShinki, h.batchNo, h.ruikeiBatchNo, h.keiryoJikoku, h.neriRyo]).toEqual([false, "9", "", "", ""]);
      expect(h.rows.map((r) => r.binNo)).toEqual([...MINI_BINS]);
    });
  });
});

describe("state B: 「新規」", () => {
  it("RULE-055 V22: a date without vouchers -> error on the date picker, nothing else", () => {
    expect(getShinkiBatch(sampleDb(), "2026-12-05", "")).toEqual({ ok: false, error: { field: "shukkaBi", message: MSG.noShukka } });
  });
  it("RULE-055 V22 is judged by the voucher combo, not by batches: vouchers but no batches -> allowed", () => {
    const r = getShinkiBatch(miniDb(), BI, "");
    expect(r.ok).toBe(true);
  });
  it("RULE-112 from state C of 001-01-02: same voucher kept, batch no = max + 1 (3), cumulative = day's max + 1 (14), time / amount empty, all bins blank", () => {
    const r = getShinkiBatch(sampleDb(), BI, "001-01-02");
    expect(r).toEqual({
      ok: true,
      batch: {
        isShinki: true, controls: STATE_B, denpyoKey: "001-01-02", shukkaJoho: "配合 A04163　製造量 3.50 m³", batchNo: "3", ruikeiBatchNo: "14",
        keiryoJikoku: "", neriRyo: "", rows: grid(),
      },
    });
  });
  it("RULE-033 other voucher: 001-02-03 has only batch 1 -> 2", () => {
    const r = getShinkiBatch(sampleDb(), BI, "001-02-03");
    expect(r.ok && [r.batch.batchNo, r.batch.ruikeiBatchNo, r.batch.shukkaJoho]).toEqual(["2", "14", "配合 A02418　製造量 2.00 m³"]);
  });
  it("RULE-112 from state A (no voucher selected): batch no stays empty, cumulative no = 1 on an empty day, combo enabled", () => {
    const r = getShinkiBatch(miniDb(), BI, "");
    expect(r).toEqual({
      ok: true,
      batch: {
        isShinki: true, controls: STATE_B, denpyoKey: "", shukkaJoho: "", batchNo: "", ruikeiBatchNo: "1", keiryoJikoku: "", neriRyo: "",
        rows: grid({}, MINI_BINS),
      },
    });
  });
  it("RULE-188 new batch shows only the in-use bins, all blank (bins registered elsewhere are not joined in)", () => {
    const db = sampleDb();
    setBinShiyo(db, 3, 0);
    const r = getShinkiBatch(db, BI, "001-01-01");
    expect(r.ok && r.batch.rows.map((x) => x.binNo)).toEqual([1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(r.ok && r.batch.rows.every((x) => x.setteiChi === "" && x.keiryoChi === "" && x.hyomensuiRitsu === "")).toBe(true);
  });
  it("RULE-112 reading the new-entry screen writes nothing", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    getShinkiBatch(db, BI, "001-01-01");
    changeShinkiShukka(db, BI, "001-01-01", true);
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("changeShinkiShukka: the voucher combo changed by the user", () => {
  it("U-8 new state: label of the chosen voucher and batch no overwritten with that voucher's max + 1", () => {
    expect(changeShinkiShukka(sampleDb(), BI, "001-01-02", true)).toEqual({ shukkaJoho: "配合 A04163　製造量 3.50 m³", batchNo: "3" });
    expect(changeShinkiShukka(sampleDb(), BI, "001-02-03", true)).toEqual({ shukkaJoho: "配合 A02418　製造量 2.00 m³", batchNo: "2" });
  });
  it("RULE-112 not new: only the label is refreshed, batch no is left alone (null)", () => {
    expect(changeShinkiShukka(sampleDb(), BI, "001-01-02", false)).toEqual({ shukkaJoho: "配合 A04163　製造量 3.50 m³", batchNo: null });
  });
  it("RULE-112 no voucher selected: empty label, batch no left alone", () => {
    expect(changeShinkiShukka(sampleDb(), BI, "", true)).toEqual({ shukkaJoho: "", batchNo: null });
  });
});

describe("undecided from the source (see the report; not pinned)", () => {
  it.todo("U-1/U-2 display rounding at an exact midpoint (rate '2.25' -> 1 decimal, amount '1.755' -> 2 decimals): .NET custom-format rounding mode is not in the source");
  it.todo("RULE-163 latest voucher date outside the DateTimePicker range (MinDate/MaxDate default, not set in the Designer): clamping is framework behaviour");
  it.todo("malformed combo value reaching the register path (DenpyoKey.Parse null -> NullReferenceException in the legacy): unreachable from the screen");
});
