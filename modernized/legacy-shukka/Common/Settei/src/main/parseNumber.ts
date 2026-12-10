import { Dec, DECIMAL_MAX } from "@domain/Common/Marume";

/** 前後の空白は .NET の NumberStyles に合わせて U+0009〜U+000D と U+0020 だけ許す */
const INTEGER = /^[\t-\r ]*([+-]?[0-9]+)[\t-\r ]*$/;
const DECIMAL = /^[\t-\r ]*([+-]?[0-9]+(?:\.[0-9]+)?)[\t-\r ]*$/;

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
 * 末尾の符号・桁区切り・小数点だけの書き方(".5"、"5.")は、.NET の挙動が未確認なので受け付けない。
 * レガシー: Common/Settei.cs:46-54 (GetDecimal)
 */
export function parseDecimal(text: string): Dec | null {
  const match = DECIMAL.exec(text);
  const body = match?.[1];
  if (body === undefined) {
    return null;
  }
  const value = new Dec(body);
  return value.abs().greaterThan(DECIMAL_MAX) ? null : value;
}
