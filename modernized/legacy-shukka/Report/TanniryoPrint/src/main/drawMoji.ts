import { TANNIRYO_LAYOUT as L, TANNIRYO_PRINT as P } from "./constants";
import type { DrawOp, Measure } from "./types";

// 矩形の中に 1 行で文字を書く(縦は中央)。レガシー: Report/ChohyoHojo.cs DrawMoji

export type TextOp = Extract<DrawOp, { kind: "text" }>;
export type Align = TextOp["align"];
export type Box = readonly [x: number, y: number, w: number, h: number];

export interface Written {
  /** 書く文字(何も書かないときは空) */
  readonly ops: readonly DrawOp[];
  /** 書いた文字の幅(何も書かなかったときは 0) */
  readonly haba: number;
}

const NOTHING: Written = { ops: [], haba: 0 };

/** 幅に入らないときは文字を小さくして入れる(minSize pt まで)。measure は実際のフォントの幅(1/100 インチ) */
export function drawMoji(
  measure: Measure,
  text: string | null | undefined,
  fontSize: number,
  box: Box,
  align: Align,
  minSize: number = L.HONBUN_FONT_SIZE_MIN,
  bold = false,
): Written {
  const [x, y, w, h] = box;
  if (text === null || text === undefined || text === "" || w <= 0) return NOTHING;
  const haba = measure(text, P.FONT_MEI, fontSize);
  const fits = haba <= w;
  const size = fits ? fontSize : Math.max(minSize, (fontSize * w) / haba);
  const written = fits ? haba : Math.min(w, measure(text, P.FONT_MEI, size));
  const op: TextOp = { kind: "text", x, y, w, h, text, fontName: P.FONT_MEI, fontSize: size, align, ...(bold ? { bold: true } : {}) };
  return { ops: [op], haba: written };
}
