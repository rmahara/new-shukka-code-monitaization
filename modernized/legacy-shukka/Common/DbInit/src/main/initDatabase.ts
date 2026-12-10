import fs from "node:fs";
import path from "node:path";
import { openDatabase, runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import { exists } from "@domain/Common/DbHojo";
import { createTables } from "./createTables";

const IN_MEMORY_PATH = ":memory:";

const USER_TABLE_SQL = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'";

/**
 * 起動時に呼ぶ。新しい DB なら、テーブルとサンプルデータを入れる。すでにあれば何もしない(テーブルがなければ作る)。RULE-117。
 * レガシー: Common/DbInit.cs:13-36 (Init)
 *
 * - テーブルの作成とサンプルの投入は 1 つのトランザクションで行う(insertSampleData には同じ db を渡す)。失敗したら全部巻き戻す。
 * - 差異 D6(ユーザー決定、レビュー HIGH-1): 「新しい DB」は「ファイルがない」ではなく「ユーザーのテーブルが 1 つもない」で、
 *   書き込みロックを取ったトランザクションの中で判定する。レガシーは失敗時に新規のファイルを消したが、ここでは
 *   ファイルを消さない(複数のプロセスが同時に起動したとき、他のプロセスの完成した DB を消してしまうため)。
 *   失敗すると空の DB が残り、次の起動でサンプルが入る。サイズ 0 のファイルも新しい DB。
 * - 差異 D7: トランザクションは BEGIN IMMEDIATE(他の書き込みがあれば busy タイムアウトまで待つ)。
 * - 差異 D1: 終わったら接続を閉じる(レガシーは呼び出しごとに接続を開いて閉じる)。
 * - 差異 D3: DB ファイルの親ディレクトリがなければ作る。":memory:" はファイルを扱わない。
 * - 差異 D4: サンプル投入は引数で受ける(DbInitSample と DbInit を直接つながない)。
 * 後始末の失敗は元のエラーを隠さない。
 */
export function initDatabase(dbPath: string, insertSampleData: (db: Db) => void): void {
  if (dbPath !== IN_MEMORY_PATH) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = openDatabase(dbPath);
  try {
    runInImmediateTransaction(db, (tx) => {
      const isNew = !exists(tx, USER_TABLE_SQL);
      createTables(tx);
      if (isNew) {
        insertSampleData(tx);
      }
    });
  } finally {
    closeQuietly(db);
  }
}

/** 閉じるのに失敗しても例外にしない(処理の結果、または元のエラーを隠さないため) */
function closeQuietly(db: Db): void {
  try {
    if (db.open) {
      db.close();
    }
  } catch {
    // 閉じられなかった接続は、プロセスの終了で解放される
  }
}
