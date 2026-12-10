// makeNonyushoLayout(data, measure): DrawOp[] (pure). A5 landscape, 827 x 583 units (1/100 inch), the 75 cells of the spec table.
//   RULE-150 (fixed content and order), RULE-151 (four ratio items), RULE-040 (five proportional yobikata columns),
//   RULE-027 (mix table columns equal width, remarks split by line count), RULE-025 (maker name), RULE-026 (units),
//   RULE-147 (shrink to fit, floor 5 pt), RULE-179 (A5 area and margins), RULE-181 (A5 landscape, one page)
// Oracle: NonyushoLayout.Keisan NL:152-207 and the Add* helpers NL:242-356, NonyushoPrint.DrawPage NP:305-327 (draw order, pens),
// ChohyoHojo.DrawMoji CH:14-32 (shrink), JoinKaisha NL:378, TsukeruTanni NL:384. Coordinates: layoutCells.ts (generated, see its header).
//
// DrawOp shape ASSUMED by these tests (one place to change: the `Op` view type below):
//   { kind: "rect", x, y, w, h, lineWidth }
//   { kind: "line", x1, y1, x2, y2, lineWidth }
//   { kind: "text", x, y, w, h, text, fontName, fontSize, align: "left" | "center" | "right" }   (x..h = the TEXT rectangle = cell inflated by -3 left/right)
// A cell with a frame emits its rect op first, then (only when the text is not empty) its text op: DrawPage NP:313-321.
// fontSize on a text op is the size AFTER shrinking (DrawMoji). The fake measure is fakeMeasure (support.ts).
import { describe, expect, it } from "vitest";
import { makeNonyushoLayout } from "../main/index";
import { ATESAKI_LINE, HYO_RECT, LAYOUT_CELLS, UE_RECT, type CellSrc, type LayoutCell } from "./layoutCells";
import { fakeMeasure, makeData } from "./support";

type Data = ReturnType<typeof makeData>;
interface RectOp { kind: "rect"; x: number; y: number; w: number; h: number; lineWidth: number }
interface LineOp { kind: "line"; x1: number; y1: number; x2: number; y2: number; lineWidth: number }
interface TextOp { kind: "text"; x: number; y: number; w: number; h: number; text: string; fontName: string; fontSize: number; align: "left" | "center" | "right" }
type Op = RectOp | LineOp | TextOp;

const FONT = "MS Gothic"; // NP:24 / TanniryoPrint FONT_MEI
const SIZE = { title: 14, atesaki: 12, komoku: 8, midashi: 7, atai: 9 } as const; // NL:56-60
const ALIGN = { near: "left", center: "center", far: "right" } as const; // StringAlignment Near / Center / Far
const MIN = 5; // NL:62
const THIN = 0.7; // NP:29
const THICK = 1.6; // NP:27
const r4 = (n: number): number => Math.round(n * 1e4) / 1e4; // .NET uses float32; compare sizes to 4 decimals

function layout(data: Data = makeData(), measure = fakeMeasure): Op[] {
  return makeNonyushoLayout(data, measure) as unknown as Op[];
}
const rects = (ops: Op[]): RectOp[] => ops.filter((o): o is RectOp => o.kind === "rect");
const texts = (ops: Op[]): TextOp[] => ops.filter((o): o is TextOp => o.kind === "text");
const lines = (ops: Op[]): LineOp[] => ops.filter((o): o is LineOp => o.kind === "line");
const textAt = (ops: Op[], x: number, y: number): TextOp | undefined => texts(ops).find((t) => t.x === x && t.y === y);

/** The text a cell prints for this data (NL helpers). */
function resolve(src: CellSrc, d: Data): string {
  switch (src.k) {
    case "lit": return src.v;
    case "f": return (d as unknown as Record<string, string>)[src.v] as string;
    case "unit": { const v = (d as unknown as Record<string, string>)[src.v] as string; return v === "" ? "" : v + " m³"; }
    case "join": return [d.kaishaMei, d.kojoMei].filter((s) => s !== "").join("　");
    case "haigoM": return d.haigoRetsu[src.v]?.midashi ?? "";
    case "haigoA": return d.haigoRetsu[src.v]?.atai ?? "";
    case "biko": return d.biko[src.v] ?? "";
  }
}

/** Expected op list, in draw order, built from the generated cell table (DrawPage NP:313-327). */
function expectedOps(d: Data): Op[] {
  const ops: Op[] = [];
  for (const c of LAYOUT_CELLS) {
    if (c.waku) ops.push({ kind: "rect", x: c.x, y: c.y, w: c.w, h: c.h, lineWidth: THIN });
    const text = resolve(c.src, d);
    if (text === "") continue;
    const w = c.w - 6;
    const haba = fakeMeasure(text, FONT, SIZE[c.shurui]);
    const fontSize = haba <= w ? SIZE[c.shurui] : Math.max(MIN, (SIZE[c.shurui] * w) / haba);
    ops.push({ kind: "text", x: c.x + 3, y: c.y, w, h: c.h, text, fontName: FONT, fontSize, align: ALIGN[c.align] });
  }
  ops.push({ kind: "rect", x: HYO_RECT[0], y: HYO_RECT[1], w: HYO_RECT[2], h: HYO_RECT[3], lineWidth: THICK });
  ops.push({ kind: "rect", x: UE_RECT[0], y: UE_RECT[1], w: UE_RECT[2], h: UE_RECT[3], lineWidth: THICK });
  ops.push({ kind: "line", x1: ATESAKI_LINE[0], y1: ATESAKI_LINE[1], x2: ATESAKI_LINE[2], y2: ATESAKI_LINE[3], lineWidth: THIN });
  return ops;
}
const norm = (ops: Op[]): unknown[] => ops.map((o) => (o.kind === "text" ? { ...o, fontSize: r4(o.fontSize) } : o));

describe("RULE-150/181 the whole page for example 1 (spec 4.2, 4.3)", () => {
  it("75 cells in the spec table; 71 are framed", () => {
    expect(LAYOUT_CELLS).toHaveLength(75);
    expect(LAYOUT_CELLS.filter((c) => c.waku)).toHaveLength(71); // not framed: T1, A1, B1, B2
  });

  it("the op list equals the expected list op for op, in draw order", () => {
    expect(norm(layout())).toEqual(norm(expectedOps(makeData())));
  });

  it("op counts for example 1: 73 rects (71 cell frames + 2 thick), 64 texts, 1 line = 138", () => {
    const ops = layout();
    expect([rects(ops).length, texts(ops).length, lines(ops).length, ops.length]).toEqual([73, 64, 1, 138]);
  });

  it("the last three ops: thick table frame, thick top-right frame, thin underline of the addressee (NP:323-326)", () => {
    const ops = layout();
    expect(ops.slice(-3)).toEqual([
      { kind: "rect", x: 35, y: 122, w: 757, h: 280, lineWidth: 1.6 },
      { kind: "rect", x: 532, y: 70, w: 260, h: 44, lineWidth: 1.6 },
      { kind: "line", x1: 35, y1: 114, x2: 512, y2: 114, lineWidth: 0.7 },
    ]);
  });

  it("every cell frame is thin 0.7; the first op is the title text (unframed), the second the frame of 'No.'", () => {
    const ops = layout();
    expect(ops[0]).toMatchObject({ kind: "text", x: 38, y: 30, w: 751, h: 36, text: "レディーミクストコンクリート納入書", fontSize: 14, align: "center" });
    expect(ops[1]).toEqual({ kind: "rect", x: 532, y: 70, w: 90, h: 22, lineWidth: 0.7 });
    expect(rects(ops).slice(0, -2).every((r) => r.lineWidth === 0.7)).toBe(true);
  });

  it("all text uses font 'MS Gothic' and sizes 14 / 12 / 8 / 7 / 9 pt (no shrink needed for example 1)", () => {
    const t = texts(layout());
    expect(new Set(t.map((x) => x.fontName))).toEqual(new Set([FONT]));
    expect(new Set(t.map((x) => x.fontSize))).toEqual(new Set([14, 12, 8, 7, 9]));
  });
});

describe("RULE-150/151/040/027 each cell: rectangle, text rectangle (-3 left and right), alignment, font size", () => {
  const ops = layout();
  it.each(LAYOUT_CELLS.map((c) => [c.id, c] as const))("%s", (_id: string, c: LayoutCell) => {
    const d = makeData();
    const text = resolve(c.src, d);
    if (c.waku) {
      expect(rects(ops)).toContainEqual({ kind: "rect", x: c.x, y: c.y, w: c.w, h: c.h, lineWidth: 0.7 });
    }
    const t = textAt(ops, c.x + 3, c.y);
    if (text === "") {
      // an empty text is not drawn (CH:16). Bw shares its position with B1 (drawn on top of Bw's frame), so it cannot be checked by position.
      if (c.id !== "Bw") expect(t).toBeUndefined();
    } else {
      expect(t).toMatchObject({ w: c.w - 6, h: c.h, text, fontName: FONT, fontSize: SIZE[c.shurui], align: ALIGN[c.align] });
    }
  });

  it("RULE-040 yobikata columns split 637 in the ratio 150:100:100:137:150 = 1:1 (x = 155, 305, 405, 505, 642; last column ends at 792)", () => {
    const m = rects(ops).filter((r) => r.y === 234 && r.h === 22);
    expect(m.map((r) => [r.x, r.w])).toEqual([[155, 150], [305, 100], [405, 100], [505, 137], [642, 150]]);
  });

  it("RULE-027 the 13 mix columns are 49 wide from x = 155 (last ends at 792); headings y=284 h=22, values y=306 h=28", () => {
    const head = rects(ops).filter((r) => r.y === 284 && r.h === 22);
    const val = rects(ops).filter((r) => r.y === 306 && r.h === 28);
    expect(head.map((r) => r.x)).toEqual([155, 204, 253, 302, 351, 400, 449, 498, 547, 596, 645, 694, 743]);
    expect(head.every((r) => r.w === 49)).toBe(true);
    expect(val.map((r) => [r.x, r.w])).toEqual(head.map((r) => [r.x, 49]));
  });

  it("RULE-151 four ratio pairs of 189.25: names 120 wide at x = 35, 224.25, 413.5, 602.75; values 69.25 wide", () => {
    const names = rects(ops).filter((r) => r.y === 334 && r.w === 120);
    const values = rects(ops).filter((r) => r.y === 334 && r.w === 69.25);
    expect(names.map((r) => r.x)).toEqual([35, 224.25, 413.5, 602.75]);
    expect(values.map((r) => r.x)).toEqual([155, 344.25, 533.5, 722.75]);
  });

  it("RULE-150 the stamp frames at the bottom right: 荷受職員認印 x=572, 出荷係 x=682 (110 wide), header 18 high at y=412, stamp area 50 high at y=430", () => {
    expect(rects(ops)).toContainEqual({ kind: "rect", x: 572, y: 430, w: 110, h: 50, lineWidth: 0.7 });
    expect(textAt(ops, 575, 412)).toMatchObject({ text: "荷受職員認印", align: "center", fontSize: 8 });
    expect(textAt(ops, 685, 412)).toMatchObject({ text: "出荷係", align: "center", fontSize: 8 });
  });
});

describe("RULE-025/026 maker name and units (JoinKaisha NL:378, TsukeruTanni NL:384)", () => {
  const at = (d: Data) => textAt(layout(d), 158, 122)?.text; // R1a
  it.each([
    [{ kaishaMei: "架空生コンクリート株式会社", kojoMei: "架空工場" }, "架空生コンクリート株式会社　架空工場"], // U+3000
    [{ kaishaMei: "架空生コンクリート株式会社", kojoMei: "" }, "架空生コンクリート株式会社"],
    [{ kaishaMei: "", kojoMei: "架空工場" }, "架空工場"],
    [{ kaishaMei: "", kojoMei: "" }, undefined], // empty -> no text op
  ])("company/plant %j -> %j", (over, expected) => {
    expect(at(makeData(over))).toBe(expected);
  });

  it("volumes get ' m³' (a half-width space and U+00B3); an empty volume stays empty (no ' m³')", () => {
    const ops = layout(makeData({ nonyuYoseki: "3.50", ruikei: "7.25" }));
    expect(textAt(ops, 158, 206)?.text).toBe("3.50 m³");
    expect(textAt(ops, 398, 206)?.text).toBe("7.25 m³");
    const blank = layout(makeData({ nonyuYoseki: "", ruikei: "" }));
    expect(textAt(blank, 158, 206)).toBeUndefined();
    expect(textAt(blank, 398, 206)).toBeUndefined();
    expect(rects(blank)).toContainEqual({ kind: "rect", x: 155, y: 206, w: 150, h: 28, lineWidth: 0.7 }); // the frame stays
  });

  it("the addressee text is printed as given (the ' 殿' is added by getNonyushoData)", () => {
    expect(textAt(layout(makeData({ atesaki: " 殿" })), 38, 70)?.text).toBe(" 殿");
  });
});

describe("RULE-147 shrink to fit (ChohyoHojo.DrawMoji CH:14-32): size = max(5, size * rectWidth / textWidth), only when the text is wider", () => {
  const shaBan = (s: string) => textAt(layout(makeData({ shaBan: s })), 158, 178); // text rect width 150 - 6 = 144

  it("16 full-width chars = 144 = the rect width -> NOT shrunk (boundary: width <= rect)", () => {
    expect(shaBan("あ".repeat(16))?.fontSize).toBe(9);
  });

  it("17 full-width chars = 153 > 144 -> 9 * 144 / 153 = 8.4706; the text itself is unchanged and not wrapped", () => {
    const t = shaBan("あ".repeat(17));
    expect(r4(t?.fontSize ?? 0)).toBe(8.4706);
    expect(t?.text).toBe("あ".repeat(17));
  });

  it("half-width counts half: 32 half-width chars = 144 -> not shrunk; 33 -> 9 * 144 / 148.5 = 8.7273", () => {
    expect(shaBan("1".repeat(32))?.fontSize).toBe(9);
    expect(r4(shaBan("1".repeat(33))?.fontSize ?? 0)).toBe(8.7273);
  });

  it("the place (rect width 631): 80 full-width chars = 720 -> 9 * 631 / 720 = 7.8875", () => {
    const t = textAt(layout(makeData({ nonyuBasho: "あ".repeat(80) })), 158, 150);
    expect(r4(t?.fontSize ?? 0)).toBe(7.8875);
  });

  it("the floor: 200 full-width chars would give 3.155 pt -> 5 pt, still one text op with the whole text (no wrap, no ellipsis)", () => {
    const ops = layout(makeData({ nonyuBasho: "あ".repeat(200) }));
    const t = textAt(ops, 158, 150);
    expect(t?.fontSize).toBe(5);
    expect(t?.text).toBe("あ".repeat(200));
    expect(texts(ops).filter((x) => x.y === 150 && x.x === 158)).toHaveLength(1);
  });

  it("a mix value cell (rect width 49 - 6 = 43): '1234567' (31.5) fits; '12345678901' (49.5) -> 9 * 43 / 49.5 = 7.8182; alignment stays right", () => {
    const withAtai = (a: string) => {
      const d = makeData();
      return layout({ ...d, haigoRetsu: d.haigoRetsu.map((c, i) => (i === 0 ? { ...c, atai: a } : c)) });
    };
    expect(textAt(withAtai("1234567"), 158, 306)?.fontSize).toBe(9);
    const t = textAt(withAtai("12345678901"), 158, 306);
    expect(r4(t?.fontSize ?? 0)).toBe(7.8182);
    expect(t?.align).toBe("right");
  });

  it("the shrink starts from the cell's own base size: a heading (7 pt) of 26 half-width chars = 91 > 43 -> 3.307 -> floor 5", () => {
    const d = makeData();
    const ops = layout({ ...d, haigoRetsu: d.haigoRetsu.map((c, i) => (i === 0 ? { ...c, midashi: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" } : c)) });
    expect(textAt(ops, 158, 284)?.fontSize).toBe(5);
  });

  it("the addressee (12 pt, rect 471): 40 full-width chars = 480 -> 12 * 471 / 480 = 11.775", () => {
    expect(r4(textAt(layout(makeData({ atesaki: "あ".repeat(40) })), 38, 70)?.fontSize ?? 0)).toBe(11.775);
  });

  it("the measure is asked with the font name 'MS Gothic' and the base size, never for an empty text", () => {
    const calls: [string, string, number][] = [];
    layout(makeData(), (t, f, s) => (calls.push([t, f, s]), fakeMeasure(t, f, s)));
    expect(calls.length).toBe(64); // one per drawn text
    expect(calls.every(([t, f, s]) => t !== "" && f === FONT && [14, 12, 8, 7, 9].includes(s))).toBe(true);
  });

  it("the measure decides: a measure that returns 0 never shrinks; one that returns 10000 shrinks everything to the 5 pt floor", () => {
    expect(texts(layout(makeData(), () => 0)).map((t) => t.fontSize)).toEqual(texts(layout()).map((t) => t.fontSize));
    expect(texts(layout(makeData(), () => 10000)).every((t) => t.fontSize === 5)).toBe(true);
  });
});

describe("RULE-027 variable counts handled by the layout formulas (not reachable from getNonyushoData, which always gives 13 columns / 2 remark lines)", () => {
  it("remarks: 2 lines = 20 high each; the frame cell Bw (362, 40 high) has no text; B1 / B2 are text only (no frame)", () => {
    const ops = layout(makeData({ biko: ["配合の種別: 標準配合", "夏場配合"] }));
    expect(textAt(ops, 158, 362)).toMatchObject({ w: 631, h: 20, text: "配合の種別: 標準配合", align: "left" });
    expect(textAt(ops, 158, 382)).toMatchObject({ w: 631, h: 20, text: "夏場配合" });
    expect(rects(ops).filter((r) => r.y === 362 && r.x === 155)).toEqual([{ kind: "rect", x: 155, y: 362, w: 637, h: 40, lineWidth: 0.7 }]);
    expect(rects(ops).filter((r) => r.y === 382)).toEqual([]);
  });

  it("remarks: 1 line -> 40 high; 4 lines -> 10 high at y = 362, 372, 382, 392; 0 lines -> frames only", () => {
    expect(textAt(layout(makeData({ biko: ["a"] })), 158, 362)).toMatchObject({ h: 40 });
    const four = layout(makeData({ biko: ["a", "b", "c", "d"] }));
    expect([362, 372, 382, 392].map((y) => textAt(four, 158, y)?.h)).toEqual([10, 10, 10, 10]);
    const none = layout(makeData({ biko: [] }));
    expect(texts(none).filter((t) => t.y >= 362 && t.y < 402).map((t) => t.text)).toEqual(["備考"]);
  });

  it("2 mix columns: each 318.5 wide (x = 155 and 473.5, the last ends at 792)", () => {
    const d = makeData();
    const ops = layout({ ...d, haigoRetsu: [{ midashi: "水", atai: "1" }, { midashi: "砂", atai: "2" }] });
    expect(rects(ops).filter((r) => r.y === 284 && r.h === 22).map((r) => [r.x, r.w])).toEqual([[155, 318.5], [473.5, 318.5]]);
  });

  it("0 mix columns: only the 120-wide '配合表(kg/m³)' cell is made, no heading/value cells", () => {
    const ops = layout({ ...makeData(), haigoRetsu: [] });
    expect(rects(ops).filter((r) => r.y === 284)).toEqual([{ kind: "rect", x: 35, y: 284, w: 120, h: 50, lineWidth: 0.7 }]);
    expect(rects(ops).filter((r) => r.y === 306)).toEqual([]);
  });
});
