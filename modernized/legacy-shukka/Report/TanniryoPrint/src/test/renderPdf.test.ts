// renderTanniryoPdf(pages, options): Promise<Uint8Array> (pdfkit + a Japanese font). The look is NOT tested (nobody can see the PDF here).
// Pinned: '%PDF' header, one PDF page per TanniryoPage, A4 portrait, the font lookup order and the clear error when no font is found.
//   RULE-172 (A4 paper), RULE-157 (one PDF page per print page). No rule card describes PDF generation of this report
//   (RULE-174 / 180 / 182 belong to the delivery note), so the font / error tests are named RULE-なし(PDF).
// Font: options.fontPath, else env SHUKKA_FONT_PATH, else a search of the Windows font folder (MS Gothic etc.). These tests need a real
// Japanese font file: SHUKKA_FONT_PATH, or C:\Windows\Fonts\msgothic.ttc. If neither exists the tests FAIL with an explanation (never skip).
// Needs the dependency pdfkit (+ @types/pdfkit) in the root package.json (not installed yet).
import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeTanniryoPages, renderTanniryoPdf } from "../main/index";
import { jokenOf, sampleDb } from "./support";

const WINDOWS_FONT = "C:\\Windows\\Fonts\\msgothic.ttc";

function fontForTests(): string {
  const env = process.env["SHUKKA_FONT_PATH"];
  if (env !== undefined && env !== "" && existsSync(env)) return env;
  if (existsSync(WINDOWS_FONT)) return WINDOWS_FONT;
  throw new Error(`No Japanese font for the PDF tests: set SHUKKA_FONT_PATH to a .ttf / .ttc file (looked for ${WINDOWS_FONT}). This is a failure, not a skip.`);
}

const text = (bytes: Uint8Array): string => Buffer.from(bytes).toString("latin1");
const pageCount = (bytes: Uint8Array): number => (text(bytes).match(/\/Type \/Page\b/g) ?? []).length;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("renderTanniryoPdf", () => {
  it("RULE-157 two slips -> '%PDF' header, a Uint8Array, 2 PDF pages", async () => {
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01"));
    expect(pages).toHaveLength(2);
    const bytes = await renderTanniryoPdf(pages, { fontPath: fontForTests() });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(text(bytes).startsWith("%PDF")).toBe(true);
    expect(pageCount(bytes)).toBe(2);
  });

  it("RULE-157 all 36 sample slips -> 36 PDF pages", async () => {
    const pages = makeTanniryoPages(sampleDb(), { shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-07", shukkaNoFrom: "", shukkaNoTo: "", isKijunInji: true });
    expect(pages).toHaveLength(36);
    expect(pageCount(await renderTanniryoPdf(pages, { fontPath: fontForTests() }))).toBe(36);
  });

  it("RULE-172 every page is A4 portrait (595.28 x 841.89 pt, +-0.5)", async () => {
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01", false));
    const boxes = [...text(await renderTanniryoPdf(pages, { fontPath: fontForTests() })).matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
    expect(boxes).toHaveLength(2);
    for (const b of boxes) {
      expect([Number(b[1]), Number(b[2])]).toEqual([0, 0]);
      expect(Math.abs(Number(b[3]) - 595.28)).toBeLessThan(0.5);
      expect(Math.abs(Number(b[4]) - 841.89)).toBeLessThan(0.5);
    }
  });

  it("RULE-なし(PDF) the font may come from the environment variable SHUKKA_FONT_PATH when no option is given", async () => {
    vi.stubEnv("SHUKKA_FONT_PATH", fontForTests());
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01"));
    expect(pageCount(await renderTanniryoPdf(pages, {}))).toBe(2);
  });

  it("RULE-なし(PDF) SHUKKA_FONT_PATH points to a missing file -> rejects with an Error that names the variable and the path (no silent fallback)", async () => {
    const missing = "Z:\\no-such-dir\\no-such-font.ttc";
    vi.stubEnv("SHUKKA_FONT_PATH", missing);
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01"));
    const error = await renderTanniryoPdf(pages, {}).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("SHUKKA_FONT_PATH");
    expect((error as Error).message).toContain(missing);
  });

  it("RULE-なし(PDF) options.fontPath to a missing file -> rejects with an Error naming the path (options win over the environment)", async () => {
    vi.stubEnv("SHUKKA_FONT_PATH", fontForTests());
    const missing = "Z:\\no-such-dir\\other-font.ttf";
    const pages = makeTanniryoPages(sampleDb(), jokenOf("2026-12-01", "001-01"));
    const error = await renderTanniryoPdf(pages, { fontPath: missing }).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain(missing);
  });
});
