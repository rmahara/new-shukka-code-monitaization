import { toDecimal, toDecimalOrNull, trimNet } from "@domain/Common/NyuryokuCheck";

/**
 * 入力欄の文字を decimal.Parse してから文字に戻したもの(先頭の 0 は消え、小数桁は保つ)。空欄は null。
 * 例: "0614" → "614"、"614.0" → "614.0"。差異 D2: Dec は桁を持たないので、文字の小数桁で toFixed して桁を保つ(FrmHaigo の convert.ts と同じ)。
 * レガシー: NyuryokuCheck.cs:85-95 (ToDecimal / ToDecimalOrNull) + DbAccess.cs:58-69 (P は decimal を ToString)
 */
export function decimalText(text: string): string | null {
  const dec = toDecimalOrNull(text);
  if (dec === null) {
    return null;
  }
  return dec.toFixed(trimNet(text).split(".")[1]?.length ?? 0);
}

/** 必須の小数。decimalText と同じ形で、空欄は例外(検査済みの入力に使う) */
export function requiredDecimalText(text: string): string {
  return toDecimal(text).toFixed(trimNet(text).split(".")[1]?.length ?? 0);
}
