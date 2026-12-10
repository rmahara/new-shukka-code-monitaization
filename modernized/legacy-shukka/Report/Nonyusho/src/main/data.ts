import { createSetteiStore, query, toDecimal, toInt, toStr } from "@domain/Common/DbAccess";
import type { Db, Row } from "@domain/Common/DbAccess";
import { denpyoHyoji, denpyoNo, denpyoParams, denpyoWhere, yoteiOf, yoteiParams, yoteiWhere } from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { getKaishaMei, getKojoMei } from "@domain/Common/Settei";
import { yomikomiBin, yomikomiHaigoTanni } from "@domain/Report/TanniryoYomikomi";
import {
  formatNonyuBi,
  getHaigoKeikaku,
  keisanRuikei,
  makeHaigoRetsu,
  makeHi,
  moji,
  mojiInt,
  mojiYoseki,
  splitYobikata,
} from "./calc";
import type { RuikeiGyo } from "./calc";
import type { NonyushoData } from "./types";

// 納入書の 1 伝票分のデータ。レガシー: Report/NonyushoData.cs(Sakusei / Yomikomi / Kumitate)

/** 宛先の後ろに付ける敬称 */
const KEISHO = "殿";
/** 備考の 1 行目(配合の種別) */
const BIKO_HAIGO_SHUBETSU = "配合の種別: 標準配合";
const KETA_HI = 1;

/** 伝票が T_JISSEKI にない(原文のメッセージ)。画面・API は 404 にする */
export class NonyushoNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NonyushoNotFoundError";
  }
}

const SELECT_DENPYO =
  "SELECT J.SHUKKA_BI, J.SHA_BAN, J.HATSU_JIKOKU, J.SEIZO_RYO, J.HAIGO_NO, " +
  "K.SEKOSHA_MEI, K.GENBA_MEI, H.YOBIKATA, H.YOBI_KYODO, H.SLUMP, H.SAIDAI_SUNPO, H.SAIKOTSUZAI_RITSU, H.BIKO " +
  "FROM T_JISSEKI J " +
  "LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD " +
  "LEFT JOIN M_HAIGO H ON H.HAIGO_NO = J.HAIGO_NO " +
  `WHERE ${denpyoWhere("J")}`;

/** 同じ予定の伝票(累計の計算に使う)。 */
function yomikomiRuikei(db: Db, key: DenpyoKey): readonly RuikeiGyo[] {
  const rows = query(
    db,
    `SELECT J.RUIKEI_DAISU, J.HATSU_JIKOKU, J.SEIZO_RYO FROM T_JISSEKI J WHERE ${yoteiWhere("J")}`,
    yoteiParams(yoteiOf(key)),
  );
  return rows.map((r) => ({
    ruikeiDaisu: toInt(r["RUIKEI_DAISU"]) ?? 0,
    hatsuJikoku: toStr(r["HATSU_JIKOKU"]),
    seizoRyo: toDecimal(r["SEIZO_RYO"]),
  }));
}

function yomikomiDenpyo(db: Db, key: DenpyoKey): Row {
  const row = query(db, SELECT_DENPYO, denpyoParams(key))[0];
  if (row === undefined) {
    throw new NonyushoNotFoundError(`出荷日 ${key.shukkaBi} の${denpyoHyoji(key)} の出荷実績がありません。`);
  }
  return row;
}

/**
 * 1 伝票分の印字する文字列を DB から作る(読むだけ)。
 * 伝票がなければ NonyushoNotFoundError(原文のメッセージ)。
 */
export function getNonyushoData(db: Db, key: DenpyoKey): NonyushoData {
  const r = yomikomiDenpyo(db, key);
  const bins = yomikomiBin(db);
  const haigoTanni = yomikomiHaigoTanni(db, toStr(r["HAIGO_NO"]));
  const keikaku = getHaigoKeikaku(bins, haigoTanni);
  const [yobikataKigo, cementKigo] = splitYobikata(toStr(r["YOBIKATA"]));
  const store = createSetteiStore(db);
  return {
    denpyoNo: denpyoNo(key),
    nonyuBi: formatNonyuBi(toStr(r["SHUKKA_BI"])),
    atesaki: `${toStr(r["SEKOSHA_MEI"])} ${KEISHO}`,
    kaishaMei: getKaishaMei(store),
    kojoMei: getKojoMei(store),
    nonyuBasho: toStr(r["GENBA_MEI"]),
    shaBan: toStr(r["SHA_BAN"]),
    hatsuJikoku: toStr(r["HATSU_JIKOKU"]),
    chakuJikoku: "",
    nonyuYoseki: mojiYoseki(toDecimal(r["SEIZO_RYO"])),
    ruikei: mojiYoseki(keisanRuikei(yomikomiRuikei(db, key), key.ruikeiDaisu)),
    yobikataKigo,
    yobiKyodo: mojiInt(toInt(r["YOBI_KYODO"])),
    slump: mojiInt(toInt(r["SLUMP"])),
    saidaiSunpo: mojiInt(toInt(r["SAIDAI_SUNPO"])),
    cementKigo,
    haigoRetsu: makeHaigoRetsu(bins, haigoTanni, keikaku),
    ...makeHi(keikaku),
    saikotsuzaiRitsu: moji(toDecimal(r["SAIKOTSUZAI_RITSU"]), KETA_HI),
    sludgeKokeibunRitsu: "",
    biko: [BIKO_HAIGO_SHUBETSU, toStr(r["BIKO"])],
  };
}
