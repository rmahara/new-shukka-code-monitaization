import { Dec } from "@domain/Common/Marume";
import { isHissu, trimNet } from "./whitespace";

/** .NET の NumberStyles.AllowDecimalPoint: 数字だけ、または小数点つき("1."、".5"。"." だけは不可) */
const DECIMAL_PATTERN = /^(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/;
const DIGITS_PATTERN = /^[0-9]+$/;
const INT32_MAX = 2147483647;

/**
 * 入力欄の文字列を Dec にする(チェック済みの値に使う)。レガシー: NyuryokuCheck.cs:85-89 (ToDecimal)
 * ASCII の数字と小数点だけを受け("1."、".5" も可。.NET の実測 2026-12-09)、それ以外は Error。
 */
export function toDecimal(text: string): Dec {
  const trimmed = trimNet(text);
  if (!DECIMAL_PATTERN.test(trimmed)) {
    throw new Error(`数値として読めません。(${text})`);
  }
  return new Dec(trimmed);
}

/** 入力欄の文字列を Dec にする(空欄は null)。レガシー: ToDecimalOrNull */
export function toDecimalOrNull(text: string): Dec | null {
  return isHissu(text) ? toDecimal(text) : null;
}

/**
 * 入力欄の文字列を整数にする(チェック済みの値に使う)。レガシー: NyuryokuCheck.cs:98-102 (ToInt)
 * 差異 D6: ASCII の数字だけを受け、int32 を超えるか数字以外なら Error(レガシーは FormatException/OverflowException)。
 */
export function toInt(text: string): number {
  const trimmed = trimNet(text);
  if (!DIGITS_PATTERN.test(trimmed)) {
    throw new Error(`整数として読めません。(${text})`);
  }
  const value = Number(trimmed);
  if (value > INT32_MAX) {
    throw new Error(`整数の範囲を超えています。(${text})`);
  }
  return value;
}

/** 入力欄の文字列を整数にする(空欄は null)。レガシー: ToIntOrNull */
export function toIntOrNull(text: string): number | null {
  return isHissu(text) ? toInt(text) : null;
}
