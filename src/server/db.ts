import { openDatabase, type Db } from "@domain/Common/DbAccess";
import { ensureDatabase } from "./startup";

/** リクエストごとに DB を開いて処理し、必ず閉じる(レガシーの「1 操作 1 接続」と同じ。DbAccess.cs:28-34)。 */
export function withDb<T>(body: (db: Db) => T): T {
  const dbPath = ensureDatabase();
  const db = openDatabase(dbPath);
  try {
    return body(db);
  } finally {
    db.close();
  }
}
