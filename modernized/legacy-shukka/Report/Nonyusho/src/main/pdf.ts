import PDFDocument from "pdfkit";
import { A5_YOKO_HABA, A5_YOKO_TAKASA, UNIT_TO_PT } from "./constants";
import { resolveFontPath, useFont } from "./font";
import { makeNonyushoLayout } from "./layout";
import { createPdfMeasure } from "./measure";
import type { DrawOp, NonyushoData, PdfOptions, TextOp } from "./types";

// 描画の指示(DrawOp)を PDF にする。レガシーは PrintDocument + Microsoft Print to PDF(NonyushoPrint.ShutsuryokuPdf)。
// A5 横の 1 ページ。座標は 1/100 インチ → ポイント(x 0.72)。

type Doc = InstanceType<typeof PDFDocument>;

const pt = (unit: number): number => unit * UNIT_TO_PT;

function drawText(doc: Doc, op: TextOp): void {
  doc.fontSize(op.fontSize);
  const haba = doc.widthOfString(op.text);
  const x = pt(op.x);
  const w = pt(op.w);
  const left = op.align === "left" ? x : op.align === "center" ? x + (w - haba) / 2 : x + w - haba;
  const top = pt(op.y) + (pt(op.h) - doc.currentLineHeight()) / 2; // 縦は中央
  doc.fillColor("black").text(op.text, left, top, { lineBreak: false });
}

function drawOp(doc: Doc, op: DrawOp): void {
  if (op.kind === "rect") {
    doc.lineWidth(pt(op.lineWidth)).rect(pt(op.x), pt(op.y), pt(op.w), pt(op.h)).stroke("black");
  } else if (op.kind === "line") {
    doc.lineWidth(pt(op.lineWidth)).moveTo(pt(op.x1), pt(op.y1)).lineTo(pt(op.x2), pt(op.y2)).stroke("black");
  } else {
    drawText(doc, op);
  }
}

/** 描画の指示から A5 横 1 ページの PDF を作る。フォントがなければ(明示したパスがなければ)例外。 */
export async function renderNonyushoPdf(ops: readonly DrawOp[], options: PdfOptions = {}): Promise<Uint8Array> {
  const fontPath = resolveFontPath(options);
  const doc = new PDFDocument({ size: [pt(A5_YOKO_HABA), pt(A5_YOKO_TAKASA)], margin: 0 });
  const chunks: Buffer[] = [];
  const done = new Promise<Uint8Array>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
  });
  try {
    useFont(doc, fontPath);
    for (const op of ops) {
      drawOp(doc, op);
    }
  } finally {
    doc.end();
  }
  return done;
}

/** 1 伝票分のデータから PDF を作る(実フォントで測って縮小を決める)。 */
export function makeNonyushoPdf(data: NonyushoData, options: PdfOptions = {}): Promise<Uint8Array> {
  return renderNonyushoPdf(makeNonyushoLayout(data, createPdfMeasure(options)), options);
}
