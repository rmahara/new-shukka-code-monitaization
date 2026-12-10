// Characterization tests for legacy Common/Marume.cs (RULE-002: half-up / away-from-zero rounding).
//
// Oracle: C# Math.Round(decimal, keta, MidpointRounding.AwayFromZero).
//   - midpoints go away from zero (2.25 -> 2.3, -0.5 -> -1), never banker's rounding
//   - null stays null (the null check happens BEFORE Math.Round, so keta is never validated for null)
//   - keta outside 0..28 makes .NET throw ArgumentOutOfRangeException (modern side: RangeError)
//
// "Trace-based" equivalence: the .NET SDK was NOT run. Every expected value below is hand-computed
// from the rule card, the doc comments in Marume.cs and .NET's documented semantics.
//
// All inputs are built from STRINGS (new Dec('2.25')), never JS numbers.
import { describe, expect, it } from 'vitest';
import { Dec, round, roundOrNull } from '../main/index';

const d = (s: string): InstanceType<typeof Dec> => new Dec(s);

/** Compare numerically via canonical fixed-point strings (no float, no exponent notation). */
function expectDec(actual: InstanceType<typeof Dec> | null, expected: string): void {
  expect(actual).not.toBeNull();
  expect((actual as InstanceType<typeof Dec>).toFixed()).toBe(d(expected).toFixed());
}

// 27 zeros then 5 => 28 decimal places, the finest scale a .NET decimal can hold.
const TINY_28 = '0.' + '0'.repeat(27) + '1'; // 1e-28
const TINY_28_MID = '0.' + '0'.repeat(27) + '5'; // 5e-28
const TINY_27_ONE = '0.' + '0'.repeat(26) + '1'; // 1e-27
// 28 decimals: 0.1234567890123456789012345685
const DEC28 = '0.1234567890123456789012345685';

describe('RULE-002 Marume.Round - examples from the rule card', () => {
  it.each([
    ['2.25', 1, '2.3'], // RULE-002 spec example
    ['-0.5', 0, '-1'], // RULE-002 spec example
  ])('RULE-002 round(%s, %i) = %s', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });

  // RULE-002: banker's rounding is NOT used. Under banker's these would be 2.2 / 0 / 2.
  it.each([
    ['2.25', 1, '2.2'],
    ['0.5', 0, '0'],
    ['2.5', 0, '2'],
  ])('RULE-002 round(%s, %i) is not the banker value %s', (v, keta, banker) => {
    expect(round(d(v), keta).toFixed()).not.toBe(d(banker).toFixed());
  });
});

describe('RULE-002 Marume.Round - midpoints round away from zero (keta 0..4)', () => {
  it.each([
    ['0.5', 0, '1'],
    ['1.5', 0, '2'],
    ['2.5', 0, '3'],
    ['3.5', 0, '4'],
    ['-0.5', 0, '-1'],
    ['-1.5', 0, '-2'],
    ['-2.5', 0, '-3'],
    ['0.05', 1, '0.1'],
    ['-0.05', 1, '-0.1'],
    ['0.15', 1, '0.2'],
    ['0.25', 1, '0.3'],
    ['2.25', 1, '2.3'],
    ['-2.25', 1, '-2.3'],
    ['0.005', 2, '0.01'],
    ['-0.005', 2, '-0.01'],
    ['1.005', 2, '1.01'], // exact decimal, no binary-float surprise
    ['-1.005', 2, '-1.01'],
    ['2.675', 2, '2.68'],
    ['-2.675', 2, '-2.68'],
    ['0.0005', 3, '0.001'],
    ['1.0005', 3, '1.001'],
    ['0.00005', 4, '0.0001'],
    ['-0.00005', 4, '-0.0001'],
    ['1.00005', 4, '1.0001'],
    ['2.00015', 4, '2.0002'],
    ['-2.00015', 4, '-2.0002'],
  ])('RULE-002 midpoint round(%s, %i) = %s', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });
});

describe('RULE-002 Marume.Round - below / above midpoint', () => {
  it.each([
    ['2.24', 1, '2.2'],
    ['2.26', 1, '2.3'],
    ['-2.24', 1, '-2.2'],
    ['-2.26', 1, '-2.3'],
    ['0.49', 0, '0'],
    ['0.51', 0, '1'],
    ['-0.51', 0, '-1'],
    ['1.4999', 0, '1'],
    ['1.5001', 0, '2'],
    ['0.0049', 2, '0'],
    ['0.0051', 2, '0.01'],
    ['1.00049', 3, '1'],
    ['1.00051', 3, '1.001'],
    ['0.00004', 4, '0'],
    ['0.99999', 4, '1'], // carry into the integer part
    ['9.995', 2, '10'], // carry across digits
    ['9.4999', 0, '9'],
    ['-9.5', 0, '-10'],
  ])('RULE-002 round(%s, %i) = %s', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });
});

describe('RULE-002 Marume.Round - value already at (or below) the requested precision is unchanged', () => {
  it.each([
    ['2.3', 1, '2.3'],
    ['5', 0, '5'],
    ['1.25', 2, '1.25'],
    ['1.25', 4, '1.25'], // fewer decimals than keta
    ['-7.5', 1, '-7.5'],
    ['0.001', 3, '0.001'],
    ['100', 0, '100'],
    ['0.1234', 4, '0.1234'],
    ['-0.1234', 4, '-0.1234'],
    ['123.4567', 6, '123.4567'],
  ])('RULE-002 round(%s, %i) = %s (unchanged)', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });
});

describe('RULE-002 Marume.Round - zero', () => {
  // Sign-of-zero display (-0 vs 0) for e.g. -0.4 -> 0 places is UNCONFIRMED legacy behavior
  // (.NET decimal can carry a negative-zero bit; its ToString display is not pinned here).
  // Only numeric zero is asserted.
  it.each([
    ['0', 0],
    ['0', 2],
    ['0.00', 3],
    ['-0.4', 0], // sign of the zero result intentionally NOT pinned
    ['0.4', 0],
    ['-0.004', 2],
    ['0.004', 2],
  ])('RULE-002 round(%s, %i) is zero', (v, keta) => {
    expect(round(d(v), keta).isZero()).toBe(true);
  });
});

describe('RULE-002 Marume.Round - large values and keta boundary', () => {
  it.each([
    ['12345678901234.5', 0, '12345678901235'],
    ['-12345678901234.5', 0, '-12345678901235'],
    ['12345678901234.4', 0, '12345678901234'],
    ['12345678901234.55', 1, '12345678901234.6'],
    ['1234567890123456789012345.675', 2, '1234567890123456789012345.68'], // 28 significant digits
    ['-1234567890123456789012345.675', 2, '-1234567890123456789012345.68'],
    ['9999999999999999999999999.995', 2, '10000000000000000000000000'], // carry through 28 digits
    ['0.5', 28, '0.5'], // keta = 28 is the allowed maximum
    ['1', 28, '1'],
    [TINY_28, 28, TINY_28],
    ['-' + TINY_28, 28, '-' + TINY_28],
    [TINY_28_MID, 27, TINY_27_ONE], // 5e-28 at 27 places -> 1e-27 (away from zero)
    ['-' + TINY_28_MID, 27, '-' + TINY_27_ONE],
    [DEC28, 27, '0.123456789012345678901234569'], // 28-decimal input, last digit 5 -> up
    ['-' + DEC28, 27, '-0.123456789012345678901234569'],
    [DEC28, 28, DEC28], // nothing to round at keta 28
  ])('RULE-002 round(%s, %i) = %s', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });
});

describe('RULE-002 Marume.Round - result does not depend on trailing zeros of the input', () => {
  it.each([
    ['2.25', 1, '2.3'],
    ['2.250', 1, '2.3'],
    ['2.2500', 1, '2.3'],
    ['2.25000000', 1, '2.3'],
    ['-0.5', 0, '-1'],
    ['-0.50', 0, '-1'],
    ['-0.500', 0, '-1'],
    ['1.005', 2, '1.01'],
    ['1.0050', 2, '1.01'],
    ['1.00500', 2, '1.01'],
    ['2.2', 1, '2.2'],
    ['2.20', 1, '2.2'],
    ['2.200', 1, '2.2'],
    ['2.0', 0, '2'],
    ['2.00', 0, '2'],
    ['2', 0, '2'],
    ['0.4', 0, '0'],
    ['0.40', 0, '0'],
    ['0.400', 0, '0'],
  ])('RULE-002 round(%s, %i) = %s regardless of trailing zeros', (v, keta, expected) => {
    expectDec(round(d(v), keta), expected);
  });
});

describe('RULE-002 Marume.Round - keta outside 0..28 throws (.NET ArgumentOutOfRangeException)', () => {
  // keta 1.5 and NaN cannot occur in C# (int parameter); they are modern-side guards only.
  it.each([
    ['2.25', 29],
    ['2.25', -1],
    ['0', 29], // .NET validates keta before looking at the value
    ['0', -1],
    ['2.25', 1.5],
    ['2.25', NaN],
    ['2.25', Infinity],
    ['2.25', -Infinity],
    ['2.25', 100],
    ['-0.5', -28],
  ])('RULE-002 round(%s, %s) throws RangeError', (v, keta) => {
    expect(() => round(d(v), keta)).toThrow(RangeError);
  });
});

describe('RULE-002 Marume.Round(decimal?) - null handling', () => {
  // The legacy returns null before calling Math.Round, so even an invalid keta does not throw for null.
  it.each([0, 1, 2, 4, 28, 29, -1])('RULE-002 roundOrNull(null, %i) = null', (keta) => {
    expect(roundOrNull(null, keta)).toBeNull();
  });

  it.each([
    ['2.25', 1, '2.3'],
    ['-0.5', 0, '-1'],
    ['0.005', 2, '0.01'],
    ['2.5', 0, '3'],
    ['-2.675', 2, '-2.68'],
  ])('RULE-002 roundOrNull(%s, %i) = %s (non-null delegates to round)', (v, keta, expected) => {
    expectDec(roundOrNull(d(v), keta), expected);
  });

  it.each([
    ['2.25', 29],
    ['2.25', -1],
    ['2.25', 1.5],
    ['2.25', NaN],
  ])('RULE-002 roundOrNull(%s, %s) with non-null value throws RangeError', (v, keta) => {
    expect(() => roundOrNull(d(v), keta)).toThrow(RangeError);
  });
});

describe('RULE-002 Marume.Round - input is not mutated', () => {
  it('RULE-002 round(2.25, 1) leaves the input value at 2.25', () => {
    const input = d('2.25');
    round(input, 1);
    expect(input.toFixed()).toBe('2.25');
  });
});
