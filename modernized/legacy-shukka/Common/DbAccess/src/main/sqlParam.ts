import { Dec } from "@domain/Common/Marume";

/** DB に渡せる値 */
export type SqlParam = string | bigint | null;

/**
 * SQL のパラメータにする値へ変換する。RULE-066。
 * レガシー: Common/DbAccess.cs:58-69 (P)
 *
 * - null / undefined は NULL
 * - Dec は文字列(小数点は "."。指数表記にしない)。差異 D2: Dec は桁(3.30 の末尾の 0)を持たないので "3.3" になる。
 *   桁を保ちたいときは、呼び出し側が dec.toFixed(2) などの文字列で渡す(文字列はそのまま保存する)
 * - 差異 D1: JS の number はすべて double で、5 と 5.0 を区別できない。整数の number は通し、
 *   小数の number は TypeError にする(レガシーは double・float を ArgumentException で拒否)
 */
export function toSqlParam(value: unknown): SqlParam {
  if (value === null || value === undefined) {
    return null;
  }
  if (Dec.isDecimal(value)) {
    return decimalToText(value as Dec);
  }
  if (typeof value === "string" || typeof value === "bigint") {
    return value;
  }
  if (typeof value === "number") {
    return integerToParam(value);
  }
  throw new TypeError(`SQL のパラメータにできない型です。(${typeof value})`);
}

/** パラメータの組(キーは @ を付けない名前)の値をすべて変換する */
export function toSqlParams(record: Readonly<Record<string, unknown>> | undefined): Record<string, SqlParam> {
  const converted: Record<string, SqlParam> = {};
  for (const [name, value] of Object.entries(record ?? {})) {
    converted[name] = toSqlParam(value);
  }
  return converted;
}

function decimalToText(value: Dec): string {
  if (!value.isFinite()) {
    throw new TypeError(`NaN・無限大は DB に保存できません。(${value.toString()})`);
  }
  return value.toFixed();
}

/**
 * 差異 D8: better-sqlite3 は number をすべて REAL(double)で束縛し、TEXT 列に 5 を入れると '5.0' になる。
 * レガシーの int・long は '5' になるので、安全な整数は bigint にして渡す(-0 は 0)。
 */
function integerToParam(value: number): bigint {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(
      `小数の number は渡せません。Dec にしてください。大きな整数は bigint にしてください。(${String(value)})`,
    );
  }
  return BigInt(value);
}
