import { createSetteiStore, query, runInTransaction, toDecimal, toInt, toStr } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { getGosaInjiKeta, getHanteiKijunAll } from "@domain/Common/Settei";
import {
  DENPYO_WHERE,
  denpyoHyoji,
  denpyoParams,
  denpyoWhere,
  yoteiBangou,
  yoteiOf,
} from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { keisan } from "@domain/Report/TanniryoCalc";
import type {
  DokajuJoho,
  TanniryoHeader,
  TanniryoKekka,
  TanniryoNyuryoku,
} from "@domain/Report/TanniryoModel";
import { yomikomiBin, yomikomiHaigoTanni, yomikomiShukkaShiji } from "./readers";

// 1 伝票分の計算の入力を DB から読み込む。レガシー: TanniryoCalc.cs:194-313

function yomikomiHeader(db: Db, key: DenpyoKey): TanniryoHeader {
  const rows = query(
    db,
    "SELECT J.SHUKKA_BI, K.SEKOSHA_MEI, K.GENBA_MEI, J.HAIGO_NO, H.YOBIKATA, " +
      "       J.SHA_BAN, J.SEIZO_RYO, J.RUIKEI_DAISU, J.HATSU_JIKOKU, H.YOSEKI_WARIMASHI " +
      "FROM T_JISSEKI J " +
      "LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD " +
      "LEFT JOIN M_HAIGO H ON H.HAIGO_NO = J.HAIGO_NO " +
      `WHERE ${denpyoWhere("J")}`,
    denpyoParams(key),
  );
  const r = rows[0];
  if (r === undefined) {
    throw new Error(`出荷日 ${key.shukkaBi} の${denpyoHyoji(key)} の出荷実績がありません。`);
  }
  return {
    shukkaBi: toStr(r["SHUKKA_BI"]),
    shukkaNo: yoteiBangou(key),
    sekoshaMei: toStr(r["SEKOSHA_MEI"]),
    genbaMei: toStr(r["GENBA_MEI"]),
    haigoNo: toStr(r["HAIGO_NO"]),
    yobikata: toStr(r["YOBIKATA"]),
    shaBan: toStr(r["SHA_BAN"]),
    seizoRyo: toDecimal(r["SEIZO_RYO"]),
    ruikeiDaisu: toInt(r["RUIKEI_DAISU"]),
    hatsuJikoku: toStr(r["HATSU_JIKOKU"]),
    yosekiWarimashi: toDecimal(r["YOSEKI_WARIMASHI"]),
  };
}

function yomikomiDokaju(db: Db, key: DenpyoKey): readonly DokajuJoho[] {
  const rows = query(
    db,
    "SELECT BATCH_NO, BIN_NO, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU, KEIRYO_JIKOKU " +
      `FROM T_DOKAJU WHERE ${DENPYO_WHERE} ORDER BY BATCH_NO, BIN_NO`,
    denpyoParams(key),
  );
  return rows.map((r) => ({
    batchNo: toInt(r["BATCH_NO"]) ?? 0,
    binNo: toInt(r["BIN_NO"]) ?? 0,
    neriRyo: toDecimal(r["NERI_RYO"]),
    setteiChi: toDecimal(r["SETTEI_CHI"]),
    keiryoChi: toDecimal(r["KEIRYO_CHI"]),
    hyomensuiRitsu: toDecimal(r["HYOMENSUI_RITSU"]),
    keiryoJikoku: toStr(r["KEIRYO_JIKOKU"]),
  }));
}

/**
 * 1 伝票分の計算の入力を DB から読み込む。出荷指示配合値は親の予定(T_YOTEI_SHIJI)から、
 * 合否判定基準と差の桁は M_SETTEI から読む。伝票が T_JISSEKI になければ Error。
 */
export function yomikomi(db: Db, key: DenpyoKey): TanniryoNyuryoku {
  // 複数の SELECT を 1 つのトランザクションで読み、header と動荷重の世代がずれないようにする
  return runInTransaction(db, (tx) => {
    const header = yomikomiHeader(tx, key);
    const shiji = yomikomiShukkaShiji(tx, yoteiOf(key));
    const store = createSetteiStore(tx);
    return {
      header,
      bins: yomikomiBin(tx),
      haigoTanni: yomikomiHaigoTanni(tx, header.haigoNo).map((h) => ({ ...h, shijiRyo: shiji.get(h.binNo) ?? null })),
      dokaju: yomikomiDokaju(tx, key),
      hanteiKijun: getHanteiKijunAll(store),
      gosaInjiKeta: getGosaInjiKeta(store),
    };
  });
}

/** 1 伝票分を DB から読み込んで計算する(yomikomi → keisan)。 */
export function sakusei(db: Db, key: DenpyoKey): TanniryoKekka {
  return keisan(yomikomi(db, key));
}
