import { DECIMAL_MAX, Dec } from "@domain/Common/Marume";
import { parseDecimal, parseInt32 } from "@domain/Common/Settei";
import { trimNet } from "@domain/Common/NyuryokuCheck";

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;
/** double を decimal にするときの有効桁数(.NET の Convert.ToDecimal(double) の仕様) */
const DOUBLE_SIGNIFICANT_DIGITS = 15;
/** 仮数部と指数部("1.5E-2")。.NET の NumberStyles.Number | AllowExponent。仮数部の読み方は Settei.parseDecimal と同じ */
const EXPONENT_SPLIT = /^(.*?)(?:[eE]([+-]?[0-9]+))?$/s;

/**
 * DataRow の列を文字列で返す(NULL は空文字)。
 * レガシー: Common/DbAccess.cs:198-205 (ToStr)
 */
export function toStr(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

/**
 * DataRow の列を Dec | null で返す(NULL と空文字は null)。RULE-015。
 * 文字列の小数("3.30")は、前後の空白を除いて読む。読めなければ例外(C# の FormatException)。
 * 前の版の DB の REAL(number)・INTEGER も読める。
 * レガシー: Common/DbAccess.cs:211-224 (ToDecimal)
 *
 * 差異 D2: Dec は桁(3.30 の末尾の 0)を持たない。
 * number は、整数ならそのまま、小数なら有効数字 15 桁に丸める(.NET の Convert.ToDecimal(double) の文書化された仕様)。
 */
export function toDecimal(value: unknown): Dec | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    return decimalFromText(value);
  }
  if (typeof value === "bigint") {
    return new Dec(value.toString());
  }
  if (typeof value === "number") {
    return decimalFromNumber(value);
  }
  throw new TypeError(`decimal に変換できない型です。(${typeof value})`);
}

/**
 * DataRow の列を number | null で返す(NULL は null)。RULE-015。
 * 小数は偶数丸め(2.5 は 2、3.5 は 4。.NET の Convert.ToInt32(double))。
 * int32 の範囲外や、読めない文字列は例外(C# の OverflowException、FormatException)。
 * レガシー: Common/DbAccess.cs:255-262 (ToInt)
 */
export function toInt(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    return intFromText(value);
  }
  if (typeof value === "bigint") {
    return assertInt32(Number(value), value.toString());
  }
  if (typeof value === "number") {
    return intFromNumber(value);
  }
  throw new TypeError(`int に変換できない型です。(${typeof value})`);
}

function decimalFromText(text: string): Dec | null {
  const trimmed = trimNet(text);
  if (trimmed === "") {
    return null;
  }
  const [, mantissaText = "", exponentText] = EXPONENT_SPLIT.exec(trimmed) ?? [];
  const mantissa = parseDecimal(mantissaText);
  if (mantissa === null) {
    throw new Error(`decimal として読めない文字列です。(${text})`);
  }
  const value = exponentText === undefined ? mantissa : mantissa.times(new Dec(10).pow(Number(exponentText)));
  return assertDecimalRange(value);
}

function decimalFromNumber(value: number): Dec {
  if (!Number.isFinite(value)) {
    throw new RangeError(`NaN・無限大は decimal にできません。(${String(value)})`);
  }
  const exact = new Dec(value);
  return Number.isSafeInteger(value) ? exact : assertDecimalRange(exact.toSignificantDigits(DOUBLE_SIGNIFICANT_DIGITS));
}

function assertDecimalRange(value: Dec): Dec {
  if (value.abs().greaterThan(DECIMAL_MAX)) {
    throw new RangeError(`decimal の範囲外です。(${value.toString()})`);
  }
  return value;
}

function intFromText(text: string): number {
  const parsed = parseInt32(text);
  if (parsed === null) {
    throw new Error(`int として読めない、または範囲外の文字列です。(${text})`);
  }
  return parsed;
}

function intFromNumber(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`NaN・無限大は int にできません。(${String(value)})`);
  }
  return assertInt32(roundHalfToEven(value), String(value));
}

function assertInt32(value: number, original: string): number {
  if (value < INT32_MIN || value > INT32_MAX) {
    throw new RangeError(`int32 の範囲外です。(${original})`);
  }
  return value === 0 ? 0 : value; // -0 を 0 にそろえる
}

/** 0.5 ちょうどのときは偶数側へ丸める */
function roundHalfToEven(value: number): number {
  if (Math.abs(value % 1) === 0.5) {
    return 2 * Math.round(value / 2);
  }
  return Math.round(value);
}
