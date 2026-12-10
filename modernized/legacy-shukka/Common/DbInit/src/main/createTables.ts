import { execute, type Db } from "@domain/Common/DbAccess";
import { KEY_KOJO_MEI } from "@domain/Common/Settei";
import { KOJO_MEI_SHOKICHI } from "./defaults";
import { CREATE_TABLE_SQL } from "./schema";

const KOJO_MEI_BIKO = "帳票（納入書）の工場名";

/**
 * テーブルがなければ作り、工場名の設定がなければ初期値で足す。何度呼んでも壊れない。
 * レガシー: Common/DbInit.cs:151-184 (CreateTables) のうち、現行の定義で作る部分と KOJO_MEI の追加。
 * 自分ではトランザクションを開かない(呼び出し側が開く)。
 */
export function createTables(db: Db): void {
  for (const sql of CREATE_TABLE_SQL) {
    execute(db, sql);
  }
  addSetteiIfNashi(db, KEY_KOJO_MEI, KOJO_MEI_SHOKICHI, KOJO_MEI_BIKO);
}

/**
 * 設定がなければ初期値で足す。すでにある設定(空欄にしてあるものも)は変えない。RULE-166。
 * レガシー: Common/DbInit.cs:221-226 (AddSetteiIfNashi)
 */
function addSetteiIfNashi(db: Db, key: string, shokichi: string, biko: string): void {
  execute(db, "INSERT OR IGNORE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES (@KEY, @CHI, @BIKO)", {
    KEY: key,
    CHI: shokichi,
    BIKO: biko,
  });
}
