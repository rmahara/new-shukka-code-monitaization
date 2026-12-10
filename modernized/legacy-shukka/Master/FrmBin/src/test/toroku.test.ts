// FrmBin register flow: checkShinkiJufuku, kakuninTorokuBin, saveBin.
//   RULE-081 (new bin must not overwrite), RULE-121 (new vs update decided by screen state), RULE-110 (save: INSERT / UPDATE / vanished row),
//   RULE-083 (limit re-checked), RULE-053 / RULE-145 (warning + default button), RULE-079 (symbol stored trimmed, case kept),
//   RULE-120 (use flag stored as 1 / 0; nothing stops un-using or re-kinding a used bin)
// Oracle: C# read by hand. btnToroku_Click B:84-125, CheckShinkiJufuku B:280-290, GetInputData B:309-320, SaveBin BD:85-108.
//   Order inside btnToroku_Click: InputCheck -> CheckShinkiJufuku -> GetKbnJogenError -> confirm text (+ warning).
//   saveBin (target API) re-runs the same chain first, then SaveBin (the legacy runs it before the dialog; the save itself has no re-check).
import { describe, expect, it } from "vitest";
import { checkShinkiJufuku, getBinIchiran, kakuninTorokuBin, saveBin, type BinInput } from "../main/index";
import {
  countBin,
  deleteBinRow,
  IDEOGRAPHIC_SPACE,
  insBin,
  kigoJufukuMessage,
  MSG,
  rawRow,
  sampleDb,
  schemaDb,
  shinkiJufukuMessage,
  snapshotBin,
  valid,
} from "./support";

const TAIL = "\n使わなくなったビンを削除するか、ほかの材料区分にしてから登録してください。";
const CEMENT_FULL = { field: "zairyoKbn", message: `セメントのビンは 1 つまでです（帳票のセメントの列が 1 列のため）。${TAIL}` };
const MIXTURE_FULL = { field: "zairyoKbn", message: `混和材のビンは 2 つまでです（帳票の混和材の列が 2 列のため）。${TAIL}` };
const COARSE_FULL = { field: "zairyoKbn", message: `粗骨材のビンは 3 つまでです（帳票の粗骨材の列が 3 列のため）。${TAIL}` };

const DUP_8 = { field: "binNo", message: "ビン番号 8 はすでに登録されています。\nそのビンを直すときは、一覧から選んでください。" };

/** Sample bin 7 (water, keta 1, used by tanni and dokaju) with a given keta. */
const water = (keta: string): BinInput =>
  valid({ binNo: "7", zairyoKbn: "3", zairyoMei: "上水道水", binKigo: "W1", keiryoKeta: keta });

describe("checkShinkiJufuku (B:280-290)", () => {
  it("RULE-081 literal message: new + registered number -> 2 lines joined with LF, focus binNo (B:287-289)", () => {
    expect(checkShinkiJufuku(sampleDb(), "8", true)).toEqual(DUP_8);
  });

  it("RULE-081 helper agrees with the literal (guards the helper used by other tests)", () => {
    expect(shinkiJufukuMessage(8)).toBe(DUP_8.message);
  });

  it("RULE-081 new + number not registered (bin 13 row removed) -> null", () => {
    const db = sampleDb();
    deleteBinRow(db, 13);
    expect(checkShinkiJufuku(db, "13", true)).toBeNull();
  });

  it("RULE-121 update state + registered number -> null (the guard only applies to new entry)", () => {
    expect(checkShinkiJufuku(sampleDb(), "8", false)).toBeNull();
  });

  it("RULE-121 update state + number not registered -> null", () => {
    const db = sampleDb();
    deleteBinRow(db, 13);
    expect(checkShinkiJufuku(db, "13", false)).toBeNull();
  });

  it("RULE-081 the number is parsed: ' 08 ' -> bin 8 and the message prints '8' (B:282,288: int, not the typed text)", () => {
    expect(checkShinkiJufuku(sampleDb(), " 08 ", true)).toEqual(DUP_8);
  });

  it("RULE-081 empty table + new -> null", () => {
    expect(checkShinkiJufuku(schemaDb(), "1", true)).toBeNull();
  });

  it("RULE-081 a bin with SHIYO_FLG 0 is still 'registered'", () => {
    const db = schemaDb();
    insBin(db, 3, 5, "x", 0, 0, "G3");
    expect(checkShinkiJufuku(db, "3", true)).toEqual({ field: "binNo", message: shinkiJufukuMessage(3) });
  });
});

describe("kakuninTorokuBin: confirm text (B:92-113)", () => {
  it("RULE-121 new + free number -> '追加' confirm text, default button Yes (isDefaultNo false)", () => {
    expect(kakuninTorokuBin(schemaDb(), valid(), true)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 1 を追加します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-121 update + registered number -> '更新' confirm text, default Yes", () => {
    expect(kakuninTorokuBin(sampleDb(), valid(), false)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 1 を更新します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-121 update + number NOT in the table -> still '更新' (no existence check in update state)", () => {
    expect(kakuninTorokuBin(schemaDb(), valid({ binNo: "13", zairyoKbn: "6", binKigo: "AE3" }), false)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 13 を更新します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-081 new + registered number -> duplicate error (not a confirm)", () => {
    expect(kakuninTorokuBin(sampleDb(), valid({ binNo: "8", zairyoKbn: "1", binKigo: "C1" }), true)).toEqual({
      ok: false,
      error: DUP_8,
    });
  });

  it("RULE-121 the confirm text prints the PARSED number: ' 05 ' -> 'ビン番号 5' (B:313,102)", () => {
    expect(kakuninTorokuBin(schemaDb(), valid({ binNo: " 05 " }), true)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 5 を追加します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-121 does not write anything", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    kakuninTorokuBin(db, valid(), false);
    kakuninTorokuBin(db, water("0"), false);
    kakuninTorokuBin(db, valid({ binNo: "8" }), true);
    expect(snapshotBin(db)).toBe(before);
  });
});

describe("kakuninTorokuBin: order of the checks (B:88-99)", () => {
  it("RULE-104 field error comes back as is (InputCheck first)", () => {
    expect(kakuninTorokuBin(sampleDb(), valid({ zairyoMei: "" }), false)).toEqual({
      ok: false,
      error: { field: "zairyoMei", message: MSG.zairyoMeiRequired },
    });
  });

  it("RULE-104 + RULE-081 field error AND duplicate number -> the field error wins (InputCheck before CheckShinkiJufuku)", () => {
    expect(kakuninTorokuBin(sampleDb(), valid({ binNo: "8", zairyoKbn: "1", binKigo: "C1", keiryoKeta: "" }), true)).toEqual({
      ok: false,
      error: { field: "keiryoKeta", message: MSG.ketaRequired },
    });
  });

  it("RULE-079 symbol duplicate AND number duplicate (new) -> the symbol error wins (it is part of InputCheck)", () => {
    expect(kakuninTorokuBin(sampleDb(), valid({ binNo: "8", zairyoKbn: "1", binKigo: "g1" }), true)).toEqual({
      ok: false,
      error: { field: "binKigo", message: kigoJufukuMessage("g1") },
    });
  });

  it("RULE-081 + RULE-083 number duplicate (new) AND kind full -> the number duplicate wins (CheckShinkiJufuku before the limit)", () => {
    // bin 8 exists; asking for kind 2 (full) as a NEW bin.
    expect(kakuninTorokuBin(sampleDb(), valid({ binNo: "8", zairyoKbn: "2", binKigo: "C1" }), true)).toEqual({
      ok: false,
      error: DUP_8,
    });
  });

  it("RULE-083 kind full on update (bin 8 moved to kind 2) -> limit error, focus zairyoKbn", () => {
    expect(kakuninTorokuBin(sampleDb(), valid({ binNo: "8", zairyoKbn: "2", binKigo: "C1" }), false)).toEqual({
      ok: false,
      error: MIXTURE_FULL,
    });
  });

  it("RULE-083 kind full for a NEW bin (bin 4 row removed, entered again as kind 5) -> limit error", () => {
    const db = sampleDb();
    deleteBinRow(db, 4);
    expect(kakuninTorokuBin(db, valid({ binNo: "4", zairyoKbn: "5", binKigo: "S1" }), true)).toEqual({
      ok: false,
      error: COARSE_FULL,
    });
  });

  it("RULE-083 + RULE-053 limit error AND a reduction warning -> the limit error is returned, no warning (B:94-99 before B:105)", () => {
    // bin 7 is used and keta 1 -> 0 would warn, but kind 1 (cement) is full (bin 8).
    expect(kakuninTorokuBin(sampleDb(), { ...water("0"), zairyoKbn: "1" }, false)).toEqual({ ok: false, error: CEMENT_FULL });
  });
});

describe("kakuninTorokuBin: reduction warning and default button (B:104-111, GU:42-47)", () => {
  it("RULE-145 used bin 7 keta 1 -> 0 -> message = warning + blank line + '更新' text, default button No", () => {
    expect(kakuninTorokuBin(sampleDb(), water("0"), false)).toEqual({
      ok: true,
      confirmMessage:
        "このビンは使用中です（動荷重または配合表単位量で使われています）。\n" +
        "小数桁を減らしても既存のデータは変更されませんが、帳票の表示桁が変わります。" +
        "\n\n" +
        "ビン番号 7 を更新します。よろしいですか？",
      isDefaultNo: true,
    });
  });

  it("RULE-145 same keta (1 -> 1) -> no warning, default button Yes", () => {
    expect(kakuninTorokuBin(sampleDb(), water("1"), false)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 7 を更新します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-145 increase (1 -> 3) -> no warning, default Yes", () => {
    expect(kakuninTorokuBin(sampleDb(), water("3"), false)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 7 を更新します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-145 reduction on an unused bin (13: keta 2 -> 1) -> no warning, default Yes", () => {
    const input = valid({ binNo: "13", zairyoKbn: "6", zairyoMei: "高性能AE減水剤", binKigo: "AE3", keiryoKeta: "1" });
    expect(kakuninTorokuBin(sampleDb(), input, false)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 13 を更新します。よろしいですか？",
      isDefaultNo: false,
    });
  });

  it("RULE-145 new bin entry never warns (no stored row to compare with)", () => {
    expect(kakuninTorokuBin(schemaDb(), valid({ keiryoKeta: "0" }), true)).toEqual({
      ok: true,
      confirmMessage: "ビン番号 1 を追加します。よろしいですか？",
      isDefaultNo: false,
    });
  });
});

describe("saveBin: new INSERT (BD:95-106)", () => {
  it("RULE-110 new + free number -> ok with the number, one row added, all six columns stored", () => {
    const db = sampleDb();
    deleteBinRow(db, 13);
    const input = valid({ binNo: "13", zairyoKbn: "6", zairyoMei: "高性能AE減水剤", keiryoKeta: "2", binKigo: "AE3" });

    const result = saveBin(db, input, true);

    expect(result).toEqual({ ok: true, binNo: 13 });
    expect(countBin(db)).toBe(13);
    expect(rawRow(db, 13)).toEqual({
      BIN_NO: 13,
      ZAIRYO_KBN: 6,
      ZAIRYO_MEI: "高性能AE減水剤",
      KEIRYO_KETA: 2,
      SHIYO_FLG: 1,
      BIN_KIGO: "AE3",
    });
  });

  it("RULE-120 isShiyo false is stored as SHIYO_FLG 0", () => {
    const db = schemaDb();
    saveBin(db, valid({ isShiyo: false }), true);
    expect(rawRow(db, 1)?.SHIYO_FLG).toBe(0);
  });

  it("RULE-120 isShiyo true is stored as SHIYO_FLG 1", () => {
    const db = schemaDb();
    saveBin(db, valid({ isShiyo: true }), true);
    expect(rawRow(db, 1)?.SHIYO_FLG).toBe(1);
  });

  it("RULE-079 + RULE-104 values are stored TRIMMED, number parsed ('07' -> 7), symbol case kept (not upper-cased, B:318, BD:106)", () => {
    const db = schemaDb();
    const input: BinInput = {
      binNo: " 07 ",
      zairyoKbn: "3",
      zairyoMei: `${IDEOGRAPHIC_SPACE}上水道水 `,
      keiryoKeta: " 1 ",
      binKigo: ` w1${IDEOGRAPHIC_SPACE}`,
      isShiyo: true,
    };

    const result = saveBin(db, input, true);

    expect(result).toEqual({ ok: true, binNo: 7 });
    expect(rawRow(db, 7)).toEqual({
      BIN_NO: 7,
      ZAIRYO_KBN: 3,
      ZAIRYO_MEI: "上水道水",
      KEIRYO_KETA: 1,
      SHIYO_FLG: 1,
      BIN_KIGO: "w1",
    });
  });

  it("RULE-104 inner spaces of the material name are kept as typed", () => {
    const db = schemaDb();
    saveBin(db, valid({ zairyoMei: `砕石 20${IDEOGRAPHIC_SPACE}05` }), true);
    expect(rawRow(db, 1)?.ZAIRYO_MEI).toBe(`砕石 20${IDEOGRAPHIC_SPACE}05`);
  });

  it("RULE-079 mixed-case symbol is stored as typed ('aE1')", () => {
    const db = schemaDb();
    saveBin(db, valid({ zairyoKbn: "6", binKigo: "aE1" }), true);
    expect(rawRow(db, 1)?.BIN_KIGO).toBe("aE1");
  });

  it("RULE-110 after the insert the list shows the bin at its number position", () => {
    const db = schemaDb();
    saveBin(db, valid({ binNo: "10", zairyoKbn: "2", binKigo: "F2" }), true);
    saveBin(db, valid({ binNo: "9", zairyoKbn: "2", binKigo: "F1" }), true);
    expect(getBinIchiran(db).map((r) => r.binNo)).toEqual([9, 10]);
  });

  it("RULE-110 does not change the input object", () => {
    const input = Object.freeze(valid({ binNo: " 1 ", binKigo: " G1 " }));
    expect(saveBin(schemaDb(), input, true)).toEqual({ ok: true, binNo: 1 });
    expect(input.binNo).toBe(" 1 ");
    expect(input.binKigo).toBe(" G1 ");
  });

  it("RULE-083 a new bin takes the last free slot of a kind (kind 4 holds 2 bins) -> ok", () => {
    const db = schemaDb();
    insBin(db, 4, 4, "陸砂", 0, 1, "S1");
    insBin(db, 5, 4, "砕砂", 0, 1, "S2");
    expect(saveBin(db, valid({ binNo: "6", zairyoKbn: "4", zairyoMei: "山砂", binKigo: "S3" }), true)).toEqual({ ok: true, binNo: 6 });
    expect(countBin(db)).toBe(3);
  });
});

describe("saveBin: UPDATE (existing number, update state; BD:96-97)", () => {
  it("RULE-110 update + registered number -> the five non-key columns are replaced, number unchanged, row count unchanged", () => {
    const db = sampleDb();
    const input = valid({ binNo: "2", zairyoKbn: "5", zairyoMei: "砕石1505改", keiryoKeta: "1", binKigo: "G2X", isShiyo: false });

    const result = saveBin(db, input, false);

    expect(result).toEqual({ ok: true, binNo: 2 });
    expect(countBin(db)).toBe(13);
    expect(rawRow(db, 2)).toEqual({
      BIN_NO: 2,
      ZAIRYO_KBN: 5,
      ZAIRYO_MEI: "砕石1505改",
      KEIRYO_KETA: 1,
      SHIYO_FLG: 0,
      BIN_KIGO: "G2X",
    });
  });

  it("RULE-110 update leaves every other bin untouched", () => {
    const db = sampleDb();
    const before = getBinIchiran(db);
    saveBin(db, valid({ binNo: "2", zairyoKbn: "5", binKigo: "G2X", zairyoMei: "変更" }), false);
    expect(getBinIchiran(db).filter((r) => r.binNo !== 2)).toEqual(before.filter((r) => r.binNo !== 2));
  });

  it("RULE-079 the bin may change only the case of its own symbol ('G1' -> 'g1') -> ok, stored as typed", () => {
    const db = sampleDb();
    expect(saveBin(db, valid({ binKigo: "g1" }), false)).toEqual({ ok: true, binNo: 1 });
    expect(rawRow(db, 1)?.BIN_KIGO).toBe("g1");
  });

  it("RULE-110 update trims the values and the number used for the lookup", () => {
    const db = sampleDb();
    const result = saveBin(db, valid({ binNo: " 03 ", zairyoMei: "  砕石4005改  ", binKigo: " G3 " }), false);
    expect(result).toEqual({ ok: true, binNo: 3 });
    expect(countBin(db)).toBe(13);
    expect(rawRow(db, 3)?.ZAIRYO_MEI).toBe("砕石4005改");
    expect(rawRow(db, 3)?.BIN_KIGO).toBe("G3");
  });

  it("RULE-110 update state but the row has disappeared -> INSERT (BD:95,98), row count +1", () => {
    const db = sampleDb();
    deleteBinRow(db, 10);
    const result = saveBin(db, valid({ binNo: "10", zairyoKbn: "2", zairyoMei: "高炉スラグ微粉末", binKigo: "F2" }), false);
    expect(result).toEqual({ ok: true, binNo: 10 });
    expect(countBin(db)).toBe(13);
    expect(rawRow(db, 10)).toEqual({
      BIN_NO: 10,
      ZAIRYO_KBN: 2,
      ZAIRYO_MEI: "高炉スラグ微粉末",
      KEIRYO_KETA: 0,
      SHIYO_FLG: 1,
      BIN_KIGO: "F2",
    });
  });

  it("RULE-120 legacy fact (spec U-2): a USED bin (7, in tanni and dokaju) can be set to unused -> ok, SHIYO_FLG 0", () => {
    const db = sampleDb();
    expect(saveBin(db, { ...water("1"), isShiyo: false }, false)).toEqual({ ok: true, binNo: 7 });
    expect(rawRow(db, 7)?.SHIYO_FLG).toBe(0);
  });

  it("RULE-120 legacy fact (spec U-2): a USED bin (8, cement) can change its kind when the target has room (bin 10 removed) -> ok", () => {
    const db = sampleDb();
    deleteBinRow(db, 10);
    expect(saveBin(db, valid({ binNo: "8", zairyoKbn: "2", zairyoMei: "普通ポルトランド", binKigo: "C1" }), false)).toEqual({
      ok: true,
      binNo: 8,
    });
    expect(rawRow(db, 8)?.ZAIRYO_KBN).toBe(2);
  });

  it("RULE-053 the keta reduction on a used bin is NOT blocked by the save (only the screen confirms): 1 -> 0 -> ok, stored 0", () => {
    const db = sampleDb();
    expect(saveBin(db, water("0"), false)).toEqual({ ok: true, binNo: 7 });
    expect(rawRow(db, 7)?.KEIRYO_KETA).toBe(0);
  });
});

describe("saveBin: rejected before writing", () => {
  it("RULE-081 new + registered number -> { ok:false, error: duplicate }, DB unchanged (bin 8 keeps its values)", () => {
    const db = sampleDb();
    const before = snapshotBin(db);

    const result = saveBin(db, valid({ binNo: "8", zairyoKbn: "1", zairyoMei: "上書きしてはいけない", binKigo: "C1" }), true);

    expect(result).toEqual({ ok: false, error: DUP_8 });
    expect(snapshotBin(db)).toBe(before);
    expect(rawRow(db, 8)?.ZAIRYO_MEI).toBe("普通ポルトランド");
  });

  it("RULE-081 new + registered number written with a leading zero and spaces (' 08 ') -> the same duplicate error", () => {
    const db = sampleDb();
    expect(saveBin(db, valid({ binNo: " 08 ", zairyoKbn: "1", binKigo: "C1" }), true)).toEqual({ ok: false, error: DUP_8 });
    expect(countBin(db)).toBe(13);
  });

  it.each([
    ["number blank", { binNo: "" }, { field: "binNo", message: MSG.binNoRequired }],
    ["number 14", { binNo: "14" }, { field: "binNo", message: MSG.binNoRange }],
    ["kind not selected", { zairyoKbn: "" }, { field: "zairyoKbn", message: MSG.kbnRequired }],
    ["name 21 chars", { zairyoMei: "あ".repeat(21) }, { field: "zairyoMei", message: MSG.zairyoMeiTooLong }],
    ["symbol 6 chars", { binKigo: "ABCDEF" }, { field: "binKigo", message: MSG.binKigoFormat }],
    ["keta 5", { keiryoKeta: "5" }, { field: "keiryoKeta", message: MSG.ketaRange }],
  ] as const)("RULE-104 %s -> { ok:false, error }, nothing written", (_label, over, error) => {
    const db = schemaDb();
    expect(saveBin(db, valid(over), true)).toEqual({ ok: false, error });
    expect(countBin(db)).toBe(0);
  });

  it("RULE-079 symbol used by another bin -> { ok:false, error }, nothing written", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    expect(saveBin(db, valid({ binNo: "2", binKigo: "g1" }), false)).toEqual({
      ok: false,
      error: { field: "binKigo", message: kigoJufukuMessage("g1") },
    });
    expect(snapshotBin(db)).toBe(before);
  });

  it("RULE-083 update moving bin 8 into the full kind 2 -> limit error, DB unchanged", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    expect(saveBin(db, valid({ binNo: "8", zairyoKbn: "2", binKigo: "C1" }), false)).toEqual({ ok: false, error: MIXTURE_FULL });
    expect(snapshotBin(db)).toBe(before);
  });

  it("RULE-083 new bin (number 8 free after its row was removed) into the full kind 2 (bins 9 and 10) -> limit error", () => {
    const db = sampleDb();
    deleteBinRow(db, 8);
    expect(saveBin(db, valid({ binNo: "8", zairyoKbn: "2", binKigo: "C1" }), true)).toEqual({ ok: false, error: MIXTURE_FULL });
    expect(countBin(db)).toBe(12);
  });

  it("RULE-083 legacy fact (spec U-7): stored data already over the limit (2 cement bins) -> updating either bin in the cement kind is refused", () => {
    const db = schemaDb();
    insBin(db, 1, 1, "セメントA", 0, 1, "C1");
    insBin(db, 2, 1, "セメントB", 0, 1, "C2");
    expect(saveBin(db, valid({ binNo: "2", zairyoKbn: "1", zairyoMei: "セメントB", binKigo: "C2" }), false)).toEqual({
      ok: false,
      error: CEMENT_FULL,
    });
  });

  it("RULE-083 bins with SHIYO_FLG 0 count toward the limit when saving (one unused cement bin blocks a second cement bin)", () => {
    const db = schemaDb();
    insBin(db, 1, 1, "セメントA", 0, 0, "C1");
    expect(saveBin(db, valid({ binNo: "2", zairyoKbn: "1", zairyoMei: "セメントB", binKigo: "C2" }), true)).toEqual({
      ok: false,
      error: CEMENT_FULL,
    });
    expect(countBin(db)).toBe(1);
  });

  it("RULE-104 + RULE-081 field error AND duplicate number -> the field error is returned", () => {
    const db = sampleDb();
    expect(saveBin(db, valid({ binNo: "8", zairyoKbn: "1", binKigo: "C1", zairyoMei: "" }), true)).toEqual({
      ok: false,
      error: { field: "zairyoMei", message: MSG.zairyoMeiRequired },
    });
  });

  // BD:91-94 throws InvalidOperationException("ビン番号 8 はすでに登録されています。") INSIDE the transaction when isShinki and the row
  // exists. Because saveBin re-runs CheckShinkiJufuku first (task spec), that branch cannot be reached from the public API
  // (single process, synchronous DB). Not pinned until report question Q1 is answered.
  it.todo("RULE-110 pending Q1: new + registered number INSIDE the transaction -> throws Error('ビン番号 8 はすでに登録されています。'), DB unchanged");
});
