// Shared helpers for the FrmBin characterization tests (no implementation import except types).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Master/FrmBin.cs (B), Master/FrmBin.Db.cs (BD), Master/FrmBin.Designer.cs (BG), Common/GamenUtil.cs (GU),
// Common/NyuryokuCheck.cs (NC), Common/ZairyoKbn.cs, Common/DbInit.cs, Common/DbInitSample.cs (DS), Report/TanniryoCalc.cs (TC).
// NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { BinInput } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and NO bin rows. */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (13 bins, 5 mix tables with 39 unit-quantity rows, 66 batches = 536 dynamic-load rows). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

/**
 * A valid input. It equals sample bin 1 (DS:80: 1, 砕石2005, kbn 5, keta 0, G1) so that, on sampleDb, it is a no-op "update of bin 1"
 * and, on schemaDb, it is a free new bin 1. Override single fields per test.
 */
export function valid(over: Partial<BinInput> = {}): BinInput {
  return {
    binNo: "1",
    zairyoKbn: "5",
    zairyoMei: "砕石2005",
    keiryoKeta: "0",
    binKigo: "G1",
    isShiyo: true,
    ...over,
  };
}

/** U+FF5E, the tilde used in the range messages (B:271, B:301: bytes ef bd 9e). */
export const TILDE = "～";
export const IDEOGRAPHIC_SPACE = "　"; // char.IsWhiteSpace is true for U+3000, so Trim() / IsNullOrWhiteSpace treat it as blank

/** Message literals shared by several files. Each one is copied from the C# source (file:line in the comment). */
export const MSG = {
  binNoRequired: "ビン番号を入力してください。", // GU:94 + B:263
  binNoFormat: "ビン番号は2 桁以内の整数で入力してください。", // GU:98,145-147: no space before "2", one space between "2" and "桁"
  binNoRange: `ビン番号は 1${TILDE}13 で入力してください（帳票の列が 13 ビン分のため）。`, // B:270-271
  kbnRequired: "材料区分を選んでください。", // GU:137
  zairyoMeiRequired: "材料名を入力してください。", // GU:66
  zairyoMeiTooLong: "材料名は 20 文字以内で入力してください。", // GU:70
  binKigoFormat: "ビン記号は半角英数字 5 文字以内で入力してください（例: G1）。", // B:249-250
  ketaRequired: "計量値の小数桁を入力してください。", // GU:94 + B:238
  ketaFormat: "計量値の小数桁は1 桁以内の整数で入力してください。", // GU:98,145-147
  ketaRange: `計量値の小数桁は 0${TILDE}4 で入力してください。`, // B:301
  ketaWarning:
    "このビンは使用中です（動荷重または配合表単位量で使われています）。\n" +
    "小数桁を減らしても既存のデータは変更されませんが、帳票の表示桁が変わります。", // BD:125-126
  selectFromList: "削除するビンを一覧から選んでください。", // B:134
} as const;

/** "ビン記号 {kigo} はほかのビンで使われています。" (B:254-255; kigo is the TRIMMED input, case as typed) */
export const kigoJufukuMessage = (kigo: string): string => `ビン記号 ${kigo} はほかのビンで使われています。`;

/** New-entry duplicate (B:287-289; the number is the parsed int, so "08" prints 8). */
export const shinkiJufukuMessage = (n: number): string =>
  `ビン番号 ${n} はすでに登録されています。\nそのビンを直すときは、一覧から選んでください。`;

/** The 13 sample bins, DS:80-92. keta: water 1, 混和剤 2, others 0. */
export const SAMPLE_BINS = [
  { no: 1, kigo: "G1", kbn: 5, kbnMei: "粗骨材", mei: "砕石2005", keta: 0 },
  { no: 2, kigo: "G2", kbn: 5, kbnMei: "粗骨材", mei: "砕石1505", keta: 0 },
  { no: 3, kigo: "G3", kbn: 5, kbnMei: "粗骨材", mei: "砕石4005", keta: 0 },
  { no: 4, kigo: "S1", kbn: 4, kbnMei: "細骨材", mei: "陸砂", keta: 0 },
  { no: 5, kigo: "S2", kbn: 4, kbnMei: "細骨材", mei: "砕砂", keta: 0 },
  { no: 6, kigo: "S3", kbn: 4, kbnMei: "細骨材", mei: "山砂", keta: 0 },
  { no: 7, kigo: "W1", kbn: 3, kbnMei: "水", mei: "上水道水", keta: 1 },
  { no: 8, kigo: "C1", kbn: 1, kbnMei: "セメント", mei: "普通ポルトランド", keta: 0 },
  { no: 9, kigo: "F1", kbn: 2, kbnMei: "混和材", mei: "フライアッシュ", keta: 0 },
  { no: 10, kigo: "F2", kbn: 2, kbnMei: "混和材", mei: "高炉スラグ微粉末", keta: 0 },
  { no: 11, kigo: "AE1", kbn: 6, kbnMei: "混和剤", mei: "AE減水剤", keta: 2 },
  { no: 12, kigo: "AE2", kbn: 6, kbnMei: "混和剤", mei: "AE剤", keta: 2 },
  { no: 13, kigo: "AE3", kbn: 6, kbnMei: "混和剤", mei: "高性能AE減水剤", keta: 2 },
] as const;

/** Convert bigint columns to number so that toEqual can compare literals. */
function normalize(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v]));
}

/** Raw M_BIN row exactly as stored (NULL stays null; integers as number), or undefined when the bin is not stored. */
export function rawRow(db: Db, binNo: number): Record<string, unknown> | undefined {
  const row = query(
    db,
    "SELECT BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO FROM M_BIN WHERE BIN_NO = @NO",
    { NO: binNo },
  )[0];
  return row === undefined ? undefined : normalize(row);
}

export function countBin(db: Db): number {
  return Number(query(db, "SELECT COUNT(*) AS N FROM M_BIN")[0]?.N);
}

/** Whole M_BIN as JSON (used only to prove "nothing changed"). */
export function snapshotBin(db: Db): string {
  return JSON.stringify(query(db, "SELECT * FROM M_BIN ORDER BY BIN_NO").map(normalize));
}

/** Insert a bin row as is (NULL allowed), bypassing every check. */
export function insBin(
  db: Db,
  no: number,
  kbn: number,
  mei: string | null,
  keta: number,
  shiyoFlg: number,
  kigo: string | null,
): void {
  execute(
    db,
    "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (@NO, @KBN, @MEI, @KETA, @FLG, @KIGO)",
    { NO: no, KBN: kbn, MEI: mei, KETA: keta, FLG: shiyoFlg, KIGO: kigo },
  );
}

/** Insert one M_HAIGO_TANNI row for the bin with every quantity NULL (existence is all that matters to the legacy). */
export function insTanni(db: Db, haigoNo: string, binNo: number): void {
  execute(db, "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO) VALUES (@H, @B)", { H: haigoNo, B: binNo });
}

/** Insert n T_DOKAJU rows for the bin (distinct BATCH_NO so the primary key is satisfied). */
export function insDokaju(db: Db, binNo: number, n: number): void {
  db.transaction(() => {
    for (let batch = 1; batch <= n; batch += 1) {
      execute(
        db,
        "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO) VALUES ('2026-12-01', 1, 1, 1, @BATCH, @B)",
        { BATCH: batch, B: binNo },
      );
    }
  })();
}

export function countTanni(db: Db, binNo: number): number {
  return Number(query(db, "SELECT COUNT(*) AS N FROM M_HAIGO_TANNI WHERE BIN_NO = @B", { B: binNo })[0]?.N);
}

export function countDokaju(db: Db, binNo: number): number {
  return Number(query(db, "SELECT COUNT(*) AS N FROM T_DOKAJU WHERE BIN_NO = @B", { B: binNo })[0]?.N);
}

export function deleteTanniOf(db: Db, binNo: number): void {
  execute(db, "DELETE FROM M_HAIGO_TANNI WHERE BIN_NO = @B", { B: binNo });
}

export function deleteDokajuOf(db: Db, binNo: number): void {
  execute(db, "DELETE FROM T_DOKAJU WHERE BIN_NO = @B", { B: binNo });
}

export function deleteBinRow(db: Db, binNo: number): void {
  execute(db, "DELETE FROM M_BIN WHERE BIN_NO = @B", { B: binNo });
}
