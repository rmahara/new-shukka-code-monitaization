import { Dec, MAX_SCALE } from "./decimal";

/**
 * 小数点以下の桁数 keta が .NET の Math.Round(decimal, int) で許される範囲(0〜28 の整数)かを確かめる。
 * 範囲外は .NET では ArgumentOutOfRangeException になる。ここでは RangeError にする。
 * RULE-002
 */
function assertKeta(keta: number): void {
  if (!Number.isInteger(keta) || keta < 0 || keta > MAX_SCALE) {
    throw new RangeError(`keta は 0〜${MAX_SCALE} の整数にしてください: ${String(keta)}`);
  }
}

/**
 * 四捨五入する。中間値は 0 から離れる向きに丸める(2.25, 1 → 2.3 / -0.5, 0 → -1)。銀行丸めは使わない。
 * RULE-002 (Common/Marume.cs:15-33)
 */
export function round(value: Dec, keta: number): Dec {
  assertKeta(keta);
  return value.toDecimalPlaces(keta, Dec.ROUND_HALF_UP);
}

/**
 * null を通す四捨五入。null はそのまま null を返し、このとき keta は検査しない。
 * (レガシーは null 判定が Math.Round より先なので、不正な keta でも例外にならない)
 * RULE-002 (Common/Marume.cs:25-33)
 */
export function roundOrNull(value: Dec | null, keta: number): Dec | null {
  if (value === null) {
    return null;
  }
  return round(value, keta);
}
