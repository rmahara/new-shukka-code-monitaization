// Shared helpers for the FrmJisseki characterization tests (no implementation import except types).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Shukka/FrmJisseki.cs (F), Shukka/FrmJisseki.Db.cs (FD), Shukka/FrmJisseki.Designer.cs (FG),
// Common/GamenUtil.cs (GU), Common/NyuryokuCheck.cs (NC), Common/ShukkaKey.cs (SK), Common/DbAccess.cs (DA),
// Common/DbInit.cs (DI), Common/DbInitSample.cs (DS). NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { DenpyoKey, YoteiKey } from "@domain/Common/ShukkaKey";
import type { JissekiInput, JissekiTarget } from "../main/index";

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

/** Schema + sample data (6 contracts, 15 plans on 5 dates, 36 slips, 66 dynamic-load batches). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

/** U+3000 IDEOGRAPHIC SPACE: char.IsWhiteSpace is true, so Trim() / IsNullOrWhiteSpace treat it as blank. */
export const Z = "　";

export const D01 = "2026-12-01";
export const D02 = "2026-12-02";
export const D03 = "2026-12-03";
export const D04 = "2026-12-04";
export const D07 = "2026-12-07";

// ---------------------------------------------------------------------------------------------------------------------
// Message literals. Each one is copied from the C# source (file:line in the comment).
// ---------------------------------------------------------------------------------------------------------------------

/** F:406-407 (focus: dtpShukkaBi) */
export const MSG_NO_YOTEI = "この出荷日の出荷予定がありません。先に「出荷予定」の画面で予定を登録してください。";
/** GU:137 via F:409 (focus: cboShukkaNoEdaban) */
export const MSG_SELECT_YOTEI = "予定を選んでください。";
/** F:199 (focus: dgvIchiran) */
export const MSG_SELECT_DENPYO = "削除する出荷実績を一覧から選んでください。";
/** GU:62-73 via F:392 */
export const MSG_SHABAN_REQUIRED = "車番を入力してください。";
export const MSG_SHABAN_LENGTH = "車番は 10 文字以内で入力してください。";
/** GU:90-101, 143-148 via F:415 */
export const MSG_SEIZO_REQUIRED = "製造量を入力してください。";
export const MSG_SEIZO_FORMAT = "製造量は整数 2 桁、小数 2 桁以内の数値で入力してください。";
/** F:421 */
export const MSG_SEIZO_ZERO = "製造量は 0 より大きい値を入力してください。";
/** GU:119-130 via F:394 */
export const MSG_JIKOKU_REQUIRED = "発時刻を入力してください。";
export const MSG_JIKOKU_FORMAT = "発時刻は HH:mm の形（例: 08:30）で入力してください。";

/** FD:147-148: two lines joined by LF; n = COUNT(DISTINCT BATCH_NO) */
export const dokajuMessage = (n: number): string =>
  `この出荷実績には動荷重（${n} バッチ）が登録されているため、削除できません。\n先に「動荷重（表面水含む）」の画面でバッチを削除してください。`;

// ---------------------------------------------------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------------------------------------------------

export function dk(shukkaBi: string, shukkaNo: number, edaban: number, ruikeiDaisu: number): DenpyoKey {
  return { shukkaBi, shukkaNo, edaban, ruikeiDaisu };
}

export function yk(shukkaBi: string, shukkaNo: number, edaban: number): YoteiKey {
  return { shukkaBi, shukkaNo, edaban };
}

/** A valid slip input (values fictitious). Override single fields per test. */
export function valid(over: Partial<JissekiInput> = {}): JissekiInput {
  return { shaBan: "615", seizoRyo: "3.00", hatsuJikoku: "08:30", ...over };
}

/** Target = "new slip for the plan selected in the combo" (value like "001-01"; null = nothing selected). */
export function shinki(shukkaBi: string, yoteiBangou: string | null): JissekiTarget {
  return { isShinki: true, shukkaBi, yoteiBangou };
}

/** Target = "edit the slip shown from the list". */
export function koshin(key: DenpyoKey): JissekiTarget {
  return { isShinki: false, key };
}

/** Message of the exception a call throws, or null when it does not throw. */
export function thrownMessage(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Raw inserters / readers (bypass every check; NULL allowed)
// ---------------------------------------------------------------------------------------------------------------------

export function insKeiyaku(db: Db, cd: string, sekosha: string | null, genba: string | null): void {
  execute(
    db,
    "INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO) VALUES (@CD, @S, @G, '', '', '')",
    { CD: cd, S: sekosha, G: genba },
  );
}

export function insYotei(
  db: Db,
  shukkaBi: string,
  shukkaNo: number,
  edaban: number,
  keiyaku: string | null,
  haigo: string | null,
): void {
  execute(
    db,
    "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO) " +
      "VALUES (@B, @N, @E, @K, @H, '5.00', '08:00', '')",
    { B: shukkaBi, N: shukkaNo, E: edaban, K: keiyaku, H: haigo },
  );
}

export interface SlipValues {
  readonly keiyaku?: string | null;
  readonly haigo?: string | null;
  readonly shaBan?: string | null;
  readonly seizo?: string | null;
  readonly hatsu?: string | null;
  readonly tojitsu?: number | null;
}

/** Insert a slip row as is. Unspecified values default to K001 / H001 / "100" / "1.00" / "08:00" / tojitsu = ruikei. */
export function insJisseki(db: Db, k: DenpyoKey, v: SlipValues = {}): void {
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
      "VALUES (@B, @N, @E, @R, @K, @H, @S, @Z, @J, @T)",
    {
      B: k.shukkaBi,
      N: k.shukkaNo,
      E: k.edaban,
      R: k.ruikeiDaisu,
      K: v.keiyaku === undefined ? "K001" : v.keiyaku,
      H: v.haigo === undefined ? "H001" : v.haigo,
      S: v.shaBan === undefined ? "100" : v.shaBan,
      Z: v.seizo === undefined ? "1.00" : v.seizo,
      J: v.hatsu === undefined ? "08:00" : v.hatsu,
      T: v.tojitsu === undefined ? k.ruikeiDaisu : v.tojitsu,
    },
  );
}

/** One dynamic-load row (T_DOKAJU) of a batch and bin; only the key columns are filled. */
export function insDokaju(db: Db, k: DenpyoKey, batchNo: number, binNo: number): void {
  execute(
    db,
    "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO) VALUES (@B, @N, @E, @R, @BATCH, @BIN)",
    { B: k.shukkaBi, N: k.shukkaNo, E: k.edaban, R: k.ruikeiDaisu, BATCH: batchNo, BIN: binNo },
  );
}

/** Delete every T_DOKAJU row of one slip (to make a sample slip deletable). */
export function clearDokaju(db: Db, k: DenpyoKey): void {
  execute(
    db,
    "DELETE FROM T_DOKAJU WHERE SHUKKA_BI = @B AND SHUKKA_NO = @N AND EDABAN = @E AND RUIKEI_DAISU = @R",
    { B: k.shukkaBi, N: k.shukkaNo, E: k.edaban, R: k.ruikeiDaisu },
  );
}

/** Raw T_JISSEKI row exactly as stored (NULL stays null), or undefined when the key is not stored. */
export function rawJisseki(db: Db, k: DenpyoKey): Record<string, unknown> | undefined {
  return query(
    db,
    "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU " +
      "FROM T_JISSEKI WHERE SHUKKA_BI = @B AND SHUKKA_NO = @N AND EDABAN = @E AND RUIKEI_DAISU = @R",
    { B: k.shukkaBi, N: k.shukkaNo, E: k.edaban, R: k.ruikeiDaisu },
  )[0];
}

/** The expected shape of rawJisseki() (toEqual tells "" from null). */
export function stored(
  k: DenpyoKey,
  v: { keiyaku: string | null; haigo: string | null; shaBan: string | null; seizo: string | null; hatsu: string | null; tojitsu: number | null },
): Record<string, unknown> {
  return {
    SHUKKA_BI: k.shukkaBi,
    SHUKKA_NO: k.shukkaNo,
    EDABAN: k.edaban,
    RUIKEI_DAISU: k.ruikeiDaisu,
    KEIYAKU_CD: v.keiyaku,
    HAIGO_NO: v.haigo,
    SHA_BAN: v.shaBan,
    SEIZO_RYO: v.seizo,
    HATSU_JIKOKU: v.hatsu,
    TOJITSU_RUIKEI_DAISU: v.tojitsu,
  };
}

export function count(db: Db, table: "T_JISSEKI" | "T_YOTEI" | "T_DOKAJU" | "M_KEIYAKU"): number {
  return Number(query(db, `SELECT COUNT(*) AS N FROM ${table}`)[0]?.N);
}

/** Whole content of T_JISSEKI, T_YOTEI and T_DOKAJU as one string (used only to prove "nothing changed"). */
export function snapshotAll(db: Db): string {
  return JSON.stringify(
    ["T_JISSEKI", "T_YOTEI", "T_DOKAJU"].map((t) => query(db, `SELECT * FROM ${t} ORDER BY rowid`)),
  );
}

/** T_JISSEKI without one slip (used to prove "the other slips did not change"). */
export function snapshotJissekiExcept(db: Db, k: DenpyoKey): string {
  return JSON.stringify(
    query(
      db,
      "SELECT * FROM T_JISSEKI WHERE NOT (SHUKKA_BI = @B AND SHUKKA_NO = @N AND EDABAN = @E AND RUIKEI_DAISU = @R) ORDER BY rowid",
      { B: k.shukkaBi, N: k.shukkaNo, E: k.edaban, R: k.ruikeiDaisu },
    ),
  );
}
