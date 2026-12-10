import { describe, expect, it } from "vitest";
import { parseDecimal } from "../main/parseNumber";

// 期待値は .NET の decimal.TryParse(s, NumberStyles.Number, InvariantCulture) を実測したもの
// (analysis/legacy-shukka/equivalence/Framework/legacy/parse.json)。
describe("parseDecimal: .NET の NumberStyles.Number と同じ読み方(RULE-015 関連)", () => {
  it.each([
    ["1.", "1"],
    [".5", "0.5"],
    ["-.5", "-0.5"],
    ["1,5", "15"],
    ["1,000", "1000"],
    ["1,000.5", "1000.5"],
    ["1,", "1"],
    ["1-", "-1"],
    ["1.5-", "-1.5"],
    ["1.5+", "1.5"],
    [" 12.5 ", "12.5"],
  ])("%j は %s に読める", (text, expected) => {
    expect(parseDecimal(text)?.toString()).toBe(expected);
  });

  it.each([".", "-", "+", ",1", "1.,5", "1.5.2", "1 000", "abc", "", "--1", "-1-", "1e3"])(
    "%j は読めない(null)",
    (text) => {
      expect(parseDecimal(text)).toBeNull();
    },
  );
});
