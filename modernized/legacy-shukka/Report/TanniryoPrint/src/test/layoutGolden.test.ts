// makeTanniryoLayout against the golden op lists of tools/layout_reference.py (Python re-implementation of TanniryoLayout.Keisan and
// TanniryoPrint.DrawPage with the fake measure; NOT a .NET run). Every op of every page of 17 scenarios is compared in drawing order:
// kind, rectangle / line end, text, font size after shrinking, alignment, bold, line width, dash, font name (tolerance 1e-3).
// The frame around 不合格 is compared on x, width, line width and vertical centre only (its height needs Font.GetHeight(g), spec open point).
//   RULE-030, 031, 032, 039, 155, 156, 157, 158, 186, 187 (see layoutHand.test.ts for the hand-derived numbers of the spec example).
// A missing fixture FAILS (support.ts loadGolden throws).
import { describe, expect, it } from "vitest";
import { makeTanniryoLayout } from "../main/index";
import { diffOps, fakeMeasure, loadGolden, pageFromJson } from "./support";

const golden = loadGolden();
let executed = 0;

describe("golden scenarios (page by page)", () => {
  it("RULE-156 the fixture has the expected scenarios (guards against an emptied fixture)", () => {
    expect(golden.scenarios.map((s) => s.name)).toEqual([
      "spec_full_9col_39rows", "spec_full_9col_38rows_kijun_off", "sample_2026-12-01_001-01-01", "sample_2026-12-01_001-01-01_kijun_off",
      "sample_2026-12-01_002-01-01_7col", "sample_2026-12-01_001-02-03_1batch", "sample_2026-12-03_001-01-02_fugokaku_right",
      "sample_001-01-01_fugokaku_center", "cols13_yoko_shrink", "no_columns", "no_rows", "batches6_99rows_3col", "oversize_block_97rows",
      "shiki_on_next_page_65rows", "long_texts_shrink", "header_nulls_and_empty_kaisha", "header_rounding",
    ]);
  });

  for (const s of golden.scenarios) {
    for (const p of s.pages) {
      it(`RULE-156 ${s.name} page ${p.kekkaPage + 1}/${s.pageSu} (${p.ops.length} ops): ${s.note}`, () => {
        const actual = makeTanniryoLayout(pageFromJson(s.page, p.kekkaPage, p.pageNo), fakeMeasure);
        expect(diffOps(actual, p.ops)).toBeNull();
        executed += p.ops.length;
      });
    }
  }

  it("RULE-156 reports how many ops were compared (zero would mean nothing was proven)", () => {
    expect(executed).toBeGreaterThan(10000);
    console.info(`equivalence cases executed (layout ops): ${executed} ops over ${golden.scenarios.reduce((n, s) => n + s.pages.length, 0)} pages`);
  });
});

describe("what the golden scenarios must contain to be meaningful", () => {
  it("RULE-187 both alignments of 不合格 occur", () => {
    const aligns = golden.scenarios.flatMap((s) => s.pages.flatMap((p) => p.ops.filter((o) => o[0] === "t" && o[5] === "不合格").map((o) => o[7])));
    expect(new Set(aligns)).toEqual(new Set(["right", "center"]));
  });

  it("RULE-157 page counts of the scenarios (from the reference): 1 for single-page slips, 2 / 3 / 2 for 99 rows / 95-row block / formulas pushed", () => {
    const n = Object.fromEntries(golden.scenarios.map((s) => [s.name, s.pageSu]));
    expect([n["batches6_99rows_3col"], n["oversize_block_97rows"], n["shiki_on_next_page_65rows"], n["spec_full_9col_39rows"], n["no_rows"]]).toEqual([2, 3, 2, 1, 1]);
  });

  it("RULE-031 shrink cases occur: some text op has a font size below the standard 8 / 9 / 7 / 5", () => {
    const sizes = golden.scenarios.flatMap((s) => s.pages.flatMap((p) => p.ops.filter((o) => o[0] === "t").map((o) => o[6] as number)));
    expect(sizes.some((z) => z < 5)).toBe(true);
    expect(sizes.some((z) => z > 5 && z < 8)).toBe(true);
    expect(sizes.some((z) => z > 7 && z < 9)).toBe(true);
  });
});
