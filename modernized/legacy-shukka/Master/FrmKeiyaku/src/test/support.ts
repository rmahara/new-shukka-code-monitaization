// Shared helpers for the FrmKeiyaku characterization tests (no implementation import except types).
// DBs are in-memory (openDatabase(":memory:")) and are closed after every test.
// Oracle = hand reading of Master/FrmKeiyaku.cs (KC), Common/GamenUtil.cs (GU), Common/NyuryokuCheck.cs (NC), Common/DbInit.cs, Common/DbInitSample.cs.
// NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { KeiyakuInput } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and NO contract rows. */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (K001..K006, 15 plans, 36 slips). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

/** A valid new contract (all values fictitious). Override single fields per test. */
export function valid(over: Partial<KeiyakuInput> = {}): KeiyakuInput {
  return {
    keiyakuCd: "K010",
    sekoshaMei: "新設建設株式会社",
    genbaMei: "新設庁舎改修工事",
    genbaJusho: "",
    tel: "",
    biko: "",
    ...over,
  };
}

/** Raw M_KEIYAKU row exactly as stored (NULL stays null), or undefined when the code is not stored. */
export function rawRow(db: Db, cd: string): Record<string, unknown> | undefined {
  return query(
    db,
    "SELECT KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO FROM M_KEIYAKU WHERE KEIYAKU_CD = @CD",
    { CD: cd },
  )[0];
}

export function countKeiyaku(db: Db): number {
  return Number(query(db, "SELECT COUNT(*) AS N FROM M_KEIYAKU")[0]?.N);
}

/** Raw codes of M_KEIYAKU in insertion-independent BINARY order (used only to prove "nothing changed"). */
export function snapshotKeiyaku(db: Db): string {
  return JSON.stringify(query(db, "SELECT * FROM M_KEIYAKU ORDER BY KEIYAKU_CD"));
}

/** Insert a contract row as is (NULL allowed), bypassing every check. */
export function insKeiyaku(
  db: Db,
  cd: string,
  sekosha: string | null,
  genba: string | null,
  jusho: string | null = null,
  tel: string | null = null,
  biko: string | null = null,
): void {
  execute(
    db,
    "INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO) VALUES (@CD, @S, @G, @J, @T, @B)",
    { CD: cd, S: sekosha, G: genba, J: jusho, T: tel, B: biko },
  );
}
