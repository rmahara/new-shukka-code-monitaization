// FormatSa (TanniryoCalc.Inji.cs:87-95): s = FormatSuchi(sa, keta); sa > 0 (the UNROUNDED value) -> "+" + s + "%", otherwise s + "%".
// Rule id: RULE-なし(印字) (related: RULE-012 difference).
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { formatSa } from "../main/index";

const f = (v: string, keta: number): string | null => formatSa(new Dec(v), keta);

describe("formatSa", () => {
  it.each([
    ["1", 0, "+1%"],
    ["3", 0, "+3%"],
    ["0.5", 1, "+0.5%"],
    ["2.9686", 0, "+3%"],
    ["2.9686", 2, "+2.97%"],
    ["12.5", 0, "+13%"],
  ] as const)("RULE-なし(印字) positive %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it.each([
    ["0", 0, "0%"],
    ["0", 1, "0.0%"],
    ["0", 3, "0.000%"],
  ] as const)("RULE-なし(印字) zero %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it.each([
    ["-1", 0, "-1%"],
    ["-0.5", 1, "-0.5%"],
    ["-2.9686", 0, "-3%"],
    ["-0.165", 1, "-0.2%"],
    ["-0.5", 0, "-1%"],
  ] as const)("RULE-なし(印字) negative %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it.each([
    ["-0.4", 0, "0%"],
    ["-0.04", 1, "0.0%"],
    ["-0.0004", 3, "0.000%"],
    ["-0", 0, "0%"],
  ] as const)("RULE-なし(印字) never prints -0%%: %s with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  // Read from the code, not a rule of the spec: the sign test is on the UNROUNDED value, so a small positive value
  // that rounds to zero is printed with "+". (Flagged as an ambiguity in the report.)
  it.each([
    ["0.4", 0, "+0%"],
    ["0.04", 1, "+0.0%"],
    ["0.0004", 3, "+0.000%"],
  ] as const)("RULE-なし(印字) quirk as read: positive %s that rounds to zero with %i digits -> %s", (v, keta, out) => {
    expect(f(v, keta)).toBe(out);
  });

  it("RULE-なし(印字) null gives null, also with an invalid keta", () => {
    expect(formatSa(null, 0)).toBeNull();
    expect(formatSa(null, 2)).toBeNull();
    expect(formatSa(null, -1)).toBeNull();
  });

  it("RULE-なし(印字) invalid keta with a value throws RangeError (same check as formatSuchi)", () => {
    expect(() => formatSa(new Dec("1"), -1)).toThrow(RangeError);
    expect(() => formatSa(new Dec("1"), 1.5)).toThrow(RangeError);
    expect(() => formatSa(new Dec("0"), 29)).toThrow(RangeError);
  });
});
