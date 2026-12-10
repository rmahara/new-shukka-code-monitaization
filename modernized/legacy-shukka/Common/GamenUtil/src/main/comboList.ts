import { query, toStr, type Db } from "@domain/Common/DbAccess";
import type { ComboItem } from "./codeCombo";

// コンボの一覧(契約・配合)。レガシー: ComboList.cs:13-26

export interface HaigoComboItem extends ComboItem {
  readonly yobikata: string;
  readonly yosekiWarimashi: string;
}

/** 契約の一覧(契約コード順)。表示は「コード + 全角スペース + 現場名」。 */
export function getKeiyakuList(db: Db): readonly ComboItem[] {
  const rows = query(
    db,
    "SELECT KEIYAKU_CD, KEIYAKU_CD || '　' || IFNULL(GENBA_MEI, '') AS HYOJI FROM M_KEIYAKU ORDER BY KEIYAKU_CD",
  );
  return rows.map((r) => ({ code: toStr(r["KEIYAKU_CD"]), hyoji: toStr(r["HYOJI"]) }));
}

/** 配合の一覧(配合番号順)。表示は「配合番号 + 全角スペース + 呼び方」。 */
export function getHaigoList(db: Db): readonly HaigoComboItem[] {
  const rows = query(
    db,
    "SELECT HAIGO_NO, HAIGO_NO || '　' || IFNULL(YOBIKATA, '') AS HYOJI, YOBIKATA, YOSEKI_WARIMASHI FROM M_HAIGO ORDER BY HAIGO_NO",
  );
  return rows.map((r) => ({
    code: toStr(r["HAIGO_NO"]),
    hyoji: toStr(r["HYOJI"]),
    yobikata: toStr(r["YOBIKATA"]),
    yosekiWarimashi: toStr(r["YOSEKI_WARIMASHI"]),
  }));
}
