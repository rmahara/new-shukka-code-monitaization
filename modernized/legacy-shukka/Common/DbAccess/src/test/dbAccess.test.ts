// Characterization tests for legacy Common/DbAccess.cs (SQLite access helpers)
//   RULE-015: ToDecimal   - read decimals from DB cells (TEXT, blank, NULL, legacy REAL / INTEGER)
//   RULE-066: P           - decimals go to the DB as text, double/float are refused, null is NULL,
//                           values travel as parameters (never concatenated into SQL)
//   RULE-116: RunInTransaction - commit on success, roll back everything and rethrow on any failure
//   RULE-137: ConnectionString - ForeignKeys=false, ReadWriteCreate (creates a missing file), Pooling=false
//   RULE-138: Query       - all rows kept (no implicit primary key), duplicate column names get a numeric suffix
//   Also pinned (no separate rule id; filed under the rule of the function they belong to):
//     Execute / Scalar / ToStr / ToInt  -> RULE-066 / RULE-015 style plumbing, named by the function.
//     SetteiStore adapter (createSetteiStore) -> RULE-062 / RULE-133 round trip with the Settei functions.
//
// Oracle: the C# source read by hand + documented .NET semantics. The .NET SDK was NOT run.
//   P(name, value)   : null -> DBNull; decimal -> ToString(Invariant) (3.30m -> "3.30"); double/float ->
//                      ArgumentException; everything else unchanged.
//   Query            : reader -> DataTable; every row loaded; column name N -> N, N1, N2 ... (GetRetsuMei:
//                      first free name among name, name1, name2 ...); no key, no constraint.
//   Execute          : ExecuteNonQuery (rows affected).
//   Scalar           : ExecuteScalar (null when no row, DBNull when NULL, COUNT(*) -> long).
//   RunInTransaction : BeginTransaction; body; Commit; on any exception Rollback + `throw;` (same exception).
//   ToStr(v)         : null/DBNull -> ""; else Convert.ToString(v, Invariant).
//   ToDecimal(v)     : null/DBNull -> null; string: Trim()=="" -> null else decimal.Parse(Trim(),
//                      NumberStyles.Number | AllowExponent, Invariant); other -> Convert.ToDecimal(v, Invariant)
//                      (double: rounded to 15 significant digits, documented .NET behavior).
//   ToInt(v)         : null/DBNull -> null; else Convert.ToInt32(v, Invariant) (string: int.Parse Integer style;
//                      double: banker's rounding, OverflowException outside int32).
//
// Deviations (the TS side differs from C# on purpose):
//   D1: JS cannot tell 5 from 5.0, so integer numbers pass toSqlParam; only non-integer numbers
//       (3.3, NaN, Infinity) are refused. C# threw ArgumentException, TS throws TypeError mentioning Dec.
//   D2: Dec has no scale: Dec('3.30') is written as '3.3' (C# "3.30"). Strings pass through untouched, so
//       callers that need '3.30' pass the string. ToDecimal results are compared with .equals(), never
//       by text with trailing zeros.
//   D3: DbPath default: SHUKKA_DB_PATH env, else <cwd>/data/shukka.db (C#: exe folder / shukka.db).
//   D4: scalar() gives null for SQL NULL and undefined for no row (C#: DBNull.Value vs null).
//   D5: no Pooling concept in better-sqlite3; better-sqlite3 default foreign_keys=ON, so openDatabase
//       turns it OFF explicitly (RULE-137).
//   D6: the API takes one db handle instead of (cn, tran); runInTransaction passes the same handle to body.
//
// NOT pinned (unconfirmed, user decision: only certain behavior is fixed):
//   toSqlParam for booleans; toStr for booleans, Buffers, exponent notation of huge/small doubles;
//   toInt of '1e2' and of doubles within 0.5 of the int32 bounds;
//   SQL error / missing-parameter message texts; blobs; integers beyond 2^53 coming out of query();
//   extra unused keys in the params record.
//
// NOT tested here: ToSuchiRetsu (RULE-036, deliberately not ported), DbHojo, Next.js.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type BetterSqlite3 from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { Dec } from '@domain/Common/Marume';
import { getHanteiKijun, getInt, setHanteiKijun, type SetteiStore } from '@domain/Common/Settei';
import {
  DB_FILE_NAME,
  createSetteiStore,
  execute,
  openDatabase,
  query,
  resolveDbPath,
  runInTransaction,
  scalar,
  toDecimal,
  toInt,
  toSqlParam,
  toSqlParams,
  toStr,
} from '../main/index';

type Db = BetterSqlite3.Database;

// vitest cannot serialize a bigint inside it.each tables, so tables carry big('123') and the test unwraps it.
type Big = { readonly big: string };
const big = (digits: string): Big => ({ big: digits });
const isBig = (x: unknown): x is Big => typeof x === 'object' && x !== null && 'big' in x;
const unwrap = (x: unknown): unknown => (isBig(x) ? BigInt(x.big) : x);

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

function track(db: Db): Db {
  openDbs.push(db);
  return db;
}

function memDb(): Db {
  return track(openDatabase(':memory:'));
}

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dbaccess-test-'));
  tempDirs.push(dir);
  return dir;
}

function tableT(db: Db): void {
  db.exec('CREATE TABLE T (A TEXT, B TEXT)');
}

function expectDec(actual: Dec | null, expected: string): void {
  expect(actual).not.toBeNull();
  const d = actual as Dec;
  expect(d.equals(new Dec(expected))).toBe(true);
  expect(d.toFixed()).toBe(new Dec(expected).toFixed());
}

// ---------- constants / resolveDbPath ----------
describe('RULE-137 DB_FILE_NAME and resolveDbPath (D3)', () => {
  it('RULE-137 DB_FILE_NAME is shukka.db', () => {
    expect(DB_FILE_NAME).toBe('shukka.db');
  });

  it('RULE-137 D3 env SHUKKA_DB_PATH set -> that value is returned as is', () => {
    expect(resolveDbPath({ SHUKKA_DB_PATH: 'D:\\data\\my.db' }, '/work/app')).toBe('D:\\data\\my.db');
  });

  it.each([
    ['empty string', { SHUKKA_DB_PATH: '' }],
    ['undefined value', { SHUKKA_DB_PATH: undefined }],
    ['key absent', {}],
  ])('RULE-137 D3 env %s -> <cwd>/data/shukka.db', (_label, env) => {
    expect(resolveDbPath(env, '/work/app')).toBe(path.join('/work/app', 'data', 'shukka.db'));
  });

  it('RULE-137 D3 cwd defaults to process.cwd()', () => {
    expect(resolveDbPath({})).toBe(path.join(process.cwd(), 'data', DB_FILE_NAME));
  });
});

// ---------- openDatabase ----------
describe('RULE-137 openDatabase (ForeignKeys=false, ReadWriteCreate)', () => {
  it('RULE-137 foreign_keys pragma is 0 (better-sqlite3 default would be 1)', () => {
    // Arrange / Act
    const db = memDb();
    // Assert
    expect(db.pragma('foreign_keys', { simple: true })).toBe(0);
  });

  it('RULE-137 an INSERT into a child table whose parent row is missing succeeds', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE PARENT (ID INTEGER PRIMARY KEY)');
    db.exec('CREATE TABLE CHILD (ID INTEGER PRIMARY KEY, PARENT_ID INTEGER REFERENCES PARENT(ID))');
    expect(db.pragma('foreign_key_list(CHILD)')).toHaveLength(1);
    // Act
    const affected = execute(db, 'INSERT INTO CHILD (ID, PARENT_ID) VALUES (@ID, @PARENT_ID)', { ID: 1, PARENT_ID: 999 });
    // Assert
    expect(affected).toBe(1);
    expect(scalar(db, 'SELECT COUNT(*) FROM CHILD')).toBe(1);
  });

  it('RULE-137 deleting a parent that still has children succeeds', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE PARENT (ID INTEGER PRIMARY KEY)');
    db.exec('CREATE TABLE CHILD (ID INTEGER PRIMARY KEY, PARENT_ID INTEGER REFERENCES PARENT(ID))');
    execute(db, 'INSERT INTO PARENT (ID) VALUES (1)');
    execute(db, 'INSERT INTO CHILD (ID, PARENT_ID) VALUES (1, 1)');
    // Act
    const affected = execute(db, 'DELETE FROM PARENT WHERE ID = @ID', { ID: 1 });
    // Assert
    expect(affected).toBe(1);
    expect(scalar(db, 'SELECT COUNT(*) FROM CHILD')).toBe(1);
  });

  it('RULE-137 a not-yet-existing file is created (ReadWriteCreate)', () => {
    // Arrange
    const file = path.join(tempDir(), DB_FILE_NAME);
    expect(fs.existsSync(file)).toBe(false);
    // Act
    const db = openDatabase(file);
    db.close();
    // Assert
    expect(fs.existsSync(file)).toBe(true);
  });

  it('RULE-137 data written through one handle is there after close and reopen', () => {
    // Arrange
    const file = path.join(tempDir(), DB_FILE_NAME);
    const first = openDatabase(file);
    first.exec('CREATE TABLE T (A TEXT, B TEXT)');
    execute(first, 'INSERT INTO T (A) VALUES (@A)', { A: 'persisted' });
    first.close();
    // Act
    const second = track(openDatabase(file));
    // Assert
    expect(scalar(second, 'SELECT A FROM T')).toBe('persisted');
    expect(second.pragma('foreign_keys', { simple: true })).toBe(0);
  });

  it('RULE-137 two handles on the same file each work (no pooling concept)', () => {
    // Arrange
    const file = path.join(tempDir(), DB_FILE_NAME);
    const a = track(openDatabase(file));
    a.exec('CREATE TABLE T (A TEXT, B TEXT)');
    const b = track(openDatabase(file));
    // Act
    execute(a, 'INSERT INTO T (A) VALUES (@A)', { A: 'x' });
    // Assert
    expect(scalar(b, 'SELECT COUNT(*) FROM T')).toBe(1);
  });

  it('RULE-137 a missing parent folder throws (only the file is created, not the folder)', () => {
    // Arrange
    const file = path.join(tempDir(), 'no-such-folder', DB_FILE_NAME);
    // Act / Assert
    expect(() => openDatabase(file)).toThrow();
    expect(fs.existsSync(file)).toBe(false);
  });
});

// ---------- toSqlParam / toSqlParams (DbAccess.P) ----------
describe('RULE-066 toSqlParam (DbAccess.P value conversion)', () => {
  it.each([
    ['null', null, null],
    ['undefined', undefined, null],
    ['string', 'abc', 'abc'],
    ['empty string', '', ''],
    ['string 3.30 keeps its trailing zero', '3.30', '3.30'],
    ['string with quote', "x'; DROP TABLE T; --", "x'; DROP TABLE T; --"],
    ['integer 0', 0, big('0')],
    ['integer -0 is normalised to 0', -0, big('0')],
    ['integer 7', 7, big('7')],
    ['integer -5', -5, big('-5')],
    ['max safe integer', Number.MAX_SAFE_INTEGER, big('9007199254740991')],
    ['bigint', big('9007199254740993'), big('9007199254740993')],
  ])('RULE-066 %s passes through as %s', (_label, input, expected) => {
    expect(toSqlParam(unwrap(input))).toBe(unwrap(expected));
  });

  // 検証指摘 H1: better-sqlite3 は number をすべて REAL で束縛するため、
  // 整数 number を bigint にしないと TEXT 列へ '5.0' と保存されて検索も外れる。
  it('RULE-066 H1 an integer number stored into a TEXT column is "5", not "5.0"', () => {
    const db = memDb();
    db.exec('CREATE TABLE T (A TEXT, B INTEGER)');
    execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: 5, B: 5 });
    execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: 3000000000, B: 3000000000 });
    expect(query(db, 'SELECT A FROM T ORDER BY B')).toEqual([{ A: '5' }, { A: '3000000000' }]);
    expect(scalar(db, 'SELECT COUNT(*) FROM T WHERE A = @A', { A: 5 })).toBe(1);
  });

  it.each([
    ['Dec 3.3', '3.3', '3.3'],
    ['Dec 0', '0', '0'],
    ['Dec -0.5', '-0.5', '-0.5'],
    ['Dec 100', '100', '100'],
    ['Dec 0.0000001 (never exponent)', '0.0000001', '0.0000001'],
    ['Dec 1e21 (never exponent)', '1e21', '1000000000000000000000'],
  ])('RULE-066 %s becomes the text %j with "." as separator', (_label, input, expected) => {
    expect(toSqlParam(new Dec(input))).toBe(expected);
  });

  it('RULE-066 D2 Dec has no scale: Dec(3.30) becomes "3.3" (C# decimal gives "3.30")', () => {
    expect(toSqlParam(new Dec('3.30'))).toBe('3.3');
  });

  it.each([
    ['3.3', 3.3],
    ['0.1', 0.1],
    ['-2.5', -2.5],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
  ])('RULE-066 D1 non-integer number %s throws TypeError that points to Dec', (_label, value) => {
    expect(() => toSqlParam(value)).toThrow(TypeError);
    expect(() => toSqlParam(value)).toThrow(/Dec/);
  });
});

describe('RULE-066 D7 Dec that C# decimal cannot hold is refused (added after the Settei review)', () => {
  it.each([['NaN', new Dec(NaN)], ['Infinity', new Dec(Infinity)], ['-Infinity', new Dec(-Infinity)]])(
    'RULE-066 D7 toSqlParam(Dec %s) throws TypeError',
    (_label, value) => {
      expect(() => toSqlParam(value)).toThrow(TypeError);
    },
  );
});

describe('RULE-066 toSqlParams (record of parameters)', () => {
  it('RULE-066 maps every value through toSqlParam and keeps the keys', () => {
    // Arrange
    const record = { A: null, B: undefined, C: 'x', D: 3, E: new Dec('1.5'), F: '2.50' };
    // Act
    const actual = toSqlParams(record);
    // Assert
    expect(actual).toEqual({ A: null, B: null, C: 'x', D: BigInt(3), E: '1.5', F: '2.50' });
  });

  it('RULE-066 undefined record gives an empty record', () => {
    expect(toSqlParams(undefined)).toEqual({});
  });

  it('RULE-066 D1 one non-integer number anywhere throws TypeError', () => {
    expect(() => toSqlParams({ OK: 'a', NG: 3.3 })).toThrow(TypeError);
  });

  it('RULE-066 does not mutate the input record', () => {
    const record = { E: new Dec('1.5') };
    toSqlParams(record);
    expect(record.E).toBeInstanceOf(Dec);
  });
});

// ---------- query ----------
describe('RULE-138 query keeps all rows and renames duplicate columns', () => {
  it('RULE-138 SELECT of one column of a composite primary key keeps duplicate values', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE K (A TEXT, B TEXT, C TEXT, PRIMARY KEY (A, B, C))');
    execute(db, "INSERT INTO K VALUES ('20260101', '1', '1')");
    execute(db, "INSERT INTO K VALUES ('20260101', '1', '2')");
    execute(db, "INSERT INTO K VALUES ('20260101', '2', '1')");
    execute(db, "INSERT INTO K VALUES ('20260102', '1', '1')");
    // Act
    const rows = query(db, 'SELECT A FROM K ORDER BY A, B, C');
    // Assert
    expect(rows).toEqual([{ A: '20260101' }, { A: '20260101' }, { A: '20260101' }, { A: '20260102' }]);
  });

  it('RULE-138 SELECT of two of three key columns keeps the row count', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE K (A TEXT, B TEXT, C TEXT, PRIMARY KEY (A, B, C))');
    execute(db, "INSERT INTO K VALUES ('d', '1', 'x')");
    execute(db, "INSERT INTO K VALUES ('d', '1', 'y')");
    // Act
    const rows = query(db, 'SELECT A, B FROM K');
    // Assert
    expect(rows).toHaveLength(2);
    expect(rows).toEqual([
      { A: 'd', B: '1' },
      { A: 'd', B: '1' },
    ]);
  });

  it('RULE-138 identical constant rows from UNION ALL are all returned', () => {
    expect(query(memDb(), 'SELECT 1 AS X UNION ALL SELECT 1 UNION ALL SELECT 1')).toEqual([{ X: 1 }, { X: 1 }, { X: 1 }]);
  });

  it('RULE-138 duplicate column names X, X, X become X, X1, X2', () => {
    // Arrange / Act
    const rows = query(memDb(), 'SELECT 1 AS X, 2 AS X, 3 AS X');
    // Assert
    expect(rows).toEqual([{ X: 1, X1: 2, X2: 3 }]);
    expect(Object.keys(rows[0] as object)).toEqual(['X', 'X1', 'X2']);
  });

  it('RULE-138 the rename picks the first free name: A, A, A1 becomes A, A1, A11', () => {
    // GetRetsuMei: 2nd A -> A1 (free); 3rd column is named A1, which exists -> A11
    const rows = query(memDb(), 'SELECT 1 AS A, 2 AS A, 3 AS A1');
    expect(Object.keys(rows[0] as object)).toEqual(['A', 'A1', 'A11']);
    expect(rows).toEqual([{ A: 1, A1: 2, A11: 3 }]);
  });

  it('RULE-138 duplicate names are renamed on every row, other columns keep their names and order', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE P (SHUKKA_BI TEXT, NO TEXT)');
    db.exec('CREATE TABLE Q (SHUKKA_BI TEXT)');
    execute(db, "INSERT INTO P VALUES ('d1', 'n1')");
    execute(db, "INSERT INTO P VALUES ('d2', 'n2')");
    execute(db, "INSERT INTO Q VALUES ('q1')");
    // Act
    const rows = query(db, 'SELECT P.SHUKKA_BI, P.NO, Q.SHUKKA_BI FROM P, Q ORDER BY P.SHUKKA_BI');
    // Assert
    expect(rows).toEqual([
      { SHUKKA_BI: 'd1', NO: 'n1', SHUKKA_BI1: 'q1' },
      { SHUKKA_BI: 'd2', NO: 'n2', SHUKKA_BI1: 'q1' },
    ]);
    expect(Object.keys(rows[0] as object)).toEqual(['SHUKKA_BI', 'NO', 'SHUKKA_BI1']);
  });

  it('RULE-138 empty result gives an empty array', () => {
    const db = memDb();
    tableT(db);
    expect(query(db, 'SELECT * FROM T')).toEqual([]);
  });

  it('RULE-138 values keep their SQLite types: TEXT string, INTEGER number, REAL number, NULL null', () => {
    // Arrange / Act
    const rows = query(memDb(), "SELECT 'abc' AS T1, 42 AS I1, 2.5 AS R1, NULL AS N1, '3.30' AS D1, '' AS E1");
    // Assert
    expect(rows).toEqual([{ T1: 'abc', I1: 42, R1: 2.5, N1: null, D1: '3.30', E1: '' }]);
    const row = rows[0] as Record<string, unknown>;
    expect(typeof row.I1).toBe('number');
    expect(typeof row.R1).toBe('number');
    expect(typeof row.T1).toBe('string');
  });

  it('RULE-138 rows come back in the order the SQL gives', () => {
    const db = memDb();
    tableT(db);
    for (const a of ['c', 'a', 'b']) execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: a });
    expect(query(db, 'SELECT A FROM T ORDER BY A DESC').map((r) => r.A)).toEqual(['c', 'b', 'a']);
  });

  it('RULE-066 named params (record keys without @) are bound', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: 'k1', B: 'one' });
    execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: 'k2', B: 'two' });
    // Act
    const rows = query(db, 'SELECT B FROM T WHERE A = @KEIYAKU_CD', { KEIYAKU_CD: 'k2' });
    // Assert
    expect(rows).toEqual([{ B: 'two' }]);
  });

  it('RULE-066 a Dec param is bound as its text', () => {
    expect(query(memDb(), 'SELECT @V AS V, typeof(@V) AS TY', { V: new Dec('3.3') })).toEqual([{ V: '3.3', TY: 'text' }]);
  });

  it('RULE-066 a null param is bound as NULL', () => {
    expect(query(memDb(), 'SELECT @V IS NULL AS V_IS_NULL', { V: null })).toEqual([{ V_IS_NULL: 1 }]);
  });

  it('RULE-066 D1 a non-integer number param throws TypeError before the SQL runs', () => {
    expect(() => query(memDb(), 'SELECT @V AS V', { V: 3.3 })).toThrow(TypeError);
  });

  it('RULE-066 a missing named param for an @NAME used in the SQL throws', () => {
    expect(() => query(memDb(), 'SELECT @V AS V', {})).toThrow();
    expect(() => query(memDb(), 'SELECT @V AS V')).toThrow();
  });

  it('RULE-138 invalid SQL throws', () => {
    expect(() => query(memDb(), 'SELEKT 1')).toThrow();
  });
});

// ---------- execute ----------
describe('RULE-066 execute (DbAccess.Execute, rows affected)', () => {
  it('RULE-066 INSERT returns 1', () => {
    const db = memDb();
    tableT(db);
    expect(execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: 'a', B: 'b' })).toBe(1);
  });

  it('RULE-066 UPDATE returns the number of rows changed', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    for (const [a, b] of [['a', 'x'], ['b', 'x'], ['c', 'y']]) execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: a, B: b });
    // Act
    const affected = execute(db, 'UPDATE T SET A = @A WHERE B = @B', { A: 'z', B: 'x' });
    // Assert
    expect(affected).toBe(2);
    expect(scalar(db, 'SELECT COUNT(*) FROM T WHERE A = @A', { A: 'z' })).toBe(2);
  });

  it('RULE-066 DELETE returns the number of rows removed', () => {
    const db = memDb();
    tableT(db);
    for (const a of ['a', 'b', 'c']) execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: a });
    expect(execute(db, 'DELETE FROM T')).toBe(3);
    expect(scalar(db, 'SELECT COUNT(*) FROM T')).toBe(0);
  });

  it('RULE-066 UPDATE / DELETE that match nothing return 0', () => {
    const db = memDb();
    tableT(db);
    expect(execute(db, 'UPDATE T SET B = @B WHERE A = @A', { A: 'none', B: 'x' })).toBe(0);
    expect(execute(db, 'DELETE FROM T WHERE A = @A', { A: 'none' })).toBe(0);
  });

  it('RULE-066 a failing statement (primary key violation) throws', () => {
    const db = memDb();
    db.exec('CREATE TABLE U (ID INTEGER PRIMARY KEY)');
    execute(db, 'INSERT INTO U (ID) VALUES (1)');
    expect(() => execute(db, 'INSERT INTO U (ID) VALUES (1)')).toThrow();
  });

  it('RULE-116 statements outside a transaction auto-commit one by one (earlier insert survives a later failure)', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE U (ID INTEGER PRIMARY KEY)');
    execute(db, 'INSERT INTO U (ID) VALUES (1)');
    // Act
    expect(() => execute(db, 'INSERT INTO U (ID) VALUES (1)')).toThrow();
    // Assert
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(1);
  });
});

// ---------- parameters bound, not interpolated; decimals as TEXT ----------
describe('RULE-066 values travel as parameters and decimals are stored as TEXT', () => {
  it('RULE-066 a value that looks like SQL injection is stored literally and the table survives', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    const evil = "x'; DROP TABLE T; --";
    // Act
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: evil });
    // Assert
    expect(scalar(db, 'SELECT A FROM T')).toBe(evil);
    expect(scalar(db, 'SELECT COUNT(*) FROM T')).toBe(1);
    expect(scalar(db, "SELECT COUNT(*) FROM sqlite_master WHERE name = 'T'")).toBe(1);
  });

  it('RULE-066 an injection-looking value used in WHERE matches nothing and breaks nothing', () => {
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: 'safe' });
    expect(query(db, 'SELECT A FROM T WHERE A = @A', { A: "safe' OR '1'='1" })).toEqual([]);
  });

  it('RULE-066 null and undefined params are stored as SQL NULL', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    // Act
    execute(db, 'INSERT INTO T (A, B) VALUES (@A, @B)', { A: null, B: undefined });
    // Assert
    expect(query(db, 'SELECT A IS NULL AS AN, B IS NULL AS BN FROM T')).toEqual([{ AN: 1, BN: 1 }]);
  });

  it('RULE-066 Dec(3.3) is stored as TEXT "3.3"', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    // Act
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: new Dec('3.3') });
    // Assert
    expect(scalar(db, 'SELECT typeof(A) FROM T')).toBe('text');
    expect(scalar(db, 'SELECT A FROM T')).toBe('3.3');
  });

  it('RULE-066 D2 the string "3.30" is stored as "3.30" (scale kept by passing the string)', () => {
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: '3.30' });
    expect(scalar(db, 'SELECT typeof(A) FROM T')).toBe('text');
    expect(scalar(db, 'SELECT A FROM T')).toBe('3.30');
  });

  it('RULE-066 D2 stored "3.30" is read by toDecimal as an equal Dec (round trip)', () => {
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: '3.30' });
    expectDec(toDecimal(scalar(db, 'SELECT A FROM T')), '3.3');
  });

  it('RULE-066 ordering by CAST(col AS NUMERIC) is numeric: 9 < 10 < 100 (plain text order would be 10, 100, 9)', () => {
    // Arrange
    const db = memDb();
    tableT(db);
    for (const a of ['10', '9', '100']) execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: a });
    // Act
    const asText = query(db, 'SELECT A FROM T ORDER BY A').map((r) => r.A);
    const asNumber = query(db, 'SELECT A FROM T ORDER BY CAST(A AS NUMERIC)').map((r) => r.A);
    // Assert
    expect(asText).toEqual(['10', '100', '9']);
    expect(asNumber).toEqual(['9', '10', '100']);
  });

  it('RULE-066 comparison with CAST on both sides is numeric', () => {
    const db = memDb();
    tableT(db);
    for (const a of ['10', '9', '100']) execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: a });
    const rows = query(db, 'SELECT A FROM T WHERE CAST(A AS NUMERIC) > CAST(@X AS NUMERIC) ORDER BY CAST(A AS NUMERIC)', { X: '9' });
    expect(rows.map((r) => r.A)).toEqual(['10', '100']);
  });

  it('RULE-066 SUM over CAST(col AS NUMERIC) adds numerically', () => {
    const db = memDb();
    tableT(db);
    for (const a of ['10', '9', '100']) execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: a });
    expect(scalar(db, 'SELECT SUM(CAST(A AS NUMERIC)) FROM T')).toBe(119);
  });

  it('RULE-066 CAST of text "3.30" equals the number 3.3', () => {
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: '3.30' });
    expect(scalar(db, 'SELECT COUNT(*) FROM T WHERE CAST(A AS NUMERIC) = 3.3')).toBe(1);
  });
});

// ---------- scalar ----------
describe('RULE-066 scalar (DbAccess.Scalar, first row first column)', () => {
  it('RULE-066 COUNT(*) is an integer number', () => {
    const db = memDb();
    tableT(db);
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: 'a' });
    execute(db, 'INSERT INTO T (A) VALUES (@A)', { A: 'b' });
    const count = scalar(db, 'SELECT COUNT(*) FROM T');
    expect(count).toBe(2);
    expect(typeof count).toBe('number');
  });

  it('RULE-066 D4 no row gives undefined', () => {
    const db = memDb();
    tableT(db);
    expect(scalar(db, 'SELECT A FROM T WHERE A = @A', { A: 'none' })).toBeUndefined();
  });

  it('RULE-066 D4 a NULL value gives null (not undefined)', () => {
    expect(scalar(memDb(), 'SELECT NULL')).toBeNull();
  });

  it('RULE-066 MAX over an empty table gives null (a row with NULL, not "no row")', () => {
    const db = memDb();
    db.exec('CREATE TABLE N (V INTEGER)');
    expect(scalar(db, 'SELECT MAX(V) FROM N')).toBeNull();
  });

  it.each([
    ['TEXT', "SELECT 'abc'", 'abc'],
    ['empty TEXT', "SELECT ''", ''],
    ['INTEGER', 'SELECT 7', 7],
    ['REAL', 'SELECT 2.5', 2.5],
  ])('RULE-066 %s value keeps its type', (_label, sql, expected) => {
    expect(scalar(memDb(), sql)).toBe(expected);
  });

  it('RULE-066 with several rows and columns the first column of the first row is returned', () => {
    // Arrange
    const db = memDb();
    db.exec('CREATE TABLE M (A TEXT, B TEXT)');
    execute(db, "INSERT INTO M VALUES ('a1', 'b1')");
    execute(db, "INSERT INTO M VALUES ('a2', 'b2')");
    // Act / Assert
    expect(scalar(db, 'SELECT B, A FROM M ORDER BY A')).toBe('b1');
    expect(scalar(db, 'SELECT B, A FROM M ORDER BY A DESC')).toBe('b2');
  });

  it('RULE-066 binds named params', () => {
    expect(scalar(memDb(), 'SELECT @A || @B', { A: 'x', B: 'y' })).toBe('xy');
  });

  it('RULE-066 D1 a non-integer number param throws TypeError', () => {
    expect(() => scalar(memDb(), 'SELECT @V', { V: 0.5 })).toThrow(TypeError);
  });
});

// ---------- runInTransaction ----------
describe('RULE-116 runInTransaction (commit on success, rollback and rethrow on any failure)', () => {
  function setup(): Db {
    const db = memDb();
    db.exec('CREATE TABLE U (ID INTEGER PRIMARY KEY, V TEXT)');
    return db;
  }

  it('RULE-116 success commits all statements and returns the body value', () => {
    // Arrange
    const db = setup();
    // Act
    const result = runInTransaction(db, (tx) => {
      execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 1, V: 'a' });
      execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 2, V: 'b' });
      return 'done';
    });
    // Assert
    expect(result).toBe('done');
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(2);
    expect(db.inTransaction).toBe(false);
  });

  // 検証指摘 H3: async の本体を通すと、await 以降の書込みがトランザクションの外で自動コミットされる。
  // 本体を始める前に async 関数を拒否し、何も書かれないようにする。
  it('RULE-116 H3 an async function body is rejected before it starts: nothing is written', async () => {
    const db = setup();
    const body = (async (tx: Db) => {
      execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 1, V: 'a' });
      await null;
      execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 2, V: 'b' });
    }) as unknown as (tx: Db) => void;
    expect(() => runInTransaction(db, body)).toThrow(TypeError);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(0);
  });

  it('RULE-116 H3 a non-async body that returns a Promise is rejected and rolled back', () => {
    const db = setup();
    const body = ((tx: Db) => {
      execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 1, V: 'a' });
      return Promise.resolve();
    }) as unknown as (tx: Db) => void;
    expect(() => runInTransaction(db, body)).toThrow(TypeError);
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(0);
  });

  it('RULE-116 D6 body receives the same db handle', () => {
    const db = setup();
    let seen: unknown;
    runInTransaction(db, (tx) => {
      seen = tx;
    });
    expect(seen).toBe(db);
  });

  it('RULE-116 body runs inside a transaction', () => {
    const db = setup();
    const inside = runInTransaction(db, (tx) => tx.inTransaction);
    expect(inside).toBe(true);
  });

  it('RULE-116 a throw after two inserts rolls both back and rethrows the SAME error object', () => {
    // Arrange
    const db = setup();
    const boom = new Error('boom');
    let caught: unknown;
    // Act
    try {
      runInTransaction(db, (tx) => {
        execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 1, V: 'a' });
        execute(tx, 'INSERT INTO U (ID, V) VALUES (@ID, @V)', { ID: 2, V: 'b' });
        throw boom;
      });
    } catch (e) {
      caught = e;
    }
    // Assert
    expect(caught).toBe(boom);
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(0);
    expect(db.inTransaction).toBe(false);
  });

  it('RULE-116 rows that existed before the transaction survive the rollback unchanged', () => {
    // Arrange
    const db = setup();
    execute(db, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'orig' });
    // Act
    expect(() =>
      runInTransaction(db, (tx) => {
        execute(tx, 'UPDATE U SET V = @V WHERE ID = 1', { V: 'changed' });
        execute(tx, 'DELETE FROM U WHERE ID = 1');
        throw new Error('stop');
      }),
    ).toThrow('stop');
    // Assert
    expect(query(db, 'SELECT ID, V FROM U')).toEqual([{ ID: 1, V: 'orig' }]);
  });

  it('RULE-116 a SQL error in the 2nd statement (primary key violation) undoes the 1st and rethrows the SQL error', () => {
    // Arrange
    const db = setup();
    execute(db, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'existing' });
    let caught: unknown;
    // Act
    try {
      runInTransaction(db, (tx) => {
        execute(tx, 'INSERT INTO U (ID, V) VALUES (2, @V)', { V: 'new' });
        execute(tx, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'dup' });
      });
    } catch (e) {
      caught = e;
    }
    // Assert
    expect(caught).toBeInstanceOf(Error);
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(1);
    expect(scalar(db, 'SELECT V FROM U WHERE ID = 1')).toBe('existing');
  });

  it('RULE-116 a non-Error throw value is rethrown as is after rollback', () => {
    const db = setup();
    const thrown = { code: 42 };
    let caught: unknown;
    try {
      runInTransaction(db, (tx) => {
        execute(tx, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'a' });
        throw thrown;
      });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBe(thrown);
    expect(scalar(db, 'SELECT COUNT(*) FROM U')).toBe(0);
  });

  it('RULE-116 the db is usable after a rollback (a later transaction commits)', () => {
    // Arrange
    const db = setup();
    expect(() =>
      runInTransaction(db, () => {
        throw new Error('first fails');
      }),
    ).toThrow('first fails');
    // Act
    runInTransaction(db, (tx) => {
      execute(tx, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'ok' });
    });
    // Assert
    expect(scalar(db, 'SELECT V FROM U')).toBe('ok');
  });

  it('RULE-116 a committed transaction is on disk after close and reopen', () => {
    // Arrange
    const file = path.join(tempDir(), DB_FILE_NAME);
    const first = openDatabase(file);
    first.exec('CREATE TABLE U (ID INTEGER PRIMARY KEY, V TEXT)');
    runInTransaction(first, (tx) => {
      execute(tx, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'kept' });
    });
    first.close();
    // Act
    const second = track(openDatabase(file));
    // Assert
    expect(scalar(second, 'SELECT V FROM U')).toBe('kept');
  });

  it('RULE-116 a rolled back transaction leaves nothing on disk after close and reopen', () => {
    // Arrange
    const file = path.join(tempDir(), DB_FILE_NAME);
    const first = openDatabase(file);
    first.exec('CREATE TABLE U (ID INTEGER PRIMARY KEY, V TEXT)');
    expect(() =>
      runInTransaction(first, (tx) => {
        execute(tx, 'INSERT INTO U (ID, V) VALUES (1, @V)', { V: 'lost' });
        throw new Error('fail');
      }),
    ).toThrow('fail');
    first.close();
    // Act
    const second = track(openDatabase(file));
    // Assert
    expect(scalar(second, 'SELECT COUNT(*) FROM U')).toBe(0);
  });
});

// ---------- toStr ----------
describe('RULE-066 toStr (DbAccess.ToStr)', () => {
  it.each([
    ['null', null, ''],
    ['undefined', undefined, ''],
    ['empty string', '', ''],
    ['string', 'abc', 'abc'],
    ['string keeps spaces', ' a b ', ' a b '],
    ['string 3.30 untouched', '3.30', '3.30'],
    ['integer 5', 5, '5'],
    ['integer 0', 0, '0'],
    ['integer -7', -7, '-7'],
    ['bigint 5n', big('5'), '5'],
    ['double 3.5', 3.5, '3.5'],
    ['double -0.25', -0.25, '-0.25'],
  ])('RULE-066 %s gives %j', (_label, input, expected) => {
    expect(toStr(unwrap(input))).toBe(expected);
  });
});

// ---------- toDecimal ----------
describe('RULE-015 toDecimal (DbAccess.ToDecimal)', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty string', ''],
    ['spaces', '  '],
    ['tab and newline', '\t\n'],
  ])('RULE-015 %s gives null', (_label, input) => {
    expect(toDecimal(input)).toBeNull();
  });

  it.each([
    ['3.30', '3.3'], // D2: equals, scale not observable
    ['0', '0'],
    ['-1.5', '-1.5'],
    ['+1.5', '1.5'],
    [' 2.25 ', '2.25'],
    ['\t7\n', '7'],
    ['15', '15'],
    ['1E2', '100'],
    ['1e-2', '0.01'],
    ['1.5E+3', '1500'],
  ])('RULE-015 text %j parses to %s', (input, expected) => {
    expectDec(toDecimal(input), expected);
  });

  it.each([
    ['abc', 'abc'],
    ['1.2.3', '1.2.3'],
    ['--1', '--1'],
    ['1 2', '1 2'],
    ['0x10', '0x10'],
    ['NaN', 'NaN'],
    ['Infinity', 'Infinity'],
    ['-Infinity', '-Infinity'],
  ])('RULE-015 unparseable text %s throws (C# FormatException)', (_label, input) => {
    expect(() => toDecimal(input)).toThrow(Error);
  });

  it.each([
    ['3.3', 3.3, '3.3'],
    ['0.30000000000000004', 0.30000000000000004, '0.3'],
    ['0.1 + 0.2', 0.1 + 0.2, '0.3'],
    ['1234.5', 1234.5, '1234.5'],
    ['100', 100, '100'],
    ['-2.5', -2.5, '-2.5'],
    ['2.5 (legacy REAL)', 2.5, '2.5'],
    ['0', 0, '0'],
    ['7 (legacy INTEGER)', 7, '7'],
  ])('RULE-015 number %s is rounded to 15 significant digits: %s', (_label, input, expected) => {
    expectDec(toDecimal(input), expected);
  });

  it('RULE-015 bigint beyond 2^53 is exact', () => {
    const actual = toDecimal(9007199254740993n);
    expect((actual as Dec).toFixed()).toBe('9007199254740993');
  });

  it('RULE-015 NaN and Infinity numbers throw (Convert.ToDecimal(double) OverflowException)', () => {
    expect(() => toDecimal(NaN)).toThrow();
    expect(() => toDecimal(Infinity)).toThrow();
  });

  it('RULE-015 reading a real SQLite REAL column: 2.5 -> 2.5 and an INTEGER 7 -> 7', () => {
    // Arrange: a column without affinity keeps REAL / INTEGER as written (legacy DB shape)
    const db = memDb();
    db.exec('CREATE TABLE L (V)');
    execute(db, 'INSERT INTO L (V) VALUES (2.5)');
    execute(db, 'INSERT INTO L (V) VALUES (7)');
    execute(db, "INSERT INTO L (V) VALUES ('3.30')");
    execute(db, 'INSERT INTO L (V) VALUES (NULL)');
    // Act
    const rows = query(db, 'SELECT V FROM L ORDER BY rowid');
    const actual = rows.map((r) => toDecimal(r.V));
    // Assert
    expectDec(actual[0] as Dec, '2.5');
    expectDec(actual[1] as Dec, '7');
    expectDec(actual[2] as Dec, '3.3');
    expect(actual[3]).toBeNull();
  });
});

// ---------- toInt ----------
describe('RULE-015 toInt (DbAccess.ToInt, Convert.ToInt32 Invariant)', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('RULE-015 %s gives null', (_label, input) => {
    expect(toInt(input)).toBeNull();
  });

  it.each([
    ['integer 0', 0, 0],
    ['integer 5', 5, 5],
    ['integer -5', -5, -5],
    ['int32 max', 2147483647, 2147483647],
    ['int32 min', -2147483648, -2147483648],
    ['bigint 5n', big('5'), 5],
    ['bigint int32 max', big('2147483647'), 2147483647],
    ['bigint int32 min', big('-2147483648'), -2147483648],
    ['string 5', '5', 5],
    ['string " 7 "', ' 7 ', 7],
    ['string -3', '-3', -3],
    ['string +4', '+4', 4],
    ['string 007', '007', 7],
  ])('RULE-015 %s gives %s', (_label, input, expected) => {
    expect(toInt(unwrap(input))).toBe(expected);
  });

  it.each([
    [2.4, 2],
    [2.5, 2],
    [2.6, 3],
    [3.5, 4],
    [1.5, 2],
    [-2.5, -2],
    [-3.5, -4],
    [-1.5, -2],
    [-2.4, -2],
    [-2.6, -3],
  ])('RULE-015 double %s is rounded half to even: %s', (input, expected) => {
    expect(toInt(input)).toBe(expected);
  });

  it.each([
    ['2147483648', 2147483648],
    ['-2147483649', -2147483649],
    ['bigint 2147483648n', big('2147483648')],
    ['bigint -2147483649n', big('-2147483649')],
    ['bigint 2^63', big('9223372036854775808')],
    ['NaN', NaN],
    ['Infinity', Infinity],
  ])('RULE-015 out of int32 range %s throws (C# OverflowException)', (_label, input) => {
    expect(() => toInt(unwrap(input))).toThrow();
  });

  it.each([
    ['abc', 'abc'],
    ['1.5', '1.5'],
    ['empty', ''],
    ['1 2', '1 2'],
    ['string 2147483648', '2147483648'],
    ['string -2147483649', '-2147483649'],
  ])('RULE-015 unparseable or out of range string %s throws', (_label, input) => {
    expect(() => toInt(input)).toThrow();
  });
});

// ---------- createSetteiStore ----------
describe('RULE-062 createSetteiStore (SELECT / upsert on M_SETTEI)', () => {
  function settei(): { db: Db; store: SetteiStore } {
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI TEXT, BIKO TEXT)');
    return { db, store: createSetteiStore(db) };
  }

  it('RULE-062 get of an absent key gives null', () => {
    expect(settei().store.get('NOPE')).toBeNull();
  });

  it('RULE-062 get of a SQL NULL value gives null', () => {
    // Arrange
    const { db, store } = settei();
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, NULL)', { K: 'K1' });
    // Act / Assert
    expect(store.get('K1')).toBeNull();
  });

  it.each([
    ['text', 'abc'],
    ['empty text (not null)', ''],
    ['text with spaces', ' a b '],
    ['decimal text', '3.30'],
    ['Japanese', '株式会社テスト'],
  ])('RULE-062 get of TEXT %s returns the string unchanged', (_label, value) => {
    const { db, store } = settei();
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V)', { K: 'K1', V: value });
    expect(store.get('K1')).toBe(value);
  });

  it('RULE-062 get uses the exact key (case sensitive, no trim)', () => {
    const { store } = settei();
    store.set('Key', 'v');
    expect(store.get('key')).toBeNull();
    expect(store.get(' Key')).toBeNull();
    expect(store.get('Key')).toBe('v');
  });

  it('RULE-062 get returns the value of its own key only', () => {
    const { store } = settei();
    store.set('A', '1');
    store.set('B', '2');
    expect([store.get('A'), store.get('B')]).toEqual(['1', '2']);
  });

  it('RULE-062 (M2) an INTEGER stored in a column without text affinity is returned as the string "3"', () => {
    // Arrange: legacy-shaped table where the column keeps the stored type
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI, BIKO TEXT)');
    db.exec("INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('GOSA_INJI_KETA', 3)");
    expect(scalar(db, "SELECT typeof(SETTEI_CHI) FROM M_SETTEI WHERE SETTEI_KEY = 'GOSA_INJI_KETA'")).toBe('integer');
    // Act
    const value = createSetteiStore(db).get('GOSA_INJI_KETA');
    // Assert
    expect(value).toBe('3');
  });

  it('RULE-062 (M2) a REAL 2.5 stored in a column without text affinity is returned as the string "2.5"', () => {
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI, BIKO TEXT)');
    db.exec("INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('HANTEI_KIJUN_1', 2.5)");
    expect(scalar(db, "SELECT typeof(SETTEI_CHI) FROM M_SETTEI")).toBe('real');
    expect(createSetteiStore(db).get('HANTEI_KIJUN_1')).toBe('2.5');
  });

  it('RULE-062 (M2) a bigint (safe-integers mode) is returned as the string "3"', () => {
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI, BIKO TEXT)');
    db.exec("INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('K', 3)");
    db.defaultSafeIntegers(true);
    expect(createSetteiStore(db).get('K')).toBe('3');
  });

  it('RULE-062 set inserts a new row', () => {
    // Arrange
    const { db, store } = settei();
    // Act
    store.set('K1', 'v1');
    // Assert
    expect(query(db, 'SELECT SETTEI_KEY, SETTEI_CHI FROM M_SETTEI')).toEqual([{ SETTEI_KEY: 'K1', SETTEI_CHI: 'v1' }]);
  });

  it('RULE-062 a second set of the same key overwrites it and leaves exactly one row', () => {
    // Arrange
    const { db, store } = settei();
    // Act
    store.set('K1', 'one');
    store.set('K1', 'two');
    // Assert
    expect(store.get('K1')).toBe('two');
    expect(scalar(db, 'SELECT COUNT(*) FROM M_SETTEI WHERE SETTEI_KEY = @K', { K: 'K1' })).toBe(1);
  });

  it('RULE-062 the upsert only updates SETTEI_CHI: BIKO of the existing row is kept', () => {
    // Arrange
    const { db, store } = settei();
    store.set('K1', 'one');
    execute(db, 'UPDATE M_SETTEI SET BIKO = @B WHERE SETTEI_KEY = @K', { B: 'memo', K: 'K1' });
    // Act
    store.set('K1', 'two');
    // Assert
    expect(query(db, 'SELECT SETTEI_CHI, BIKO FROM M_SETTEI')).toEqual([{ SETTEI_CHI: 'two', BIKO: 'memo' }]);
  });

  it.each(['', ' x ', "it's", "x'; DROP TABLE M_SETTEI; --", '1.50'])('RULE-062 set then get round-trips %j literally', (value) => {
    const { db, store } = settei();
    store.set('K', value);
    expect(store.get('K')).toBe(value);
    expect(scalar(db, 'SELECT typeof(SETTEI_CHI) FROM M_SETTEI')).toBe('text');
  });

  it('RULE-062 set of different keys keeps separate rows', () => {
    const { db, store } = settei();
    store.set('A', '1');
    store.set('B', '2');
    expect(scalar(db, 'SELECT COUNT(*) FROM M_SETTEI')).toBe(2);
  });
});

// ---------- integration: Settei functions on real SQLite ----------
describe('RULE-062 / RULE-133 Settei functions on real SQLite through createSetteiStore', () => {
  function settei(): { db: Db; store: SetteiStore } {
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI TEXT, BIKO TEXT)');
    return { db, store: createSetteiStore(db) };
  }

  it('RULE-133 getInt reads GOSA_INJI_KETA = "3" from the table', () => {
    const { db, store } = settei();
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V)', { K: 'GOSA_INJI_KETA', V: '3' });
    expect(getInt(store, 'GOSA_INJI_KETA', 0)).toBe(3);
  });

  it('RULE-133 getInt gives the default for an absent key, a NULL value and a non-integer text', () => {
    const { db, store } = settei();
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, NULL)', { K: 'N' });
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V)', { K: 'X', V: 'abc' });
    expect([getInt(store, 'ABSENT', 9), getInt(store, 'N', 9), getInt(store, 'X', 9)]).toEqual([9, 9, 9]);
  });

  it('RULE-133 getInt works on an INTEGER stored without text affinity (M2: returned as "3")', () => {
    const db = memDb();
    db.exec('CREATE TABLE M_SETTEI (SETTEI_KEY TEXT PRIMARY KEY, SETTEI_CHI, BIKO TEXT)');
    db.exec("INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES ('GOSA_INJI_KETA', 3)");
    expect(getInt(createSetteiStore(db), 'GOSA_INJI_KETA', 0)).toBe(3);
  });

  it('RULE-062 getHanteiKijun reads HANTEI_KIJUN_3 = "1.5" and gives 0 for a category without a row', () => {
    const { db, store } = settei();
    execute(db, 'INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V)', { K: 'HANTEI_KIJUN_3', V: '1.5' });
    expectDec(getHanteiKijun(store, 3), '1.5');
    expectDec(getHanteiKijun(store, 1), '0');
  });

  it('RULE-062 setHanteiKijun writes TEXT "1.5" under HANTEI_KIJUN_3 and getHanteiKijun reads it back', () => {
    // Arrange
    const { db, store } = settei();
    // Act
    setHanteiKijun(store, 3, new Dec('1.5'));
    // Assert
    expect(scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = 'HANTEI_KIJUN_3'")).toBe('1.5');
    expect(scalar(db, "SELECT typeof(SETTEI_CHI) FROM M_SETTEI WHERE SETTEI_KEY = 'HANTEI_KIJUN_3'")).toBe('text');
    expectDec(getHanteiKijun(store, 3), '1.5');
  });

  it('RULE-062 setHanteiKijun twice on the same category overwrites and keeps one row', () => {
    const { db, store } = settei();
    setHanteiKijun(store, 2, new Dec('1'));
    setHanteiKijun(store, 2, new Dec('2.25'));
    expectDec(getHanteiKijun(store, 2), '2.25');
    expect(scalar(db, "SELECT COUNT(*) FROM M_SETTEI WHERE SETTEI_KEY = 'HANTEI_KIJUN_2'")).toBe(1);
  });

  it.each(['0', '1.5', '-2.5', '100', '0.0000001'])('RULE-062 round trip of %s through real SQLite', (text) => {
    const { store } = settei();
    setHanteiKijun(store, 4, new Dec(text));
    expect(getHanteiKijun(store, 4).equals(new Dec(text))).toBe(true);
  });

  it('RULE-062 a category outside 1..6 still throws RangeError and writes no row', () => {
    const { db, store } = settei();
    expect(() => setHanteiKijun(store, 7, new Dec('1'))).toThrow(RangeError);
    expect(scalar(db, 'SELECT COUNT(*) FROM M_SETTEI')).toBe(0);
  });
});

// 期待値は .NET の decimal.Parse(s.Trim(), NumberStyles.Number | AllowExponent) の実測
// (analysis/legacy-shukka/equivalence/Framework/legacy/parse.json)。
describe('toDecimal: .NET の NumberStyles.Number | AllowExponent と同じ読み方', () => {
  it.each([
    ['1.', '1'],
    ['.5', '0.5'],
    ['-.5', '-0.5'],
    ['1,5', '15'],
    ['1,000', '1000'],
    ['1,000.5', '1000.5'],
    ['1-', '-1'],
    ['1.5-', '-1.5'],
    ['1.5+', '1.5'],
    ['\u00851', '1'],
    ['1\u0085', '1'],
    ['1e3', '1000'],
    ['1.5E-2', '0.015'],
  ])('%j は %s に読める', (text, expected) => {
    expect(toDecimal(text)?.toString()).toBe(expected);
  });

  it.each(['﻿1', '.', ',1', '1.,5', '1.5.2', 'abc'])('%j は例外', (text) => {
    expect(() => toDecimal(text)).toThrow();
  });
});
