// FormatSuchi (TanniryoCalc.Inji.cs:75-82): Round(value, keta) away from zero -> -0 becomes 0 -> "F<keta>" invariant, no group separator.
// Rule id: RULE-なし(印字) (related display digits: RULE-007..012). Every case names its literal input and output.
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { formatSuchi } from "../main/index";

const f = (v: string, keta: number): string | null => formatSuchi(new Dec(v), keta);

describe("formatSuchi: digits", () => {
  it.each([
    ["12", 0, "12"],
    ["12", 1, "12.0"],
    ["12", 4, "12.0000"],
    ["0", 0, "0"],
    ["0", 2, "0.00"],
    ["12.3456", 4, "12.3456"],
    ["12.3", 4, "12.3000"],
    ["3.0653", 2, "3.07"],
    ["0.000049", 4, "0.0000"],
    ["7.1", 0, "7"],
  ] as const)("RULE-なし(印字) %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });
});

describe("formatSuchi: rounding is half away from zero", () => {
  it.each([
    ["0.5", 0, "1"],
    ["1.5", 0, "2"],
    ["2.5", 0, "3"],
    ["-0.5", 0, "-1"],
    ["-1.5", 0, "-2"],
    ["-2.5", 0, "-3"],
    ["1.005", 2, "1.01"],
    ["-1.005", 2, "-1.01"],
    ["1.004", 2, "1.00"],
    ["1.2345", 3, "1.235"],
    ["-1.2345", 3, "-1.235"],
    ["2.25", 1, "2.3"],
    ["0.95", 1, "1.0"],
    ["99.995", 2, "100.00"],
    ["0.49999", 0, "0"],
    ["175.59505", 4, "175.5951"],
  ] as const)("RULE-なし(印字) %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });
});

describe("formatSuchi: a value that rounds to zero is printed without a minus sign", () => {
  it.each([
    ["-0.4", 0, "0"],
    ["-0.04", 1, "0.0"],
    ["-0.00004", 4, "0.0000"],
    ["-0", 0, "0"],
    ["-0", 2, "0.00"],
    ["-0.001", 2, "0.00"],
  ] as const)("RULE-なし(印字) %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it("RULE-なし(印字) a value that is just not zero keeps its sign: -0.5 with 0 digits is -1 and -0.05 with 1 digit is -0.1", () => {
    expect(f("-0.5", 0)).toBe("-1");
    expect(f("-0.05", 1)).toBe("-0.1");
  });
});

describe("formatSuchi: null, no group separator, negative numbers", () => {
  it("RULE-なし(印字) null gives null", () => {
    expect(formatSuchi(null, 0)).toBeNull();
    expect(formatSuchi(null, 3)).toBeNull();
  });

  it("RULE-なし(印字) null is returned before keta is checked (legacy tests null first)", () => {
    expect(formatSuchi(null, -1)).toBeNull();
    expect(formatSuchi(null, 99)).toBeNull();
  });

  it.each([
    ["1234567.5", 0, "1234568"],
    ["1234567.891", 2, "1234567.89"],
    ["1000", 0, "1000"],
    ["1000000", 1, "1000000.0"],
  ] as const)("RULE-なし(印字) no thousands separator: %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it("RULE-なし(印字) negative numbers: -306.53 with 4 digits -> -306.5300", () => {
    expect(f("-306.53", 4)).toBe("-306.5300");
    expect(f("-39.06411", 4)).toBe("-39.0641");
  });
});

describe("formatSuchi: invalid keta throws like Marume.round", () => {
  // Marume.round (Common/Marume/src/main/marume.ts) throws RangeError for a negative, non-integer or > 28 keta.
  // The legacy Math.Round throws ArgumentOutOfRangeException for the int range violations (negative, > 28).
  it.each([-1, -5, 1.5, 0.1, 29, 100, Number.NaN])("RULE-なし(印字) keta %s with a non-null value throws RangeError", (keta) => {
    expect(() => formatSuchi(new Dec("1.5"), keta)).toThrow(RangeError);
  });
});
