import Database from "better-sqlite3";

export type Db = Database.Database;

/**
 * DB を開く。ファイルがなければ作る(親のフォルダはあらかじめ必要)。RULE-137。
 * レガシー: Common/DbAccess.cs:24-47 (ReadWriteCreate、ForeignKeys=false、Pooling=false)
 *
 * better-sqlite3 は外部キーの既定が ON なので、レガシーに合わせて明示的に OFF にする(差異 D5)。
 * レガシーは呼び出しごとに接続を開閉するが、ここでは 1 つの接続を使い回す(接続プールの概念はない)。
 */
export function openDatabase(dbPath: string): Db {
  const db = new Database(dbPath);
  db.pragma("foreign_keys = OFF");
  return db;
}
