// renderNonyushoPdf(ops, options): Promise<Uint8Array> (pdfkit + a Japanese font). The LOOK of the PDF is not tested (decision: nobody can
// view it here). Pinned: magic bytes, exactly 1 page, A5 landscape page size, empty text does not throw, a missing font is a clear error.
//   RULE-181 (A5 landscape, one page per slip), RULE-179 (A5 area), RULE-150
// Oracle: NonyushoPrint.cs NP:54-58,276-293 (Landscape, A5, HasMorePages = false), NL:42-44 (827 x 583), ChohyoHojo.SetYoshi CH:51-68.
//
// ASSUMED (to be created in ../main): options = { fontPath?: string }. Font search order: options.fontPath, else env SHUKKA_FONT_PATH,
// else Windows MS Gothic (C:\Windows\Fonts\msgothic.ttc). An explicit path (option or env) that does not exist is an ERROR, never a silent
// fallback to another font. The error message names SHUKKA_FONT_PATH and the path that was tried.
//
// These tests need a real font. If none is found the success tests FAIL (not skip): on a machine without MS Gothic set SHUKKA_FONT_PATH
// to any CJK .ttf/.ttc. Needs the packages `pdfkit` and `@types/pdfkit` (not yet in package.json).
import { afterEach, describe, expect, it } from "vitest";
import { makeNonyushoLayout, renderNonyushoPdf } from "../main/index";
import { fakeMeasure, makeData } from "./support";

const MISSING_FONT = "Z:\\no-such-dir\\no-such-font.ttc";
const ENV = "SHUKKA_FONT_PATH";
const savedEnv = process.env[ENV];

afterEach(() => {
  if (savedEnv === undefined) delete process.env[ENV];
  else process.env[ENV] = savedEnv;
});

const latin1 = (b: Uint8Array): string => Buffer.from(b).toString("latin1");
const pageCount = (pdf: string): number => (pdf.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
function mediaBox(pdf: string): [number, number] {
  const m = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(pdf);
  if (!m) throw new Error("no /MediaBox in the PDF");
  return [Number(m[1]), Number(m[2])];
}

describe("RULE-181 renderNonyushoPdf: the file", () => {
  it("a real slip (138 ops) -> starts with %PDF, ends with %%EOF, 1 page", async () => {
    const bytes = await renderNonyushoPdf(makeNonyushoLayout(makeData(), fakeMeasure), {});
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x25, 0x50, 0x44, 0x46]); // "%PDF"
    const pdf = latin1(bytes);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(pageCount(pdf)).toBe(1);
    expect(pdf).toMatch(/\/Count 1\b/);
  });

  it("A5 landscape: 595.28 x 419.53 pt (or the 827 x 583 conversion 595.44 x 419.76); width > height; tolerance 0.5 pt", async () => {
    const [w, h] = mediaBox(latin1(await renderNonyushoPdf(makeNonyushoLayout(makeData(), fakeMeasure), {})));
    expect(Math.abs(w - 595.28)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(h - 419.53)).toBeLessThanOrEqual(0.5 + 0.25);
    expect(w).toBeGreaterThan(h);
  });

  it("no ops at all -> still a 1-page PDF", async () => {
    const pdf = latin1(await renderNonyushoPdf([], {}));
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pageCount(pdf)).toBe(1);
  });

  it("a slip whose texts are all empty (frames only) does not throw", async () => {
    const empty = makeData({
      atesaki: "", nonyuBi: "", denpyoNo: "", kaishaMei: "", kojoMei: "", nonyuBasho: "", shaBan: "", hatsuJikoku: "", nonyuYoseki: "", ruikei: "",
      yobikataKigo: "", yobiKyodo: "", slump: "", saidaiSunpo: "", cementKigo: "", mizuCementHi: "", saikotsuzaiRitsu: "", biko: ["", ""],
      haigoRetsu: makeData().haigoRetsu.map((c) => ({ ...c, atai: "" })),
    });
    const pdf = latin1(await renderNonyushoPdf(makeNonyushoLayout(empty, fakeMeasure), {}));
    expect(pageCount(pdf)).toBe(1);
  });

  it("a text op whose text is '' does not throw (rect and text op kinds mixed)", async () => {
    const ops = [
      { kind: "rect", x: 35, y: 122, w: 120, h: 28, lineWidth: 0.7 },
      { kind: "text", x: 38, y: 122, w: 114, h: 28, text: "", fontName: "MS Gothic", fontSize: 9, align: "left" },
      { kind: "line", x1: 35, y1: 114, x2: 512, y2: 114, lineWidth: 0.7 },
    ];
    await expect(renderNonyushoPdf(ops as never, {})).resolves.toBeInstanceOf(Uint8Array);
  });

  it("many slips rendered one after another give independent 1-page PDFs", async () => {
    const a = await renderNonyushoPdf(makeNonyushoLayout(makeData({ denpyoNo: "1" }), fakeMeasure), {});
    const b = await renderNonyushoPdf(makeNonyushoLayout(makeData({ denpyoNo: "2" }), fakeMeasure), {});
    expect(pageCount(latin1(a))).toBe(1);
    expect(pageCount(latin1(b))).toBe(1);
  });
});

describe("a missing font is a clear error (never a blank or garbled PDF)", () => {
  it("options.fontPath that does not exist -> rejects; the message names SHUKKA_FONT_PATH and the path", async () => {
    const err = await renderNonyushoPdf([], { fontPath: MISSING_FONT }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(Error);
    const message = (err as Error).message;
    expect(message).toContain(ENV);
    expect(message).toContain(MISSING_FONT);
  });

  it("env SHUKKA_FONT_PATH that does not exist -> rejects the same way (no fallback to another font)", async () => {
    process.env[ENV] = MISSING_FONT;
    const err = await renderNonyushoPdf([], {}).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain(MISSING_FONT);
  });
});
