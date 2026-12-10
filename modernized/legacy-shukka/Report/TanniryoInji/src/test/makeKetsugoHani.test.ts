// MakeKetsugoHani (TanniryoCalc.Inji.cs:53-66): for 細骨材 (class 4, total column 7) then 粗骨材 (class 5, total column 11),
// when the printed columns hold that class: Kaishi = position (in the printed list) of its first column, Su = how many, KeiRetsu = total column.
// Rule id: RULE-なし(印字) (related: RULE-011, RULE-012 aggregate [A]/[B]/judgement).
import { describe, expect, it } from "vitest";
import type { TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { makeKetsugoHani } from "../main/index";
import { deepFreeze, retsu15, snap } from "./support";

/** printed columns = the in-use, non-total columns, as TanniryoKekka.HyojiRetsu returns them. */
function printed(specs: readonly { index: number; kbn: number }[]): TanniryoRetsuJoho[] {
  return retsu15(specs.map((s) => ({ ...s, keta: 0 }))).filter((r) => r.shiyo && !r.isKei);
}

describe("makeKetsugoHani", () => {
  it("RULE-なし(印字) neither class: cement, water, admixture only -> []", () => {
    const r = printed([{ index: 0, kbn: 1 }, { index: 3, kbn: 3 }, { index: 12, kbn: 6 }]);
    expect(makeKetsugoHani(r)).toEqual([]);
  });

  it("RULE-なし(印字) empty printed list -> []", () => {
    expect(makeKetsugoHani([])).toEqual([]);
  });

  it("RULE-なし(印字) fine aggregate only (S at columns 4,5,6 after cement): kaishi 1, su 3, total column 7", () => {
    const r = printed([{ index: 0, kbn: 1 }, { index: 4, kbn: 4 }, { index: 5, kbn: 4 }, { index: 6, kbn: 4 }, { index: 12, kbn: 6 }]);
    expect(makeKetsugoHani(r)).toEqual([{ kaishi: 1, su: 3, keiRetsu: 7 }]);
  });

  it("RULE-なし(印字) coarse aggregate only (G at columns 8,9 after water): kaishi 1, su 2, total column 11", () => {
    const r = printed([{ index: 3, kbn: 3 }, { index: 8, kbn: 5 }, { index: 9, kbn: 5 }]);
    expect(makeKetsugoHani(r)).toEqual([{ kaishi: 1, su: 2, keiRetsu: 11 }]);
  });

  it("RULE-なし(印字) one column of a class: su 1", () => {
    const r = printed([{ index: 0, kbn: 1 }, { index: 8, kbn: 5 }]);
    expect(makeKetsugoHani(r)).toEqual([{ kaishi: 1, su: 1, keiRetsu: 11 }]);
  });

  it("RULE-なし(印字) both: fine aggregate first (total 7), then coarse (total 11); kaishi counts printed columns, not the 15 positions", () => {
    // printed: C(0) W(3) S(4) S(5) G(8) G(9) G(10) AE(12) -> positions 0..7
    const r = printed([
      { index: 0, kbn: 1 }, { index: 3, kbn: 3 }, { index: 4, kbn: 4 }, { index: 5, kbn: 4 },
      { index: 8, kbn: 5 }, { index: 9, kbn: 5 }, { index: 10, kbn: 5 }, { index: 12, kbn: 6 },
    ]);
    expect(makeKetsugoHani(r)).toEqual([
      { kaishi: 2, su: 2, keiRetsu: 7 },
      { kaishi: 4, su: 3, keiRetsu: 11 },
    ]);
  });

  it("RULE-なし(印字) both, starting at position 0 (no cement/water/admixture): kaishi 0 and 2", () => {
    const r = printed([{ index: 4, kbn: 4 }, { index: 5, kbn: 4 }, { index: 8, kbn: 5 }]);
    expect(makeKetsugoHani(r)).toEqual([
      { kaishi: 0, su: 2, keiRetsu: 7 },
      { kaishi: 2, su: 1, keiRetsu: 11 },
    ]);
  });

  it("RULE-なし(印字) the result order is always fine aggregate, then coarse (the order of the loop), even if the input lists coarse first", () => {
    const g = retsu15([{ index: 8, kbn: 5, keta: 0 }, { index: 4, kbn: 4, keta: 0 }]);
    const r = [g[8]!, g[4]!];
    expect(makeKetsugoHani(r)).toEqual([
      { kaishi: 1, su: 1, keiRetsu: 7 },
      { kaishi: 0, su: 1, keiRetsu: 11 },
    ]);
  });

  it("RULE-なし(印字) su is the COUNT of the class's columns (not the span): S, cement, S -> kaishi 0, su 2 (read from the code; the legacy assumes packed columns)", () => {
    const g = retsu15([{ index: 0, kbn: 1, keta: 0 }, { index: 4, kbn: 4, keta: 0 }, { index: 5, kbn: 4, keta: 0 }]);
    expect(makeKetsugoHani([g[4]!, g[0]!, g[5]!])).toEqual([{ kaishi: 0, su: 2, keiRetsu: 7 }]);
  });

  it("RULE-なし(印字) the input is not changed and a new list is returned each time", () => {
    const r = deepFreeze(printed([{ index: 4, kbn: 4 }, { index: 8, kbn: 5 }]));
    const before = snap(r);
    const a = makeKetsugoHani(r);
    const b = makeKetsugoHani(r);
    expect(snap(r)).toBe(before);
    expect(a).toEqual(b);
    expect(a).not.toBe(b);
  });
});
