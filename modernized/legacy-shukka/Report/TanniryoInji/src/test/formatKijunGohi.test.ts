// FormatKijun / FormatGohi (TanniryoCalc.Inji.cs:100-129).
// FormatKijun = "±" + (-0 -> 0, then .NET format "0.############") + "%". More than 12 decimals is NOT pinned (cannot be checked without .NET).
// Rule id: RULE-なし(印字) (related: RULE-012 judgement criterion).
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { formatGohi, formatKijun } from "../main/index";

const k = (v: string): string | null => formatKijun(new Dec(v));

describe("formatKijun", () => {
  it.each([
    ["1", "±1%"],
    ["2", "±2%"],
    ["3", "±3%"],
    ["2.5", "±2.5%"],
    ["0.1", "±0.1%"],
    ["10", "±10%"],
    ["35", "±35%"],
  ] as const)("RULE-なし(印字) %s -> %s", (v, out) => {
    expect(k(v)).toBe(out);
  });

  it.each([
    ["2.50", "±2.5%"],
    ["1.0", "±1%"],
    ["1.000", "±1%"],
    ["0.10", "±0.1%"],
    ["100", "±100%"],
    ["1.250", "±1.25%"],
  ] as const)("RULE-なし(印字) trailing zeros are not printed: %s -> %s", (v, out) => {
    expect(k(v)).toBe(out);
  });

  it.each([
    ["0", "±0%"],
    ["0.0", "±0%"],
    ["-0", "±0%"],
    ["0.5", "±0.5%"],
    ["0.25", "±0.25%"],
    ["0.123456789012", "±0.123456789012%"],
    ["1234.5", "±1234.5%"],
    ["1000", "±1000%"],
  ] as const)("RULE-なし(印字) edge: %s -> %s (leading zero kept, no group separator, -0 is 0)", (v, out) => {
    expect(k(v)).toBe(out);
  });

  it("RULE-なし(印字) a negative criterion keeps its sign after the plus-minus mark: -1 -> ±-1%", () => {
    expect(k("-1")).toBe("±-1%");
    expect(k("-2.50")).toBe("±-2.5%");
  });

  it("RULE-なし(印字) null gives null", () => {
    expect(formatKijun(null)).toBeNull();
  });
});

describe("formatGohi", () => {
  it("RULE-なし(印字) true -> 合格", () => {
    expect(formatGohi(true)).toBe("合格");
  });
  it("RULE-なし(印字) false -> 不合格", () => {
    expect(formatGohi(false)).toBe("不合格");
  });
  it("RULE-なし(印字) null -> null", () => {
    expect(formatGohi(null)).toBeNull();
  });
});
