import { query, toDecimal, toInt, toStr } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import type { Dec } from "@domain/Common/Marume";
import { YOTEI_WHERE, yoteiParams } from "@domain/Common/ShukkaKey";
import type { YoteiKey } from "@domain/Common/ShukkaKey";
import { DEFAULT_KEIRYO_KETA } from "@domain/Report/TanniryoModel";
import type { BinJoho, HaigoTanniJoho } from "@domain/Report/TanniryoModel";

// DB から計算の入力を読む部品。レガシー: TanniryoCalc.cs:254-295

/**
 * 出荷予定の出荷指示配合値(T_YOTEI_SHIJI)。ビン番号 → 指示値。行がないビンは配合計画値を使うので返さない。
 * yotei が null なら空。
 */
export function yomikomiShukkaShiji(db: Db, yotei: YoteiKey | null): ReadonlyMap<number, Dec | null> {
  if (yotei === null) {
    return new Map();
  }
  const rows = query(
    db,
    `SELECT BIN_NO, SHIJI_RYO FROM T_YOTEI_SHIJI WHERE ${YOTEI_WHERE} AND SHIJI_RYO IS NOT NULL`,
    yoteiParams(yotei),
  );
  return new Map(rows.map((r) => [toInt(r["BIN_NO"]) ?? 0, toDecimal(r["SHIJI_RYO"])] as const));
}

/** 計量ビン(M_BIN)をビン番号の順に読む。 */
export function yomikomiBin(db: Db): readonly BinJoho[] {
  const rows = query(
    db,
    "SELECT BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO FROM M_BIN ORDER BY BIN_NO",
  );
  return rows.map((r) => ({
    binNo: toInt(r["BIN_NO"]) ?? 0,
    zairyoKbn: toInt(r["ZAIRYO_KBN"]) ?? 0,
    zairyoMei: toStr(r["ZAIRYO_MEI"]),
    keiryoKeta: toInt(r["KEIRYO_KETA"]) ?? DEFAULT_KEIRYO_KETA,
    shiyo: toInt(r["SHIYO_FLG"]) === 1,
    binKigo: toStr(r["BIN_KIGO"]),
  }));
}

/** 配合表単位量(M_HAIGO_TANNI)をビン番号の順に読む。shijiRyo は null(指示値は呼び出し側で足す)。 */
export function yomikomiHaigoTanni(db: Db, haigoNo: string): readonly HaigoTanniJoho[] {
  const rows = query(
    db,
    "SELECT BIN_NO, TANNI_RYO FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO ORDER BY BIN_NO",
    { HAIGO_NO: haigoNo },
  );
  return rows.map((r) => ({
    binNo: toInt(r["BIN_NO"]) ?? 0,
    tanniRyo: toDecimal(r["TANNI_RYO"]),
    shijiRyo: null,
  }));
}
