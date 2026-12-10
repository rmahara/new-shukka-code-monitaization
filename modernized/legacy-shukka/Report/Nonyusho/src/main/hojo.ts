import { FONT_SIZE_MIN, FONT_MEI, SERU_YOHAKU } from "./constants";
import type { Measure, TextAlign, TextOp } from "./types";

// 帳票の共通の描画処理(縮小)。レガシー: Report/ChohyoHojo.cs DrawMoji (CH:14-32)

/** 矩形の中に 1 行で書く文字。 */
export interface MojiRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * 文字の描画 1 つ分(TextOp)を作る。空の文字・幅が 0 以下の矩形は書かない(null)。
 * 幅に入らないときは文字を小さくする: max(下限, 大きさ × 矩形の幅 ÷ 文字の幅)。入るときは元の大きさ。
 * 折り返しも省略もしない。矩形は枠の左右を 3 狭めたもの。
 */
export function makeTextOp(
  moji: string,
  waku: MojiRect,
  baseSize: number,
  align: TextAlign,
  measure: Measure,
): TextOp | null {
  const rect = { x: waku.x + SERU_YOHAKU, y: waku.y, w: waku.w - SERU_YOHAKU * 2, h: waku.h };
  if (moji === "" || rect.w <= 0) {
    return null;
  }
  const haba = measure(moji, FONT_MEI, baseSize);
  const fontSize = haba <= rect.w ? baseSize : Math.max(FONT_SIZE_MIN, (baseSize * rect.w) / haba);
  return { kind: "text", ...rect, text: moji, fontName: FONT_MEI, fontSize, align };
}
