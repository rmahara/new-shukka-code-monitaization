import { Dec, round } from "@domain/Common/Marume";

// 数値の表示。レガシー: TanniryoCalc.Inji.cs:72-129

/** 末尾の 0 を付けずに表示する小数桁の上限(C# の書式 "0.############")。 */
const NORMAL_KETA = 12;

function zeroSeiki(value: Dec): Dec {
  return value.isZero() ? new Dec(0) : value;
}

/** 数値を小数 keta 桁の文字列にする(桁区切りなし)。null は null。 */
export function formatSuchi(value: Dec | null, keta: number): string | null {
  if (value === null) {
    return null;
  }
  return zeroSeiki(round(value, keta)).toFixed(keta);
}

/** 差(%)の表示。0 は「0%」、正は「+1%」、負は「-1%」。null は null。符号は丸める前の値で決める(C# どおり)。 */
export function formatSa(sa: Dec | null, keta: number): string | null {
  if (sa === null) {
    return null;
  }
  const s = formatSuchi(sa, keta) as string;
  return sa.gt(0) ? `+${s}%` : `${s}%`;
}

/** 末尾の 0 を付けずに表示する(例: 35 → 「35」、2.50 → 「2.5」)。 */
function formatNormal(value: Dec): string {
  return zeroSeiki(value).toDecimalPlaces(NORMAL_KETA, Dec.ROUND_HALF_UP).toFixed();
}

/** 合否判定基準の表示。例: 「±1%」。null は null。 */
export function formatKijun(kijun: Dec | null): string | null {
  return kijun === null ? null : `±${formatNormal(kijun)}%`;
}

/** 合否の表示。true「合格」、false「不合格」、null は null。 */
export function formatGohi(gohi: boolean | null): string | null {
  if (gohi === null) {
    return null;
  }
  return gohi ? "合格" : "不合格";
}
