import { Dec } from "@domain/Common/Marume";

// C# の decimal? の演算(どちらかが null なら null)。

export type MaybeDec = Dec | null;

export const ZERO = new Dec(0);
export const HYAKU = new Dec(100);
export const ICHI = new Dec(1);

/** 0 で割ると RangeError(C# の decimal は DivideByZeroException。decimal.js は Infinity/NaN を返してしまう)。 */
export function divDec(a: Dec, b: Dec): Dec {
  if (b.isZero()) {
    throw new RangeError("0 で割ることはできません。");
  }
  return a.div(b);
}

export function div(a: MaybeDec, b: MaybeDec): MaybeDec {
  return a === null || b === null ? null : divDec(a, b);
}

export function sub(a: MaybeDec, b: MaybeDec): MaybeDec {
  return a === null || b === null ? null : a.minus(b);
}

/** 値のある要素の合計。1 つもなければ null。 */
export function sumOrNull(values: readonly MaybeDec[]): MaybeDec {
  const present = values.filter((v): v is Dec => v !== null);
  return present.length === 0 ? null : present.reduce((acc, v) => acc.plus(v), ZERO);
}

/** 15 列などの固定長の null 配列を作る。 */
export function emptyColumns(length: number): MaybeDec[] {
  return Array.from({ length }, () => null);
}

/** -0 を 0 にそろえる(「-0%」と表示しないため)。 */
export function zeroSeiki(value: Dec): Dec {
  return value.isZero() ? ZERO : value;
}

/** 表面水補正値 = 表面水補正 − 補正する前の値。表面水補正がない列は空欄。 */
export function hoseiChi(hosei: readonly MaybeDec[], mae: readonly MaybeDec[]): MaybeDec[] {
  return hosei.map((h, i) => sub(h, mae[i] ?? null));
}

/** 表面水率が空欄の骨材は 0% として扱う。 */
export function ritsuOrZero(ritsu: MaybeDec): Dec {
  return ritsu ?? ZERO;
}
