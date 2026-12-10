// getRetsuMei / getBinSuMax: column names and per-class capacity.   RULE-035, RULE-155
// Legacy: TanniryoCalc.cs:49-91 (KBN_RETSU, MakeRetsuMei, GetRetsuMei), :106-109 (GetBinSuMax).
// Names are derived by hand from the rule "class name + circled number, no number when the class has one column":
//   KBN_RETSU: 1 -> [0]            セメント   (1 column: no number)
//              2 -> [1,2]          混和材①  混和材②
//              3 -> [3]            水
//              4 -> [4,5,6]        細骨材①②③        column 7 is set separately: 細骨材計
//              5 -> [8,9,10]       粗骨材①②③        column 11: 粗骨材計
//              6 -> [12,13,14]     混和剤①②③
import { describe, expect, it } from "vitest";
import { getBinSuMax, getRetsuMei } from "../main/index";

const ALL_NAMES = [
  "セメント", // 0
  "混和材①", // 1
  "混和材②", // 2
  "水", // 3
  "細骨材①", // 4
  "細骨材②", // 5
  "細骨材③", // 6
  "細骨材計", // 7
  "粗骨材①", // 8
  "粗骨材②", // 9
  "粗骨材③", // 10
  "粗骨材計", // 11
  "混和剤①", // 12
  "混和剤②", // 13
  "混和剤③", // 14
] as const;

describe("getRetsuMei (RULE-035, RULE-155)", () => {
  it.each(ALL_NAMES.map((name, i) => [i, name] as const))("RULE-155 column %i is named %s", (retsu, name) => {
    expect(getRetsuMei(retsu)).toBe(name);
  });

  it("RULE-155 all 15 names in order", () => {
    expect(Array.from({ length: 15 }, (_, i) => getRetsuMei(i))).toEqual([...ALL_NAMES]);
  });

  it.each([-1, 15, 16, 100, -100])("RULE-155 column %i is out of range: RangeError (C# IndexOutOfRangeException)", (retsu) => {
    expect(() => getRetsuMei(retsu)).toThrow(RangeError);
  });
});

describe("getBinSuMax (RULE-155)", () => {
  it.each([
    [1, 1],
    [2, 2],
    [3, 1],
    [4, 3],
    [5, 3],
    [6, 3],
  ])("RULE-155 class %i holds at most %i bins", (kbn, max) => {
    expect(getBinSuMax(kbn)).toBe(max);
  });

  it.each([0, 7, -1, 99])("RULE-155 invalid class %i has capacity 0", (kbn) => {
    expect(getBinSuMax(kbn)).toBe(0);
  });
});
