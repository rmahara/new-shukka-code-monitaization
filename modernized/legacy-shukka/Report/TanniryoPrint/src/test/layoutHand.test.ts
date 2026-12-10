// makeTanniryoLayout(page, measure): hand-derived coordinates of the spec example (chapters 3 and 4 of the print spec, re-checked against
// TanniryoLayout.cs / TanniryoPrint*.cs), constants, drawing order, rules of every row / cell / line, text shrink.
//   RULE-030 (column width), RULE-031 (vertical + horizontal shrink; the card says only "row height and font", the source takes Min(tate, yoko)),
//   RULE-032 (header), RULE-039 (width estimate, font floor), RULE-155 (columns), RULE-156 / 157 (blocks, pages), RULE-158 (formula page),
//   RULE-186 (headings, line hierarchy), RULE-187 (不合格 frame), RULE-172 (A4).
// Input page: golden scenario "spec_full_9col_39rows" (synthetic: every cell filled with 'r{row}c{col}', aggregate rows hold values on the first
// column of each aggregate only, exactly like the real rows). Measure = the fake one (full-width = size, half-width = size / 2).
// Unit: 1/100 inch, tolerance 1e-3 (the C# is float32).
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { KEISAN_SHIKI } from "@domain/Report/TanniryoInji";
import { TANNIRYO_LAYOUT, TANNIRYO_PRINT, makeTanniryoLayout, type TanniryoPage } from "../main/index";
import { expectRect, fakeMeasure, lines, loadGolden, near, pageFromJson, rects, scenarioOf, textOf, texts, view } from "./support";

const specPage = (): TanniryoPage => pageFromJson(scenarioOf("spec_full_9col_39rows").page);
const ops = (page: TanniryoPage = specPage()) => makeTanniryoLayout(page, fakeMeasure);
const withHeader = (over: Record<string, unknown>): TanniryoPage => {
  const p = specPage();
  return { ...p, header: { ...p.header, ...over } };
};

/** Rows of the spec example: Top = 171 + 13.5 * row (spec 4.3). */
const TOP = (row: number): number => 171 + 13.5 * row;
const RETSU_HABA = 535 / 9;
const RX = (i: number): number => 252 + RETSU_HABA * i;

describe("constants (L:35-130, T:17-27, 229-236, H:553-558; spec 3.1 / 3.2)", () => {
  it("RULE-172 / 030 / 031 / 039 the 19 dimension constants of spec 3.2 (plus paper, margins and fonts)", () => {
    expect(TANNIRYO_LAYOUT).toEqual({
      A4_TATE_HABA: 827, A4_TATE_TAKASA: 1169, YOHAKU_YOKO: 40, YOHAKU_TATE: 35,
      TITLE_FONT_SIZE: 14, HEADER_FONT_SIZE: 9, HONBUN_FONT_SIZE: 8, HONBUN_FONT_SIZE_MIN: 5,
      TITLE_TAKASA: 36, HEADER_GYO_TAKASA: 16, HEADER_GYO_SU: 4, HEADER_ATO_SUKIMA: 6, MIDASHI_TAKASA: 30, GYO_TAKASA: 13.5,
      TATE_BAIRITSU_MIN: 0.8, ZAIRYO_HABA: 160, TANNI_HABA: 34, BATCH_HABA: 18, RETSU_HABA_MAX: 72, SERU_YOHAKU: 3,
      SHIKI_FONT_SIZE: 7, SHIKI_GYO_TAKASA: 11, SHIKI_MIDASHI_TAKASA: 14, SHIKI_ATO_SUKIMA: 8, SHIKI_RETSU_SU: 2,
      HEADER_KOMOKU_HABA: 56,
    });
  });

  it("RULE-187 / 186 print constants: font, title, line widths, dash, frame, 不合格", () => {
    expect(TANNIRYO_PRINT).toEqual({
      FONT_MEI: "MS Gothic", TITLE: "単位量計量印字記録", TSUZUKI: "（つづき）", WAKU_HABA: 1.2, SEN_HABA: 0.6, TENSEN_HABA: 0.4,
      TENSEN_DASH: [2, 2], FUGOKAKU: "不合格", FUGOKAKU_WAKU_SUKIMA: 1.5, FUGOKAKU_WAKU_HABA: 1,
    });
  });

  it("RULE-158 the 22 formula sentences (spec 3.12) equal KEISAN_SHIKI and the C# literals the reference script checked", () => {
    expect(KEISAN_SHIKI).toHaveLength(22);
    expect([...KEISAN_SHIKI]).toEqual([...loadGolden().shiki]);
    expect(KEISAN_SHIKI[0]).toBe("c 配合計画値：配合情報の単位量");
    expect(KEISAN_SHIKI[21]).toBe("w 逆算した配合値 ＝ v を練量で重み付けした平均を四捨五入");
  });
});

describe("op totals and drawing order of the spec page (T:150-174, spec 3.13)", () => {
  it("RULE-156 / 186 text 501 (hand count in the reference script), line 347, rect 1", () => {
    const o = ops();
    expect([texts(o).length, lines(o).length, rects(o).length]).toEqual([501, 347, 1]);
  });

  it("RULE-156 every text op names the font 'MS Gothic'", () => {
    expect(texts(ops()).every((t) => t.fontName === "MS Gothic")).toBe(true);
  });

  it("RULE-156 order: title, page, company, 12 header items (name, value), 3 + 18 column heads, row texts, then all lines, the frame last of the table, formulas last", () => {
    const v = view(ops());
    expect(v.slice(0, 3).map((o) => o.text)).toEqual(["単位量計量印字記録", "P. 1", "架空生コンクリート株式会社"]);
    expect(v[3]!.text).toBe("出荷日付");
    expect(v[4]!.text).toBe("2026/12/01");
    expect(v[26]!.text).toBe("08:12  08:16");
    expect(v[27]!.text).toBe("材料");
    expect(v[28]!.text).toBe("単位");
    expect(v[29]!.text).toBe("ﾊﾞｯﾁ");
    expect([v[30]!.text, v[31]!.text]).toEqual(["セメント", "C1"]);
    const firstLine = v.findIndex((o) => o.kind === "line");
    const lastRowText = v.map((o, i) => (o.kind === "text" && i < firstLine ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    expect(lastRowText).toBe(firstLine - 1);
    const frame = v.findIndex((o) => o.kind === "rect");
    expect(v.slice(firstLine, frame).every((o) => o.kind === "line")).toBe(true);
    expect(v[frame + 1]!.text).toBe("計算式");
    expect(v.slice(frame + 1).every((o) => o.kind === "text")).toBe(true);
    expect(v.slice(frame + 2).map((o) => o.text)).toEqual([...KEISAN_SHIKI]);
  });
});

describe("title, page, company (T:196-206, spec 3.5)", () => {
  it("RULE-032 title (40,35,747,36) 14pt centered; page 'P. 1' (40,35,747,18) 9pt right; company (40,53,747,18) 9pt right", () => {
    const o = ops();
    const t = textOf(o, "単位量計量印字記録")[0]!;
    expect([expectRect(t, 40, 35, 747, 36, "title"), t.fontSize, t.align]).toEqual([null, 14, "center"]);
    const pg = textOf(o, "P. 1")[0]!;
    expect([expectRect(pg, 40, 35, 747, 18, "page"), pg.fontSize, pg.align]).toEqual([null, 9, "right"]);
    const kaisha = texts(o)[2]!;
    expect([expectRect(kaisha, 40, 53, 747, 18, "company"), kaisha.fontSize, kaisha.align]).toEqual([null, 9, "right"]);
  });

  it("RULE-157 the page number is the page's own number; page 2 of a slip adds '（つづき）' to the title", () => {
    const p = { ...specPage(), pageNo: 7 };
    expect(textOf(ops(p), "P. 7")).toHaveLength(1);
    const cont = ops({ ...p, kekkaPage: 1 });
    expect(textOf(cont, "単位量計量印字記録（つづき）")).toHaveLength(1);
    expect(textOf(cont, "単位量計量印字記録")).toHaveLength(0);
  });

  it("RULE-032 an empty company name draws nothing (DrawMoji returns for empty text)", () => {
    const o = ops({ ...specPage(), kaishaMei: "" });
    expect(texts(o).map((t) => t.text).slice(0, 2)).toEqual(["単位量計量印字記録", "P. 1"]);
    expect(texts(o)[2]!.text).toBe("出荷日付");
  });
});

describe("header: 12 items (spec 3.4): name rect = (x, y, 56, 16), value rect from the name's right edge to item right - 3", () => {
  // [name, value, x, y, valueWidth]   x / y of the item; name rect x..x+56; value rect starts at x + 56
  const ITEMS: readonly (readonly [string, string, number, number, number])[] = [
    ["出荷日付", "2026/12/01", 40, 71, 127.75], ["施工者名", "試験施工株式会社", 226.75, 71, 314.5], ["配合番号", "A04163", 600.25, 71, 127.75],
    ["出荷No", "001-01", 40, 87, 127.75], ["現 場 名", "試験現場ビル新築工事", 226.75, 87, 314.5], ["呼 び 方", "普通 21-15-20 N", 600.25, 87, 127.75],
    ["伝票No", "1", 40, 103, 127.75], ["車    番", "318", 226.75, 103, 127.75], ["製 造 量", "3.75", 413.5, 103, 127.75],
    ["容積割増", "1.015", 600.25, 103, 127.75], ["発 時 刻", "08:20", 226.75, 119, 127.75], ["時    刻", "08:12  08:16", 413.5, 119, 314.5],
  ];
  it.each(ITEMS)("RULE-032 %s: name and value rect, 9pt, left aligned", (name, value, x, y, vw) => {
    const o = ops();
    const n = textOf(o, name);
    const v = textOf(o, value).filter((t) => near(t.y, y) && near(t.x, x + 56));
    expect(n).toHaveLength(1);
    expect(expectRect(n[0], x, y, 56, 16, name)).toBeNull();
    expect(expectRect(v[0], x + 56, y, vw, 16, value)).toBeNull();
    expect([n[0]!.fontSize, n[0]!.align, v[0]!.fontSize, v[0]!.align]).toEqual([9, "left", 9, "left"]);
  });

  it("RULE-032 the row 3 left cell (0 - 0.25) has no item; item order is the table order", () => {
    const o = view(ops());
    expect(o.slice(3, 27).map((t) => t.text).filter((_, i) => i % 2 === 0)).toEqual(ITEMS.map((i) => i[0]));
  });

  it.each([
    ["2026-12-09", "2026/12/09"], ["2026-02-30", "2026-02-30"], ["2026-1-1", "2026-1-1"], ["abc", "abc"], ["2026-12-01x", "2026-12-01x"], ["2028-02-29", "2028/02/29"],
  ])("RULE-032 shipment date '%s' is shown as '%s' (yyyy-MM-dd that is a real date -> yyyy/MM/dd, otherwise unchanged)", (src, shown) => {
    const t = texts(ops(withHeader({ shukkaBi: src })));
    expect(t[4]!.text).toBe(shown);
  });

  it("RULE-032 FormatSuchi: quantity 2 digits, surcharge 3 digits, half away from zero ('3.755' -> '3.76', '1.0155' -> '1.016'); null -> nothing drawn", () => {
    const rounded = texts(ops(withHeader({ seizoRyo: new Dec("3.755"), yosekiWarimashi: new Dec("1.0155") })));
    expect(rounded.some((t) => t.text === "3.76")).toBe(true);
    expect(rounded.some((t) => t.text === "1.016")).toBe(true);
    const none = texts(ops(withHeader({ seizoRyo: null, yosekiWarimashi: null, ruikeiDaisu: null })));
    expect(none.map((t) => t.text)).toContain("製 造 量");
    expect(none.map((t) => t.text)).not.toContain("3.75");
    expect(none.map((t) => t.text)).not.toContain("1.015");
    expect(none.filter((t) => t.x > 200 && t.x < 600 && near(t.y, 103)).map((t) => t.text)).toEqual(["車    番", "318", "製 造 量"]);
  });

  it("RULE-032 batch times are joined by two spaces; no batch -> the name only", () => {
    expect(textOf(ops({ ...specPage(), batchJikoku: ["08:12", "08:16", "08:20"] }), "08:12  08:16  08:20")).toHaveLength(1);
    expect(textOf(ops({ ...specPage(), batchJikoku: [] }), "時    刻")).toHaveLength(1);
  });
});

describe("column heads (T:264-277, spec 3.6)", () => {
  it("RULE-155 left three heads: 材料 (40,141,160,30), 単位 (200,141,34,30), ﾊﾞｯﾁ (234,141,18,30); 8pt centered", () => {
    const o = ops();
    for (const [txt, x, w] of [["材料", 40, 160], ["単位", 200, 34], ["ﾊﾞｯﾁ", 234, 18]] as const) {
      const t = textOf(o, txt)[0]!;
      expect([expectRect(t, x, 141, w, 30, txt), t.fontSize, t.align]).toEqual([null, 8, "center"]);
    }
  });

  it("RULE-030 / 155 column i: upper (RetsuX+3, 141, 53.444, 15) name, lower (…, 156, …) bin symbol; 8pt centered; RetsuHaba = 535/9", () => {
    const o = ops();
    const retsu = specPage().retsu;
    retsu.forEach((r, i) => {
      const up = textOf(o, r.midashi).filter((t) => near(t.x, RX(i) + 3) && near(t.y, 141))[0];
      const lo = textOf(o, r.binKigo).filter((t) => near(t.x, RX(i) + 3) && near(t.y, 156))[0];
      expect([expectRect(up, RX(i) + 3, 141, RETSU_HABA - 6, 15, r.midashi), up?.fontSize, up?.align]).toEqual([null, 8, "center"]);
      expect([expectRect(lo, RX(i) + 3, 156, RETSU_HABA - 6, 15, r.binKigo), lo?.fontSize, lo?.align]).toEqual([null, 8, "center"]);
    });
  });
});

describe("rows: positions and cell rules (H:23-68, spec 3.7 - 3.9, 4.3)", () => {
  it("RULE-156 / 031 39 rows of height 13.5: Top = 171 + 13.5 * row; the last row ends at 697.5 (vertical scale 1: 526.5 <= 963)", () => {
    const o = ops();
    const tanni = texts(o).filter((t) => t.x > 200 && t.x < 233 && t.y >= 171);
    expect(tanni).toHaveLength(36); // 39 rows - Sa, HanteiKijun, Hantei (empty unit)
    const marume = textOf(o, "f 丸め");
    expect(marume.map((t) => t.y)).toEqual([TOP(4)]);
    expect(near(TOP(38) + 13.5, 697.5)).toBe(true);
  });

  it("RULE-186 headings: drawn at the first row of each block, and for each differing row; 24 heading texts, zairyo rect (43, Top, 154, 13.5), left, 8pt", () => {
    const o = texts(ops());
    const heads = o.filter((t) => near(t.x, 43) && t.y >= 171 && t.y < 705 && t.align === "left"); // y < 705: above the formula block (its left column is also at x = 43)
    expect(heads).toHaveLength(24); // 22 blocks + the 2 extra rows of the Sa / criteria / verdict block (their headings differ)
    heads.forEach((h) => expect([h.w, h.h, h.fontSize]).toEqual([154, 13.5, 8]));
    // not drawn: the 2nd batch row of a block whose heading equals the previous row (rows 3, 5, ..., 17, 20, 27, ..., 37); the Sa / criteria / verdict rows differ -> drawn
    const skipped = [3, 5, 7, 9, 11, 13, 15, 17, 20, 27, 29, 31, 33, 35, 37];
    expect(heads.map((h) => h.y)).toEqual([...Array(39).keys()].filter((r) => !skipped.includes(r)).map(TOP));
  });

  it("RULE-186 the second batch row of a block has no heading, but unit and batch number (rows 2 / 3: 'e 容積保証' block)", () => {
    const o = texts(ops());
    expect(o.filter((t) => t.text === "e 容積保証（1.015）")).toHaveLength(1);
    const atRow3 = o.filter((t) => near(t.y, TOP(3)) && t.x < 252);
    expect(atRow3.map((t) => t.text)).toEqual(["kg/m3", "2"]);
  });

  it("RULE-186 sub-heading '(2.00m3)' is drawn right aligned in the heading rect; unit (201.5, Top, 31, 13.5) centered; batch (235.5, Top, 15, 13.5) right", () => {
    const o = texts(ops());
    const sho = o.filter((t) => t.text === "(2.00m3)");
    expect(sho).toHaveLength(2); // j and q rows of batch 1
    expect([expectRect(sho[0], 43, TOP(12), 154, 13.5, "sho"), sho[0]!.align]).toEqual([null, "right"]);
    const unit = o.filter((t) => t.text === "kg" && near(t.y, TOP(12)))[0];
    expect([expectRect(unit, 201.5, TOP(12), 31, 13.5, "unit"), unit!.align]).toEqual([null, "center"]);
    const batch = o.filter((t) => t.text === "1" && near(t.y, TOP(12)) && t.x < 252)[0];
    expect([expectRect(batch, 235.5, TOP(12), 15, 13.5, "batch"), batch!.align]).toEqual([null, "right"]);
  });

  it("RULE-155 / 156 ordinary cells: right aligned, (RetsuX + 3, Top, 53.444, 13.5), 8pt; 306 filled cells in 34 non-aggregate rows", () => {
    const o = texts(ops());
    const cells = o.filter((t) => /^r\d+c\d+$/.test(t.text ?? ""));
    const ordinary = cells.filter((t) => near(t.w, RETSU_HABA - 6));
    expect(ordinary).toHaveLength(306 + 5 * 4); // 34 x 9 plus 4 single columns (0, 1, 7, 8) of the 5 aggregate rows
    const c = textOf(ops(), "r4c2")[0]!;
    expect([expectRect(c, RX(2) + 3, TOP(4), RETSU_HABA - 6, 13.5, "r4c2"), c.align, c.fontSize]).toEqual([null, "right", 8]);
  });

  it("RULE-152 aggregate rows (18, 22, 23, 24, 25): 6 cells; the fine / coarse aggregate cells are merged, centered, width 3 x / 2 x RetsuHaba - 6", () => {
    const o = ops();
    for (const row of [18, 22, 23, 24, 25]) {
      const fine = textOf(o, `r${row}c2`)[0]!;
      const coarse = textOf(o, `r${row}c5`)[0]!;
      expect([expectRect(fine, RX(2) + 3, TOP(row), RETSU_HABA * 3 - 6, 13.5, "fine"), fine.align]).toEqual([null, "center"]);
      expect([expectRect(coarse, RX(5) + 3, TOP(row), RETSU_HABA * 2 - 6, 13.5, "coarse"), coarse.align]).toEqual([null, "center"]);
      expect(textOf(o, `r${row}c0`)[0]!.align).toBe("right");
      expect(textOf(o, `r${row}c7`)[0]!.align).toBe("right");
    }
    expect(texts(o).filter((t) => near(t.w, RETSU_HABA * 3 - 6))).toHaveLength(5);
  });

  it("RULE-152 a row that is not an aggregate row never merges, even if its cells are on aggregate columns", () => {
    const p = specPage();
    const gyo = p.gyo.map((g, i) => (i === 18 ? { ...g, isKetsugo: false, atai: g.atai.map((_, c) => `x${c}`) } : g));
    const t = texts(ops({ ...p, gyo })).filter((o) => near(o.y, TOP(18)) && o.x > 250);
    expect(t).toHaveLength(9);
    expect(t.every((o) => near(o.w, RETSU_HABA - 6) && o.align === "right")).toBe(true);
  });

  it("RULE-156 empty / null cells are not drawn", () => {
    const p = specPage();
    const gyo = p.gyo.map((g, i) => (i === 4 ? { ...g, atai: g.atai.map((a, c) => (c % 2 === 0 ? null : c === 1 ? "" : a)) } : g));
    const t = texts(ops({ ...p, gyo })).filter((o) => near(o.y, TOP(4)) && o.x > 250);
    expect(t.map((o) => o.text)).toEqual(["r4c3", "r4c5", "r4c7"]);
  });
});

describe("不合格 (H:43-79, RULE-187)", () => {
  const withVerdict = (cells: (string | null)[]): TanniryoPage => {
    const p = specPage();
    return { ...p, gyo: p.gyo.map((g, i) => (i === 25 ? { ...g, atai: cells } : g)) };
  };
  const frames = (o: ReturnType<typeof ops>) => rects(o).filter((r) => r.lineWidth === 1);

  it("RULE-187 ordinary column: bold text, right aligned, frame x = cell right - width - 1.5, width + 3, line width 1, centered in the cell", () => {
    const cells = ["不合格", "合格", null, null, null, null, null, null, null];
    const o = ops(withVerdict(cells));
    const t = textOf(o, "不合格")[0]!;
    expect([t.bold, t.align, t.fontSize]).toEqual([true, "right", 8]);
    const w = 3 * 8; // fake measure: 3 full-width characters at 8pt
    const cellRight = RX(0) + 3 + (RETSU_HABA - 6);
    const f = frames(o);
    expect(f).toHaveLength(1);
    expect(near(f[0]!.x, cellRight - w - 1.5)).toBe(true);
    expect(near(f[0]!.w, w + 3)).toBe(true);
    expect(near(f[0]!.y + f[0]!.h / 2, TOP(25) + 13.5 / 2)).toBe(true);
    expect(textOf(o, "合格")[0]!.bold).toBeFalsy();
  });

  it("RULE-187 aggregate cell (merged, centered): frame x = left + (width - text width) / 2 - 1.5", () => {
    const o = ops(withVerdict([null, null, "不合格", null, null, null, null, null, null]));
    const t = textOf(o, "不合格")[0]!;
    expect([t.bold, t.align]).toEqual([true, "center"]);
    const left = RX(2) + 3;
    const width = RETSU_HABA * 3 - 6;
    const f = frames(o)[0]!;
    expect(near(f.x, left + (width - 24) / 2 - 1.5)).toBe(true);
    expect(near(f.w, 27)).toBe(true);
  });

  it("RULE-187 only on a Hantei row and only for the exact text: '不合格' on another row, ' 不合格', '合格', '' get no frame and no bold", () => {
    const p = specPage();
    const onOtherRow = { ...p, gyo: p.gyo.map((g, i) => (i === 24 ? { ...g, atai: ["不合格", null, null, null, null, null, null, null, null] } : g)) };
    expect(frames(ops(onOtherRow))).toHaveLength(0);
    expect(textOf(ops(onOtherRow), "不合格")[0]!.bold).toBeFalsy();
    expect(frames(ops(withVerdict([" 不合格", "不合格 ", "合格", "", null, null, null, null, null])))).toHaveLength(0);
  });

  it("RULE-187 two failures -> two frames in drawing order, each right after its own text", () => {
    const o = view(ops(withVerdict(["不合格", "不合格", null, null, null, null, null, null, null])));
    const idx = o.map((x, i) => (x.text === "不合格" ? i : -1)).filter((i) => i >= 0);
    expect(idx).toHaveLength(2);
    idx.forEach((i) => expect(o[i + 1]!.kind).toBe("rect"));
  });
});

describe("lines (H:85-128, spec 3.11 / 4.3)", () => {
  const horiz = (o: ReturnType<typeof ops>) => lines(o).filter((l) => near(l.x, 40) && near(l.w, 747) && near(l.h, 0) && l.y > 171);
  const ys = (arr: ReturnType<typeof horiz>) => arr.map((l) => l.y);

  it("RULE-186 row separators: 2 thick (1.2) above TanniA (414) and GyakuYoryoHenko (522)", () => {
    const thick = horiz(ops()).filter((l) => l.lineWidth === 1.2);
    expect(ys(thick)).toEqual([414, 522]);
    expect(thick.every((l) => (l.dash ?? null) === null)).toBe(true);
  });

  it("RULE-186 block separators: 19 thin (0.6) solid lines", () => {
    const thin = horiz(ops()).filter((l) => l.lineWidth === 0.6);
    expect(ys(thin)).toEqual([184.5, 198, 225, 252, 279, 306, 333, 360, 387, 427.5, 454.5, 468, 481.5, 549, 576, 603, 630, 657, 684]);
    expect(thin.every((l) => (l.dash ?? null) === null)).toBe(true);
  });

  it("RULE-186 inside a block: 17 dotted lines (0.4, dash [2, 2])", () => {
    const dotted = horiz(ops()).filter((l) => l.lineWidth === 0.4);
    expect(ys(dotted)).toEqual([211.5, 238.5, 265.5, 292.5, 319.5, 346.5, 373.5, 400.5, 441, 495, 508.5, 535.5, 562.5, 589.5, 616.5, 643.5, 670.5]);
    expect(dotted.every((l) => JSON.stringify(l.dash) === "[2,2]")).toBe(true);
  });

  it("RULE-186 the line that starts the aggregate block row (Sa after TanniB) is thin, not thick; between Sa / criteria / verdict dotted", () => {
    const h = horiz(ops());
    expect(h.find((l) => near(l.y, 481.5))!.lineWidth).toBe(0.6);
    expect(h.find((l) => near(l.y, 495))!.lineWidth).toBe(0.4);
  });

  it("RULE-156 three vertical lines at x = 200, 234, 252 from 141 to 697.5 (0.6); column dividers x = RetsuX[1..8]", () => {
    const v = lines(ops()).filter((l) => near(l.w, 0) && l.h > 0);
    for (const x of [200, 234, 252]) {
      const l = v.find((s) => near(s.x, x) && near(s.y, 141))!;
      expect([l.h, l.lineWidth]).toEqual([556.5, 0.6]);
    }
    const heads = v.filter((l) => near(l.y, 141) && l.x > 253);
    expect(heads).toHaveLength(8);
    heads.forEach((l, i) => expect([near(l.x, RX(i + 1)), l.h, l.lineWidth]).toEqual([true, 30, 0.6]));
  });

  it("RULE-152 column dividers per row: not drawn inside an aggregate range on aggregate rows (columns 3, 4 and 6), drawn for column 2 and 5; 297 in total", () => {
    const v = lines(ops()).filter((l) => near(l.w, 0) && l.y >= 171 && l.x > 253);
    expect(v).toHaveLength(297); // 39 x 5 (columns 1, 2, 5, 7, 8) + 34 x 3 (columns 3, 4, 6)
    const inside = (i: number) => v.filter((l) => near(l.x, RX(i)));
    expect(inside(3)).toHaveLength(34);
    expect(inside(4)).toHaveLength(34);
    expect(inside(6)).toHaveLength(34);
    expect(inside(2)).toHaveLength(39);
    expect(inside(5)).toHaveLength(39);
    const rowsWith3 = inside(3).map((l) => l.y);
    [TOP(18), TOP(22), TOP(23), TOP(24), TOP(25)].forEach((t) => expect(rowsWith3.some((y) => near(y, t))).toBe(false));
  });

  it("RULE-156 under the heads: thick line (40,171)-(787,171) width 1.2; frame (40,141,747,556.5) width 1.2", () => {
    const o = ops();
    const under = lines(o).find((l) => near(l.y, 171) && near(l.w, 747))!;
    expect([under.x, under.h, under.lineWidth]).toEqual([40, 0, 1.2]);
    const f = rects(o);
    expect(f).toHaveLength(1);
    expect([expectRect(f[0], 40, 141, 747, 556.5, "frame"), f[0]!.lineWidth]).toEqual([null, 1.2]);
  });
});

describe("formulas (T:179-193, L:239-253, spec 3.12): 22 sentences in 2 columns", () => {
  it("RULE-158 heading '計算式' (40, 705.5, 747, 14) 7pt left; sentence i: column i / 11, row i % 11, x = 43 | 416.5, y = 719.5 + 11 r, 367.5 x 11", () => {
    const o = ops();
    const h = textOf(o, "計算式")[0]!;
    expect([expectRect(h, 40, 705.5, 747, 14, "heading"), h.fontSize, h.align]).toEqual([null, 7, "left"]);
    KEISAN_SHIKI.forEach((s, i) => {
      const t = textOf(o, s)[0]!;
      const x = 43 + 373.5 * Math.floor(i / 11);
      const y = 719.5 + 11 * (i % 11);
      expect([expectRect(t, x, y, 367.5, 11, s), t.fontSize, t.align]).toEqual([null, 7, "left"]);
    });
  });

  it("RULE-158 no formulas are drawn on a page that is not the formula page (second page of a two page slip, formulas on page 2: not on page 1)", () => {
    const s = scenarioOf("batches6_99rows_3col");
    const p0 = makeTanniryoLayout(pageFromJson(s.page, 0), fakeMeasure);
    const p1 = makeTanniryoLayout(pageFromJson(s.page, 1), fakeMeasure);
    expect(textOf(p0, "計算式")).toHaveLength(0);
    expect(textOf(p1, "計算式")).toHaveLength(1);
  });
});

describe("shrinking of text with the fake measure (ChohyoHojo.DrawMoji, spec 3.8; RULE-039)", () => {
  it("RULE-039 a text that fits keeps the font size (<= rect width); one that does not is scaled by width / textWidth", () => {
    // 施工者名 value rect width 314.5, 9pt: 40 full-width = 360 -> 9 * 314.5 / 360
    const t = textOf(ops(withHeader({ sekoshaMei: "あ".repeat(40) })), "あ".repeat(40))[0]!;
    expect(near(t.fontSize!, (9 * 314.5) / 360)).toBe(true);
    const fit = textOf(ops(withHeader({ sekoshaMei: "あ".repeat(34) })), "あ".repeat(34))[0]!; // 306 <= 314.5
    expect(fit.fontSize).toBe(9);
    const edge = textOf(ops(withHeader({ sekoshaMei: "A".repeat(69) })), "A".repeat(69))[0]!; // 69 x 4.5 = 310.5
    expect(edge.fontSize).toBe(9);
  });

  it("RULE-039 floor 5pt where minSize is 5 (header, headings, cells), none for 単位 / column heads (minSize 0)", () => {
    const t = textOf(ops(withHeader({ sekoshaMei: "あ".repeat(200) })), "あ".repeat(200))[0]!;
    expect(t.fontSize).toBe(5);
    const p = specPage();
    const gyo = p.gyo.map((g, i) => (i === 2 ? { ...g, tanni: "kg/m3/長い単位" } : g)); // 6 half + 4 full at 8pt = 56 > 31
    const u = textOf(ops({ ...p, gyo }), "kg/m3/長い単位")[0]!;
    expect(near(u.fontSize!, (8 * 31) / 56)).toBe(true);
    const retsu = p.retsu.map((r, i) => (i === 0 ? { ...r, midashi: "あ".repeat(30) } : r));
    const m = textOf(ops({ ...p, retsu }), "あ".repeat(30))[0]!;
    expect(m.fontSize!).toBeLessThan(5);
  });

  it("RULE-039 long company name (right aligned, width 747, 9pt): 100 full-width characters -> 9 * 747 / 900", () => {
    const t = texts(ops({ ...specPage(), kaishaMei: "会".repeat(100) }))[2]!;
    expect(near(t.fontSize!, (9 * 747) / 900)).toBe(true);
  });
});

describe("scale to fit (L:Keisan, RULE-031 / 039, spec 3.3)", () => {
  it("RULE-031 13 columns: RetsuHaba = 535 / 13, horizontal ratio from the longest estimated text -> cell font 8 * (35.154 / 50), head font 8 * (35.154 / 44.44)", () => {
    const s = scenarioOf("cols13_yoko_shrink");
    const o = makeTanniryoLayout(pageFromJson(s.page), fakeMeasure);
    const cell = textOf(o, "1234.5678")[0]!;
    expect(near(cell.fontSize!, (8 * (535 / 13 - 6)) / 50, 1e-3)).toBe(true);
    const head = textOf(o, "細骨材①")[0]!;
    expect(near(head.fontSize!, (8 * (535 / 13 - 6)) / ((4 * 8 * 100) / 72), 1e-3)).toBe(true);
    expect(near(head.w, 535 / 13 - 6)).toBe(true);
  });

  it("RULE-031 99 rows (6 batches): vertical ratio 0.8 (963 / 1336.5 = 0.72 is floored) -> row height 10.8, font 6.4; slip needs 2 pages", () => {
    const s = scenarioOf("batches6_99rows_3col");
    const o = makeTanniryoLayout(pageFromJson(s.page, 0), fakeMeasure);
    const row0 = textOf(o, "c 配合計画値〔単位量〕")[0]!;
    expect([near(row0.y, 171), near(row0.h, 10.8), near(row0.fontSize!, 6.4)]).toEqual([true, true, true]);
    expect(s.pageSu).toBe(2);
  });

  it("RULE-157 a block that does not fit moves whole to the next page, a block larger than a page splits at the bottom (95-row block: page 1 gets 89 rows, page 2 the other 6)", () => {
    const s = scenarioOf("oversize_block_97rows");
    expect(s.pageSu).toBe(3);
    const kg = (k: number) => textOf(makeTanniryoLayout(pageFromJson(s.page, k), fakeMeasure), "kg/m3").length;
    expect([kg(0), kg(1), kg(2)]).toEqual([1, 89, 7]);
    const third = makeTanniryoLayout(pageFromJson(s.page, 2), fakeMeasure);
    expect(textOf(third, "単位量計量印字記録（つづき）")).toHaveLength(1);
    expect(textOf(third, "w 逆算した配合値〔単位量〕")).toHaveLength(1);
  });

  it("RULE-158 formulas that do not fit under a 65-row table get their own page: page 1 has no table, only title (つづき), header and formulas starting at y = 141", () => {
    const s = scenarioOf("shiki_on_next_page_65rows");
    expect([s.pageSu, s.hyoPageSu, s.shikiPage]).toEqual([2, 1, 1]);
    const p0 = makeTanniryoLayout(pageFromJson(s.page, 0), fakeMeasure);
    const p1 = makeTanniryoLayout(pageFromJson(s.page, 1), fakeMeasure);
    expect(textOf(p0, "計算式")).toHaveLength(0);
    expect(lines(p1)).toHaveLength(0);
    expect(rects(p1)).toHaveLength(0);
    const h = textOf(p1, "計算式")[0]!;
    expect(expectRect(h, 40, 141, 747, 14, "heading")).toBeNull();
    expect(textOf(p1, "材料")).toHaveLength(0);
    expect(textOf(p1, "単位量計量印字記録（つづき）")).toHaveLength(1);
  });

  it("RULE-030 no printed column: RetsuHaba 72, HyoRight 252 (the ﾊﾞｯﾁ head runs to the table's right edge, frame width 212)", () => {
    const o = makeTanniryoLayout(pageFromJson(scenarioOf("no_columns").page), fakeMeasure);
    const b = textOf(o, "ﾊﾞｯﾁ")[0]!;
    expect(expectRect(b, 234, 141, 18, 30, "batch head")).toBeNull();
    expect(near(rects(o)[0]!.w, 212)).toBe(true);
  });

  it("RULE-156 no rows: the table is the heads only (frame bottom = 171), no row lines", () => {
    const o = makeTanniryoLayout(pageFromJson(scenarioOf("no_rows").page), fakeMeasure);
    const f = rects(o)[0]!;
    expect([f.y, near(f.h, 30)]).toEqual([141, true]);
    expect(lines(o).filter((l) => l.y > 171.5)).toHaveLength(0);
  });
});
