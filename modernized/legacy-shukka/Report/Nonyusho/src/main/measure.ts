import PDFDocument from "pdfkit";
import { UNIT_TO_PT } from "./constants";
import { resolveFontPath, useFont } from "./font";
import type { Measure, PdfOptions } from "./types";

// 文字の実寸の測定(pdfkit のフォントの幅)。レガシー: ChohyoHojo.Hakaru (g.MeasureString, GenericTypographic)

const measureByPath = new Map<string, Measure>();

/**
 * 実フォントで文字の幅を測る関数を作る。戻り値はレイアウトの単位(1/100 インチ。pdfkit はポイントで返すので 100/72 倍)。
 * フォントの指定は renderNonyushoPdf と同じ(fontPath → SHUKKA_FONT_PATH → Windows のフォント)。同じフォントは使い回す。
 */
export function createPdfMeasure(options: PdfOptions = {}): Measure {
  const path = resolveFontPath(options);
  const cached = measureByPath.get(path);
  if (cached !== undefined) {
    return cached;
  }
  const doc = new PDFDocument({ autoFirstPage: false });
  useFont(doc, path);
  const measure: Measure = (text, _fontName, fontSizePt) => doc.fontSize(fontSizePt).widthOfString(text) / UNIT_TO_PT;
  measureByPath.set(path, measure);
  return measure;
}
