// Shared helpers for the FrmHaigo characterization tests (no implementation import except types).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Master/FrmHaigo.cs (F), Master/FrmHaigo.Db.cs (FD), Master/FrmHaigo.Designer.cs (FG), Master/HaigoHanei.cs (HH),
// Common/GamenUtil.cs (GU), Common/NyuryokuCheck.cs (NC), Common/DbAccess.cs (DA), Common/DbInit.cs (DI), Common/DbInitSample.cs (DS),
// Report/TanniryoCalc.cs (TC). NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { HaigoInput, MeisaiRow } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and NO rows at all (no bins either). */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (13 bins, 5 mixes, 39 unit-quantity rows, 15 plans, 36 results). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

// ---------------------------------------------------------------------------------------------------------------------
// Header input
// ---------------------------------------------------------------------------------------------------------------------

/** A valid header for a NEW mix "N001" (not in the sample data). Override single fields per test. */
export function valid(over: Partial<HaigoInput> = {}): HaigoInput {
  return {
    haigoNo: "N001",
    yosekiWarimashi: "1.015",
    yobikata: "普通 27-18-20 N",
    yobiKyodo: "27",
    slump: "18",
    saidaiSunpo: "20",
    saikotsuzaiRitsu: "47.0",
    cementShurui: "普通ポルトランドセメント",
    biko: "",
    ...over,
  };
}

/** U+301C WAVE DASH, the character in the saikotsuzai message (F:369; verified by code point, not U+FF5E as in FrmBin). */
export const WAVE_DASH = "〜";
/** char.IsWhiteSpace is true for U+3000, so Trim() / IsNullOrWhiteSpace treat it as blank. */
export const IDEOGRAPHIC_SPACE = "　";

/** Message literals. Each one is copied from the C# source (file:line in the comment). */
export const MSG = {
  haigoNoRequired: "配合番号を入力してください。", // GU:66 (komoku + "を入力してください。")
  haigoNoTooLong: "配合番号は 10 文字以内で入力してください。", // GU:70
  haigoNoCode: "配合番号は半角英数字とハイフンで入力してください。", // GU:84
  yobikataRequired: "呼び方を入力してください。",
  yobikataTooLong: "呼び方は 30 文字以内で入力してください。",
  yobiKyodo: "呼び強度は3 桁以内の整数で入力してください。", // GU:98 + GU:145-147: no space before "3", one space between "3" and "桁"
  slump: "スランプは3 桁以内の整数で入力してください。",
  saidaiSunpo: "粗骨材の最大寸法は3 桁以内の整数で入力してください。",
  cementTooLong: "セメントの種類は 30 文字以内で入力してください。",
  warimashiRequired: "容積割増を入力してください。", // GU:94 (isHissu = true, F:348)
  warimashiFormat: "容積割増は整数 1 桁、小数 3 桁以内の数値で入力してください。", // GU:98,143-147
  warimashiZero: "容積割増は 0 より大きい値を入力してください。", // F:354
  saikotsu: `細骨材率は 0${WAVE_DASH}100 の数値（小数1桁まで）を入力してください。空欄でもかまいません。`, // F:369 (full-width parentheses)
  bikoTooLong: "備考は 200 文字以内で入力してください。",
  selectFromList: "削除する配合を一覧から選んでください。", // F:197
  haneiMae: "配合表単位量に反映してから登録してください。", // FD:12 (MSG_HANEI_MAE)
} as const;

/** F:338-340 (the number is the TRIMMED input). */
export const jufukuMessage = (no: string): string => `配合番号 ${no} はすでに登録されています。\nその配合を直すときは、一覧から選んでください。`;

/** F:545 */
export const hiritsuMessage = (mei: string): string =>
  `${mei}の比率は 0 より大きく 100 以下の数値（小数1桁まで）を入力してください。空欄でもかまいません。`;

/** F:557 + GU:143-148: keta > 0 -> "整数 5 桁、小数 {keta} 桁以内の数値"; keta = 0 -> "5 桁以内の整数" (keta is the BIN's, never the tolerated one). */
export const tanniMessage = (mei: string, keta: number): string =>
  keta > 0 ? `${mei}の単位量は整数 5 桁、小数 ${keta} 桁以内の数値で入力してください。` : `${mei}の単位量は5 桁以内の整数で入力してください。`;

/** HH:104-105 (the total is printed with ToString("0.#")). */
export const hiritsuGokeiMessage = (kbnMei: string, gokei: string): string =>
  `${kbnMei}の比率の合計が 100 になっていません（合計 ${gokei}）。比率を直してください。`;

/** FD:190-192 */
export const torokuFukaMessage = (jisseki: number): string =>
  `登録済みの配合表単位量を空欄にすると、その単位量は削除されます。\nこの配合は出荷実績（${jisseki} 件）で使われているため、配合表単位量を削除できません。\n（帳票の配合計画値に使います）`;

/** FD:210, FD:216 */
export const jissekiGuardMessage = (n: number): string => `この配合は出荷実績（${n} 件）で使われているため、削除できません。`;
export const yoteiGuardMessage = (n: number): string => `この配合は出荷予定（${n} 件）で使われているため、削除できません。`;

/** F:444-449 */
export const sakujoConfirmMessage = (no: string, tanni: number): string =>
  `配合番号 ${no} を削除します。` + (tanni > 0 ? `\nこの配合の配合表単位量（${tanni} 件）もいっしょに削除します。` : "") + "\nよろしいですか？";

/** F:174-176 */
export const torokuConfirmMessage = (no: string, isShinki: boolean): string =>
  `配合番号 ${no} を${isShinki ? "追加" : "更新"}します。よろしいですか？`;

// ---------------------------------------------------------------------------------------------------------------------
// Unit-quantity grid rows
// ---------------------------------------------------------------------------------------------------------------------

interface BinMeta {
  readonly binKigo: string;
  readonly zairyoMei: string;
  readonly zairyoKbn: number;
  readonly keiryoKeta: number;
}

/** The 13 sample bins (DS:80-92). keta: water 1, 混和剤 2, others 0. */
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

/** Per-row override. `hyoji` defaults to the (final) values, i.e. "unchanged since display"; give a partial to differ. */
export interface Cell extends Partial<BinMeta> {
  readonly hiritsu?: string;
  readonly haigoRyo?: string;
  readonly tanniRyo?: string;
  readonly haigoRetsuMei?: string;
  readonly hyoji?: Partial<MeisaiRow["hyoji"]>;
}

/** One grid row. Unknown bins (not one of the 13 sample bins) default to kbn 5 / keta 0 / "材料{n}" unless overridden. */
export function mk(binNo: number, over: Cell = {}): MeisaiRow {
  const meta = SAMPLE_BINS[binNo] ?? { binKigo: `X${binNo}`, zairyoMei: `材料${binNo}`, zairyoKbn: 5, keiryoKeta: 0 };
  const hiritsu = over.hiritsu ?? "";
  const haigoRyo = over.haigoRyo ?? "";
  const tanniRyo = over.tanniRyo ?? "";
  return {
    binNo,
    binKigo: over.binKigo ?? meta.binKigo,
    zairyoMei: over.zairyoMei ?? meta.zairyoMei,
    zairyoKbn: over.zairyoKbn ?? meta.zairyoKbn,
    keiryoKeta: over.keiryoKeta ?? meta.keiryoKeta,
    hiritsu,
    haigoRyo,
    tanniRyo,
    haigoRetsuMei: over.haigoRetsuMei ?? "",
    hyoji: { hiritsu, haigoRyo, tanniRyo, ...over.hyoji },
  };
}

/** The 13 sample-bin rows (bin order, as `getMeisai` returns for a full sample bin table), blank except for the overrides.
 *  Keys outside 1..13 are appended after bin 13 in ascending order. */
export function grid(over: Readonly<Record<number, Cell>> = {}): MeisaiRow[] {
  const extra = Object.keys(over)
    .map(Number)
    .filter((n) => SAMPLE_BINS[n] === undefined)
    .sort((a, b) => a - b);
  const bins = [...Object.keys(SAMPLE_BINS).map(Number), ...extra];
  return bins.map((n) => mk(n, over[n]));
}

/** Copy of a row list with one bin changed (the inputs are readonly; the service must not mutate them either). */
export function patch(rows: readonly MeisaiRow[], binNo: number, over: Partial<Omit<MeisaiRow, "binNo">>): MeisaiRow[] {
  return rows.map((r) => (r.binNo === binNo ? { ...r, ...over } : r));
}

// ---------------------------------------------------------------------------------------------------------------------
// Raw DB access
// ---------------------------------------------------------------------------------------------------------------------

/** Convert bigint columns to number so that toEqual can compare literals. */
function normalize(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v]));
}

/** Raw M_HAIGO row exactly as stored (NULL stays null; INTEGER columns as number, decimals as their TEXT), or undefined. */
export function rawHaigo(db: Db, haigoNo: string): Record<string, unknown> | undefined {
  const row = query(
    db,
    "SELECT HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU FROM M_HAIGO WHERE HAIGO_NO = @H",
    { H: haigoNo },
  )[0];
  return row === undefined ? undefined : normalize(row);
}

/** Raw M_HAIGO_TANNI rows of a mix in bin order. */
export function rawTanni(db: Db, haigoNo: string): Record<string, unknown>[] {
  return query(
    db,
    "SELECT BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU FROM M_HAIGO_TANNI WHERE HAIGO_NO = @H ORDER BY BIN_NO",
    { H: haigoNo },
  ).map(normalize);
}

/** `[bin, haigoRyo, tanniRyo, hiritsu]` shorthand of rawTanni, for compact literals. */
export function tanniTuples(db: Db, haigoNo: string): (string | number | null)[][] {
  return rawTanni(db, haigoNo).map((r) => [r.BIN_NO, r.HAIGO_RYO, r.TANNI_RYO, r.KONGO_HIRITSU] as (string | number | null)[]);
}

const TABLES = ["M_BIN", "M_HAIGO", "M_HAIGO_TANNI", "T_JISSEKI", "T_YOTEI"] as const;

/** All tables the screen reads or writes, as JSON (used only to prove "nothing changed"). */
export function snapshotAll(db: Db): string {
  return JSON.stringify(TABLES.map((t) => query(db, `SELECT * FROM ${t} ORDER BY 1, 2, 3, 4`).map(normalize)));
}

/** M_HAIGO_TANNI rows of every mix except the given one (to prove other mixes are untouched). */
export function snapshotTanniExcept(db: Db, haigoNo: string): string {
  return JSON.stringify(
    query(db, "SELECT * FROM M_HAIGO_TANNI WHERE HAIGO_NO <> @H ORDER BY HAIGO_NO, BIN_NO", { H: haigoNo }).map(normalize),
  );
}

/** M_HAIGO rows of every mix except the given one. */
export function snapshotHaigoExcept(db: Db, haigoNo: string): string {
  return JSON.stringify(query(db, "SELECT * FROM M_HAIGO WHERE HAIGO_NO <> @H ORDER BY HAIGO_NO", { H: haigoNo }).map(normalize));
}

export function count(db: Db, table: "M_HAIGO" | "M_HAIGO_TANNI" | "T_JISSEKI" | "T_YOTEI", haigoNo?: string): number {
  const sql =
    haigoNo === undefined
      ? `SELECT COUNT(*) AS N FROM ${table}`
      : `SELECT COUNT(*) AS N FROM ${table} WHERE HAIGO_NO = @H`;
  return Number(query(db, sql, haigoNo === undefined ? {} : { H: haigoNo })[0]?.N);
}

/** Insert an M_HAIGO row as is (NULL allowed), bypassing every check. */
export function insHaigo(db: Db, haigoNo: string, over: Readonly<Record<string, unknown>> = {}): void {
  const v = {
    YOBIKATA: "テスト",
    YOBI_KYODO: null,
    SLUMP: null,
    SAIDAI_SUNPO: null,
    CEMENT_SHURUI: "",
    YOSEKI_WARIMASHI: "1.015",
    BIKO: "",
    SAIKOTSUZAI_RITSU: null,
    ...over,
  };
  execute(
    db,
    "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU) " +
      "VALUES (@H, @YOBIKATA, @YOBI_KYODO, @SLUMP, @SAIDAI_SUNPO, @CEMENT_SHURUI, @YOSEKI_WARIMASHI, @BIKO, @SAIKOTSUZAI_RITSU)",
    { H: haigoNo, ...v },
  );
}

/** Insert one M_HAIGO_TANNI row as is (TEXT values; NULL allowed). */
export function insTanni(
  db: Db,
  haigoNo: string,
  binNo: number,
  haigoRyo: string | null,
  tanniRyo: string | null,
  hiritsu: string | null = null,
): void {
  execute(
    db,
    "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU) VALUES (@H, @B, @R, @T, @K)",
    { H: haigoNo, B: binNo, R: haigoRyo, T: tanniRyo, K: hiritsu },
  );
}

/** Insert a bin row as is (for custom bin tables on schemaDb or extra bins on sampleDb). */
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

export function setBinShiyo(db: Db, binNo: number, flg: number): void {
  execute(db, "UPDATE M_BIN SET SHIYO_FLG = @F WHERE BIN_NO = @B", { F: flg, B: binNo });
}

/** Insert n results (T_JISSEKI) for the mix, with distinct keys (SHUKKA_BI 2099-01-01, SHUKKA_NO 1, EDABAN 1, RUIKEI_DAISU 1..n). */
export function insJisseki(db: Db, haigoNo: string, n: number): void {
  db.transaction(() => {
    for (let i = 1; i <= n; i += 1) {
      execute(
        db,
        "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, HAIGO_NO) VALUES ('2099-01-01', 1, 1, @I, @H)",
        { I: i, H: haigoNo },
      );
    }
  })();
}

/** Insert n plans (T_YOTEI) for the mix, with distinct keys (SHUKKA_BI 2099-01-01, SHUKKA_NO 1..n, EDABAN 1). */
export function insYotei(db: Db, haigoNo: string, n: number): void {
  db.transaction(() => {
    for (let i = 1; i <= n; i += 1) {
      execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, HAIGO_NO) VALUES ('2099-01-01', @I, 1, @H)", { I: i, H: haigoNo });
    }
  })();
}

export function deleteJissekiOf(db: Db, haigoNo: string): void {
  execute(db, "DELETE FROM T_JISSEKI WHERE HAIGO_NO = @H", { H: haigoNo });
}

export function deleteYoteiOf(db: Db, haigoNo: string): void {
  execute(db, "DELETE FROM T_YOTEI WHERE HAIGO_NO = @H", { H: haigoNo });
}
