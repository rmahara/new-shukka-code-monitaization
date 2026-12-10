// Characterization tests for legacy Common/DbInit.cs (Init / CreateTables)
//   RULE-117: start-up bootstrap. The sample data goes in only for a brand-new DB; tables are created in the
//             same transaction; any failure rolls everything back and rethrows. All-or-nothing.
//             D6 (user decision after review HIGH-1): "brand-new" means "the DB has no user tables", decided inside
//             the write-locked transaction. The legacy decided it by "the DB FILE did not exist" and deleted the
//             half-made file on failure; the port never deletes a file (a concurrent start could lose its DB).
//   RULE-139: schema keys and storage conventions (decimal columns TEXT, number/digit/flag columns INTEGER,
//             primary key composition and order of the 9 tables).
//   RULE-166: default plant-name setting KOJO_MEI = KOJO_MEI_SHOKICHI is added when missing and never
//             overwritten (a blank value stays blank).
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run). Expectations are hand-derived from the DDL.
//   Init()         : isNew = !File.Exists(DbAccess.DbPath); RunInTransaction { CreateTables; if (isNew) InsertSampleData };
//                    catch { if (isNew && File.Exists) File.Delete; throw }
//   CreateTables   : 9 x CREATE TABLE IF NOT EXISTS (order: M_KEIYAKU, M_HAIGO, M_BIN, M_HAIGO_TANNI, T_YOTEI,
//                    T_YOTEI_SHIJI, T_JISSEKI, T_DOKAJU, M_SETTEI), then
//                    INSERT OR IGNORE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) for KOJO_MEI.
//
// Deviations (the TS side differs from C# on purpose):
//   D1: Init() read the path from DbAccess.DbPath; the port is initDatabase(dbPath, insertSampleData). The
//       connection is opened inside initDatabase and closed before it returns (legacy opened one per call).
//   D2: InsertSampleData (DbInitSample.cs) is a separate module; it is injected as a callback that receives the
//       Db handle used by the transaction.
//   D3: the legacy never created the parent directory (SQLite failed). The port creates it (recursively) when
//       the path is a file path. ':memory:' skips all file and directory handling; sample data is inserted
//       (an in-memory DB is always new), nothing is deleted.
//   D4: createTables is a plain function that runs inside the caller's transaction (it opens none itself).
//   D6: isNew = "no user tables" (not "no file"), decided inside an IMMEDIATE transaction; a failure rolls back and
//       leaves an empty DB that gets its sample data on the next start; no file is ever deleted; a zero-byte file
//       is a new DB.
//   D7: the transaction is IMMEDIATE (waits on the busy timeout instead of failing at once with SQLITE_BUSY).
//   D5: foreign_keys is OFF on the handle (DbAccess D5), same as the legacy ForeignKeys=false.
//
// NOT ported, NOT tested (the old-DB migration is dropped by decision; RULE-016/017/018/037/131):
//   AddRetsuIfNashi (T_DOKAJU.KEIRYO_JIKOKU / RUIKEI_BATCH_NO, M_HAIGO.SAIKOTSUZAI_RITSU, M_BIN.BIN_KIGO,
//   M_HAIGO_TANNI.HAIGO_RYO, T_JISSEKI.TOJITSU_RUIKEI_DAISU), IkoBatchNo, IkoBinKigo, the HAIGO_RYO backfill,
//   IkoTojitsuRuikeiDaisu, IkoKey, IkoSuchiText. (The CURRENT schema already contains those columns.)
//
// NOT pinned: SQL error message texts, the order in which sqlite_master lists tables, journal side files.
import type { Db } from '@domain/Common/DbAccess';
import { openDatabase, query, scalar } from '@domain/Common/DbAccess';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { Dec } from '@domain/Common/Marume';
import { createTables, initDatabase, KOJO_MEI_SHOKICHI, YOSEKI_WARIMASHI_SHOKICHI } from '../main/index';

// ---------- fixtures ----------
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

function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbinit-'));
  tempDirs.push(dir);
  return dir;
}

function openAt(dbPath: string): Db {
  const db = openDatabase(dbPath);
  openDbs.push(db);
  return db;
}

function memDb(): Db {
  return openAt(':memory:');
}

/** A memory DB with the 9 tables created (and KOJO_MEI ensured). */
function schemaDb(): Db {
  const db = memDb();
  createTables(db);
  return db;
}

function userTables(db: Db): string[] {
  return query(
    db,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  ).map((r) => String(r.name));
}

interface ColInfo {
  readonly name: string;
  readonly type: string;
  readonly notnull: number;
  readonly dflt_value: string | null;
  readonly pk: number;
}

/** pragma table_info of a fixed table name (constants only), in column order. */
function tableInfo(db: Db, table: string): ColInfo[] {
  return query(
    db,
    `SELECT name, type, "notnull" AS "notnull", dflt_value, pk FROM pragma_table_info('${table}') ORDER BY cid`,
  ).map((r) => ({
    name: String(r.name),
    type: String(r.type),
    notnull: Number(r.notnull),
    dflt_value: r.dflt_value === null ? null : String(r.dflt_value),
    pk: Number(r.pk),
  }));
}

function pkColumns(db: Db, table: string): string[] {
  return tableInfo(db, table)
    .filter((c) => c.pk > 0)
    .sort((a, b) => a.pk - b.pk)
    .map((c) => c.name);
}

function col(name: string, type: 'TEXT' | 'INTEGER', notnull: 0 | 1, pk = 0, dflt: string | null = null): ColInfo {
  return { name, type, notnull, dflt_value: dflt, pk };
}

function kojoMeiRows(db: Db): unknown[] {
  return query(db, "SELECT SETTEI_KEY, SETTEI_CHI, BIKO FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'");
}

function catchError(fn: () => void): unknown {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('expected the call to throw, but it did not');
}

// ---------- expected schema (hand-derived from CreateSql) ----------
const SCHEMA: Readonly<Record<string, readonly ColInfo[]>> = {
  M_KEIYAKU: [
    col('KEIYAKU_CD', 'TEXT', 1, 1),
    col('SEKOSHA_MEI', 'TEXT', 0),
    col('GENBA_MEI', 'TEXT', 0),
    col('GENBA_JUSHO', 'TEXT', 0),
    col('TEL', 'TEXT', 0),
    col('BIKO', 'TEXT', 0),
  ],
  M_HAIGO: [
    col('HAIGO_NO', 'TEXT', 1, 1),
    col('YOBIKATA', 'TEXT', 0),
    col('YOBI_KYODO', 'INTEGER', 0),
    col('SLUMP', 'INTEGER', 0),
    col('SAIDAI_SUNPO', 'INTEGER', 0),
    col('CEMENT_SHURUI', 'TEXT', 0),
    col('YOSEKI_WARIMASHI', 'TEXT', 0),
    col('BIKO', 'TEXT', 0),
    col('SAIKOTSUZAI_RITSU', 'TEXT', 0),
  ],
  M_BIN: [
    col('BIN_NO', 'INTEGER', 1, 1),
    col('ZAIRYO_KBN', 'INTEGER', 1),
    col('ZAIRYO_MEI', 'TEXT', 0),
    col('KEIRYO_KETA', 'INTEGER', 1, 0, '0'),
    col('SHIYO_FLG', 'INTEGER', 1, 0, '1'),
    col('BIN_KIGO', 'TEXT', 0),
  ],
  M_HAIGO_TANNI: [
    col('HAIGO_NO', 'TEXT', 1, 1),
    col('BIN_NO', 'INTEGER', 1, 2),
    col('HAIGO_RYO', 'TEXT', 0),
    col('TANNI_RYO', 'TEXT', 0),
    col('KONGO_HIRITSU', 'TEXT', 0),
  ],
  T_YOTEI: [
    col('SHUKKA_BI', 'TEXT', 1, 1),
    col('SHUKKA_NO', 'INTEGER', 1, 2),
    col('EDABAN', 'INTEGER', 1, 3),
    col('KEIYAKU_CD', 'TEXT', 0),
    col('HAIGO_NO', 'TEXT', 0),
    col('YOTEI_SURYO', 'TEXT', 0),
    col('KAISHI_JIKOKU', 'TEXT', 0),
    col('BIKO', 'TEXT', 0),
  ],
  T_YOTEI_SHIJI: [
    col('SHUKKA_BI', 'TEXT', 1, 1),
    col('SHUKKA_NO', 'INTEGER', 1, 2),
    col('EDABAN', 'INTEGER', 1, 3),
    col('BIN_NO', 'INTEGER', 1, 4),
    col('SHIJI_RYO', 'TEXT', 0),
  ],
  T_JISSEKI: [
    col('SHUKKA_BI', 'TEXT', 1, 1),
    col('SHUKKA_NO', 'INTEGER', 1, 2),
    col('EDABAN', 'INTEGER', 1, 3),
    col('RUIKEI_DAISU', 'INTEGER', 1, 4),
    col('KEIYAKU_CD', 'TEXT', 0),
    col('HAIGO_NO', 'TEXT', 0),
    col('SHA_BAN', 'TEXT', 0),
    col('SEIZO_RYO', 'TEXT', 0),
    col('HATSU_JIKOKU', 'TEXT', 0),
    col('TOJITSU_RUIKEI_DAISU', 'INTEGER', 0),
  ],
  T_DOKAJU: [
    col('SHUKKA_BI', 'TEXT', 1, 1),
    col('SHUKKA_NO', 'INTEGER', 1, 2),
    col('EDABAN', 'INTEGER', 1, 3),
    col('RUIKEI_DAISU', 'INTEGER', 1, 4),
    col('BATCH_NO', 'INTEGER', 1, 5),
    col('BIN_NO', 'INTEGER', 1, 6),
    col('RUIKEI_BATCH_NO', 'INTEGER', 0),
    col('KEIRYO_JIKOKU', 'TEXT', 0),
    col('NERI_RYO', 'TEXT', 0),
    col('SETTEI_CHI', 'TEXT', 0),
    col('KEIRYO_CHI', 'TEXT', 0),
    col('HYOMENSUI_RITSU', 'TEXT', 0),
  ],
  M_SETTEI: [col('SETTEI_KEY', 'TEXT', 1, 1), col('SETTEI_CHI', 'TEXT', 0), col('BIKO', 'TEXT', 0)],
};

const TABLE_NAMES = [
  'M_KEIYAKU',
  'M_HAIGO',
  'M_BIN',
  'M_HAIGO_TANNI',
  'T_YOTEI',
  'T_YOTEI_SHIJI',
  'T_JISSEKI',
  'T_DOKAJU',
  'M_SETTEI',
] as const;

const EXPECTED_PK: Readonly<Record<string, readonly string[]>> = {
  M_KEIYAKU: ['KEIYAKU_CD'],
  M_HAIGO: ['HAIGO_NO'],
  M_BIN: ['BIN_NO'],
  M_HAIGO_TANNI: ['HAIGO_NO', 'BIN_NO'],
  T_YOTEI: ['SHUKKA_BI', 'SHUKKA_NO', 'EDABAN'],
  T_YOTEI_SHIJI: ['SHUKKA_BI', 'SHUKKA_NO', 'EDABAN', 'BIN_NO'],
  T_JISSEKI: ['SHUKKA_BI', 'SHUKKA_NO', 'EDABAN', 'RUIKEI_DAISU'],
  T_DOKAJU: ['SHUKKA_BI', 'SHUKKA_NO', 'EDABAN', 'RUIKEI_DAISU', 'BATCH_NO', 'BIN_NO'],
  M_SETTEI: ['SETTEI_KEY'],
};

const KOJO_MEI_BIKO = '帳票（納入書）の工場名';

// =====================================================================
describe('RULE-139 createTables: schema of the 9 tables', () => {
  it('RULE-139 creates exactly the 9 tables and no other user table', () => {
    // Arrange / Act
    const db = schemaDb();

    // Assert
    expect(userTables(db)).toEqual([...TABLE_NAMES].sort());
    expect(userTables(db)).toHaveLength(9);
  });

  it.each(TABLE_NAMES)('RULE-139 %s: ordered column names, types, NOT NULL, defaults and pk position', (table) => {
    // Arrange / Act
    const db = schemaDb();

    // Assert
    expect(tableInfo(db, table)).toEqual(SCHEMA[table]);
  });

  it.each(TABLE_NAMES)('RULE-139 %s: primary key composition and order', (table) => {
    // Arrange / Act
    const db = schemaDb();

    // Assert
    expect(pkColumns(db, table)).toEqual(EXPECTED_PK[table]);
  });

  it('RULE-139 decimal columns are stored as TEXT', () => {
    // Arrange
    const decimals: ReadonlyArray<readonly [string, string]> = [
      ['M_HAIGO', 'YOSEKI_WARIMASHI'],
      ['M_HAIGO', 'SAIKOTSUZAI_RITSU'],
      ['M_HAIGO_TANNI', 'HAIGO_RYO'],
      ['M_HAIGO_TANNI', 'TANNI_RYO'],
      ['M_HAIGO_TANNI', 'KONGO_HIRITSU'],
      ['T_YOTEI', 'YOTEI_SURYO'],
      ['T_YOTEI_SHIJI', 'SHIJI_RYO'],
      ['T_JISSEKI', 'SEIZO_RYO'],
      ['T_DOKAJU', 'NERI_RYO'],
      ['T_DOKAJU', 'SETTEI_CHI'],
      ['T_DOKAJU', 'KEIRYO_CHI'],
      ['T_DOKAJU', 'HYOMENSUI_RITSU'],
      ['M_SETTEI', 'SETTEI_CHI'],
    ];
    const db = schemaDb();

    // Act
    const actual = decimals.map(([t, c]) => [t, c, tableInfo(db, t).find((x) => x.name === c)?.type]);

    // Assert
    expect(actual).toEqual(decimals.map(([t, c]) => [t, c, 'TEXT']));
  });

  it('RULE-139 number, digit and flag columns are stored as INTEGER', () => {
    // Arrange
    const integers: ReadonlyArray<readonly [string, string]> = [
      ['M_HAIGO', 'YOBI_KYODO'],
      ['M_HAIGO', 'SLUMP'],
      ['M_HAIGO', 'SAIDAI_SUNPO'],
      ['M_BIN', 'BIN_NO'],
      ['M_BIN', 'ZAIRYO_KBN'],
      ['M_BIN', 'KEIRYO_KETA'],
      ['M_BIN', 'SHIYO_FLG'],
      ['M_HAIGO_TANNI', 'BIN_NO'],
      ['T_YOTEI', 'SHUKKA_NO'],
      ['T_YOTEI', 'EDABAN'],
      ['T_YOTEI_SHIJI', 'BIN_NO'],
      ['T_JISSEKI', 'RUIKEI_DAISU'],
      ['T_JISSEKI', 'TOJITSU_RUIKEI_DAISU'],
      ['T_DOKAJU', 'BATCH_NO'],
      ['T_DOKAJU', 'BIN_NO'],
      ['T_DOKAJU', 'RUIKEI_BATCH_NO'],
    ];
    const db = schemaDb();

    // Act
    const actual = integers.map(([t, c]) => [t, c, tableInfo(db, t).find((x) => x.name === c)?.type]);

    // Assert
    expect(actual).toEqual(integers.map(([t, c]) => [t, c, 'INTEGER']));
  });

  it('RULE-139 M_BIN defaults KEIRYO_KETA to 0 and SHIYO_FLG to 1 when omitted', () => {
    // Arrange
    const db = schemaDb();

    // Act
    db.exec('INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN) VALUES (7, 2)');

    // Assert
    expect(query(db, 'SELECT BIN_NO, ZAIRYO_KBN, KEIRYO_KETA, SHIYO_FLG FROM M_BIN')).toEqual([
      { BIN_NO: 7, ZAIRYO_KBN: 2, KEIRYO_KETA: 0, SHIYO_FLG: 1 },
    ]);
  });

  it('RULE-139 M_BIN rejects a NULL ZAIRYO_KBN', () => {
    // Arrange
    const db = schemaDb();

    // Act / Assert
    expect(() => db.exec('INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN) VALUES (1, NULL)')).toThrow();
    expect(scalar(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(0);
  });

  it('RULE-139 composite primary key of T_YOTEI rejects a duplicate and accepts a different EDABAN', () => {
    // Arrange
    const db = schemaDb();
    db.exec("INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN) VALUES ('20260101', 1, 1)");

    // Act / Assert
    expect(() => db.exec("INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN) VALUES ('20260101', 1, 1)")).toThrow();
    db.exec("INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN) VALUES ('20260101', 1, 2)");
    expect(scalar(db, 'SELECT COUNT(*) FROM T_YOTEI')).toBe(2);
  });

  it('RULE-139 composite primary key of T_DOKAJU (6 columns) rejects a duplicate and accepts a different BIN_NO', () => {
    // Arrange
    const insert = (bin: number): string =>
      `INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO) VALUES ('20260101', 1, 1, 1, 1, ${bin})`;
    const db = schemaDb();
    db.exec(insert(1));

    // Act / Assert
    expect(() => db.exec(insert(1))).toThrow();
    db.exec(insert(2));
    expect(scalar(db, 'SELECT COUNT(*) FROM T_DOKAJU')).toBe(2);
  });

  it('RULE-139 single-column primary key of M_KEIYAKU rejects a duplicate', () => {
    // Arrange
    const db = schemaDb();
    db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('K001')");

    // Act / Assert
    expect(() => db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('K001')")).toThrow();
  });
});

// =====================================================================
describe('RULE-117 createTables: idempotence ("tables are created only when missing")', () => {
  it('RULE-117 running createTables twice does not throw and keeps existing rows', () => {
    // Arrange
    const db = schemaDb();
    db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES ('K001', 'site A')");
    db.exec('INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, KEIRYO_KETA) VALUES (3, 1, 2)');

    // Act
    expect(() => createTables(db)).not.toThrow();

    // Assert
    expect(query(db, 'SELECT KEIYAKU_CD, GENBA_MEI FROM M_KEIYAKU')).toEqual([
      { KEIYAKU_CD: 'K001', GENBA_MEI: 'site A' },
    ]);
    expect(query(db, 'SELECT BIN_NO, ZAIRYO_KBN, KEIRYO_KETA FROM M_BIN')).toEqual([
      { BIN_NO: 3, ZAIRYO_KBN: 1, KEIRYO_KETA: 2 },
    ]);
    expect(userTables(db)).toHaveLength(9);
  });

  it('RULE-117 running createTables twice leaves exactly one KOJO_MEI row', () => {
    // Arrange
    const db = schemaDb();

    // Act
    createTables(db);

    // Assert
    expect(scalar(db, 'SELECT COUNT(*) FROM M_SETTEI')).toBe(1);
    expect(kojoMeiRows(db)).toHaveLength(1);
  });

  it('RULE-117 createTables does not open its own transaction (db.inTransaction is false afterwards)', () => {
    // Arrange
    const db = memDb();

    // Act
    createTables(db);

    // Assert
    expect(db.inTransaction).toBe(false);
  });
});

// =====================================================================
describe('RULE-166 createTables: default plant name KOJO_MEI', () => {
  it('RULE-166 KOJO_MEI_SHOKICHI is the fictional plant name', () => {
    expect(KOJO_MEI_SHOKICHI).toBe('架空工場');
  });

  it('RULE-166 adds KOJO_MEI with the default value and BIKO on a fresh DB', () => {
    // Arrange
    const db = memDb();

    // Act
    createTables(db);

    // Assert
    expect(query(db, 'SELECT SETTEI_KEY, SETTEI_CHI, BIKO FROM M_SETTEI')).toEqual([
      { SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '架空工場', BIKO: KOJO_MEI_BIKO },
    ]);
  });

  it('RULE-166 re-adds KOJO_MEI when the row is missing and leaves other settings untouched', () => {
    // Arrange
    const db = schemaDb();
    db.exec("INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES ('OTHER', 'v1', 'note')");
    db.exec("DELETE FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'");

    // Act
    createTables(db);

    // Assert
    expect(query(db, 'SELECT SETTEI_KEY, SETTEI_CHI, BIKO FROM M_SETTEI ORDER BY SETTEI_KEY')).toEqual([
      { SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '架空工場', BIKO: KOJO_MEI_BIKO },
      { SETTEI_KEY: 'OTHER', SETTEI_CHI: 'v1', BIKO: 'note' },
    ]);
  });

  it.each([
    ['a blank value', ''],
    ['a custom value', '東工場'],
  ])('RULE-166 an existing KOJO_MEI with %s is not changed (value and BIKO)', (_label, value) => {
    // Arrange
    const db = schemaDb();
    db.exec(`UPDATE M_SETTEI SET SETTEI_CHI = '${value}', BIKO = 'edited' WHERE SETTEI_KEY = 'KOJO_MEI'`);

    // Act
    createTables(db);

    // Assert
    expect(kojoMeiRows(db)).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: value, BIKO: 'edited' }]);
  });

  it('RULE-166 an existing KOJO_MEI with a NULL value is not changed', () => {
    // Arrange
    const db = schemaDb();
    db.exec("UPDATE M_SETTEI SET SETTEI_CHI = NULL WHERE SETTEI_KEY = 'KOJO_MEI'");

    // Act
    createTables(db);

    // Assert
    expect(kojoMeiRows(db)).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: null, BIKO: KOJO_MEI_BIKO }]);
  });

  it('RULE-166 a KOJO_MEI row in a pre-existing M_SETTEI table is kept when the other tables are created', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT NOT NULL PRIMARY KEY, SETTEI_CHI TEXT, BIKO TEXT)');
    db.exec("INSERT INTO M_SETTEI VALUES ('KOJO_MEI', '西工場', 'old note')");

    // Act
    createTables(db);

    // Assert
    expect(kojoMeiRows(db)).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '西工場', BIKO: 'old note' }]);
    expect(userTables(db)).toHaveLength(9);
  });
});

// =====================================================================
describe('RULE-117 initDatabase: brand-new DB file', () => {
  it('RULE-117 / D3 creates the nested parent directory and the file, runs the callback once inside a transaction after the tables exist', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'a', 'b', 'shukka.db');
    let received: Db | undefined;
    let inTransaction: boolean | undefined;
    let tablesInCallback: string[] = [];
    let kojoMeiInCallback: unknown[] = [];
    const sample = vi.fn((db: Db): void => {
      received = db;
      inTransaction = db.inTransaction;
      tablesInCallback = userTables(db);
      kojoMeiInCallback = kojoMeiRows(db);
      db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES ('S001', 'sample site')");
    });

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(sample).toHaveBeenCalledTimes(1);
    expect(received).toBeDefined();
    expect(inTransaction).toBe(true);
    expect(tablesInCallback).toEqual([...TABLE_NAMES].sort());
    expect(kojoMeiInCallback).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '架空工場', BIKO: KOJO_MEI_BIKO }]);
  });

  it('RULE-117 data inserted by the callback is committed and visible after reopening', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'a', 'b', 'shukka.db');

    // Act
    initDatabase(dbPath, (db) => {
      db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES ('S001', 'sample site')");
    });

    // Assert
    const db = openAt(dbPath);
    expect(query(db, 'SELECT KEIYAKU_CD, GENBA_MEI FROM M_KEIYAKU')).toEqual([
      { KEIYAKU_CD: 'S001', GENBA_MEI: 'sample site' },
    ]);
    expect(userTables(db)).toEqual([...TABLE_NAMES].sort());
    expect(kojoMeiRows(db)).toHaveLength(1);
  });

  it('RULE-117 a brand-new file in an existing directory also gets the sample data', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    const sample = vi.fn((_db: Db): void => undefined);

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).toHaveBeenCalledTimes(1);
    expect(fs.existsSync(dbPath)).toBe(true);
  });

  it('D3 creates a deeply nested missing parent directory', () => {
    // Arrange
    const root = tmpDir();
    const dbPath = path.join(root, 'x', 'y', 'z', 'w', 'shukka.db');

    // Act
    initDatabase(dbPath, () => undefined);

    // Assert
    expect(fs.statSync(path.join(root, 'x', 'y', 'z', 'w')).isDirectory()).toBe(true);
    expect(fs.statSync(dbPath).isFile()).toBe(true);
  });
});

// =====================================================================
describe('RULE-117 initDatabase: existing DB file', () => {
  /** Builds a DB file with rows, then closes it. */
  function existingDb(dbPath: string): void {
    const db = openAt(dbPath);
    createTables(db);
    db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES ('K001', 'kept')");
    db.exec('INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN) VALUES (1, 1)');
    db.close();
  }

  it('RULE-117 does not call insertSampleData and preserves existing rows', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    existingDb(dbPath);
    const sample = vi.fn((_db: Db): void => undefined);

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).not.toHaveBeenCalled();
    const db = openAt(dbPath);
    expect(query(db, 'SELECT KEIYAKU_CD, GENBA_MEI FROM M_KEIYAKU')).toEqual([{ KEIYAKU_CD: 'K001', GENBA_MEI: 'kept' }]);
    expect(scalar(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(1);
  });

  it('RULE-117 recreates a table that was dropped ("create the tables if missing")', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    existingDb(dbPath);
    const pre = openAt(dbPath);
    pre.exec('DROP TABLE M_BIN');
    pre.exec('DROP TABLE T_DOKAJU');
    pre.close();
    const sample = vi.fn((_db: Db): void => undefined);

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).not.toHaveBeenCalled();
    const db = openAt(dbPath);
    expect(userTables(db)).toEqual([...TABLE_NAMES].sort());
    expect(scalar(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(0);
    expect(tableInfo(db, 'M_BIN')).toEqual(SCHEMA.M_BIN);
    expect(query(db, 'SELECT KEIYAKU_CD FROM M_KEIYAKU')).toEqual([{ KEIYAKU_CD: 'K001' }]);
  });

  it('RULE-117 / RULE-166 re-adds KOJO_MEI when it is missing and does not touch a custom value', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    existingDb(dbPath);
    const pre = openAt(dbPath);
    pre.exec("DELETE FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'");
    pre.close();

    // Act
    initDatabase(dbPath, () => undefined);

    // Assert
    const db = openAt(dbPath);
    expect(kojoMeiRows(db)).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '架空工場', BIKO: KOJO_MEI_BIKO }]);
    db.exec("UPDATE M_SETTEI SET SETTEI_CHI = '東工場' WHERE SETTEI_KEY = 'KOJO_MEI'");
    db.close();

    initDatabase(dbPath, () => undefined);
    const again = openAt(dbPath);
    expect(kojoMeiRows(again)).toEqual([{ SETTEI_KEY: 'KOJO_MEI', SETTEI_CHI: '東工場', BIKO: KOJO_MEI_BIKO }]);
  });

  it('RULE-117 / D6 a zero-byte file is a brand-new DB: the sample data goes in and the tables are created', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    fs.writeFileSync(dbPath, '');
    const sample = vi.fn((_db: Db): void => undefined);

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).toHaveBeenCalledTimes(1);
    const db = openAt(dbPath);
    expect(userTables(db)).toEqual([...TABLE_NAMES].sort());
  });

  it('RULE-117 / D6 a DB that already has any user table is not new, even when the file was just created by someone else', () => {
    // Arrange: another start finished first (tables exist, no sample data yet needed)
    const dbPath = path.join(tmpDir(), 'shukka.db');
    const other = openAt(dbPath);
    other.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT NOT NULL PRIMARY KEY, SETTEI_CHI TEXT, BIKO TEXT)');
    other.close();
    const sample = vi.fn((_db: Db): void => undefined);

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).not.toHaveBeenCalled();
  });
});

// =====================================================================
describe('RULE-117 initDatabase: all-or-nothing for a brand-new DB', () => {
  it('RULE-117 / D6 rethrows the SAME error object; everything is rolled back and the file is NOT deleted', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'a', 'shukka.db');
    const boom = new Error('sample failed');

    // Act
    const caught = catchError(() =>
      initDatabase(dbPath, () => {
        throw boom;
      }),
    );

    // Assert
    expect(caught).toBe(boom);
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(userTables(openAt(dbPath))).toEqual([]);
  });

  it('RULE-117 a second call with a working callback creates the DB and runs the callback again', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    catchError(() =>
      initDatabase(dbPath, () => {
        throw new Error('first attempt fails');
      }),
    );
    const sample = vi.fn((db: Db): void => {
      db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('S001')");
    });

    // Act
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).toHaveBeenCalledTimes(1);
    const db = openAt(dbPath);
    expect(query(db, 'SELECT KEIYAKU_CD FROM M_KEIYAKU')).toEqual([{ KEIYAKU_CD: 'S001' }]);
  });

  it('RULE-117 a partial insert before the throw leaves nothing behind', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    const boom = new Error('half way');
    const caught = catchError(() =>
      initDatabase(dbPath, (db) => {
        db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('PARTIAL')");
        throw boom;
      }),
    );
    let rowsSeenBySecondRun = -1;

    // Act
    initDatabase(dbPath, (db) => {
      rowsSeenBySecondRun = Number(scalar(db, 'SELECT COUNT(*) FROM M_KEIYAKU'));
    });

    // Assert
    expect(caught).toBe(boom);
    expect(rowsSeenBySecondRun).toBe(0);
    const db = openAt(dbPath);
    expect(scalar(db, 'SELECT COUNT(*) FROM M_KEIYAKU')).toBe(0);
  });

  it('RULE-117 / D6 a failed first run leaves no tables, so the failed run is not mistaken for an existing DB', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    catchError(() =>
      initDatabase(dbPath, (db) => {
        db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('X')");
        throw new Error('fail');
      }),
    );

    // Act
    const sample = vi.fn((_db: Db): void => undefined);
    initDatabase(dbPath, sample);

    // Assert
    expect(sample).toHaveBeenCalledTimes(1);
  });
});

// =====================================================================
describe('RULE-117 initDatabase: failure on an existing DB file never deletes it', () => {
  it('RULE-117 a file that is not a database: the error propagates, the file stays and its content is unchanged', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    fs.writeFileSync(dbPath, 'not a database');
    const sample = vi.fn((_db: Db): void => undefined);

    // Act / Assert
    expect(() => initDatabase(dbPath, sample)).toThrow();
    expect(sample).not.toHaveBeenCalled();
    expect(fs.existsSync(dbPath)).toBe(true);
    expect(fs.readFileSync(dbPath, 'utf8')).toBe('not a database');
  });
});

// =====================================================================
describe("RULE-117 initDatabase: ':memory:'", () => {
  it('RULE-117 calls the callback inside a transaction with the tables present, creates no file and does not throw', () => {
    // Arrange
    const memoryFile = path.join(process.cwd(), ':memory:');
    expect(fs.existsSync(memoryFile)).toBe(false);
    let inTransaction: boolean | undefined;
    let tables: string[] = [];
    const sample = vi.fn((db: Db): void => {
      inTransaction = db.inTransaction;
      tables = userTables(db);
    });

    // Act
    expect(() => initDatabase(':memory:', sample)).not.toThrow();

    // Assert
    expect(sample).toHaveBeenCalledTimes(1);
    expect(inTransaction).toBe(true);
    expect(tables).toEqual([...TABLE_NAMES].sort());
    expect(fs.existsSync(memoryFile)).toBe(false);
  });

  it('RULE-117 a callback failure on :memory: rethrows the same error and deletes nothing', () => {
    // Arrange
    const boom = new Error('mem fail');
    const before = fs.readdirSync(process.cwd()).sort();

    // Act
    const caught = catchError(() =>
      initDatabase(':memory:', () => {
        throw boom;
      }),
    );

    // Assert
    expect(caught).toBe(boom);
    expect(fs.readdirSync(process.cwd()).sort()).toEqual(before);
  });

  it('D1 the connection is closed after initDatabase returns for :memory:', () => {
    // Arrange
    let handle: Db | undefined;

    // Act
    initDatabase(':memory:', (db) => {
      handle = db;
      expect(db.open).toBe(true);
    });

    // Assert
    expect(handle?.open).toBe(false);
  });
});

// =====================================================================
describe('D1 initDatabase: connection handling', () => {
  it('D1 the connection is closed before returning: the DB file can be deleted right away (new DB)', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    let handle: Db | undefined;

    // Act
    initDatabase(dbPath, (db) => {
      handle = db;
    });

    // Assert
    expect(handle?.open).toBe(false);
    expect(() => fs.rmSync(dbPath)).not.toThrow();
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it('D1 the connection is closed before returning for an existing DB: reopening and writing works, then the file can be deleted', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    initDatabase(dbPath, () => undefined);

    // Act
    initDatabase(dbPath, () => undefined);

    // Assert
    const db = openAt(dbPath);
    db.exec("INSERT INTO M_KEIYAKU (KEIYAKU_CD) VALUES ('K1')");
    db.close();
    expect(() => fs.rmSync(dbPath)).not.toThrow();
    expect(fs.existsSync(dbPath)).toBe(false);
  });

  it('D1 the connection is closed even when the callback throws (the file can be deleted right away)', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    let handle: Db | undefined;

    // Act
    catchError(() =>
      initDatabase(dbPath, (db) => {
        handle = db;
        throw new Error('fail');
      }),
    );

    // Assert
    expect(handle?.open).toBe(false);
    fs.rmSync(dbPath);
    expect(fs.existsSync(dbPath)).toBe(false);
  });
});

// =====================================================================
describe('D5 initDatabase: foreign_keys', () => {
  it('D5 the connection given to the callback has PRAGMA foreign_keys = 0 (file DB)', () => {
    // Arrange
    const dbPath = path.join(tmpDir(), 'shukka.db');
    let foreignKeys: unknown;

    // Act
    initDatabase(dbPath, (db) => {
      foreignKeys = db.pragma('foreign_keys', { simple: true });
    });

    // Assert
    expect(foreignKeys).toBe(0);
  });

  it('D5 the connection given to the callback has PRAGMA foreign_keys = 0 (:memory:)', () => {
    // Arrange
    let foreignKeys: unknown;

    // Act
    initDatabase(':memory:', (db) => {
      foreignKeys = db.pragma('foreign_keys', { simple: true });
    });

    // Assert
    expect(foreignKeys).toBe(0);
  });
});

// =====================================================================
// Review follow-ups (architecture-critic HIGH-2, HIGH-3, HIGH-4)
describe('HIGH-2 a cleanup problem never masks the original error', () => {
  it('HIGH-2 the callback closing the handle itself and then throwing still surfaces the original error', () => {
    const dbPath = path.join(tmpDir(), 'shukka.db');
    const boom = new Error('original');
    const caught = catchError(() =>
      initDatabase(dbPath, (db) => {
        db.close();
        throw boom;
      }),
    );
    expect(caught).toBe(boom);
  });
});

describe('HIGH-3 / D7 the init transaction is IMMEDIATE', () => {
  it('HIGH-3 on an existing DB, a concurrent writer makes init wait for the busy timeout instead of failing at once', () => {
    // Arrange: an existing DB whose write lock is held by another connection
    const dbPath = path.join(tmpDir(), 'shukka.db');
    initDatabase(dbPath, () => undefined);
    const holder = new Database(dbPath);
    openDbs.push(holder as unknown as Db);
    holder.exec('BEGIN IMMEDIATE');
    const started = Date.now();

    // Act
    const caught = catchError(() => initDatabase(dbPath, () => undefined));
    const elapsedMs = Date.now() - started;
    holder.exec('ROLLBACK');

    // Assert: an IMMEDIATE transaction waits (default busy timeout 5 s); a deferred one fails within milliseconds
    expect(caught).toBeInstanceOf(Error);
    expect((caught as { code?: string }).code).toBe('SQLITE_BUSY');
    expect(elapsedMs).toBeGreaterThanOrEqual(1000);
  }, 20000);
});

describe('HIGH-4 shared defaults', () => {
  it('HIGH-4 YOSEKI_WARIMASHI_SHOKICHI is the decimal 1.015 (a Dec, not a JS number)', () => {
    expect(Dec.isDecimal(YOSEKI_WARIMASHI_SHOKICHI)).toBe(true);
    expect(YOSEKI_WARIMASHI_SHOKICHI.eq(new Dec('1.015'))).toBe(true);
  });
});
