// Shared helpers for the FrmYotei characterization tests (not a test file itself).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Shukka/FrmYotei.cs (Y), Shukka/FrmYotei.Designer.cs (YD), Common/GamenUtil.cs (GU),
// Common/NyuryokuCheck.cs (NC), Common/CodeComboRendo.cs (CR), Common/ShukkaKey.cs (SK), Common/DbInit.cs, Common/DbInitSample.cs (DS).
// NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { YoteiKey } from "@domain/Common/ShukkaKey";
import type { YoteiInput } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and NO rows at all (no contracts, no mixes). */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (K001..K006, A04163/A05301/B02418/A02418/A01808, 15 plans, 36 slips, 2 T_YOTEI_SHIJI rows). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

/** The date used for new plans in the sample DB: DS:194-208 has no plan on 2026-12-08. */
export const NEW_DAY = "2026-12-08";

/** A valid NEW plan input on NEW_DAY (K001 / A04163 exist in the sample masters). Override single fields per test. */
export function valid(over: Partial<YoteiInput> = {}): YoteiInput {
  return {
    shukkaBi: NEW_DAY,
    keiyakuCd: "K001",
    haigoNo: "A04163",
    yoteiSuryo: "7.25",
    kaishiJikoku: "08:20",
    biko: "",
    ...over,
  };
}

export function key(shukkaBi: string, shukkaNo: number, edaban: number): YoteiKey {
  return { shukkaBi, shukkaNo, edaban };
}

/** Insert a T_YOTEI row exactly as given (no check, NULL allowed). */
export function insYotei(
  db: Db,
  k: YoteiKey,
  keiyakuCd: string | null,
  haigoNo: string | null,
  yoteiSuryo: string | null = "1.00",
  kaishiJikoku: string | null = "08:00",
  biko: string | null = "",
): void {
  execute(
    db,
    "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO) " +
      "VALUES (@BI, @NO, @EDA, @K, @H, @S, @J, @B)",
    { BI: k.shukkaBi, NO: k.shukkaNo, EDA: k.edaban, K: keiyakuCd, H: haigoNo, S: yoteiSuryo, J: kaishiJikoku, B: biko },
  );
}

/** Insert one T_JISSEKI row (slip) for a plan, bypassing everything. */
export function insJisseki(db: Db, k: YoteiKey, ruikeiDaisu: number): void {
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
      "VALUES (@BI, @NO, @EDA, @R, 'K001', 'A04163', '000', '1.00', '08:00', 1)",
    { BI: k.shukkaBi, NO: k.shukkaNo, EDA: k.edaban, R: ruikeiDaisu },
  );
}

/** Insert one T_DOKAJU row (batch weighing record) for a slip. Only the primary-key columns are filled. */
export function insDokaju(db: Db, k: YoteiKey, ruikeiDaisu: number, batchNo: number, binNo: number): void {
  execute(
    db,
    "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO) VALUES (@BI, @NO, @EDA, @R, @BA, @BIN)",
    { BI: k.shukkaBi, NO: k.shukkaNo, EDA: k.edaban, R: ruikeiDaisu, BA: batchNo, BIN: binNo },
  );
}

/** Insert one T_YOTEI_SHIJI row for a plan. */
export function insShiji(db: Db, k: YoteiKey, binNo: number, shijiRyo: string): void {
  execute(
    db,
    "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES (@BI, @NO, @EDA, @BIN, @R)",
    { BI: k.shukkaBi, NO: k.shukkaNo, EDA: k.edaban, BIN: binNo, R: shijiRyo },
  );
}

/** Raw T_YOTEI row exactly as stored (types kept: YOTEI_SURYO is TEXT), or undefined. */
export function rawYotei(db: Db, k: YoteiKey): Record<string, unknown> | undefined {
  return query(
    db,
    "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO FROM T_YOTEI " +
      "WHERE SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA",
    { BI: k.shukkaBi, NO: k.shukkaNo, EDA: k.edaban },
  )[0];
}

export function count(db: Db, table: "T_YOTEI" | "T_YOTEI_SHIJI" | "T_JISSEKI" | "T_DOKAJU"): number {
  return Number(query(db, `SELECT COUNT(*) AS N FROM ${table}`)[0]?.N);
}

/** Row count of a table restricted to one plan key. */
export function countFor(db: Db, table: "T_YOTEI" | "T_YOTEI_SHIJI" | "T_JISSEKI" | "T_DOKAJU", k: YoteiKey): number {
  return Number(
    query(db, `SELECT COUNT(*) AS N FROM ${table} WHERE SHUKKA_BI = @BI AND SHUKKA_NO = @NO AND EDABAN = @EDA`, {
      BI: k.shukkaBi,
      NO: k.shukkaNo,
      EDA: k.edaban,
    })[0]?.N,
  );
}

/** Whole content of the tables the screen writes, as one string (used to prove "nothing changed"). */
export function snapshot(db: Db): string {
  return JSON.stringify({
    y: query(db, "SELECT * FROM T_YOTEI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN"),
    s: query(db, "SELECT * FROM T_YOTEI_SHIJI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO"),
    j: query(db, "SELECT * FROM T_JISSEKI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU"),
    d: query(db, "SELECT * FROM T_DOKAJU ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO"),
  });
}

/** Keys of all plans of one day as "001-01" strings in physical (ORDER BY) order. */
export function bangouOf(db: Db, shukkaBi: string): string[] {
  return query(
    db,
    "SELECT printf('%03d-%02d', SHUKKA_NO, EDABAN) AS B FROM T_YOTEI WHERE SHUKKA_BI = @BI ORDER BY SHUKKA_NO, EDABAN",
    { BI: shukkaBi },
  ).map((r) => String(r.B));
}

// ---- message builders (original text, character for character) ----

export const IDEOGRAPHIC_SPACE = "　";

/** Y:354-356 (screen duplicate check). The two lines are joined with LF. */
export const dupMessage = (shukkaBi: string, bangou: string): string =>
  `出荷日 ${shukkaBi} に、同じ契約・配合の出荷予定（出荷No ${bangou}）がすでにあります。\nその予定を直すときは、一覧から選んでください。`;

/** Y:513 (duplicate re-check inside the save transaction; no second line). Kept for the report only. */
export const dupMessageTx = (shukkaBi: string, bangou: string): string =>
  `出荷日 ${shukkaBi} に、同じ契約・配合の出荷予定（出荷No ${bangou}）がすでにあります。`;

/** Y:558 */
export const jissekiMessage = (n: number): string => `この予定には出荷実績（${n} 件）があるため、削除できません。`;
