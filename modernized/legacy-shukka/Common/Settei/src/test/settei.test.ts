// Characterization tests for legacy Common/Settei.cs (M_SETTEI read/write helpers)
//   RULE-062: per-category pass/fail tolerance HANTEI_KIJUN_n (decimal, default 0, categories 1-6 only).
//             Generic string/store behavior (GetString, SetValue, KaishaMei, KojoMei) is also filed under RULE-062.
//   RULE-133: GOSA_INJI_KETA (percent-difference decimals) via GetInt, default 0.
//
// Oracle: the C# source read by hand (the .NET SDK was NOT run). Expected values derived by hand:
//   GetString(key, def = "")   : value == null (absent key or DB NULL) ? def : value.   Empty string is returned as is.
//   GetDecimal(key, def)       : decimal.TryParse(GetString(key), NumberStyles.Number, Invariant) ? d : def
//   GetInt(key, def)           : int.TryParse(GetString(key), NumberStyles.Integer, Invariant) ? i : def
//       NumberStyles.Integer = leading/trailing white + leading sign only; white = U+0009..U+000D and U+0020.
//       NumberStyles.Number  = Integer + decimal point + thousands separator (see "not pinned").
//   SetValue(key, value)       : upsert of the text as is
//   GetHanteiKijun(kbn)        : CheckZairyoKbn(kbn) first (1..6), then GetDecimal("HANTEI_KIJUN_" + kbn, 0m)
//   SetHanteiKijun(kbn, kijun) : CheckZairyoKbn, then SetValue(key, kijun.ToString(Invariant))
//   GetHanteiKijunAll()        : keys 1..6 ascending, each GetHanteiKijun(kbn)
//   GosaInjiKeta               : GetInt("GOSA_INJI_KETA", 0) with no range check
//
// The DB is not touched here: the TS port reads/writes through an injected SetteiStore
//   { get(key): string | null; set(key, value): void }   (get returns null when key absent or DB value NULL).
//
// Deviations (the TS side differs from C# on purpose):
//   D1: C# takes an int and throws ArgumentOutOfRangeException("材料区分は 1〜6 です。"). TS takes a number and
//       throws RangeError with the same message; non-integers (1.5, NaN, Infinity) cannot occur in C# and are
//       rejected with RangeError too. The range check happens before any store access.
//   D2: C# decimal.ToString keeps trailing zeros (1.50m -> "1.50"); Dec does not, so Dec('1.50') -> '1.5'.
//   D3: C# decimal is limited to +-79228162514264337593543950335; the TS port must give the default for values
//       beyond that (Dec alone would accept them).
//
// NOT pinned (unconfirmed .NET leniency of NumberStyles.Number; user decision: only certain behavior is fixed):
//   getDecimal: '1.5-' (trailing sign), '1,2,3' and '1,000' (thousands separators), '.5', '5.', '1.', '(1)'.
//   These may be accepted or rejected by the port; no test depends on it.
//
// NOT tested here: SQLite / SQL text (separate module), DbAccess.Scalar / ToStr conversions.
import { describe, expect, it } from 'vitest';
import { Dec } from '@domain/Common/Marume';
import {
  KEY_GOSA_INJI_KETA,
  KEY_HANTEI_KIJUN,
  KEY_KAISHA_MEI,
  KEY_KOJO_MEI,
  getGosaInjiKeta,
  getHanteiKijun,
  getHanteiKijunAll,
  getInt,
  getKaishaMei,
  getKojoMei,
  getString,
  getDecimal,
  setHanteiKijun,
  setValue,
  type SetteiStore,
} from '../main/index';

// ---------- in-test fakes ----------
function fakeStore(initial: Record<string, string | null> = {}): SetteiStore & { data: Map<string, string | null> } {
  const data = new Map<string, string | null>(Object.entries(initial));
  return {
    data,
    get: (key) => (data.has(key) ? (data.get(key) as string | null) : null),
    set: (key, value) => {
      data.set(key, value);
    },
  };
}

function spyStore(initial: Record<string, string | null> = {}) {
  const inner = fakeStore(initial);
  const gets: string[] = [];
  const sets: Array<[string, string]> = [];
  const store: SetteiStore = {
    get: (key) => {
      gets.push(key);
      return inner.get(key);
    },
    set: (key, value) => {
      sets.push([key, value]);
      inner.set(key, value);
    },
  };
  return { store, gets, sets, data: inner.data };
}

const DEC_MAX = '79228162514264337593543950335';
const DEC_OVER = '79228162514264337593543950336';
const ALL_KBN = [1, 2, 3, 4, 5, 6] as const;

function expectDec(actual: Dec, expected: string): void {
  expect(actual.toFixed()).toBe(new Dec(expected).toFixed());
  expect(actual.equals(new Dec(expected))).toBe(true);
}

// ---------- constants ----------
describe('RULE-062 / RULE-133 key constants', () => {
  it.each([
    ['KEY_KAISHA_MEI', KEY_KAISHA_MEI, 'KAISHA_MEI'],
    ['KEY_KOJO_MEI', KEY_KOJO_MEI, 'KOJO_MEI'],
    ['KEY_HANTEI_KIJUN', KEY_HANTEI_KIJUN, 'HANTEI_KIJUN_'],
    ['KEY_GOSA_INJI_KETA', KEY_GOSA_INJI_KETA, 'GOSA_INJI_KETA'],
  ])('RULE-062 %s is %s', (_name, actual, expected) => {
    expect(actual).toBe(expected);
  });
});

// ---------- getString ----------
describe('RULE-062 getString (Settei.GetString)', () => {
  it('RULE-062 absent key gives empty string by default', () => {
    // Arrange
    const store = fakeStore();
    // Act / Assert
    expect(getString(store, 'X')).toBe('');
  });

  it('RULE-062 absent key gives the supplied default', () => {
    expect(getString(fakeStore(), 'X', 'fallback')).toBe('fallback');
  });

  it('RULE-062 DB NULL value gives the supplied default', () => {
    expect(getString(fakeStore({ X: null }), 'X', 'fallback')).toBe('fallback');
  });

  it('RULE-062 stored value is returned', () => {
    expect(getString(fakeStore({ X: 'abc' }), 'X')).toBe('abc');
  });

  it('RULE-062 stored empty string is returned, not replaced by a non-empty default (only null means default)', () => {
    expect(getString(fakeStore({ X: '' }), 'X', 'fallback')).toBe('');
  });

  it('RULE-062 stored whitespace is returned untouched', () => {
    expect(getString(fakeStore({ X: ' a b ' }), 'X', 'fallback')).toBe(' a b ');
  });

  it('RULE-062 key is passed to store.get unchanged (no trim, no case change)', () => {
    // Arrange
    const spy = spyStore();
    // Act
    getString(spy.store, ' Mixed_Case ');
    // Assert
    expect(spy.gets).toEqual([' Mixed_Case ']);
  });
});

// ---------- getInt ----------
describe('RULE-133 getInt (Settei.GetInt, int.TryParse NumberStyles.Integer, Invariant)', () => {
  it.each([
    ['0', 0],
    ['1', 1],
    ['-1', -1],
    ['+1', 1],
    [' 2 ', 2],
    ['\t3\n', 3],
    ['\v4\f', 4],
    ['\r5\r', 5],
    ['007', 7],
    ['2147483647', 2147483647],
    ['-2147483648', -2147483648],
  ])('RULE-133 stored %j parses to %i', (stored, expected) => {
    // Arrange
    const store = fakeStore({ K: stored });
    // Act
    const actual = getInt(store, 'K', 99);
    // Assert
    expect(actual).toBe(expected);
  });

  it.each([
    [''],
    [' '],
    ['abc'],
    ['1.5'],
    ['1.0'],
    ['1e1'],
    ['1,000'],
    ['--1'],
    ['1-'],
    ['1 2'],
    ['２'], // full-width digit 2
    ['2147483648'],
    ['-2147483649'],
  ])('RULE-133 stored %j is not an integer, gives the default 99', (stored) => {
    expect(getInt(fakeStore({ K: stored }), 'K', 99)).toBe(99);
  });

  it('RULE-133 absent key gives the default', () => {
    expect(getInt(fakeStore(), 'K', 99)).toBe(99);
  });

  it('RULE-133 DB NULL value gives the default', () => {
    expect(getInt(fakeStore({ K: null }), 'K', 99)).toBe(99);
  });

  it('RULE-133 reads the given key', () => {
    const spy = spyStore({ K: '5' });
    getInt(spy.store, 'K', 0);
    expect(spy.gets).toEqual(['K']);
  });
});

// ---------- getDecimal ----------
describe('RULE-062 getDecimal (Settei.GetDecimal, decimal.TryParse NumberStyles.Number, Invariant)', () => {
  it.each([
    ['0', '0'],
    ['1.5', '1.5'],
    ['-1.5', '-1.5'],
    ['+1.5', '1.5'],
    [' 1.5 ', '1.5'],
    ['\t2.25\n', '2.25'],
    ['15', '15'],
    ['1.50', '1.5'],
    ['100', '100'],
    ['0.0000001', '0.0000001'],
    [DEC_MAX, DEC_MAX],
  ])('RULE-062 stored %j parses to %s', (stored, expected) => {
    // Arrange
    const store = fakeStore({ K: stored });
    // Act
    const actual = getDecimal(store, 'K', new Dec(99));
    // Assert
    expectDec(actual, expected);
  });

  it.each([
    [''],
    [' '],
    ['abc'],
    ['1e2'],
    ['1.2.3'],
    ['--1'],
    ['1 2'],
    ['１.５'], // full-width 1.5
    ['NaN'],
    ['Infinity'],
    ['0x10'],
    [DEC_OVER], // D3
    ['-' + DEC_OVER], // D3
  ])('RULE-062 stored %j is not a decimal, gives the default 99', (stored) => {
    expectDec(getDecimal(fakeStore({ K: stored }), 'K', new Dec(99)), '99');
  });

  it('RULE-062 D3 decimal max is accepted but one above it falls back', () => {
    const accepted = getDecimal(fakeStore({ K: DEC_MAX }), 'K', new Dec(99));
    const rejected = getDecimal(fakeStore({ K: DEC_OVER }), 'K', new Dec(99));
    expectDec(accepted, DEC_MAX);
    expectDec(rejected, '99');
  });

  it('RULE-062 absent key gives the default', () => {
    expectDec(getDecimal(fakeStore(), 'K', new Dec('2.5')), '2.5');
  });

  it('RULE-062 DB NULL value gives the default', () => {
    expectDec(getDecimal(fakeStore({ K: null }), 'K', new Dec('2.5')), '2.5');
  });

  it('RULE-062 reads the given key', () => {
    const spy = spyStore({ K: '1' });
    getDecimal(spy.store, 'K', new Dec(0));
    expect(spy.gets).toEqual(['K']);
  });
});

// ---------- setValue ----------
describe('RULE-062 setValue (Settei.SetValue)', () => {
  it('RULE-062 calls store.set once with the same key and value', () => {
    // Arrange
    const spy = spyStore();
    // Act
    setValue(spy.store, 'K', ' v ');
    // Assert
    expect(spy.sets).toEqual([['K', ' v ']]);
  });

  it('RULE-062 second call overwrites the first', () => {
    // Arrange
    const store = fakeStore();
    // Act
    setValue(store, 'K', 'one');
    setValue(store, 'K', 'two');
    // Assert
    expect(getString(store, 'K')).toBe('two');
  });

  it.each(['abc', '', '日本語', '1.50'])('RULE-062 round trip through getString keeps %j', (value) => {
    const store = fakeStore();
    setValue(store, 'K', value);
    expect(getString(store, 'K', 'fallback')).toBe(value);
  });
});

// ---------- kaisha / kojo ----------
describe('RULE-062 getKaishaMei / getKojoMei', () => {
  it('RULE-062 getKaishaMei reads the key KAISHA_MEI', () => {
    const spy = spyStore({ KAISHA_MEI: '株式会社テスト' });
    expect(getKaishaMei(spy.store)).toBe('株式会社テスト');
    expect(spy.gets).toEqual(['KAISHA_MEI']);
  });

  it('RULE-062 getKojoMei reads the key KOJO_MEI', () => {
    const spy = spyStore({ KOJO_MEI: 'テスト工場' });
    expect(getKojoMei(spy.store)).toBe('テスト工場');
    expect(spy.gets).toEqual(['KOJO_MEI']);
  });

  it('RULE-062 both default to empty string when absent', () => {
    const store = fakeStore();
    expect(getKaishaMei(store)).toBe('');
    expect(getKojoMei(store)).toBe('');
  });

  it('RULE-062 both default to empty string when DB NULL', () => {
    const store = fakeStore({ KAISHA_MEI: null, KOJO_MEI: null });
    expect(getKaishaMei(store)).toBe('');
    expect(getKojoMei(store)).toBe('');
  });

  it('RULE-062 the two names do not read each other', () => {
    const store = fakeStore({ KAISHA_MEI: 'A', KOJO_MEI: 'B' });
    expect(getKaishaMei(store)).toBe('A');
    expect(getKojoMei(store)).toBe('B');
  });
});

// ---------- gosaInjiKeta ----------
describe('RULE-133 getGosaInjiKeta (Settei.GosaInjiKeta => GetInt("GOSA_INJI_KETA", 0))', () => {
  it.each([
    [undefined, 0],
    [null, 0],
    ['0', 0],
    ['1', 1],
    ['3', 3],
    ['-1', -1], // no range check
    ['1.5', 0],
    ['abc', 0],
    ['', 0],
  ] as const)('RULE-133 stored %j gives %i', (stored, expected) => {
    // Arrange
    const store = fakeStore(stored === undefined ? {} : { GOSA_INJI_KETA: stored });
    // Act
    const actual = getGosaInjiKeta(store);
    // Assert
    expect(actual).toBe(expected);
  });

  it('RULE-133 reads the key GOSA_INJI_KETA', () => {
    const spy = spyStore({ GOSA_INJI_KETA: '2' });
    expect(getGosaInjiKeta(spy.store)).toBe(2);
    expect(spy.gets).toEqual(['GOSA_INJI_KETA']);
  });
});

// ---------- getHanteiKijun ----------
describe('RULE-062 getHanteiKijun (Settei.GetHanteiKijun)', () => {
  it.each(ALL_KBN)('RULE-062 category %i reads key HANTEI_KIJUN_%i', (kbn) => {
    // Arrange
    const spy = spyStore({ [`HANTEI_KIJUN_${kbn}`]: '2.5' });
    // Act
    const actual = getHanteiKijun(spy.store, kbn);
    // Assert
    expectDec(actual, '2.5');
    expect(spy.gets).toEqual([`HANTEI_KIJUN_${kbn}`]);
  });

  it('RULE-062 spec example: HANTEI_KIJUN_3 = 1.5 and no HANTEI_KIJUN_1 gives 3 -> 1.5 and 1 -> 0', () => {
    // Arrange
    const store = fakeStore({ HANTEI_KIJUN_3: '1.5' });
    // Act / Assert
    expectDec(getHanteiKijun(store, 3), '1.5');
    expectDec(getHanteiKijun(store, 1), '0');
  });

  it.each(ALL_KBN)('RULE-062 category %i absent gives 0', (kbn) => {
    expectDec(getHanteiKijun(fakeStore(), kbn), '0');
  });

  it('RULE-062 DB NULL value gives 0', () => {
    expectDec(getHanteiKijun(fakeStore({ HANTEI_KIJUN_2: null }), 2), '0');
  });

  it.each([['abc'], [''], [' '], ['1e2'], ['１.５']])('RULE-062 non-numeric stored %j gives 0', (stored) => {
    expectDec(getHanteiKijun(fakeStore({ HANTEI_KIJUN_4: stored }), 4), '0');
  });

  it.each([
    ['0.5', '0.5'],
    ['1', '1'],
    ['10', '10'],
    ['-2.5', '-2.5'],
    [' 3.25 ', '3.25'],
  ])('RULE-062 stored %j gives %s', (stored, expected) => {
    expectDec(getHanteiKijun(fakeStore({ HANTEI_KIJUN_5: stored }), 5), expected);
  });

  it('RULE-062 each category reads its own key only', () => {
    const store = fakeStore({
      HANTEI_KIJUN_1: '1',
      HANTEI_KIJUN_2: '2',
      HANTEI_KIJUN_3: '3',
      HANTEI_KIJUN_4: '4',
      HANTEI_KIJUN_5: '5',
      HANTEI_KIJUN_6: '6',
    });
    const actual = ALL_KBN.map((k) => getHanteiKijun(store, k).toFixed());
    expect(actual).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it.each([0, 7, -1, 100])('RULE-062 D1 category %i throws RangeError with the legacy message', (kbn) => {
    const store = fakeStore();
    expect(() => getHanteiKijun(store, kbn)).toThrow(RangeError);
    expect(() => getHanteiKijun(store, kbn)).toThrow('材料区分は 1〜6 です');
  });

  it.each([1.5, NaN, Infinity, -Infinity, 0.5, 6.5])('RULE-062 D1 non-integer %s throws RangeError', (kbn) => {
    const store = fakeStore();
    expect(() => getHanteiKijun(store, kbn)).toThrow(RangeError);
    expect(() => getHanteiKijun(store, kbn)).toThrow('材料区分は 1〜6 です');
  });

  it.each([0, 7, -1, 100, 1.5, NaN, Infinity])('RULE-062 D1 category %s is rejected before any store access', (kbn) => {
    // Arrange
    const spy = spyStore();
    // Act
    expect(() => getHanteiKijun(spy.store, kbn)).toThrow(RangeError);
    // Assert
    expect(spy.gets).toEqual([]);
  });
});

// ---------- setHanteiKijun ----------
describe('RULE-062 setHanteiKijun (Settei.SetHanteiKijun, kijun.ToString(Invariant))', () => {
  it.each([
    ['1.5', '1.5'],
    ['1', '1'],
    ['-2.5', '-2.5'],
    ['100', '100'],
    ['0.0000001', '0.0000001'], // never exponent notation
    ['0', '0'],
    ['1000000000000000000000', '1000000000000000000000'], // never exponent notation
  ])('RULE-062 Dec(%s) is written as %j', (input, expectedText) => {
    // Arrange
    const spy = spyStore();
    // Act
    setHanteiKijun(spy.store, 3, new Dec(input));
    // Assert
    expect(spy.sets).toEqual([['HANTEI_KIJUN_3', expectedText]]);
  });

  it('RULE-062 D2 trailing zeros are not preserved: Dec(1.50) is written as 1.5 (C# decimal gives "1.50")', () => {
    const spy = spyStore();
    setHanteiKijun(spy.store, 2, new Dec('1.50'));
    expect(spy.sets).toEqual([['HANTEI_KIJUN_2', '1.5']]);
  });

  it.each(ALL_KBN)('RULE-062 category %i writes key HANTEI_KIJUN_%i exactly once', (kbn) => {
    const spy = spyStore();
    setHanteiKijun(spy.store, kbn, new Dec('0.5'));
    expect(spy.sets).toEqual([[`HANTEI_KIJUN_${kbn}`, '0.5']]);
  });

  it.each([0, 7, -1, 100, 1.5, NaN, Infinity])('RULE-062 D1 category %s throws RangeError and store.set is not called', (kbn) => {
    // Arrange
    const spy = spyStore();
    // Act / Assert
    expect(() => setHanteiKijun(spy.store, kbn, new Dec('1'))).toThrow(RangeError);
    expect(() => setHanteiKijun(spy.store, kbn, new Dec('1'))).toThrow('材料区分は 1〜6 です');
    expect(spy.sets).toEqual([]);
    expect(spy.gets).toEqual([]);
  });

  it.each(['1.5', '0', '-2.5', '100', '0.0000001', '3.25'])('RULE-062 round trip: set then get returns an equal Dec for %s', (text) => {
    // Arrange
    const store = fakeStore();
    // Act
    setHanteiKijun(store, 4, new Dec(text));
    const actual = getHanteiKijun(store, 4);
    // Assert
    expect(actual.equals(new Dec(text))).toBe(true);
  });

  it('RULE-062 overwriting replaces the stored value', () => {
    const store = fakeStore();
    setHanteiKijun(store, 1, new Dec('1'));
    setHanteiKijun(store, 1, new Dec('2'));
    expectDec(getHanteiKijun(store, 1), '2');
  });
});

// ---------- getHanteiKijunAll ----------
describe('RULE-062 getHanteiKijunAll (Settei.GetHanteiKijunAll)', () => {
  it('RULE-062 has exactly the keys 1..6 in ascending order', () => {
    const all = getHanteiKijunAll(fakeStore());
    expect([...all.keys()]).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('RULE-062 empty store gives 0 for every category', () => {
    const all = getHanteiKijunAll(fakeStore());
    expect([...all.values()].map((v) => v.toFixed())).toEqual(['0', '0', '0', '0', '0', '0']);
  });

  it.each(ALL_KBN)('RULE-062 a stored value for category %i shows up at that key only', (kbn) => {
    // Arrange
    const store = fakeStore({ [`HANTEI_KIJUN_${kbn}`]: '1.5' });
    // Act
    const all = getHanteiKijunAll(store);
    // Assert
    for (const k of ALL_KBN) {
      expectDec(all.get(k) as Dec, k === kbn ? '1.5' : '0');
    }
  });

  it('RULE-062 spec example: HANTEI_KIJUN_3 = 1.5 gives {1:0, 2:0, 3:1.5, 4:0, 5:0, 6:0}', () => {
    const all = getHanteiKijunAll(fakeStore({ HANTEI_KIJUN_3: '1.5' }));
    expect([...all.entries()].map(([k, v]) => [k, v.toFixed()])).toEqual([
      [1, '0'],
      [2, '0'],
      [3, '1.5'],
      [4, '0'],
      [5, '0'],
      [6, '0'],
    ]);
  });

  it('RULE-062 reads keys HANTEI_KIJUN_1..6 in order, once each', () => {
    const spy = spyStore();
    getHanteiKijunAll(spy.store);
    expect(spy.gets).toEqual([1, 2, 3, 4, 5, 6].map((k) => `HANTEI_KIJUN_${k}`));
  });

  it('RULE-062 non-numeric stored values count as 0 without affecting other categories', () => {
    const all = getHanteiKijunAll(fakeStore({ HANTEI_KIJUN_2: 'abc', HANTEI_KIJUN_5: '2' }));
    expectDec(all.get(2) as Dec, '0');
    expectDec(all.get(5) as Dec, '2');
  });
});

// Added after the architecture review (M1): values that could not be read back are refused.
describe('RULE-062 setHanteiKijun refuses values C# decimal cannot hold (D5)', () => {
  it.each([
    ['NaN', new Dec(NaN)],
    ['Infinity', new Dec(Infinity)],
    ['-Infinity', new Dec(-Infinity)],
    ['decimal max + 1', new Dec(DEC_OVER)],
    ['-(decimal max + 1)', new Dec('-' + DEC_OVER)],
  ])('RULE-062 D5 kijun %s throws RangeError and store.set is not called', (_name, kijun) => {
    const spy = spyStore();
    expect(() => setHanteiKijun(spy.store, 3, kijun)).toThrow(RangeError);
    expect(spy.sets).toEqual([]);
  });

  it('RULE-062 D5 decimal max itself is stored and reads back', () => {
    const store = fakeStore();
    setHanteiKijun(store, 3, new Dec(DEC_MAX));
    expectDec(getHanteiKijun(store, 3), DEC_MAX);
  });
});

describe('RULE-062 RangeError message names the offending category', () => {
  it('RULE-062 message keeps the legacy text and adds the value', () => {
    expect(() => getHanteiKijun(fakeStore(), 7)).toThrow('材料区分は 1〜6 です。(7)');
  });
});
