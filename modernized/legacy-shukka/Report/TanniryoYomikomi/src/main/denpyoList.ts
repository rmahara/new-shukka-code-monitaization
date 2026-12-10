import { query, toInt, toStr } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { denpyoBangouSql } from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";

/** null・空文字・空白のみは条件なし(null)、それ以外は前後の空白を除く。 */
function joken(text: string | null | undefined): string | null {
  const trimmed = text?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

/**
 * 帳票に出す伝票の一覧を、出荷日・出荷No・枝番・累計台数の順で返す。
 * 出荷No の条件は伝票のキーの文字(出荷No-枝番-累計台数)の先頭で比べる
 * (「002」なら 002-xx-xx、「002-01」なら 002-01-xx が当たる)。レガシー: TanniryoCalc.cs:155-180
 */
export function getDenpyoList(
  db: Db,
  shukkaBiFrom: string,
  shukkaBiTo: string,
  shukkaNoFrom?: string | null,
  shukkaNoTo?: string | null,
): readonly DenpyoKey[] {
  const rows = query(
    db,
    "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU FROM (" +
      `  SELECT J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, ${denpyoBangouSql("J")} AS DENPYO_KEY ` +
      "  FROM T_JISSEKI J WHERE J.SHUKKA_BI BETWEEN @BI_FROM AND @BI_TO) " +
      "WHERE (@NO_FROM IS NULL OR substr(DENPYO_KEY, 1, length(@NO_FROM)) >= @NO_FROM) " +
      "AND (@NO_TO IS NULL OR substr(DENPYO_KEY, 1, length(@NO_TO)) <= @NO_TO) " +
      "ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU",
    {
      BI_FROM: shukkaBiFrom,
      BI_TO: shukkaBiTo,
      NO_FROM: joken(shukkaNoFrom),
      NO_TO: joken(shukkaNoTo),
    },
  );
  return rows.map((r) => ({
    shukkaBi: toStr(r["SHUKKA_BI"]),
    shukkaNo: toInt(r["SHUKKA_NO"]) ?? 0,
    edaban: toInt(r["EDABAN"]) ?? 0,
    ruikeiDaisu: toInt(r["RUIKEI_DAISU"]) ?? 0,
  }));
}
