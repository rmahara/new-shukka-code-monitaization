// KEISAN_SHIKI (TanniryoCalc.Inji.cs:23-47): the 22 explanation lines under the table, pinned one by one, in order.
// Rule id: RULE-なし(印字) (related: RULE-007..012 describe the same arithmetic).
// The literals below were copied mechanically from the C# source (a script compared them character by character).
import { describe, expect, it } from "vitest";
import { KEISAN_SHIKI } from "../main/index";

const EXPECTED: readonly string[] = [
  "c 配合計画値：配合情報の単位量",
  "d 出荷指示配合値：出荷予定の指示（ない材料は c）",
  "e 容積保証 ＝ d × 容積割増",
  "f 丸め ＝ e を計量値の桁に四捨五入",
  "g 表面水補正（%）：骨材の表面水率",
  "h 表面水補正値 ＝ f × g ÷ 100（水は骨材の h の計×−1）",
  "i 表面水補正 ＝ f ＋ h",
  "j 容量変更 ＝ i（空欄の材料は f）× 練量",
  "k 設定値 ＝ j を四捨五入",
  "m 設定値単位量 ＝ k ÷ 練量 ÷ 容積割増",
  "〔A〕＝ 動荷重の設定値の計 ÷ 製造量 ÷ 容積割増",
  "n 計量値：動荷重の計量値",
  "p 計量値計 ＝ n の計",
  "〔B〕＝ p ÷ 製造量 ÷ 容積割増",
  "差 ＝（B − A）÷ A × 100（骨材は区分の計）",
  "q 容量変更 ＝ n ÷ 練量",
  "r 表面水補正値 ＝ q ÷（1＋g÷100）− q（水は骨材の r の計×−1）",
  "s 表面水補正 ＝ q ＋ r",
  "t 丸め ＝ s（空欄の材料は q）を四捨五入",
  "u 容積保証 ＝ t ÷ 容積割増",
  "v 丸め ＝ u を四捨五入",
  "w 逆算した配合値 ＝ v を練量で重み付けした平均を四捨五入",
];

describe("KEISAN_SHIKI", () => {
  it("RULE-なし(印字) has exactly 22 lines", () => {
    expect(KEISAN_SHIKI.length).toBe(22);
  });

  it.each(EXPECTED.map((s, i) => [i, s] as const))("RULE-なし(印字) line %i is pinned verbatim: %s", (i, s) => {
    expect(KEISAN_SHIKI[i]).toBe(s);
  });

  it("RULE-なし(印字) the whole list equals the pinned list (order and count)", () => {
    expect([...KEISAN_SHIKI]).toEqual([...EXPECTED]);
  });

  it("RULE-なし(印字) the first character of each line: c d e f g h i j k m, then 〔A〕, n p, 〔B〕, 差, then q r s t u v w (no l, no o)", () => {
    const heads = KEISAN_SHIKI.map((x) => x.charAt(0));
    expect(heads).toEqual(["c", "d", "e", "f", "g", "h", "i", "j", "k", "m", "〔", "n", "p", "〔", "差", "q", "r", "s", "t", "u", "v", "w"]);
  });
});
