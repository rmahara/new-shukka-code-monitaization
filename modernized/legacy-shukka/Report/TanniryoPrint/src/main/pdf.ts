import PDFDocument from "pdfkit";
import { TANNIRYO_PRINT as P } from "./constants";
import { resolveFont } from "./fontPath";
import { makeTanniryoLayout } from "./layout";
import { createPdfMeasure, FONT_FAMILY, PT_PER_UNIT } from "./measure";
import type { DrawOp, TanniryoPage } from "./types";

// 印字データ → PDF(pdfkit)。レガシーは PrintDocument(プリンター・プレビュー)で、PDF の出力はない。

/** A4 縦(pt) */
const A4_PT: [number, number] = [595.28, 841.89];
const BOLD_STROKE_PT = 0.25;

export interface PdfOptions {
  /** フォントファイル(.ttf / .ttc)。なければ環境変数 SHUKKA_FONT_PATH、それもなければ Windows のフォント */
  readonly fontPath?: string;
}

const u = (v: number): number => v * PT_PER_UNIT;

function drawText(doc: PDFKit.PDFDocument, op: Extract<DrawOp, { kind: "text" }>): void {
  doc.font(FONT_FAMILY).fontSize(op.fontSize);
  const width = doc.widthOfString(op.text);
  const boxX = u(op.x);
  const boxW = u(op.w);
  const x = op.align === "left" ? boxX : op.align === "center" ? boxX + (boxW - width) / 2 : boxX + boxW - width;
  const y = u(op.y) + (u(op.h) - doc.currentLineHeight()) / 2;
  if (op.bold === true) {
    // MS ゴシックには太字がないので、文字の輪郭を重ねて太く見せる
    doc.save().lineWidth(BOLD_STROKE_PT).strokeColor("black").fillColor("black");
    doc.text(op.text, x, y, { lineBreak: false, fill: true, stroke: true });
    doc.restore();
    return;
  }
  doc.fillColor("black").text(op.text, x, y, { lineBreak: false });
}

function drawLine(doc: PDFKit.PDFDocument, op: Extract<DrawOp, { kind: "line" }>): void {
  const width = u(op.lineWidth);
  doc.save().lineWidth(width).strokeColor("black");
  // GDI+ の DashPattern は線の太さの倍数
  if (op.dash !== undefined) doc.dash(op.dash[0] * width, { space: op.dash[1] * width });
  doc.moveTo(u(op.x), u(op.y)).lineTo(u(op.x + op.w), u(op.y + op.h)).stroke();
  doc.restore();
}

function drawOp(doc: PDFKit.PDFDocument, op: DrawOp): void {
  if (op.kind === "text") return drawText(doc, op);
  if (op.kind === "line") return drawLine(doc, op);
  doc.save().lineWidth(u(op.lineWidth)).strokeColor("black").rect(u(op.x), u(op.y), u(op.w), u(op.h)).stroke().restore();
}

function collect(doc: PDFKit.PDFDocument): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
  });
}

/** ページ(1 ページ 1 PDF ページ。A4 縦)を PDF にする。ページが 0 件ならエラー。フォントが見つからなければエラー */
export async function renderTanniryoPdf(pages: readonly TanniryoPage[], options: PdfOptions = {}): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error("出力するページがありません。");
  const font = resolveFont(options.fontPath);
  const doc = new PDFDocument({ size: A4_PT, margin: 0, autoFirstPage: false, info: { Title: P.TITLE } });
  const done = collect(doc);
  try {
    doc.registerFont(FONT_FAMILY, font.path, font.face);
    const measure = createPdfMeasure(doc);
    for (const page of pages) {
      doc.addPage({ size: A4_PT, margin: 0 });
      makeTanniryoLayout(page, measure).forEach((op) => drawOp(doc, op));
    }
  } catch (error) {
    doc.end();
    await done.catch(() => undefined);
    throw error instanceof Error ? error : new Error(String(error));
  }
  doc.end();
  return done;
}
