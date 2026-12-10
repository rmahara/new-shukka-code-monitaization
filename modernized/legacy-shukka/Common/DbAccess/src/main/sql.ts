import type { Db } from "./openDatabase";
import { toSqlParams } from "./sqlParam";

export type Row = Record<string, unknown>;
export type SqlParams = Readonly<Record<string, unknown>>;

/**
 * SELECT を実行して全行を返す。RULE-138。
 * レガシー: Common/DbAccess.cs:76-108 (Query)
 *
 * 主キーの情報で行をまとめない(複合主キーの一部の列だけを SELECT しても全行が残る)。
 * 同じ名前の列があれば後ろに番号を付ける(X、X1、X2。DataTable.Load と同じ)。
 * 値は SQL に埋め込まず、必ずパラメータ(@名前)で渡す。
 */
export function query(db: Db, sql: string, params?: SqlParams): Row[] {
  const statement = db.prepare(sql).raw(true);
  const names = uniqueColumnNames(statement.columns().map((column) => column.name));
  const rows = statement.all(toSqlParams(params)) as unknown[][];
  return rows.map((values) => Object.fromEntries(names.map((name, i) => [name, values[i]])));
}

/** INSERT / UPDATE / DELETE を実行して、影響を受けた行数を返す。レガシー: Execute */
export function execute(db: Db, sql: string, params?: SqlParams): number {
  return db.prepare(sql).run(toSqlParams(params)).changes;
}

/**
 * 1行1列目の値を返す。行がなければ undefined、値が NULL なら null(差異 D4)。
 * COUNT(*) などの整数は number で返る。レガシー: Scalar
 */
export function scalar(db: Db, sql: string, params?: SqlParams): unknown {
  const row = db.prepare(sql).raw(true).get(toSqlParams(params)) as unknown[] | undefined;
  return row?.[0];
}

/**
 * トランザクションの中で処理を実行する。例外が出たら巻き戻して、例外をそのまま投げ直す。RULE-116。
 * レガシー: Common/DbAccess.cs:167-181 (RunInTransaction)
 * 差異 D6: (接続, トランザクション) ではなく、同じ db を body に渡す。
 * 差異 D9: body は同期関数に限る。async 関数だと await 以降の書込みがトランザクションの外で
 * 自動コミットされるため、始める前に TypeError で拒否する(Promise を返す関数も、巻き戻して拒否)。
 * 入れ子で呼ぶと SAVEPOINT になる(レガシーは別接続で、ロック待ちになった)。
 */
export function runInTransaction<T>(db: Db, body: (db: Db) => T extends PromiseLike<unknown> ? never : T): T {
  return runSync(db, body, "deferred");
}

/**
 * 最初から書き込みロックを取るトランザクション(BEGIN IMMEDIATE)。他の書き込みがあれば、
 * busy タイムアウトまで待つ(通常のトランザクションは、読んだあとの書き込みへの切り替えで待たずに SQLITE_BUSY になる)。
 * 複数のプロセスが同時に起動して、まず読んでから書く処理(DbInit)に使う。差異 D10。
 */
export function runInImmediateTransaction<T>(db: Db, body: (db: Db) => T extends PromiseLike<unknown> ? never : T): T {
  return runSync(db, body, "immediate");
}

function runSync<T>(db: Db, body: (db: Db) => T, mode: "deferred" | "immediate"): T {
  if (body.constructor.name === "AsyncFunction") {
    throw new TypeError("トランザクションの body に async 関数は渡せません。同期関数にしてください。");
  }
  const transaction = db.transaction(() => {
    const result = body(db);
    if (result instanceof Promise) {
      throw new TypeError("トランザクションの body は Promise を返せません。同期関数にしてください。");
    }
    return result;
  });
  return mode === "immediate" ? transaction.immediate() : transaction();
}

/** 同じ名前の列があれば、空いている最初の name1、name2… にする(レガシー GetRetsuMei) */
function uniqueColumnNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    for (let n = 1; used.has(candidate); n++) {
      candidate = `${name}${n}`;
    }
    used.add(candidate);
    return candidate;
  });
}
