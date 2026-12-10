import type { Db } from "@domain/Common/DbAccess";
import { insertSettei, insertBin, insertKeiyaku, insertHaigo } from "./insertMasters";
import { insertYotei, insertYoteiShiji, insertJisseki } from "./insertSchedule";
import { insertDokaju } from "./insertDokaju";

/**
 * サンプルデータ(すべて架空)を入れる。RULE-117 / RULE-141〜144。
 * レガシー: Common/DbInitSample.cs:34-45 (InsertSampleData)
 *
 * 呼び出し側のトランザクションの中で呼ぶ(D4: initDatabase が IMMEDIATE トランザクションで包む)。
 * 新しく作った DB にだけ入れる前提で、2回目はキーの重複でエラーになる(M_SETTEI だけは REPLACE)。
 * 乱数は使わない(毎回同じ DB になる)。
 */
export function insertSampleData(db: Db): void {
  insertSettei(db);
  insertBin(db);
  insertKeiyaku(db);
  insertHaigo(db);
  insertYotei(db);
  insertYoteiShiji(db);
  insertJisseki(db);
  insertDokaju(db);
}
