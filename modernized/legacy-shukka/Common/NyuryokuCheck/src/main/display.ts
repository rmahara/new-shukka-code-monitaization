import { Dec } from "@domain/Common/Marume";

/** 小数桁 keta の書式を返す(0 → "0"、3 → "0.000")。レガシー: NyuryokuCheck.cs:109-112 (KetaFormat) */
export function ketaFormat(keta: number): string {
  return keta <= 0 ? "0" : `0.${"0".repeat(keta)}`;
}

/**
 * 値の実際の小数桁。末尾の 0 は数えない(6.150 → 2、3.074 → 3、615 → 0、null → 0)。符号は無視。RULE-022。
 * レガシー: NyuryokuCheck.cs:114-128 (GetShosuKeta)
 * 差異 D7: レガシーは decimal を 10 倍する繰り返しで、極端な値で OverflowException になり得る。Dec#decimalPlaces は起きない。
 */
export function getShosuKeta(value: Dec | null): number {
  return value === null ? 0 : value.decimalPlaces();
}

/**
 * 表示の小数桁。ビンの桁 keta と、値の実際の小数桁の大きい方(保存値を丸めて表示しない)。RULE-022。
 * レガシー: NyuryokuCheck.cs:134-137 (GetHyojiKeta)
 */
export function getHyojiKeta(value: Dec | null, keta: number): number {
  return Math.max(keta, getShosuKeta(value));
}

/**
 * 数値を小数桁 keta で文字列にする(null は空文字)。小数点は "."、桁区切りなし。RULE-022。
 * レガシー: NyuryokuCheck.cs:140-143 (FormatSuchi)
 * keta が値の実際の桁より小さいときの丸めは固定していない(.NET のカスタム書式の丸めは未検証)。
 */
export function formatSuchi(value: Dec | null, keta: number): string {
  if (value === null) {
    return "";
  }
  const digits = Math.max(keta, 0);
  return (value.isZero() ? new Dec(0) : value).toFixed(digits);
}
