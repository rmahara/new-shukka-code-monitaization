// Shared helpers for the FrmDokaju characterization tests (no implementation import except types).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Shukka/FrmDokaju.cs (D), FrmDokaju.Db.cs (DD), FrmDokaju.Designer.cs (DG), Common/GamenUtil.cs (GU),
// Common/NyuryokuCheck.cs (NC), Common/ShukkaKey.cs (SK), Common/DbAccess.cs (DA), Common/DbInit.cs (DI), Common/DbInitSample.cs (DIS).
// NO .NET run was used for any expected value. The sample tables come from an independent Python reader of DIS (see sampleExpected.ts).
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { BatchInput, MeisaiRow } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and NO rows at all. */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (13 bins, 36 vouchers T_JISSEKI, 66 batches / 536 rows T_DOKAJU on 2026-12-01..04 and 12-07). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

// ---------------------------------------------------------------------------------------------------------------------
// Bins
// ---------------------------------------------------------------------------------------------------------------------

interface BinMeta {
  readonly binKigo: string;
  readonly zairyoMei: string;
  readonly zairyoKbn: number;
  readonly keiryoKeta: number;
}

/** The 13 sample bins (DIS:83-96). keta: water 1, 混和剤 2, others 0. kbn 4/5 are the aggregates (ZairyoKbn.IsKotsuzai). */
export const SAMPLE_BINS: Readonly<Record<number, BinMeta>> = {
  1: { binKigo: "G1", zairyoMei: "砕石2005", zairyoKbn: 5, keiryoKeta: 0 },
  2: { binKigo: "G2", zairyoMei: "砕石1505", zairyoKbn: 5, keiryoKeta: 0 },
  3: { binKigo: "G3", zairyoMei: "砕石4005", zairyoKbn: 5, keiryoKeta: 0 },
  4: { binKigo: "S1", zairyoMei: "陸砂", zairyoKbn: 4, keiryoKeta: 0 },
  5: { binKigo: "S2", zairyoMei: "砕砂", zairyoKbn: 4, keiryoKeta: 0 },
  6: { binKigo: "S3", zairyoMei: "山砂", zairyoKbn: 4, keiryoKeta: 0 },
  7: { binKigo: "W1", zairyoMei: "上水道水", zairyoKbn: 3, keiryoKeta: 1 },
  8: { binKigo: "C1", zairyoMei: "普通ポルトランド", zairyoKbn: 1, keiryoKeta: 0 },
  9: { binKigo: "F1", zairyoMei: "フライアッシュ", zairyoKbn: 2, keiryoKeta: 0 },
  10: { binKigo: "F2", zairyoMei: "高炉スラグ微粉末", zairyoKbn: 2, keiryoKeta: 0 },
  11: { binKigo: "AE1", zairyoMei: "AE減水剤", zairyoKbn: 6, keiryoKeta: 2 },
  12: { binKigo: "AE2", zairyoMei: "AE剤", zairyoKbn: 6, keiryoKeta: 2 },
  13: { binKigo: "AE3", zairyoMei: "高性能AE減水剤", zairyoKbn: 6, keiryoKeta: 2 },
};

export const ALL_BINS: readonly number[] = Object.keys(SAMPLE_BINS).map(Number);
/** Bins of the small DB (`miniDb`): G1(5), S1(4), W1 water keta 1, C1 cement, AE1 keta 2. */
export const MINI_BINS: readonly number[] = [1, 4, 7, 8, 11];

export function insBin(db: Db, no: number, kbn: number, mei: string | null, keta: number, shiyoFlg: number, kigo: string | null): void {
  execute(
    db,
    "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (@NO, @KBN, @MEI, @KETA, @FLG, @KIGO)",
    { NO: no, KBN: kbn, MEI: mei, KETA: keta, FLG: shiyoFlg, KIGO: kigo },
  );
}

export function setBinShiyo(db: Db, binNo: number, flg: number): void {
  execute(db, "UPDATE M_BIN SET SHIYO_FLG = @F WHERE BIN_NO = @B", { F: flg, B: binNo });
}

export function deleteBin(db: Db, binNo: number): void {
  execute(db, "DELETE FROM M_BIN WHERE BIN_NO = @B", { B: binNo });
}

export function insKeiyaku(db: Db, cd: string, genba: string | null): void {
  execute(db, "INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES (@CD, @G)", { CD: cd, G: genba });
}

// ---------------------------------------------------------------------------------------------------------------------
// Vouchers (T_JISSEKI) and batches (T_DOKAJU)
// ---------------------------------------------------------------------------------------------------------------------

/** "001-01-02" -> [1, 1, 2] (the voucher key text of the combo: shukkaNo-edaban-ruikeiDaisu). */
export function parseKey(key: string): [number, number, number] {
  const [a, b, c] = key.split("-").map(Number);
  return [a ?? 0, b ?? 0, c ?? 0];
}

export interface JissekiOver {
  readonly keiyaku?: string | null;
  readonly haigo?: string | null;
  readonly sha?: string | null;
  readonly seizo?: string | null;
  readonly hatsu?: string | null;
}

/** Insert one T_JISSEKI row (bypassing T_YOTEI). Defaults: no contract, no mix, no car, no quantity, no departure time (all NULL). */
export function insJisseki(db: Db, shukkaBi: string, key: string, over: JissekiOver = {}): void {
  const [no, eda, dai] = parseKey(key);
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU) " +
      "VALUES (@BI, @NO, @EDA, @DAI, @KC, @HG, @SHA, @SEIZO, @HATSU)",
    {
      BI: shukkaBi, NO: no, EDA: eda, DAI: dai, KC: over.keiyaku ?? null, HG: over.haigo ?? null, SHA: over.sha ?? null,
      SEIZO: over.seizo ?? null, HATSU: over.hatsu ?? null,
    },
  );
}

/** One bin row of a batch: [binNo, settei, keiryo, hyomensui] (TEXT as stored; null = NULL). */
export type Gyo = readonly [number, string | null, string | null, string | null];

/** Insert the rows of one batch as is. ruikei / jikoku / neri may be null (old DB without those values). */
export function insBatch(
  db: Db, shukkaBi: string, key: string, batchNo: number, ruikei: number | null, jikoku: string | null, neri: string | null,
  rows: readonly Gyo[],
): void {
  const [no, eda, dai] = parseKey(key);
  for (const [bin, settei, keiryo, hyo] of rows) {
    execute(
      db,
      "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) " +
        "VALUES (@BI, @NO, @EDA, @DAI, @B, @BIN, @R, @J, @N, @S, @K, @H)",
      { BI: shukkaBi, NO: no, EDA: eda, DAI: dai, B: batchNo, BIN: bin, R: ruikei, J: jikoku, N: neri, S: settei, K: keiryo, H: hyo },
    );
  }
}

/** Small DB: 5 bins (MINI_BINS), contract K001 "架空現場", voucher 2026-12-01 001-01-01 (car 318, mix A04163, 3.75, departs 08:20). No batches. */
export function miniDb(): Db {
  const db = schemaDb();
  insBin(db, 1, 5, "砕石2005", 0, 1, "G1");
  insBin(db, 4, 4, "陸砂", 0, 1, "S1");
  insBin(db, 7, 3, "上水道水", 1, 1, "W1");
  insBin(db, 8, 1, "普通ポルトランド", 0, 1, "C1");
  insBin(db, 11, 6, "AE減水剤", 2, 1, "AE1");
  insKeiyaku(db, "K001", "架空現場");
  insJisseki(db, "2026-12-01", "001-01-01", { keiyaku: "K001", haigo: "A04163", sha: "318", seizo: "3.75", hatsu: "08:20" });
  return db;
}

// ---------------------------------------------------------------------------------------------------------------------
// Raw DB readers (to prove what is stored, exactly as stored)
// ---------------------------------------------------------------------------------------------------------------------

function normalize(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v]));
}

/** Raw T_DOKAJU rows of one batch in bin order, exactly as stored. */
export function rawBatch(db: Db, shukkaBi: string, key: string, batchNo: number): Record<string, unknown>[] {
  const [no, eda, dai] = parseKey(key);
  return query(
    db,
    "SELECT BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU FROM T_DOKAJU " +
      "WHERE SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA AND RUIKEI_DAISU = @DAI AND BATCH_NO = @B ORDER BY BIN_NO",
    { BI: shukkaBi, NO: no, EDA: eda, DAI: dai, B: batchNo },
  ).map(normalize);
}

/** Compact form of rawBatch: [bin, settei, keiryo, hyomensui]. */
export function rawGyo(db: Db, shukkaBi: string, key: string, batchNo: number): (string | number | null)[][] {
  return rawBatch(db, shukkaBi, key, batchNo).map((r) => [r.BIN_NO, r.SETTEI_CHI, r.KEIRYO_CHI, r.HYOMENSUI_RITSU] as (string | number | null)[]);
}

export function countDokaju(db: Db): number {
  return Number(query(db, "SELECT COUNT(*) AS N FROM T_DOKAJU")[0]?.N);
}

/** Every T_DOKAJU and T_JISSEKI row as JSON (used only to prove "nothing changed"). */
export function snapshotAll(db: Db): string {
  const dokaju = query(db, "SELECT * FROM T_DOKAJU ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO").map(normalize);
  const jisseki = query(db, "SELECT * FROM T_JISSEKI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU").map(normalize);
  return JSON.stringify([dokaju, jisseki]);
}

/** T_DOKAJU rows of every batch except the given one. */
export function snapshotExcept(db: Db, shukkaBi: string, key: string, batchNo: number): string {
  const [no, eda, dai] = parseKey(key);
  return JSON.stringify(
    query(
      db,
      "SELECT * FROM T_DOKAJU WHERE NOT (SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA AND RUIKEI_DAISU = @DAI AND BATCH_NO = @B) " +
        "ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO",
      { BI: shukkaBi, NO: no, EDA: eda, DAI: dai, B: batchNo },
    ).map(normalize),
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Screen input
// ---------------------------------------------------------------------------------------------------------------------

export const BI = "2026-12-01";

/**
 * Header of a NEW batch on the sample data: voucher 001-01-01 of 2026-12-01 already has batches 1 and 2, the day's last cumulative
 * number is 13. So batch 3 / cumulative 14 is free on both counts (DD:104-117).
 */
export function input(over: Partial<BatchInput> = {}): BatchInput {
  return { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: "14", batchNo: "3", keiryoJikoku: "09:30", neriRyo: "1.50", ...over };
}

/** Per-row override. `hyoji` defaults to the (final) settei/keiryo, i.e. "unchanged since display"; give a partial to differ. */
export interface Cell extends Partial<BinMeta> {
  readonly setteiChi?: string;
  readonly keiryoChi?: string;
  readonly hyomensuiRitsu?: string;
  readonly hyoji?: Partial<MeisaiRow["hyoji"]>;
}

/** One grid row (blank unless overridden). Bins outside the 13 sample bins default to kbn 5 / keta 0 / "材料{n}". */
export function mk(binNo: number, over: Cell = {}): MeisaiRow {
  const meta = SAMPLE_BINS[binNo] ?? { binKigo: `X${binNo}`, zairyoMei: `材料${binNo}`, zairyoKbn: 5, keiryoKeta: 0 };
  const kbn = over.zairyoKbn ?? meta.zairyoKbn;
  const setteiChi = over.setteiChi ?? "";
  const keiryoChi = over.keiryoChi ?? "";
  return {
    binNo,
    binKigo: over.binKigo ?? meta.binKigo,
    zairyoMei: over.zairyoMei ?? meta.zairyoMei,
    zairyoKbn: kbn,
    keiryoKeta: over.keiryoKeta ?? meta.keiryoKeta,
    setteiChi,
    keiryoChi,
    hyomensuiRitsu: over.hyomensuiRitsu ?? "",
    hyomensuiReadOnly: kbn !== 4 && kbn !== 5,
    hyoji: { setteiChi, keiryoChi, ...over.hyoji },
  };
}

/** Rows for the given bins (default: the 13 sample bins), blank except for the overrides. */
export function grid(over: Readonly<Record<number, Cell>> = {}, bins: readonly number[] = ALL_BINS): MeisaiRow[] {
  return bins.map((n) => mk(n, over[n]));
}

/** Copy of a row list with one bin changed. */
export function patch(rows: readonly MeisaiRow[], binNo: number, over: Partial<Omit<MeisaiRow, "binNo">>): MeisaiRow[] {
  return rows.map((r) => (r.binNo === binNo ? { ...r, ...over } : r));
}

/** A grid that passes every row check: bin 4 (S1) with settei / keiryo. */
export function okGrid(bins: readonly number[] = ALL_BINS): MeisaiRow[] {
  return grid({ 4: { setteiChi: "698", keiryoChi: "693", hyomensuiRitsu: "2.6" } }, bins);
}

// ---------------------------------------------------------------------------------------------------------------------
// Message literals (each copied from the C# source; file:line in the comment)
// ---------------------------------------------------------------------------------------------------------------------

export const MSG = {
  denpyoRequired: "伝票Noを選んでください。", // D:199 + GU:133-140
  ruikeiRequired: "当日累計バッチ数を入力してください。", // D:486 + GU:92-95
  ruikeiFormat: "当日累計バッチ数は3 桁以内の整数で入力してください。", // GU:98 + 143-148: no space before "3"
  ruikeiMin: "当日累計バッチ数は 1 以上を入力してください。", // D:514
  batchRequired: "バッチ数を入力してください。",
  batchFormat: "バッチ数は2 桁以内の整数で入力してください。",
  batchMin: "バッチ数は 1 以上を入力してください。",
  jikokuRequired: "計量時刻を入力してください。", // D:490 + GU:119-124
  jikokuFormat: "計量時刻は HH:mm の形（例: 08:30）で入力してください。", // GU:128
  neriRequired: "練量を入力してください。", // D:494
  neriFormat: "練量は整数 2 桁、小数 2 桁以内の数値で入力してください。", // GU:98 + 143-148
  neriPositive: "練量は 0 より大きい値を入力してください。", // D:500
  noInput: "設定値と計量値を1ビン以上入力してください。", // D:581
  noShukka: "この出荷日の出荷実績がありません。先に「出荷実績」の画面で伝票を登録してください。", // D:149
  sakujoSelect: "削除するバッチを一覧から選んでください。", // D:233
  noBins: "登録するビンがありません。", // DD:168
} as const;

/** GU:143-148: keta > 0 -> "整数 5 桁、小数 {keta} 桁以内の数値"; keta = 0 -> "5 桁以内の整数" (keta is the TOLERATED digit count, D:610, 616). */
const chiSetsumei = (keta: number): string => (keta > 0 ? `整数 5 桁、小数 ${keta} 桁以内の数値` : "5 桁以内の整数");
export const chiMessage = (mei: string, komoku: "設定値" | "計量値", keta: number): string =>
  `${mei}の${komoku}は${chiSetsumei(keta)}で入力してください。`;
export const chiRequired = (mei: string, komoku: "設定値" | "計量値"): string => `${mei}の${komoku}を入力してください。`; // D:633
export const hyomensuiMessage = (mei: string): string => `${mei}の表面水率は整数 2 桁、小数 1 桁以内の数値で入力してください。`; // D:649
export const hyomensuiOnly = (mei: string): string => `${mei}の表面水率を入れるときは、設定値と計量値も入力してください。`; // D:607

/** D:534-536. `next` is GetNextBatchNo. */
export const batchJufukuMessage = (hyoji: string, n: number, next: number): string =>
  `バッチ数 ${n} は、${hyoji} ですでに使っています。\nバッチ数は伝票の中の番号です。ほかの番号（次の番号は ${next}）を入力してください。`;
/** D:558-560. `next` is GetNextRuikeiBatchNo. */
export const ruikeiJufukuMessage = (n: number, shiyo: string, next: number): string =>
  `当日累計バッチ数 ${n} は、この出荷日に ${shiyo} で使っています。\n当日累計バッチ数は1日の通し番号です。ほかの番号（次の番号は ${next}）を入力してください。`;
/** D:210-213 */
export const torokuConfirm = (hyoji: string, batchNo: number, ruikei: number, isShinki: boolean): string =>
  `${hyoji}${isShinki ? " に" : " の"}バッチ数 ${batchNo}（当日累計 ${ruikei}）${isShinki ? "を追加します。よろしいですか？" : "を更新します。よろしいですか？"}`;
/** D:236 */
export const sakujoConfirm = (hyoji: string, batchNo: number): string => `${hyoji} のバッチ数 ${batchNo} のバッチを削除します。よろしいですか？`;
