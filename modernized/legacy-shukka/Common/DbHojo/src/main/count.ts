import { scalar, type Db, type SqlParams } from "@domain/Common/DbAccess";

/** SQL を載せるメッセージの長さの上限(パラメータの値は載せない) */
const SQL_PREVIEW_LENGTH = 80;

/**
 * SELECT COUNT(*) ... を実行して件数を返す。行なし・NULL は 0。RULE-067。
 * レガシー: Common/DbHojo.cs:15-35 (Count, ToKensu)
 *
 * 差異 D6: トランザクション版のオーバーロードは持たない。runInTransaction が渡す同じ db を使えば、
 *   同じ接続・同じトランザクションの中で調べる(未コミットの行も見える)。
 *   レガシーのトランザクションなし版は毎回別の接続だったので、外側のトランザクションの書込みは見えなかった。
 * 差異 D1: Convert.ToInt64 は文字列("3")も受けて解析するが、ここでは文字列は TypeError にする。
 * 差異 D2: 小数を持つ REAL(2.5)は TypeError(レガシーは銀行丸め)。整数の REAL(3.0)は 3 として通す。
 *   number・bigint は安全な整数の範囲(±2^53-1)に限り、外れたら RangeError。
 *   bigint は DB ハンドルを safeIntegers にしたときだけ届く(通常の openDatabase では届かない)。
 * 件数として読めない値のエラーには、原因の特定のため SQL の先頭を載せる(cause に元のエラー)。
 * SQL の実行エラーは握りつぶさず、そのまま投げる(削除ガードが 0 件と誤読しないため)。
 */
export function count(db: Db, sql: string, params?: SqlParams): number {
  const value = scalar(db, sql, params);
  try {
    return toCount(value);
  } catch (error) {
    throw withSql(error, sql);
  }
}

/** SELECT COUNT(*) ... が 1 件以上か(件数 > 0)。レガシー: Common/DbHojo.cs:40-51 (Exists) */
export function exists(db: Db, sql: string, params?: SqlParams): boolean {
  return count(db, sql, params) > 0;
}

function toCount(value: unknown): number {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === "bigint") {
    return bigintToSafeNumber(value);
  }
  if (typeof value === "number") {
    return numberToSafeInteger(value);
  }
  throw new TypeError(`件数として読めない型です。(${typeof value}: ${String(value)})`);
}

function bigintToSafeNumber(value: bigint): number {
  const asNumber = Number(value);
  if (!Number.isSafeInteger(asNumber)) {
    throw new RangeError(`件数が安全な整数の範囲を超えています。(${value.toString()})`);
  }
  return asNumber;
}

function numberToSafeInteger(value: number): number {
  if (!Number.isInteger(value)) {
    throw new TypeError(`件数が整数ではありません。(${String(value)})`);
  }
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`件数が安全な整数の範囲を超えています。(${String(value)})`);
  }
  // 整数の REAL の -0.0 を 0 にそろえる
  return value === 0 ? 0 : value;
}

function withSql(error: unknown, sql: string): Error {
  const original = error instanceof Error ? error : new Error(String(error));
  const preview = sql.length > SQL_PREVIEW_LENGTH ? `${sql.slice(0, SQL_PREVIEW_LENGTH)}...` : sql;
  const message = `${original.message} sql=${preview}`;
  return original instanceof RangeError
    ? new RangeError(message, { cause: original })
    : new TypeError(message, { cause: original });
}
