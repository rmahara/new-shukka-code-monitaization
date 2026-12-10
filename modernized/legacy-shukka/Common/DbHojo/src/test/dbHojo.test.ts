// Characterization tests for legacy Common/DbHojo.cs (Count / Exists / ToKensu)
//   RULE-067: a count query that returns no row or NULL counts as 0; a record exists when count > 0.
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run).
//   Count(sql, prms)          : ToKensu(DbAccess.Scalar(sql, prms))
//   Count(cn, tran, sql, prms): ToKensu(DbAccess.Scalar(cn, tran, sql, prms))   (same, inside a transaction)
//   ToKensu(v)                : v == null || v == DBNull.Value -> 0; else Convert.ToInt64(v, Invariant)
//   Exists(...)               : Count(...) > 0
//   Scalar (ExecuteScalar)    : first column of the first row only; null when there is no row.
//
// Deviations (the TS side differs from C# on purpose):
//   D1: ToKensu accepted TEXT through Convert.ToInt64 ("3" -> 3). The port accepts ONLY number, bigint,
//       null and undefined; a string (e.g. SELECT '3') throws TypeError.
//   D2: Convert.ToInt64 rounded REAL half-to-even (2.5 -> 2) and returned the full int64 range. The port has
//       no such conversion: a non-integer number (REAL, e.g. SELECT 2.5) throws TypeError, and a number or
//       bigint beyond Number.MAX_SAFE_INTEGER throws RangeError (precision would be silently lost).
//   D6: one db handle replaces (cn, tran); the transaction version is
//       runInTransaction(db, tx => count(tx, ...)).
//
// NOT pinned: blobs, booleans, SQL error message texts, SELECT 3.0 (indistinguishable from 3 in JS).
import type { Db } from '@domain/Common/DbAccess';
import { execute, openDatabase, runInTransaction } from '@domain/Common/DbAccess';
import { afterEach, describe, expect, it } from 'vitest';
import { count, exists } from '../main/index';

// vitest cannot serialize a bigint inside it.each tables, so tables carry big('123') and the test unwraps it.
type Big = { readonly big: string };
const big = (digits: string): Big => ({ big: digits });
const isBig = (x: unknown): x is Big => typeof x === 'object' && x !== null && 'big' in x;
const unwrap = <T>(x: T | Big): T | bigint => (isBig(x) ? BigInt(x.big) : x);

// ---------- fixtures ----------
const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

function memDb(): Db {
  const db = openDatabase(':memory:');
  openDbs.push(db);
  return db;
}

/** M_BIN with BIN_NO 'A' and 'B' (two rows). */
function dbWithBins(): Db {
  const db = memDb();
  db.exec('CREATE TABLE M_BIN (BIN_NO TEXT, BIN_NAME TEXT)');
  db.exec("INSERT INTO M_BIN VALUES ('A', 'first'), ('B', 'second')");
  return db;
}

function emptyTable(): Db {
  const db = memDb();
  db.exec('CREATE TABLE E (X INTEGER, Y TEXT)');
  return db;
}

// ---------- no row / NULL -> 0 ----------
describe('RULE-067 no row or NULL counts as 0', () => {
  it('RULE-067 count: query returning no row (SELECT 1 WHERE 0) -> 0', () => {
    const db = memDb();
    expect(count(db, 'SELECT 1 WHERE 0')).toBe(0);
  });

  it('RULE-067 count: SELECT of a column from an empty table -> 0', () => {
    const db = emptyTable();
    expect(count(db, 'SELECT X FROM E')).toBe(0);
  });

  it('RULE-067 exists: query returning no row -> false', () => {
    const db = emptyTable();
    expect(exists(db, 'SELECT X FROM E')).toBe(false);
  });

  it('RULE-067 count: NULL in the first column (SELECT NULL) -> 0', () => {
    const db = memDb();
    expect(count(db, 'SELECT NULL')).toBe(0);
  });

  it('RULE-067 count: SELECT MAX(X) FROM empty table (NULL) -> 0', () => {
    const db = emptyTable();
    expect(count(db, 'SELECT MAX(X) FROM E')).toBe(0);
  });

  it('RULE-067 exists: NULL in the first column -> false', () => {
    const db = emptyTable();
    expect(exists(db, 'SELECT MAX(X) FROM E')).toBe(false);
  });
});

// ---------- values and the > 0 threshold ----------
describe('RULE-067 COUNT(*) values and the exists threshold (count > 0)', () => {
  it.each([
    { rows: 0, expectedCount: 0, expectedExists: false },
    { rows: 1, expectedCount: 1, expectedExists: true }, // threshold is > 0, not >= 2
    { rows: 3, expectedCount: 3, expectedExists: true },
  ])(
    'RULE-067 COUNT(*) over $rows row(s) -> count $expectedCount, exists $expectedExists',
    ({ rows, expectedCount, expectedExists }) => {
      const db = emptyTable();
      for (let i = 0; i < rows; i++) {
        execute(db, 'INSERT INTO E (X, Y) VALUES (@X, @Y)', { X: i, Y: `row${i}` });
      }
      expect(count(db, 'SELECT COUNT(*) FROM E')).toBe(expectedCount);
      expect(exists(db, 'SELECT COUNT(*) FROM E')).toBe(expectedExists);
    },
  );

  it('RULE-067 count: literal 0 -> 0 and exists false', () => {
    const db = memDb();
    expect(count(db, 'SELECT 0')).toBe(0);
    expect(exists(db, 'SELECT 0')).toBe(false);
  });

  it('RULE-067 count: literal 1 -> 1 and exists true (boundary of > 0)', () => {
    const db = memDb();
    expect(count(db, 'SELECT 1')).toBe(1);
    expect(exists(db, 'SELECT 1')).toBe(true);
  });

  it('RULE-067 count: value above int32 (2^31 + 5) is returned as a long, not truncated', () => {
    const db = memDb();
    expect(count(db, 'SELECT 2147483653')).toBe(2147483653);
    expect(exists(db, 'SELECT 2147483653')).toBe(true);
  });

  it('RULE-067 count: negative value is returned as is (-4) and exists is false', () => {
    // Convert.ToInt64(-4) = -4; Exists is -4 > 0 = false.
    const db = memDb();
    expect(count(db, 'SELECT -4')).toBe(-4);
    expect(exists(db, 'SELECT -4')).toBe(false);
  });

  it('RULE-067 count: Number.MAX_SAFE_INTEGER (9007199254740991) is still accepted', () => {
    const db = memDb();
    expect(count(db, 'SELECT 9007199254740991')).toBe(9007199254740991);
  });
});

// ---------- first row / first column only ----------
describe('RULE-067 only the first row and first column are used', () => {
  it('RULE-067 count: multi-column result uses the first column', () => {
    const db = memDb();
    expect(count(db, 'SELECT 7, 99, 100')).toBe(7);
  });

  it('RULE-067 count: multi-row result uses the first row', () => {
    const db = memDb();
    expect(count(db, 'SELECT 4 UNION ALL SELECT 8 UNION ALL SELECT 9')).toBe(4);
  });

  it('RULE-067 count: first row, first column of a multi-row multi-column result (NULL first -> 0)', () => {
    const db = memDb();
    // First row is (NULL, 5); the later rows are ignored.
    expect(count(db, 'SELECT NULL, 5 UNION ALL SELECT 6, 7')).toBe(0);
  });

  it('RULE-067 exists: first row decides even when later rows are positive', () => {
    const db = memDb();
    expect(exists(db, 'SELECT 0 UNION ALL SELECT 5')).toBe(false);
  });

  it('RULE-067 count: table rows, first row in rowid order is used', () => {
    const db = dbWithBins();
    // Rows are inserted ('A','first'), ('B','second'); no ORDER BY, rowid order.
    expect(count(db, 'SELECT LENGTH(BIN_NAME) FROM M_BIN')).toBe(5);
  });
});

// ---------- parameters ----------
describe('RULE-067 parameters are bound by name from a plain object', () => {
  it('RULE-067 count: @BIN_NO bound from { BIN_NO: "A" } -> 1', () => {
    const db = dbWithBins();
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO', { BIN_NO: 'A' })).toBe(1);
  });

  it('RULE-067 exists: parameter that matches no row -> false', () => {
    const db = dbWithBins();
    expect(exists(db, 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO', { BIN_NO: 'Z' })).toBe(false);
  });

  it('RULE-067 exists: parameter that matches a row -> true', () => {
    const db = dbWithBins();
    expect(exists(db, 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO', { BIN_NO: 'B' })).toBe(true);
  });

  it('RULE-067 count: two parameters in one statement', () => {
    const db = dbWithBins();
    const sql = 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO OR BIN_NAME = @BIN_NAME';
    expect(count(db, sql, { BIN_NO: 'A', BIN_NAME: 'second' })).toBe(2);
  });

  it('RULE-067 count: a value containing a quote does not break or inject into the SQL', () => {
    const db = dbWithBins();
    const sql = 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO';
    expect(count(db, sql, { BIN_NO: "A' OR '1'='1" })).toBe(0);
    expect(count(db, sql, { BIN_NO: "'; DROP TABLE M_BIN; --" })).toBe(0);
    // the table is intact
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(2);
  });

  it('RULE-067 count: a stored value containing a quote is found by the same value as a parameter', () => {
    const db = dbWithBins();
    execute(db, 'INSERT INTO M_BIN (BIN_NO, BIN_NAME) VALUES (@BIN_NO, @BIN_NAME)', {
      BIN_NO: "O'B",
      BIN_NAME: 'quoted',
    });
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO', { BIN_NO: "O'B" })).toBe(1);
  });

  it('RULE-067 count: params omitted for a parameterless SQL works', () => {
    const db = dbWithBins();
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(2);
  });
});

// ---------- transaction version ----------
describe('RULE-067 transaction version sees uncommitted rows on the same handle (D6)', () => {
  it('RULE-067 exists: inside runInTransaction an inserted row is visible before commit', () => {
    const db = dbWithBins();
    const sql = 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO';

    const result = runInTransaction(db, (tx) => {
      const before = exists(tx, sql, { BIN_NO: 'N' });
      execute(tx, 'INSERT INTO M_BIN (BIN_NO, BIN_NAME) VALUES (@BIN_NO, @BIN_NAME)', {
        BIN_NO: 'N',
        BIN_NAME: 'new',
      });
      const after = exists(tx, sql, { BIN_NO: 'N' });
      return { before, after, counted: count(tx, 'SELECT COUNT(*) FROM M_BIN') };
    });

    expect(result).toEqual({ before: false, after: true, counted: 3 });
  });

  it('RULE-067 count: after commit the inserted row is visible outside the transaction too', () => {
    const db = dbWithBins();
    runInTransaction(db, (tx) => {
      execute(tx, 'INSERT INTO M_BIN (BIN_NO, BIN_NAME) VALUES (@BIN_NO, @BIN_NAME)', {
        BIN_NO: 'N',
        BIN_NAME: 'new',
      });
    });
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(3);
  });

  it('RULE-067 exists/count: after a throw and rollback the row is gone again (false / 0)', () => {
    const db = dbWithBins();
    const sql = 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO';
    let seenInside = false;

    expect(() =>
      runInTransaction(db, (tx) => {
        execute(tx, 'INSERT INTO M_BIN (BIN_NO, BIN_NAME) VALUES (@BIN_NO, @BIN_NAME)', {
          BIN_NO: 'N',
          BIN_NAME: 'new',
        });
        seenInside = exists(tx, sql, { BIN_NO: 'N' });
        throw new Error('boom');
      }),
    ).toThrow('boom');

    expect(seenInside).toBe(true);
    expect(exists(db, sql, { BIN_NO: 'N' })).toBe(false);
    expect(count(db, sql, { BIN_NO: 'N' })).toBe(0);
    expect(count(db, 'SELECT COUNT(*) FROM M_BIN')).toBe(2);
  });

  it('RULE-067 count: no-row and NULL are 0 inside a transaction as well', () => {
    const db = emptyTable();
    const result = runInTransaction(db, (tx) => ({
      noRow: count(tx, 'SELECT X FROM E'),
      nul: count(tx, 'SELECT MAX(X) FROM E'),
    }));
    expect(result).toEqual({ noRow: 0, nul: 0 });
  });
});

// ---------- return types ----------
describe('RULE-067 return types', () => {
  it('RULE-067 count returns a JS number', () => {
    const db = dbWithBins();
    const n = count(db, 'SELECT COUNT(*) FROM M_BIN');
    expect(typeof n).toBe('number');
    expect(n).toBe(2);
  });

  it('RULE-067 count returns a JS number (typeof number) for the 0 cases too', () => {
    const db = memDb();
    expect(typeof count(db, 'SELECT NULL')).toBe('number');
    expect(typeof count(db, 'SELECT 1 WHERE 0')).toBe('number');
  });

  it('RULE-067 exists returns a boolean (true and false)', () => {
    const db = dbWithBins();
    const yes = exists(db, 'SELECT COUNT(*) FROM M_BIN');
    const no = exists(db, 'SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO', { BIN_NO: 'Z' });
    expect(typeof yes).toBe('boolean');
    expect(typeof no).toBe('boolean');
    expect(yes).toBe(true);
    expect(no).toBe(false);
  });
});

// ---------- bigint handles (safeIntegers) ----------
describe('RULE-067 bigint values from a handle in safe-integer mode', () => {
  it.each([
    { digits: big('0'), expected: 0 },
    { digits: big('3'), expected: 3 },
    { digits: big('2147483653'), expected: 2147483653 },
    { digits: big('9007199254740991'), expected: 9007199254740991 },
  ])('RULE-067 bigint $digits.big from the DB -> number $expected', ({ digits, expected }) => {
    const db = memDb();
    db.defaultSafeIntegers(true);
    expect(typeof unwrap(digits)).toBe('bigint');
    expect(count(db, `SELECT ${digits.big}`)).toBe(expected);
  });
});

// ---------- documented deviations ----------
// Legacy ToKensu = Convert.ToInt64(value, Invariant): TEXT "3" -> 3, REAL rounded half-to-even (2.5 -> 2,
// 3.5 -> 4), full int64 range. The port deliberately does not convert: it accepts only number, bigint, null
// and undefined, and refuses everything that would need guessing or lose precision.
describe('RULE-067 D1 text from the query is refused (legacy Convert.ToInt64 parsed it)', () => {
  it.each([
    { sql: "SELECT '3'", legacy: 3 },
    { sql: "SELECT '0'", legacy: 0 },
    { sql: "SELECT 'abc'", legacy: 'FormatException' },
    { sql: "SELECT ''", legacy: 'FormatException' },
  ])('RULE-067 D1 count: $sql throws TypeError (legacy gave $legacy)', ({ sql }) => {
    const db = memDb();
    expect(() => count(db, sql)).toThrow(TypeError);
  });

  it('RULE-067 D1 exists: SELECT \'3\' throws TypeError (legacy: true)', () => {
    const db = memDb();
    expect(() => exists(db, "SELECT '3'")).toThrow(TypeError);
  });

  it('RULE-067 D1 count: a TEXT column holding "3" throws TypeError', () => {
    const db = memDb();
    db.exec("CREATE TABLE T (V TEXT); INSERT INTO T VALUES ('3')");
    expect(() => count(db, 'SELECT V FROM T')).toThrow(TypeError);
  });
});

describe('RULE-067 D2 non-integer REAL is refused (legacy rounded half-to-even)', () => {
  it.each([
    { sql: 'SELECT 2.5', legacy: 2 },
    { sql: 'SELECT 3.5', legacy: 4 },
    { sql: 'SELECT 0.4', legacy: 0 },
    { sql: 'SELECT -1.5', legacy: -2 },
  ])('RULE-067 D2 count: $sql throws TypeError (legacy gave $legacy)', ({ sql }) => {
    const db = memDb();
    expect(() => count(db, sql)).toThrow(TypeError);
  });

  it('RULE-067 D2 exists: SELECT 0.4 throws TypeError (legacy: 0 -> false)', () => {
    const db = memDb();
    expect(() => exists(db, 'SELECT 0.4')).toThrow(TypeError);
  });
});

describe('RULE-067 D2 values beyond Number.MAX_SAFE_INTEGER are refused (legacy returned full int64)', () => {
  it.each([
    { sql: 'SELECT 9223372036854775807', legacy: '9223372036854775807' }, // int64 max, read as an imprecise number
    { sql: 'SELECT 9007199254740992', legacy: '9007199254740992' }, // 2^53 = MAX_SAFE_INTEGER + 1
    { sql: 'SELECT -9007199254740992', legacy: '-9007199254740992' },
    { sql: 'SELECT -9223372036854775808', legacy: '-9223372036854775808' },
  ])('RULE-067 D2 count: number from $sql throws RangeError (legacy gave $legacy)', ({ sql }) => {
    const db = memDb();
    expect(() => count(db, sql)).toThrow(RangeError);
  });

  it('RULE-067 D2 exists: int64 max read as a number throws RangeError (legacy: true)', () => {
    const db = memDb();
    expect(() => exists(db, 'SELECT 9223372036854775807')).toThrow(RangeError);
  });

  it.each([
    { digits: big('9007199254740992') },
    { digits: big('9223372036854775807') },
    { digits: big('-9223372036854775808') },
  ])('RULE-067 D2 count: bigint $digits.big beyond the safe range throws RangeError', ({ digits }) => {
    const db = memDb();
    db.defaultSafeIntegers(true);
    expect(() => count(db, `SELECT ${digits.big}`)).toThrow(RangeError);
  });
});

// ---------- review follow-ups (architecture-critic M1, M3, L2) ----------
describe('RULE-067 errors are never swallowed into 0 (delete guards depend on it)', () => {
  it('RULE-067 M3 a missing table throws instead of counting 0', () => {
    expect(() => count(memDb(), 'SELECT COUNT(*) FROM NOPE')).toThrow();
    expect(() => exists(memDb(), 'SELECT COUNT(*) FROM NOPE')).toThrow();
  });

  it('RULE-067 M3 COUNT(DISTINCT col) (the real FrmJisseki shape) counts distinct values', () => {
    const db = memDb();
    db.exec('CREATE TABLE T_JISSEKI (BATCH_NO TEXT)');
    db.exec("INSERT INTO T_JISSEKI VALUES ('1'), ('1'), ('2'), (NULL)");
    expect(count(db, 'SELECT COUNT(DISTINCT BATCH_NO) FROM T_JISSEKI')).toBe(2);
  });

  it('RULE-067 M1 a type error names the SQL that produced it', () => {
    expect(() => count(memDb(), "SELECT '3' AS V_TEXT")).toThrow(/V_TEXT/);
  });

  it('RULE-067 M1 a range error names the SQL that produced it', () => {
    expect(() => count(memDb(), 'SELECT 9007199254740992 AS V_BIG')).toThrow(/V_BIG/);
  });

  it('RULE-067 M1 the original error is kept as the cause', () => {
    try {
      count(memDb(), "SELECT 'x'");
      expect.unreachable();
    } catch (error) {
      expect((error as Error).cause).toBeInstanceOf(Error);
    }
  });

  it('RULE-067 L2 a REAL negative zero counts as 0, not -0', () => {
    expect(count(memDb(), 'SELECT -0.0')).toBe(0);
  });
});
