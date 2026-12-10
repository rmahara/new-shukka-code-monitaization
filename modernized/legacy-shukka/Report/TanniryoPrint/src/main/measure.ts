// 文字の幅を、PDF に使うフォントの実寸で測る(1/100 インチ)。レガシー: ChohyoHojo.Hakaru(Graphics.MeasureString)

/** pdfkit に登録するフォントの名前 */
export const FONT_FAMILY = "tanniryo";

/** 1/100 インチ → pt */
export const PT_PER_UNIT = 0.72;

/** 文字の幅を pt で測れるもの(pdfkit の PDFDocument の一部) */
interface Measurable {
  font(name: string): Measurable;
  fontSize(size: number): Measurable;
  widthOfString(text: string): number;
}

/** 登録済みのフォント(FONT_FAMILY)で測る measure(makeTanniryoLayout に渡す) */
export function createPdfMeasure(doc: Measurable): (text: string, fontName: string, fontSizePt: number) => number {
  return (text, _fontName, fontSizePt) => doc.font(FONT_FAMILY).fontSize(fontSizePt).widthOfString(text) / PT_PER_UNIT;
}
