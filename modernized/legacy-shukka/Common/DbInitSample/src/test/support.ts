// Shared helpers for the DbInitSample characterization tests (not a test file itself).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach } from "vitest";
import { openDatabase, query, type Db, type Row } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "../main/index";

export const TABLES = [
  "M_SETTEI",
  "M_BIN",
  "M_KEIYAKU",
  "M_HAIGO",
  "M_HAIGO_TANNI",
  "T_YOTEI",
  "T_YOTEI_SHIJI",
  "T_JISSEKI",
  "T_DOKAJU",
] as const;
export type TableName = (typeof TABLES)[number];

export type Expected = Readonly<Record<TableName, readonly Row[]>>;

const FIXTURE_URL = new URL("./fixtures/dbInitSample.expected.json", import.meta.url);

/** Read the extractor's fixture. A missing or broken fixture FAILS the test (never skips). */
export function loadExpected(): Expected {
  const file = fileURLToPath(FIXTURE_URL);
  if (!fs.existsSync(file)) {
    throw new Error(`fixture missing: ${file} (run tools/extract_expected.py)`);
  }
  const parsed = JSON.parse(fs.readFileSync(file, "utf-8")) as Expected;
  for (const t of TABLES) {
    if (!Array.isArray(parsed[t])) throw new Error(`fixture has no table ${t}`);
  }
  return parsed;
}

// ---------- DB / temp-dir bookkeeping (closed and removed after every test) ----------
const openDbs: Db[] = [];
const tempDirs: string[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

export function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dbinitsample-"));
  tempDirs.push(dir);
  return dir;
}

export function openAt(dbPath: string): Db {
  const db = openDatabase(dbPath);
  openDbs.push(db);
  return db;
}

/** In-memory DB with the 9 tables (and the KOJO_MEI default) but no sample data. */
export function schemaDb(): Db {
  const db = openAt(":memory:");
  createTables(db);
  return db;
}

/** In-memory DB with the 9 tables and the sample data inserted by a direct call. */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

/** All rows of a table in insertion order, all columns. */
export function dump(db: Db, table: TableName): Row[] {
  return query(db, `SELECT * FROM ${table} ORDER BY rowid`);
}

export function snapshot(db: Db): Record<TableName, Row[]> {
  return Object.fromEntries(TABLES.map((t) => [t, dump(db, t)])) as Record<TableName, Row[]>;
}
