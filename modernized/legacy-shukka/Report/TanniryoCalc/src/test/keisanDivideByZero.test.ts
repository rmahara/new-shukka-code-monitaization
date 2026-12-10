// keisan: division by zero fails like C# (DivideByZeroException), it must not flow on as Infinity/NaN.
//   RULE-008 (reverse surface-water correction)  Legacy: TanniryoCalc.Junsan.cs:201
//   y / (1m + rate / 100m) with rate = -100 -> divisor 0 -> C# throws DivideByZeroException (decimal arithmetic).
import { describe, expect, it } from "vitest";
import { keisan } from "../main/index";
import { bin, dok, hai, hdr, nyu } from "./support";

function withRate(rate: string) {
  return nyu({
    header: hdr("2", "1.25"),
    bins: [bin(4, 4, 0, { kigo: "S1" })],
    haigo: [hai(4, "800")],
    dokaju: [dok(1, 4, { neri: "2", settei: "1600", keiryo: "1600", hyo: rate })],
  });
}

describe("keisan division by zero (RULE-008)", () => {
  it("RULE-008 surface-water rate -100 % makes the reverse divisor zero -> RangeError (C# DivideByZeroException)", () => {
    expect(() => keisan(withRate("-100"))).toThrow(RangeError);
  });

  it("RULE-008 a rate next to -100 % still calculates (no false positive)", () => {
    expect(() => keisan(withRate("-99.9"))).not.toThrow();
  });
});
