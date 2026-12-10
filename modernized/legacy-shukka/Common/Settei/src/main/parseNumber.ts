import { Dec, DECIMAL_MAX } from "@domain/Common/Marume";

/** 前後の空白は .NET の NumberStyles に合わせて U+0009〜U+000D と U+0020 だけ許す */
const INTEGER = /^[\t-\r ]*([+-]?[0-9]+)[\t-\r ]*$/;
/** NumberStyles.Number: 前後の空白、先頭または末尾の符号、桁区切り(,)、小数点(".5"、"5." も可) */
const DECIMAL =
  /^[\t-\r ]*(?:([+-]?)([0-9]+(?:,[0-9]+)*,?(?:\.[0-9]*)?|\.[0-9]+)|([0-9]+(?:,[0-9]+)*,?(?:\.[0-9]*)?|\.[0-9]+)([+-]))[\t-\r ]*$/;

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

/**
 * int.TryParse(s, NumberStyles.Integer, InvariantCulture) 相当。読めなければ null。
 * レガシー: Common/Settei.cs:59-67 (GetInt)
 */
export function parseInt32(text: string): number | null {
  const match = INTEGER.exec(text);
  const digits = match?.[1];
  if (digits === undefined) {
    return null;
  }
  const value = Number(digits);
  if (value < INT32_MIN || value > INT32_MAX) {
    return null;
  }
  return value === 0 ? 0 : value; // -0 を 0 にそろえる
}

/**
 * decimal.TryParse(s, NumberStyles.Number, InvariantCulture) 相当。読めなければ null。
 * 末尾の符号("1-")、桁区切り("1,000"。"1,5" は 15)、".5"、"5." も .NET の実測どおり読む。
 * レガシー: Common/Settei.cs:46-54 (GetDecimal)
 */
export function parseDecimal(text: string): Dec | null {
  const match = DECIMAL.exec(text);
  if (match === null) {
    return null;
  }
  const sign = match[1] ?? match[4] ?? "";
  const body = (match[2] ?? match[3] ?? "").replace(/,/g, "");
  const value = new Dec(`${sign}${body.endsWith(".") ? body.slice(0, -1) : body}`);
  return value.abs().greaterThan(DECIMAL_MAX) ? null : value;
}
