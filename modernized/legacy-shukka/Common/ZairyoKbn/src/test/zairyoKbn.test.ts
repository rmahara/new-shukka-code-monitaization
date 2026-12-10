// Characterization tests for legacy Common/ZairyoKbn.cs
//   RULE-136: material category codes 1-6, names (GetMei) and bin symbols (GetKigo)
//   RULE-064: surface water rate only for aggregates 4 and 5 (IsKotsuzai)
//
// Oracle: the C# source read line by line (the .NET SDK was NOT run). Expected values derived by hand:
//   KBN_MEI  = { "", "セメント", "混和材", "水", "細骨材", "粗骨材", "混和剤" }
//   KBN_KIGO = { "", "C", "F", "W", "S", "G", "AE" }
//   Max = KBN_MEI.Length - 1 = 6
//   GetMei / GetKigo: kbn >= 1 && kbn <= Max ? table[kbn] : ""
//   IsKotsuzai: kbn == 4 || kbn == 5
// Note: code 2 is '混和材' (solid admixture) and code 6 is '混和剤' (liquid admixture); the names
// differ by one character and must stay distinct.
//
// Deviation D1: C# takes an int, so non-integer inputs (1.5, NaN, Infinity) cannot occur there.
// The TS side must treat them as out of range: '' / false, never throw, never truncate (4.5 is not 4).
// Tests carrying "D1" pin that guard.
//
// NOT ported in this module (so NOT tested): SQL or any other callers of these helpers.
import { describe, expect, it } from 'vitest';
import { ZAIRYO_KBN, ZAIRYO_KBN_MIN, ZAIRYO_KBN_MAX, getKigo, getMei, isKotsuzai, isZairyoKbn } from '../main/index';

const INT_MIN = -2147483648;
const INT_MAX = 2147483647;
const ALL_CODES = [1, 2, 3, 4, 5, 6] as const;

describe('RULE-136 constants', () => {
  it.each([
    ['CEMENT', 1],
    ['KONWAZAI', 2],
    ['MIZU', 3],
    ['SAIKOTSUZAI', 4],
    ['SOKOTSUZAI', 5],
    ['KONWAZAI_EKI', 6],
  ] as const)('RULE-136 ZAIRYO_KBN.%s is %i', (name, expected) => {
    // Arrange / Act
    const actual = ZAIRYO_KBN[name];
    // Assert
    expect(actual).toBe(expected);
  });

  it('RULE-136 ZAIRYO_KBN_MAX is 6 and ZAIRYO_KBN_MIN is 1 (Settei.ZAIRYO_KBN_MIN/MAX in the legacy)', () => {
    expect(ZAIRYO_KBN_MAX).toBe(6);
    expect(ZAIRYO_KBN_MIN).toBe(1);
  });
});

describe('RULE-136 getMei (ZairyoKbn.GetMei)', () => {
  it.each([
    [1, 'セメント'],
    [2, '混和材'],
    [3, '水'],
    [4, '細骨材'],
    [5, '粗骨材'],
    [6, '混和剤'],
  ])('RULE-136 getMei(%i) is %s', (kbn, expected) => {
    expect(getMei(kbn)).toBe(expected);
  });

  it('RULE-136 code 2 (混和材) and code 6 (混和剤) have different names', () => {
    // Arrange / Act
    const konwazai = getMei(2);
    const konwazaiEki = getMei(6);
    // Assert
    expect(konwazai).toBe('混和材');
    expect(konwazaiEki).toBe('混和剤');
    expect(konwazai).not.toBe(konwazaiEki);
  });

  it.each([0, -1, 7, 100, INT_MIN, INT_MAX])('RULE-136 getMei(%i) out of range is empty string', (kbn) => {
    expect(getMei(kbn)).toBe('');
  });
});

describe('RULE-136 getKigo (ZairyoKbn.GetKigo)', () => {
  it.each([
    [1, 'C'],
    [2, 'F'],
    [3, 'W'],
    [4, 'S'],
    [5, 'G'],
    [6, 'AE'],
  ])('RULE-136 getKigo(%i) is %s', (kbn, expected) => {
    expect(getKigo(kbn)).toBe(expected);
  });

  it.each([0, -1, 7, 100, INT_MIN, INT_MAX])('RULE-136 getKigo(%i) out of range is empty string', (kbn) => {
    expect(getKigo(kbn)).toBe('');
  });
});

describe('RULE-136 table integrity', () => {
  it.each(ALL_CODES)('RULE-136 code %i has a non-empty name and symbol', (kbn) => {
    expect(getMei(kbn)).not.toBe('');
    expect(getKigo(kbn)).not.toBe('');
  });

  it('RULE-136 all six names are distinct', () => {
    const names = ALL_CODES.map((k) => getMei(k));
    expect(new Set(names).size).toBe(6);
  });

  it('RULE-136 all six symbols are distinct', () => {
    const symbols = ALL_CODES.map((k) => getKigo(k));
    expect(new Set(symbols).size).toBe(6);
  });

  it('RULE-136 the constants cover exactly codes 1..ZAIRYO_KBN_MAX', () => {
    const values = Object.values(ZAIRYO_KBN).sort((a, b) => a - b);
    expect(values).toEqual([1, 2, 3, 4, 5, 6]);
    expect(values[values.length - 1]).toBe(ZAIRYO_KBN_MAX);
  });
});

describe('RULE-064 isKotsuzai (ZairyoKbn.IsKotsuzai: surface water rate only for aggregates 4, 5)', () => {
  it.each([
    [1, false],
    [2, false],
    [3, false],
    [4, true],
    [5, true],
    [6, false],
    [0, false],
    [7, false],
    [-1, false],
    [100, false],
    [INT_MIN, false],
    [INT_MAX, false],
  ])('RULE-064 isKotsuzai(%i) is %s', (kbn, expected) => {
    expect(isKotsuzai(kbn)).toBe(expected);
  });

  it('RULE-064 only SAIKOTSUZAI and SOKOTSUZAI are aggregates', () => {
    const aggregates = ALL_CODES.filter((k) => isKotsuzai(k));
    expect(aggregates).toEqual([ZAIRYO_KBN.SAIKOTSUZAI, ZAIRYO_KBN.SOKOTSUZAI]);
  });
});

describe('RULE-136 / RULE-064 D1 non-integer inputs (TS-only guard, C# int cannot receive these)', () => {
  const NON_INTEGERS = [1.5, 0.5, 5.9, 4.5, NaN, Infinity, -Infinity];

  it.each(NON_INTEGERS)('RULE-136 D1 getMei(%s) is empty string and does not throw', (kbn) => {
    expect(() => getMei(kbn)).not.toThrow();
    expect(getMei(kbn)).toBe('');
  });

  it.each(NON_INTEGERS)('RULE-136 D1 getKigo(%s) is empty string and does not throw', (kbn) => {
    expect(() => getKigo(kbn)).not.toThrow();
    expect(getKigo(kbn)).toBe('');
  });

  it.each(NON_INTEGERS)('RULE-064 D1 isKotsuzai(%s) is false and does not throw', (kbn) => {
    expect(() => isKotsuzai(kbn)).not.toThrow();
    expect(isKotsuzai(kbn)).toBe(false);
  });

  it('RULE-064 D1 isKotsuzai(4.5) does not truncate to 4', () => {
    expect(isKotsuzai(4.5)).toBe(false);
    expect(isKotsuzai(4)).toBe(true);
  });
});

// Added after the architecture review (M2/M3): runtime validation entry point and non-number inputs.
// These values cannot occur in C# (int); they are what DB / API boundaries in the TS port may deliver.
describe('RULE-136 D1 isZairyoKbn and non-number inputs', () => {
  it.each([1, 2, 3, 4, 5, 6])('RULE-136 isZairyoKbn(%i) is true', (kbn) => {
    expect(isZairyoKbn(kbn)).toBe(true);
  });

  it.each([0, 7, -1, 1.5, 6.000001, 0.999999, NaN, Infinity, -0, '2', null, undefined, 4n, true, {}, [2]])(
    'RULE-136 D1 isZairyoKbn(%s) is false',
    (value) => {
      expect(isZairyoKbn(value)).toBe(false);
    },
  );

  it.each(['2', null, undefined, 4n, true, [2]] as unknown as number[])(
    'RULE-136 D1 getMei / getKigo / isKotsuzai(%s) give empty string / false, never coerce',
    (value) => {
      expect(getMei(value)).toBe('');
      expect(getKigo(value)).toBe('');
      expect(isKotsuzai(value)).toBe(false);
    },
  );
});
