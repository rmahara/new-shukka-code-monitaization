import { toDecimal, trimNet } from "@domain/Common/NyuryokuCheck";

/**
 * 予定数量の入力欄の文字を decimal.Parse してから文字に戻したもの(先頭の 0 は消え、小数桁は保つ)。検査済みの入力に使う。
 * 例: "007.50" → "7.50"、"7" → "7"。Dec は桁を持たないので、文字の小数桁で toFixed して桁を保つ(FrmHaigo の convert.ts と同じ扱い)。
 * レガシー: NyuryokuCheck.cs:85-88 (ToDecimal) + DbAccess.cs:58-69 (P は decimal を ToString)
 */
export function suryoText(text: string): string {
  return toDecimal(text).toFixed(trimNet(text).split(".")[1]?.length ?? 0);
}
