// Characterization tests for legacy Common/ShukkaKey.cs
//   RULE-063: shipment key format and parsing (001-01 / 001-01-02), ShukkaKeyHojo.ToSuji
//   RULE-001: key-structure part only (a slip is keyed by date + shukka no + edaban + ruikeiDaisu)
//
// Oracle: the C# source read line by line (the .NET SDK was NOT run). Every expected value is
// derived by hand from the C# control flow:
//   ToSuji: (bangou ?? "").Trim().Split('-'); part count must equal kosu; each part must be
//   non-empty, ASCII digits only (char.IsAsciiDigit), int.TryParse(NumberStyles.None) succeeds
//   (so overflow of int fails) and the value is >= 1.
//   FormatBangou: shukkaNo.ToString("000") + "-" + edaban.ToString("00") (never truncates).
//
// NOT ported in this module (so NOT tested): the SQL helpers WHERE / Where / On / BangouSql /
// HyojiSql and the SqliteParameter builder P. Also not pinned: negative numbers in formatBangou
// (C# '-005' style output unconfirmed), Unicode whitespace that .NET Trim and JS trim treat
// differently (実測: U+0085 は .NET だけ、U+FEFF は JS だけが除く。U+200B は両方とも除かない), and denpyoKeyOf(null) (C# ArgumentNullException; the TS
// signature does not allow null).
//
// Deviation D1: C# int.TryParse rejects values above Int32.MaxValue. JS numbers would accept
// them, so the TS side needs an explicit guard. Tests carrying "D1" pin that guard.
import { describe, expect, it } from 'vitest';
import {
  EDABAN_MAX,
  SHUKKA_NO_MAX,
  denpyoBangou,
  denpyoHyoji,
  denpyoKeyOf,
  denpyoNo,
  formatBangou,
  parseDenpyoKey,
  parseYoteiKey,
  yoteiBangou,
  yoteiOf,
} from '../main/index';
import type { DenpyoKey, YoteiKey } from '../main/index';

const BI = '2026-12-08';
const yotei = (shukkaNo: number, edaban: number, shukkaBi: string = BI): YoteiKey => ({ shukkaBi, shukkaNo, edaban });
const denpyo = (shukkaNo: number, edaban: number, ruikeiDaisu: number, shukkaBi: string = BI): DenpyoKey => ({
  shukkaBi,
  shukkaNo,
  edaban,
  ruikeiDaisu,
});

describe('RULE-063 constants', () => {
  it('RULE-063 SHUKKA_NO_MAX is 999 and EDABAN_MAX is 99', () => {
    expect(SHUKKA_NO_MAX).toBe(999);
    expect(EDABAN_MAX).toBe(99);
  });
});

describe('RULE-063 formatBangou (YoteiKey.FormatBangou)', () => {
  it.each([
    [1, 2, '001-02'], // RULE-063 spec example
    [1, 1, '001-01'],
    [5, 7, '005-07'],
    [10, 10, '010-10'],
    [99, 9, '099-09'],
    [100, 99, '100-99'],
    [999, 99, '999-99'], // upper bounds
    [0, 0, '000-00'],
    [1000, 100, '1000-100'], // ToString("000") never truncates (RULE-063 edge)
    [12345, 678, '12345-678'],
  ])('RULE-063 formatBangou(%i, %i) = %s', (no, eda, expected) => {
    // Arrange / Act
    const actual = formatBangou(no, eda);
    // Assert
    expect(actual).toBe(expected);
  });
});

describe('RULE-063 yoteiBangou (YoteiKey.Bangou)', () => {
  it.each([
    [1, 1, '001-01'],
    [1, 2, '001-02'],
    [999, 99, '999-99'],
    [1000, 100, '1000-100'],
  ])('RULE-063 yoteiBangou(no %i, edaban %i) = %s, shukkaBi is not part of it', (no, eda, expected) => {
    const key = yotei(no, eda);
    expect(yoteiBangou(key)).toBe(expected);
    expect(yoteiBangou(yotei(no, eda, ''))).toBe(expected);
  });
});

describe('RULE-063 parseYoteiKey - accepted text', () => {
  it.each([
    ['001-01', 1, 1], // RULE-063 spec example
    ['1-1', 1, 1],
    ['001-02', 1, 2],
    ['999-99', 999, 99],
    ['010-10', 10, 10],
    ['123-45', 123, 45],
  ])('RULE-063 parseYoteiKey(%j) = no %i / edaban %i', (text, no, eda) => {
    const actual = parseYoteiKey(BI, text);
    expect(actual).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
  });

  it.each([
    [' 001-01 ', 1, 1],
    ['  001-01', 1, 1],
    ['001-01  ', 1, 1],
    ['\t001-01\t', 1, 1],
    ['\n001-01\n', 1, 1],
    ['\r\n001-02 \r\n', 1, 2],
    [' \t\n 12-3 \n\t ', 12, 3],
  ])('RULE-063 parseYoteiKey(%j) trims surrounding whitespace', (text, no, eda) => {
    expect(parseYoteiKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
  });

  it.each([
    ['0001-001', 1, 1],
    ['000000000000001-01', 1, 1],
    ['0000000000000000000001-0000000000000000000002', 1, 2], // far longer than an int; value still fits
    ['007-08', 7, 8],
  ])('RULE-063 parseYoteiKey(%j) accepts leading zeros', (text, no, eda) => {
    expect(parseYoteiKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
  });

  it.each([
    ['1000-01', 1000, 1],
    ['001-100', 1, 100],
    ['1000-100', 1000, 100],
    ['99999-99999', 99999, 99999],
  ])('RULE-063 parseYoteiKey(%j) does NOT enforce the 999/99 upper bounds', (text, no, eda) => {
    expect(parseYoteiKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
  });

  it.each([
    ['2147483647-01', 2147483647, 1],
    ['01-2147483647', 1, 2147483647],
    ['2147483647-2147483647', 2147483647, 2147483647],
  ])('RULE-063 parseYoteiKey(%j) accepts Int32.MaxValue parts', (text, no, eda) => {
    expect(parseYoteiKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
  });
});

describe('RULE-063 parseYoteiKey - rejected text returns null', () => {
  it.each([
    [null],
    [undefined],
    [''],
    [' '],
    ['\t\n'],
  ])('RULE-063 parseYoteiKey(%j) = null (null/empty/blank)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['001-00'],
    ['000-01'],
    ['000-00'],
    ['0-1'],
    ['1-0'],
    ['00000-00001'],
  ])('RULE-063 parseYoteiKey(%j) = null (each part must be >= 1)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['1-'],
    ['-1'],
    ['--'],
    ['001-'],
    ['-01'],
    ['-'],
    ['001'],
    ['0101'],
  ])('RULE-063 parseYoteiKey(%j) = null (empty part or wrong part count)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['001-01-02'],
    ['1-1-1'],
    ['001-01-'],
    ['1--1'],
    ['001-01-02-03'],
  ])('RULE-063 parseYoteiKey(%j) = null (2-part parser given 3 or more parts)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['０１-01'], // full-width digits (spec example)
    ['01-０１'],
    ['１-1'],
    ['１-１'],
  ])('RULE-063 parseYoteiKey(%j) = null (full-width digits are not ASCII digits)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['+1-01'],
    ['1.0-01'],
    ['1e1-01'],
    ['0x1-01'],
    ['1-+1'],
    ['1-1.0'],
    ['1,000-01'],
    ['a-1'],
    ['1-b'],
    ['001 -01'], // inner whitespace is not trimmed
    ['001- 01'],
    ['0 1-01'],
    ['001_01'],
    ['001/01'],
    ['001–01'], // en dash is not the ASCII hyphen
  ])('RULE-063 parseYoteiKey(%j) = null (non-digit characters)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });

  it.each([
    ['2147483648-01'],
    ['01-2147483648'],
    ['99999999999-01'],
    ['01-99999999999999999999'],
  ])('RULE-063 parseYoteiKey(%j) = null (D1: exceeds Int32.MaxValue, C# int.TryParse overflow)', (text) => {
    expect(parseYoteiKey(BI, text)).toBeNull();
  });
});

describe('RULE-063 parseYoteiKey - shukkaBi is passed through untouched', () => {
  it.each([
    ['2026-12-08'],
    [''],
    ['garbage'],
    [' 2026-12-08 '],
    ['2026/12/08'],
  ])('RULE-063 parseYoteiKey(%j, "001-01") keeps shukkaBi as given', (bi) => {
    expect(parseYoteiKey(bi, '001-01')).toEqual({ shukkaBi: bi, shukkaNo: 1, edaban: 1 });
  });
});

describe('RULE-063 parseDenpyoKey - accepted text', () => {
  it.each([
    ['001-01-02', 1, 1, 2],
    ['1-1-1', 1, 1, 1],
    ['999-99-99', 999, 99, 99],
    ['001-01-100', 1, 1, 100],
    ['1000-100-1000', 1000, 100, 1000], // no upper bounds
    ['0001-001-0001', 1, 1, 1], // leading zeros
    ['2147483647-2147483647-2147483647', 2147483647, 2147483647, 2147483647],
  ])('RULE-063 parseDenpyoKey(%j) = %i / %i / %i', (text, no, eda, ruikei) => {
    expect(parseDenpyoKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei });
  });

  it.each([
    [' 001-01-02 ', 1, 1, 2],
    ['\t001-01-02\t', 1, 1, 2],
    ['\n001-01-03\n', 1, 1, 3],
  ])('RULE-063 parseDenpyoKey(%j) trims surrounding whitespace', (text, no, eda, ruikei) => {
    expect(parseDenpyoKey(BI, text)).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei });
  });

  it('RULE-063 parseDenpyoKey passes shukkaBi through untouched (even empty)', () => {
    expect(parseDenpyoKey('', '001-01-02')).toEqual({ shukkaBi: '', shukkaNo: 1, edaban: 1, ruikeiDaisu: 2 });
  });
});

describe('RULE-063 parseDenpyoKey - rejected text returns null', () => {
  it.each([
    [null],
    [undefined],
    [''],
    ['  '],
  ])('RULE-063 parseDenpyoKey(%j) = null (null/empty/blank)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });

  it.each([
    ['001-01'], // 3-part parser given 2 parts
    ['1-1'],
    ['001'],
    ['001-01-02-03'],
  ])('RULE-063 parseDenpyoKey(%j) = null (wrong part count)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });

  it.each([
    ['001-01-00'],
    ['001-00-01'],
    ['000-01-01'],
    ['0-0-0'],
  ])('RULE-063 parseDenpyoKey(%j) = null (each part must be >= 1)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });

  it.each([
    ['--'],
    ['---'],
    ['1--1'],
    ['-1-1'],
    ['1-1-'],
    ['001-01-'],
    ['-01-02'],
  ])('RULE-063 parseDenpyoKey(%j) = null (empty part)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });

  it.each([
    ['０１-01-02'],
    ['01-01-０２'],
    ['+1-01-02'],
    ['1-01-1.0'],
    ['1e1-01-02'],
    ['0x1-01-02'],
    ['01-01-0x2'],
    ['01 -01-02'],
  ])('RULE-063 parseDenpyoKey(%j) = null (non-ASCII-digit characters)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });

  it.each([
    ['2147483648-01-01'],
    ['01-2147483648-01'],
    ['01-01-2147483648'],
  ])('RULE-063 parseDenpyoKey(%j) = null (D1: exceeds Int32.MaxValue, C# int.TryParse overflow)', (text) => {
    expect(parseDenpyoKey(BI, text)).toBeNull();
  });
});

describe('RULE-063 / RULE-001 denpyoKeyOf and yoteiOf (DenpyoKey.Of / DenpyoKey.Yotei)', () => {
  it.each([
    [1, 1, 2],
    [999, 99, 1],
    [1000, 100, 100],
    [5, 7, 0],
  ])('RULE-001 denpyoKeyOf(yotei %i-%i, ruikeiDaisu %i) copies all four key parts', (no, eda, ruikei) => {
    const actual = denpyoKeyOf(yotei(no, eda), ruikei);
    expect(actual).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei });
  });

  it.each([
    [1, 1, 2],
    [999, 99, 1],
    [1000, 100, 100],
  ])('RULE-001 yoteiOf(denpyo %i-%i-%i) drops ruikeiDaisu and keeps the plan key', (no, eda, ruikei) => {
    const actual = yoteiOf(denpyo(no, eda, ruikei));
    expect(actual).toEqual({ shukkaBi: BI, shukkaNo: no, edaban: eda });
    expect(Object.keys(actual).sort()).toEqual(['edaban', 'shukkaBi', 'shukkaNo']);
  });

  it.each([
    [yotei(1, 1), 2],
    [yotei(999, 99, '2027-01-31'), 100],
    [yotei(7, 3, ''), 1],
  ])('RULE-001 yoteiOf(denpyoKeyOf(%j, %i)) round-trips to the original yotei key', (y, ruikei) => {
    expect(yoteiOf(denpyoKeyOf(y, ruikei))).toEqual(y);
  });

  it('RULE-001 denpyoKeyOf does not mutate its input and returns a new object', () => {
    const input = yotei(1, 1);
    const result = denpyoKeyOf(input, 2);
    expect(input).toEqual({ shukkaBi: BI, shukkaNo: 1, edaban: 1 });
    expect(result).not.toBe(input);
  });
});

describe('RULE-063 denpyoBangou (DenpyoKey.Bangou)', () => {
  it.each([
    [1, 1, 2, '001-01-02'], // RULE-063 spec example
    [1, 1, 1, '001-01-01'],
    [1, 1, 9, '001-01-09'],
    [1, 1, 10, '001-01-10'],
    [1, 1, 99, '001-01-99'],
    [1, 1, 100, '001-01-100'], // 2-digit minimum, never truncated
    [999, 99, 99, '999-99-99'],
    [1000, 100, 1000, '1000-100-1000'],
    [1, 1, 0, '001-01-00'],
  ])('RULE-063 denpyoBangou(no %i, edaban %i, ruikei %i) = %s', (no, eda, ruikei, expected) => {
    expect(denpyoBangou(denpyo(no, eda, ruikei))).toBe(expected);
  });
});

describe('RULE-063 denpyoNo (DenpyoKey.DenpyoNo) is the plain cumulative count', () => {
  it.each([
    [1, '1'],
    [2, '2'], // RULE-063 spec example
    [9, '9'],
    [10, '10'],
    [12, '12'],
    [100, '100'],
    [0, '0'],
  ])('RULE-063 denpyoNo(ruikei %i) = %s (no zero padding)', (ruikei, expected) => {
    expect(denpyoNo(denpyo(1, 1, ruikei))).toBe(expected);
  });
});

describe('RULE-063 denpyoHyoji (DenpyoKey.Hyoji)', () => {
  it.each([
    [1, 1, 2, '出荷No 001-01 の伝票No 2'], // exact text from the C# doc comment
    [1, 1, 12, '出荷No 001-01 の伝票No 12'], // DenpyoNo is not zero padded
    [1, 1, 1, '出荷No 001-01 の伝票No 1'],
    [1, 1, 100, '出荷No 001-01 の伝票No 100'],
    [12, 3, 5, '出荷No 012-03 の伝票No 5'],
    [999, 99, 99, '出荷No 999-99 の伝票No 99'],
    [1000, 100, 3, '出荷No 1000-100 の伝票No 3'],
  ])('RULE-063 denpyoHyoji(no %i, edaban %i, ruikei %i) = %s', (no, eda, ruikei, expected) => {
    expect(denpyoHyoji(denpyo(no, eda, ruikei))).toBe(expected);
  });
});

describe('RULE-063 / RULE-001 round trips', () => {
  it.each([
    [denpyo(1, 1, 2)],
    [denpyo(1, 1, 1)],
    [denpyo(999, 99, 99)],
    [denpyo(12, 3, 100)],
    [denpyo(1000, 100, 1000)],
    [denpyo(5, 7, 10, '')],
    [denpyo(5, 7, 10, 'garbage')],
  ])('RULE-063 parseDenpyoKey(shukkaBi, denpyoBangou(%j)) equals the key', (key) => {
    expect(parseDenpyoKey(key.shukkaBi, denpyoBangou(key))).toEqual(key);
  });

  it.each([
    [yotei(1, 1)],
    [yotei(1, 2)],
    [yotei(999, 99)],
    [yotei(1000, 100)],
    [yotei(42, 7, '')],
  ])('RULE-063 parseYoteiKey(shukkaBi, yoteiBangou(%j)) equals the key', (key) => {
    expect(parseYoteiKey(key.shukkaBi, yoteiBangou(key))).toEqual(key);
  });

  it.each([
    ['001-01'],
    ['001-02'],
    ['999-99'],
    ['1000-100'],
  ])('RULE-063 yoteiBangou(parseYoteiKey(%j)) gives the canonical text back', (text) => {
    const key = parseYoteiKey(BI, text) as YoteiKey;
    expect(yoteiBangou(key)).toBe(text);
  });

  it('RULE-063 a yotei text is not accepted by the denpyo parser and vice versa', () => {
    expect(parseDenpyoKey(BI, yoteiBangou(yotei(1, 1)))).toBeNull();
    expect(parseYoteiKey(BI, denpyoBangou(denpyo(1, 1, 2)))).toBeNull();
  });
});
