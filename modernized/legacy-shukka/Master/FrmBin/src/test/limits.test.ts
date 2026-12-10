// FrmBin soft checks that run after InputCheck: getKbnJogenError (BD:129-145) and getKetaGenshoKakunin (BD:110-127, IsShiyoChu BD:147-152).
//   RULE-083 (max bins per material kind), RULE-053 / RULE-145 (warning when reducing decimal places of a bin in use)
// Oracle: C# read by hand. Limits = TanniryoCalc.KBN_RETSU (TC:49-57): kind 1 -> {0} 1 column, 2 -> {1,2} 2, 3 -> {3} 1, 4 -> {4,5,6} 3,
//   5 -> {8,9,10} 3, 6 -> {12,13,14} 3 (sum 13 = BIN_NO_MAX); GetBinSuMax = length of that array (TC:106-109).
// Sample bins per kind (DS:80-92): 1 {8}, 2 {9,10}, 3 {7}, 4 {4,5,6}, 5 {1,2,3}, 6 {11,12,13}  -> every kind is FULL in the sample.
import { describe, expect, it } from "vitest";
import { getKbnJogenError, getKetaGenshoKakunin } from "../main/index";
import {
  deleteBinRow,
  deleteDokajuOf,
  deleteTanniOf,
  insBin,
  insDokaju,
  insTanni,
  MSG,
  sampleDb,
  schemaDb,
  snapshotBin,
  valid,
} from "./support";

const TAIL = "\n使わなくなったビンを削除するか、ほかの材料区分にしてから登録してください。";

/** BD:142-144 with the kind name and limit written out as literals in every table row below. */
const KBN_TABLE = [
  [1, "セメント", 1, `セメントのビンは 1 つまでです（帳票のセメントの列が 1 列のため）。${TAIL}`],
  [2, "混和材", 2, `混和材のビンは 2 つまでです（帳票の混和材の列が 2 列のため）。${TAIL}`],
  [3, "水", 1, `水のビンは 1 つまでです（帳票の水の列が 1 列のため）。${TAIL}`],
  [4, "細骨材", 3, `細骨材のビンは 3 つまでです（帳票の細骨材の列が 3 列のため）。${TAIL}`],
  [5, "粗骨材", 3, `粗骨材のビンは 3 つまでです（帳票の粗骨材の列が 3 列のため）。${TAIL}`],
  [6, "混和剤", 3, `混和剤のビンは 3 つまでです（帳票の混和剤の列が 3 列のため）。${TAIL}`],
] as const;

describe("getKbnJogenError: limit per material kind (BD:133-145, TC:49-57,106-109)", () => {
  describe.each(KBN_TABLE)("kind %i %s (limit %i)", (kbn, _mei, limit, message) => {
    it(`RULE-083 ${limit - 1} other bins in the kind -> null (below the limit)`, () => {
      const db = schemaDb();
      for (let i = 1; i <= limit - 1; i += 1) insBin(db, i, kbn, "他", 0, 1, `X${i}`);
      expect(getKbnJogenError(db, valid({ binNo: "13", zairyoKbn: String(kbn) }))).toBeNull();
    });

    it(`RULE-083 exactly ${limit} other bins in the kind -> error with the literal message (hoka >= jogen, BD:138)`, () => {
      const db = schemaDb();
      for (let i = 1; i <= limit; i += 1) insBin(db, i, kbn, "他", 0, 1, `X${i}`);
      expect(getKbnJogenError(db, valid({ binNo: "13", zairyoKbn: String(kbn) }))).toBe(message);
    });

    it(`RULE-083 ${limit + 1} other bins (legacy data already over the limit) -> error too (BD:138 is >=, not ==)`, () => {
      const db = schemaDb();
      for (let i = 1; i <= limit + 1; i += 1) insBin(db, i, kbn, "他", 0, 1, `X${i}`);
      expect(getKbnJogenError(db, valid({ binNo: "13", zairyoKbn: String(kbn) }))).toBe(message);
    });

    it("RULE-083 the bin itself is excluded: editing one of the full set of bins -> null", () => {
      const db = schemaDb();
      for (let i = 1; i <= limit; i += 1) insBin(db, i, kbn, "他", 0, 1, `X${i}`);
      expect(getKbnJogenError(db, valid({ binNo: "1", zairyoKbn: String(kbn) }))).toBeNull();
    });
  });

  it("RULE-083 empty table -> null for every kind", () => {
    const db = schemaDb();
    for (let kbn = 1; kbn <= 6; kbn += 1) {
      expect(getKbnJogenError(db, valid({ binNo: "1", zairyoKbn: String(kbn) }))).toBeNull();
    }
  });

  it("RULE-083 bins of OTHER kinds are not counted (kind 4 holds 3 bins, kind 5 gets a new one)", () => {
    const db = schemaDb();
    for (let i = 1; i <= 3; i += 1) insBin(db, i, 4, "砂", 0, 1, `S${i}`);
    expect(getKbnJogenError(db, valid({ binNo: "13", zairyoKbn: "5" }))).toBeNull();
  });

  it("RULE-083 bins with SHIYO_FLG = 0 are counted (BD:129-132 comment): 1 unused cement bin fills the cement kind", () => {
    const db = schemaDb();
    insBin(db, 8, 1, "普通ポルトランド", 0, 0, "C1");
    expect(getKbnJogenError(db, valid({ binNo: "9", zairyoKbn: "1" }))).toBe(KBN_TABLE[0][3]);
  });

  it("RULE-083 new bin and kind change use the same test: moving registered bin 5 (kind 4) into full kind 5 -> error", () => {
    expect(getKbnJogenError(sampleDb(), valid({ binNo: "5", zairyoKbn: "5" }))).toBe(KBN_TABLE[4][3]);
  });

  it("RULE-083 ... and a NOT-yet-registered number (bin 4 row deleted first) entering full kind 5 -> the same error", () => {
    const db = sampleDb();
    deleteBinRow(db, 4);
    expect(getKbnJogenError(db, valid({ binNo: "4", zairyoKbn: "5" }))).toBe(KBN_TABLE[4][3]);
  });

  it("RULE-083 sample data: every kind is full, so an edit that keeps its own kind passes (bins 8, 10, 7, 6, 3, 13)", () => {
    const db = sampleDb();
    expect(getKbnJogenError(db, valid({ binNo: "8", zairyoKbn: "1" }))).toBeNull();
    expect(getKbnJogenError(db, valid({ binNo: "10", zairyoKbn: "2" }))).toBeNull();
    expect(getKbnJogenError(db, valid({ binNo: "7", zairyoKbn: "3" }))).toBeNull();
    expect(getKbnJogenError(db, valid({ binNo: "6", zairyoKbn: "4" }))).toBeNull();
    expect(getKbnJogenError(db, valid({ binNo: "3", zairyoKbn: "5" }))).toBeNull();
    expect(getKbnJogenError(db, valid({ binNo: "13", zairyoKbn: "6" }))).toBeNull();
  });

  it("RULE-083 sample data: moving bin 8 (cement) to kind 2 (bins 9 and 10 already there) -> mixture-material limit error", () => {
    expect(getKbnJogenError(sampleDb(), valid({ binNo: "8", zairyoKbn: "2" }))).toBe(KBN_TABLE[1][3]);
  });

  it("RULE-083 sample data: moving bin 1 (coarse) to kind 1 (cement, bin 8 already there) -> cement limit error", () => {
    expect(getKbnJogenError(sampleDb(), valid({ binNo: "1", zairyoKbn: "1" }))).toBe(KBN_TABLE[0][3]);
  });

  it("RULE-083 sample data: freeing one slot (bin 10 deleted) lets bin 8 move to kind 2 (1 other bin < 2)", () => {
    const db = sampleDb();
    deleteBinRow(db, 10);
    expect(getKbnJogenError(db, valid({ binNo: "8", zairyoKbn: "2" }))).toBeNull();
  });

  it("RULE-083 the bin number is trimmed before the self-exclusion (' 8 ' is bin 8)", () => {
    expect(getKbnJogenError(sampleDb(), valid({ binNo: " 8 ", zairyoKbn: "1" }))).toBeNull();
  });

  it("RULE-083 does not write anything", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    getKbnJogenError(db, valid({ binNo: "8", zairyoKbn: "2" }));
    expect(snapshotBin(db)).toBe(before);
  });
});

describe("getKetaGenshoKakunin: warning when reducing the decimal places of a bin in use (BD:113-127)", () => {
  // Sample bin 7 (water, keta 1) is used by M_HAIGO_TANNI (5 rows) and T_DOKAJU (66 rows); bin 11 (keta 2) too; bin 10 and 13 are unused.
  const water = (keta: string) => valid({ binNo: "7", zairyoKbn: "3", zairyoMei: "上水道水", binKigo: "W1", keiryoKeta: keta });

  it("RULE-053 literal warning text: used bin 7, keta 1 -> 0 (two lines joined by LF, full-width brackets)", () => {
    expect(getKetaGenshoKakunin(sampleDb(), water("0"))).toBe(
      "このビンは使用中です（動荷重または配合表単位量で使われています）。\n小数桁を減らしても既存のデータは変更されませんが、帳票の表示桁が変わります。",
    );
  });

  it("RULE-145 reduction on a used bin -> warning (same constant as MSG.ketaWarning)", () => {
    expect(getKetaGenshoKakunin(sampleDb(), water("0"))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 same keta (1 -> 1) -> null (not a reduction)", () => {
    expect(getKetaGenshoKakunin(sampleDb(), water("1"))).toBeNull();
  });

  it("RULE-053 increase (1 -> 2) -> null", () => {
    expect(getKetaGenshoKakunin(sampleDb(), water("2"))).toBeNull();
  });

  it("RULE-053 bin 11 keta 2 -> 1 and 2 -> 0 both reduce -> warning", () => {
    const base = valid({ binNo: "11", zairyoKbn: "6", zairyoMei: "AE減水剤", binKigo: "AE1" });
    expect(getKetaGenshoKakunin(sampleDb(), { ...base, keiryoKeta: "1" })).toBe(MSG.ketaWarning);
    expect(getKetaGenshoKakunin(sampleDb(), { ...base, keiryoKeta: "0" })).toBe(MSG.ketaWarning);
  });

  it("RULE-053 bin 11 keta 2 -> 2 or 3 -> null", () => {
    const base = valid({ binNo: "11", zairyoKbn: "6", zairyoMei: "AE減水剤", binKigo: "AE1" });
    expect(getKetaGenshoKakunin(sampleDb(), { ...base, keiryoKeta: "2" })).toBeNull();
    expect(getKetaGenshoKakunin(sampleDb(), { ...base, keiryoKeta: "3" })).toBeNull();
  });

  it("RULE-053 reduction on an UNUSED bin (bin 13, keta 2 -> 0; sample rows 10 and 13 are in neither table) -> null", () => {
    const input = valid({ binNo: "13", zairyoKbn: "6", zairyoMei: "高性能AE減水剤", binKigo: "AE3", keiryoKeta: "0" });
    expect(getKetaGenshoKakunin(sampleDb(), input)).toBeNull();
  });

  it("RULE-053 the bin is not registered (new bin) -> null even if the table holds rows of that number", () => {
    const db = schemaDb();
    insTanni(db, "H1", 5);
    expect(getKetaGenshoKakunin(db, valid({ binNo: "5", keiryoKeta: "0" }))).toBeNull();
  });

  it("RULE-053 used only by M_HAIGO_TANNI (dynamic-load rows removed) -> warning", () => {
    const db = sampleDb();
    deleteDokajuOf(db, 7);
    expect(getKetaGenshoKakunin(db, water("0"))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 used only by T_DOKAJU (unit-quantity rows removed) -> warning", () => {
    const db = sampleDb();
    deleteTanniOf(db, 7);
    expect(getKetaGenshoKakunin(db, water("0"))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 used by neither table -> null even though the keta is reduced", () => {
    const db = sampleDb();
    deleteTanniOf(db, 7);
    deleteDokajuOf(db, 7);
    expect(getKetaGenshoKakunin(db, water("0"))).toBeNull();
  });

  it("RULE-053 'in use' is row existence only: one tanni row with all quantities NULL on a keta-3 bin -> warning for keta 2", () => {
    const db = schemaDb();
    insBin(db, 4, 4, "陸砂", 3, 1, "S1");
    insTanni(db, "H1", 4);
    expect(getKetaGenshoKakunin(db, valid({ binNo: "4", zairyoKbn: "4", keiryoKeta: "2" }))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 one dynamic-load row is enough", () => {
    const db = schemaDb();
    insBin(db, 4, 4, "陸砂", 3, 1, "S1");
    insDokaju(db, 4, 1);
    expect(getKetaGenshoKakunin(db, valid({ binNo: "4", zairyoKbn: "4", keiryoKeta: "0" }))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 rows of ANOTHER bin do not make this bin used", () => {
    const db = schemaDb();
    insBin(db, 4, 4, "陸砂", 3, 1, "S1");
    insTanni(db, "H1", 5);
    insDokaju(db, 6, 2);
    expect(getKetaGenshoKakunin(db, valid({ binNo: "4", zairyoKbn: "4", keiryoKeta: "0" }))).toBeNull();
  });

  it("RULE-053 the use flag of the input does not matter (isShiyo false on a used bin still warns; BD:113-127 never reads it)", () => {
    expect(getKetaGenshoKakunin(sampleDb(), { ...water("0"), isShiyo: false })).toBe(MSG.ketaWarning);
  });

  it("RULE-053 a stored bin with SHIYO_FLG 0 that is used still warns", () => {
    const db = schemaDb();
    insBin(db, 4, 4, "陸砂", 3, 0, "S1");
    insTanni(db, "H1", 4);
    expect(getKetaGenshoKakunin(db, valid({ binNo: "4", zairyoKbn: "4", keiryoKeta: "1" }))).toBe(MSG.ketaWarning);
  });

  it("RULE-053 the bin number is trimmed (' 07 ' is bin 7)", () => {
    expect(getKetaGenshoKakunin(sampleDb(), { ...water("0"), binNo: " 07 " })).toBe(MSG.ketaWarning);
  });

  it("RULE-053 does not write anything", () => {
    const db = sampleDb();
    const before = snapshotBin(db);
    getKetaGenshoKakunin(db, water("0"));
    expect(snapshotBin(db)).toBe(before);
  });
});
