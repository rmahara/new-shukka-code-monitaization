// FrmBin delete flow: checkSakujoBin, deleteBin, and the guard against the sample data.
//   RULE-078 (bin in use cannot be deleted); RULE-121 (delete does not look at the new/update state)
// Oracle: btnSakujo_Click B:127-156, IsSonzai BD:67-71, GetSakujoFukaRiyu BD:158-173, DeleteBin BD:175-179, IsSeisu NC:48-52.
//
// Usage counts were COUNTED BY HAND from Common/DbInitSample.cs (no .NET run):
//   M_HAIGO_TANNI (InsertHaigo DS:150-176, 39 rows). Bins per mix table:
//     A04163 {8,7,4,5,6,1,2,11,12} (9)   A05301 {8,7,4,6,1,11,12} (7)   B02418 {8,9,7,4,5,2,11} (7)
//     A02418 {8,7,4,5,6,1,3,11,12} (9)   A01808 {8,7,5,6,2,3,11} (7)
//     -> per bin: 1:3  2:3  3:2  4:4  5:4  6:4  7:5  8:5  9:1  10:0  11:5  12:3  13:0   (sum 39)
//   T_DOKAJU (InsertBatch DS:625-638 inserts ONE row per bin of the batch's bin list; the lists are BINS_* DS:20-32):
//     batches per mix table, counted from the InsertBatch calls (DS:306-363 12/01, 367-420 12/02, 424-481 12/03, 492-558 12/04, 562-619 12/07):
//       12/01: A04163 4, A02418 5, A01808 4 (13)   12/02: A02418 6, A05301 4, B02418 2 (12)   12/03: A04163 6, B02418 3, A01808 4 (13)
//       12/04: A04163 6, A02418 5, A05301 4 (15)   12/07: A05301 4, A02418 5, A01808 4 (13)      total 66 batches
//       per mix table: A04163 16, A05301 12, B02418 5, A02418 21, A01808 12 (sum 66)
//     -> per bin (sum of the batch counts of the tables that contain the bin):
//       1: A04163+A05301+A02418 = 16+12+21 = 49      2: A04163+B02418+A01808 = 16+5+12 = 33   3: A02418+A01808 = 21+12 = 33
//       4: A04163+A05301+B02418+A02418 = 54          5: A04163+B02418+A02418+A01808 = 54      6: A04163+A05301+A02418+A01808 = 61
//       7, 8, 11: all five tables = 66               9: B02418 = 5                            10, 13: 0
//       12: A04163+A05301+A02418 = 49                (sum 536 = 16*9 + 12*7 + 5*7 + 21*9 + 12*7)
//   So bins 10 and 13 are the only sample bins that are not in use.
import { describe, expect, it } from "vitest";
import { execute, query, type Db } from "@domain/Common/DbAccess";
import { checkSakujoBin, deleteBin, getBinIchiran } from "../main/index";
import {
  countBin,
  countDokaju,
  countTanni,
  deleteBinRow,
  deleteDokajuOf,
  deleteTanniOf,
  IDEOGRAPHIC_SPACE,
  insBin,
  insDokaju,
  insTanni,
  MSG,
  rawRow,
  sampleDb,
  schemaDb,
  snapshotBin,
} from "./support";

const SELECT_FIRST = { field: "ichiran", message: MSG.selectFromList };
const USED_BINS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12] as const;

const TANNI_COUNTS: Record<number, number> = { 1: 3, 2: 3, 3: 2, 4: 4, 5: 4, 6: 4, 7: 5, 8: 5, 9: 1, 11: 5, 12: 3 };
const DOKAJU_COUNTS: Record<number, number> = { 1: 49, 2: 33, 3: 33, 4: 54, 5: 54, 6: 61, 7: 66, 8: 66, 9: 5, 11: 66, 12: 49 };

const TAIL = "\n使わなくなったビンは「使用する」を外して登録してください。";
const tanniMessage = (n: number): string => `このビンは配合表単位量（${n} 件）で使われているため、削除できません。${TAIL}`;
const dokajuMessage = (n: number): string => `このビンは動荷重（${n} 件）で使われているため、削除できません。${TAIL}`;

/** Guard errors are returned with focus "none" (B:140 passes null); the message is what most tests look at. */
function guard(db: Db, raw: string): { field: string; message: string } | null {
  const r = checkSakujoBin(db, raw);
  return r.ok ? null : r.error;
}

describe("sample data preconditions (hand count above)", () => {
  it("RULE-078 the sample DB has the hand-counted rows per bin in M_HAIGO_TANNI (39 rows) and T_DOKAJU (536 rows)", () => {
    const db = sampleDb();
    const t = query(db, "SELECT BIN_NO AS B, COUNT(*) AS N FROM M_HAIGO_TANNI GROUP BY BIN_NO ORDER BY BIN_NO");
    const d = query(db, "SELECT BIN_NO AS B, COUNT(*) AS N FROM T_DOKAJU GROUP BY BIN_NO ORDER BY BIN_NO");
    expect(t.map((r) => `${String(r.B)}:${String(r.N)}`)).toEqual([
      "1:3", "2:3", "3:2", "4:4", "5:4", "6:4", "7:5", "8:5", "9:1", "11:5", "12:3",
    ]);
    expect(d.map((r) => `${String(r.B)}:${String(r.N)}`)).toEqual([
      "1:49", "2:33", "3:33", "4:54", "5:54", "6:61", "7:66", "8:66", "9:5", "11:66", "12:49",
    ]);
  });

  it("RULE-078 bins 10 and 13 are in neither table", () => {
    const db = sampleDb();
    for (const bin of [10, 13]) {
      expect(countTanni(db, bin)).toBe(0);
      expect(countDokaju(db, bin)).toBe(0);
    }
  });
});

describe("checkSakujoBin: nothing selected / not registered (B:131-136)", () => {
  it.each([
    ["empty", ""],
    ["spaces only", "   "],
    ["U+3000 only", IDEOGRAPHIC_SPACE],
    ["tab / newline only", "\t\n"],
    ["letters", "ab"],
    ["3 digits (IsSeisu(..., 2) rejects)", "123"],
    ["3 digits with leading zero '010' (is NOT bin 10)", "010"],
    ["minus sign", "-1"],
    ["plus sign", "+7"],
    ["decimal point", "7.0"],
    ["full-width digit", "７"],
    ["inner space", "1 2"],
  ])("RULE-078 not a 1-2 digit ASCII integer (%s) -> 'select from the list', focus the list", (_label, raw) => {
    expect(checkSakujoBin(sampleDb(), raw)).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it.each([
    ["14 (above the legal range; the range is NOT checked, B:131)", "14"],
    ["0", "0"],
    ["00", "00"],
    ["99", "99"],
  ])("RULE-078 well-formed but not registered (%s) -> same message", (_label, raw) => {
    expect(checkSakujoBin(sampleDb(), raw)).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-078 empty table -> 'select from the list'", () => {
    expect(checkSakujoBin(schemaDb(), "1")).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-078 the 'not registered' test comes before the usage guard (no usage message for a bin nobody owns)", () => {
    const db = sampleDb();
    deleteBinRow(db, 7); // M_HAIGO_TANNI / T_DOKAJU still reference bin 7
    expect(checkSakujoBin(db, "7")).toEqual({ ok: false, error: SELECT_FIRST });
  });
});

describe("checkSakujoBin: usage guard on the sample data (GetSakujoFukaRiyu BD:158-173)", () => {
  it.each(USED_BINS)("RULE-078 sample bin %i is in M_HAIGO_TANNI -> unit-quantity message with its hand-counted number, focus none", (bin) => {
    expect(guard(sampleDb(), String(bin))).toEqual({ field: "none", message: tanniMessage(TANNI_COUNTS[bin] as number) });
  });

  it("RULE-078 literal message for bin 7: '…配合表単位量（5 件）…' (full-width brackets, one space before 件, 「」 in line 2)", () => {
    expect(guard(sampleDb(), "7")).toEqual({
      field: "none",
      message: "このビンは配合表単位量（5 件）で使われているため、削除できません。\n使わなくなったビンは「使用する」を外して登録してください。",
    });
  });

  it("RULE-078 bin 7 is also in T_DOKAJU (66 rows) but only the FIRST reason (unit quantities) is reported", () => {
    const msg = guard(sampleDb(), "7")?.message;
    expect(msg).toBe(tanniMessage(5));
    expect(msg).not.toContain("動荷重");
  });

  it.each(USED_BINS)("RULE-078 sample bin %i with its unit-quantity rows removed -> dynamic-load message with its hand-counted number", (bin) => {
    const db = sampleDb();
    deleteTanniOf(db, bin);
    expect(guard(db, String(bin))).toEqual({ field: "none", message: dokajuMessage(DOKAJU_COUNTS[bin] as number) });
  });

  it("RULE-078 literal message for bin 9 without unit quantities: '…動荷重（5 件）…'", () => {
    const db = sampleDb();
    deleteTanniOf(db, 9);
    expect(guard(db, "9")).toEqual({
      field: "none",
      message: "このビンは動荷重（5 件）で使われているため、削除できません。\n使わなくなったビンは「使用する」を外して登録してください。",
    });
  });

  it("RULE-078 the number is parsed: '09' is bin 9 -> unit-quantity message with 1 件", () => {
    expect(guard(sampleDb(), "09")).toEqual({ field: "none", message: tanniMessage(1) });
  });

  it("RULE-078 the number is trimmed: ' 9 ' is bin 9", () => {
    expect(guard(sampleDb(), ` 9${IDEOGRAPHIC_SPACE}`)).toEqual({ field: "none", message: tanniMessage(1) });
  });

  it("RULE-078 guard error does not delete or change anything", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    checkSakujoBin(db, "7");
    expect(snapshotBin(db)).toBe(before);
    expect(countBin(db)).toBe(13);
  });

  it("RULE-078 results removed from only ONE bin do not free the others (bin 8 still blocked after bin 7's rows are gone)", () => {
    const db = sampleDb();
    deleteTanniOf(db, 7);
    deleteDokajuOf(db, 7);
    expect(guard(db, "8")).toEqual({ field: "none", message: tanniMessage(5) });
  });

  it.each([10, 13])("RULE-078 unused sample bin %i -> ok with the number and the confirm text", (bin) => {
    expect(checkSakujoBin(sampleDb(), String(bin))).toEqual({
      ok: true,
      binNo: bin,
      confirmMessage: `ビン番号 ${bin} を削除します。よろしいですか？`,
    });
  });

  it("RULE-078 a used bin whose rows are all removed (bin 9: tanni and dokaju) -> deletable", () => {
    const db = sampleDb();
    deleteTanniOf(db, 9);
    deleteDokajuOf(db, 9);
    expect(checkSakujoBin(db, "9")).toEqual({
      ok: true,
      binNo: 9,
      confirmMessage: "ビン番号 9 を削除します。よろしいですか？",
    });
  });
});

describe("checkSakujoBin: hand-made cases", () => {
  it("RULE-078 the number is trimmed (half- and full-width spaces): ' 10　' -> ok, binNo 10, confirm prints 10", () => {
    expect(checkSakujoBin(sampleDb(), ` 10${IDEOGRAPHIC_SPACE}`)).toEqual({
      ok: true,
      binNo: 10,
      confirmMessage: "ビン番号 10 を削除します。よろしいですか？",
    });
  });

  it("RULE-078 a leading zero is allowed within 2 digits: '05' on an unused bin 5 -> binNo 5, confirm prints 5", () => {
    const db = schemaDb();
    insBin(db, 5, 4, "砕砂", 0, 1, "S2");
    expect(checkSakujoBin(db, "05")).toEqual({ ok: true, binNo: 5, confirmMessage: "ビン番号 5 を削除します。よろしいですか？" });
  });

  it("RULE-078 only dynamic-load rows (2 rows, no unit quantities) -> dynamic-load message with 2", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    insDokaju(db, 3, 2);
    expect(guard(db, "3")).toEqual({ field: "none", message: dokajuMessage(2) });
  });

  it("RULE-078 only unit-quantity rows (12 mix tables, two-digit count) -> unit-quantity message with 12", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    for (let i = 1; i <= 12; i += 1) insTanni(db, `H${String(i).padStart(2, "0")}`, 3);
    expect(guard(db, "3")).toEqual({ field: "none", message: tanniMessage(12) });
  });

  it("RULE-078 both tables use the bin -> unit quantities first (1 tanni row, 2 dokaju rows)", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    insTanni(db, "H1", 3);
    insDokaju(db, 3, 2);
    expect(guard(db, "3")).toEqual({ field: "none", message: tanniMessage(1) });
  });

  it("RULE-078 count has no thousands separator: 1000 dynamic-load rows -> '（1000 件）'", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    insDokaju(db, 3, 1000);
    expect(guard(db, "3")).toEqual({ field: "none", message: dokajuMessage(1000) });
  });

  it("RULE-078 'in use' is row existence only: a unit-quantity row with every quantity NULL blocks (BD:160-161 counts rows)", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    insTanni(db, "H1", 3);
    expect(guard(db, "3")?.message).toBe(tanniMessage(1));
  });

  it("RULE-078 the bin's own SHIYO_FLG is not looked at: an UNUSED (flag 0) bin with unit-quantity rows is still blocked", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 0, "G3");
    insTanni(db, "H1", 3);
    expect(guard(db, "3")?.message).toBe(tanniMessage(1));
  });

  it("RULE-078 rows of OTHER bins do not count (bin 4 has a unit-quantity row, bin 5 has dynamic-load rows; bin 3 is free)", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "砕石4005", 0, 1, "G3");
    insTanni(db, "H1", 4);
    insDokaju(db, 5, 3);
    expect(checkSakujoBin(db, "3")).toEqual({ ok: true, binNo: 3, confirmMessage: "ビン番号 3 を削除します。よろしいですか？" });
  });

  it("RULE-078 legacy fact (spec U-4): T_YOTEI_SHIJI rows are NOT a guard -> bin with only an instruction row is deletable", () => {
    const db = schemaDb();
    insBin(db, 5, 4, "砕砂", 0, 1, "S2");
    execute(db, "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES ('2026-12-01', 1, 1, 5, '335')");
    expect(checkSakujoBin(db, "5").ok).toBe(true);
  });

  it("RULE-121 legacy fact (spec U-3): there is no new/update input; any registered, unused number passes", () => {
    const db = schemaDb();
    insBin(db, 6, 4, "山砂", 0, 1, "S3");
    expect(checkSakujoBin(db, "6").ok).toBe(true);
  });
});

describe("deleteBin (DeleteBin BD:175-179: no checks)", () => {
  it("RULE-078 removes exactly the row and keeps the other bins", () => {
    const db = sampleDb();

    deleteBin(db, 10);

    expect(rawRow(db, 10)).toBeUndefined();
    expect(getBinIchiran(db).map((r) => r.binNo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13]);
  });

  it("RULE-078 check -> delete -> list: the list no longer shows the deleted bin", () => {
    const db = sampleDb();
    const check = checkSakujoBin(db, " 13 ");
    expect(check.ok).toBe(true);
    if (!check.ok) return;

    deleteBin(db, check.binNo);

    expect(getBinIchiran(db).map((r) => r.binNo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("RULE-078 deleting an unregistered number does nothing and does not throw", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    expect(() => deleteBin(db, 14)).not.toThrow();
    expect(snapshotBin(db)).toBe(before);
  });

  it("RULE-078 deleteBin itself does NOT consult the guard: bin 1 (3 unit-quantity rows, 49 dynamic-load rows) is removed and those tables keep their rows (no FK)", () => {
    const db = sampleDb();

    deleteBin(db, 1);

    expect(rawRow(db, 1)).toBeUndefined();
    expect(countTanni(db, 1)).toBe(3);
    expect(countDokaju(db, 1)).toBe(49);
  });

  it("RULE-078 after the delete, the number is no longer registered: a second delete says 'select from the list'", () => {
    const db = sampleDb();
    deleteBin(db, 13);
    expect(checkSakujoBin(db, "13")).toEqual({ ok: false, error: SELECT_FIRST });
  });

  it("RULE-078 deleting one bin leaves the other 12 rows byte-identical", () => {
    const db = sampleDb();
    const others = getBinIchiran(db).filter((r) => r.binNo !== 10);
    deleteBin(db, 10);
    expect(getBinIchiran(db)).toEqual(others);
  });
});
