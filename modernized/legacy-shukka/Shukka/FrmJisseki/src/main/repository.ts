import { execute, query, runInImmediateTransaction, scalar, toDecimal, toInt, toStr, type Db } from "@domain/Common/DbAccess";
import { formatSuchi } from "@domain/Common/NyuryokuCheck";
import { toHizuke } from "@domain/Common/GamenUtil";
import {
  DENPYO_WHERE,
  YOTEI_WHERE,
  denpyoKeyOf,
  denpyoParams,
  yoteiBangouSql,
  yoteiParams,
  yoteiWhere,
  type DenpyoKey,
  type YoteiKey,
} from "@domain/Common/ShukkaKey";
import { JISSEKI_SEIZO_KETA } from "./constants";
import type { JissekiRow, YoteiItem } from "./types";

const count = (db: Db, sql: string, params: Record<string, unknown>): number => Number(scalar(db, sql, params));

/** 予定の次の累計台数を読む SQL。レガシー: FrmJisseki.Db.cs:63 */
const SQL_NEXT_DAISU = `SELECT IFNULL(MAX(RUIKEI_DAISU), 0) + 1 FROM T_JISSEKI WHERE ${YOTEI_WHERE}`;
/** 出荷日の次の当日伝票累計台数を読む SQL。レガシー: FrmJisseki.Db.cs:72 */
const SQL_NEXT_TOJITSU = "SELECT IFNULL(MAX(TOJITSU_RUIKEI_DAISU), 0) + 1 FROM T_JISSEKI WHERE SHUKKA_BI = @SHUKKA_BI";

/** その日の予定の件数。レガシー: FrmJisseki.cs:404 (cboShukkaNoEdaban.Items.Count の代わり) */
export function countYotei(db: Db, shukkaBi: string): number {
  return count(db, "SELECT COUNT(*) FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI", { SHUKKA_BI: shukkaBi });
}

/** 予定コンボ用の一覧(出荷No・枝番順。表示の「　」は U+3000)。レガシー: FrmJisseki.Db.cs:20-30 (GetYoteiList) */
export function getYoteiList(db: Db, shukkaBi: string): readonly YoteiItem[] {
  const bangou = yoteiBangouSql("Y");
  const rows = query(
    db,
    `SELECT ${bangou} AS YOTEI_BANGOU, ` +
      `${bangou} || '　' || IFNULL(Y.KEIYAKU_CD, '') || ' ' || IFNULL(K.GENBA_MEI, '') || '　' || IFNULL(Y.HAIGO_NO, '') AS HYOJI, ` +
      "Y.KEIYAKU_CD, Y.HAIGO_NO " +
      "FROM T_YOTEI Y LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = Y.KEIYAKU_CD " +
      "WHERE Y.SHUKKA_BI = @SHUKKA_BI ORDER BY Y.SHUKKA_NO, Y.EDABAN",
    { SHUKKA_BI: shukkaBi },
  );
  return rows.map((r) => ({
    yoteiBangou: toStr(r["YOTEI_BANGOU"]),
    hyoji: toStr(r["HYOJI"]),
    keiyakuCd: toStr(r["KEIYAKU_CD"]),
    haigoNo: toStr(r["HAIGO_NO"]),
  }));
}

/** 一覧(発時刻順。同じ時刻は出荷No・枝番・伝票No)。レガシー: FrmJisseki.Db.cs:37-48 (GetIchiran)、FrmJisseki.cs:366-384 */
export function getJissekiIchiran(db: Db, shukkaBi: string): readonly JissekiRow[] {
  const rows = query(
    db,
    `SELECT ${yoteiBangouSql("J")} AS YOTEI_BANGOU, J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, J.TOJITSU_RUIKEI_DAISU, ` +
      "J.KEIYAKU_CD, K.SEKOSHA_MEI, K.GENBA_MEI, J.HAIGO_NO, J.SHA_BAN, J.SEIZO_RYO, J.HATSU_JIKOKU " +
      "FROM T_JISSEKI J LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD " +
      "WHERE J.SHUKKA_BI = @SHUKKA_BI " +
      "ORDER BY J.HATSU_JIKOKU, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU",
    { SHUKKA_BI: shukkaBi },
  );
  return rows.map((r) => {
    const ruikei = toInt(r["RUIKEI_DAISU"]) ?? 0;
    return {
      key: {
        shukkaBi: toStr(r["SHUKKA_BI"]),
        shukkaNo: toInt(r["SHUKKA_NO"]) ?? 0,
        edaban: toInt(r["EDABAN"]) ?? 0,
        ruikeiDaisu: ruikei,
      },
      yoteiBangou: toStr(r["YOTEI_BANGOU"]),
      denpyoNo: String(ruikei),
      tojitsuRuikeiDaisu: toStr(r["TOJITSU_RUIKEI_DAISU"]),
      keiyakuCd: toStr(r["KEIYAKU_CD"]),
      sekoshaMei: toStr(r["SEKOSHA_MEI"]),
      genbaMei: toStr(r["GENBA_MEI"]),
      haigoNo: toStr(r["HAIGO_NO"]),
      shaBan: toStr(r["SHA_BAN"]),
      seizoRyo: toStr(r["SEIZO_RYO"]),
      seizoRyoHyoji: formatSuchi(toDecimal(r["SEIZO_RYO"]), JISSEKI_SEIZO_KETA.shosu),
      hatsuJikoku: toStr(r["HATSU_JIKOKU"]),
    };
  });
}

/** 実績がある最新の出荷日(なければ空文字)。レガシー: FrmJisseki.Db.cs:51-54 */
export function getSaishinShukkaBi(db: Db): string {
  return toStr(scalar(db, "SELECT MAX(SHUKKA_BI) FROM T_JISSEKI"));
}

/** 開いたときの出荷日。実績の最新日(日付として読めなければ today)。RULE-163。レガシー: FrmJisseki.cs:238 */
export function getShokiShukkaBi(db: Db, today: string): string {
  return toHizuke(getSaishinShukkaBi(db)) ?? today;
}

/** 予定の次の累計台数(伝票の最大 + 1。なければ 1)。RULE-001。レガシー: FrmJisseki.Db.cs:57-60 */
export function getNextRuikeiDaisu(db: Db, yotei: YoteiKey): number {
  return toInt(scalar(db, SQL_NEXT_DAISU, yoteiParams(yotei))) ?? 1;
}

/** 出荷日の次の当日伝票累計台数(その日の最大 + 1。なければ 1)。RULE-001。レガシー: FrmJisseki.Db.cs:66-69 */
export function getNextTojitsuRuikeiDaisu(db: Db, shukkaBi: string): number {
  return toInt(scalar(db, SQL_NEXT_TOJITSU, { SHUKKA_BI: shukkaBi })) ?? 1;
}

/** 予定の契約・配合(予定がなければ undefined)。差異: コンボの行の代わりに T_YOTEI を読む */
export function getYoteiKeiyakuHaigo(db: Db, yotei: YoteiKey): { keiyakuCd: string; haigoNo: string } | undefined {
  const row = query(db, `SELECT KEIYAKU_CD, HAIGO_NO FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams(yotei))[0];
  return row === undefined ? undefined : { keiyakuCd: toStr(row["KEIYAKU_CD"]), haigoNo: toStr(row["HAIGO_NO"]) };
}

/** 伝票が登録済みか。レガシー: FrmJisseki.Db.cs:75-78 (IsSonzai) */
export function isSonzai(db: Db, key: DenpyoKey): boolean {
  return count(db, `SELECT COUNT(*) FROM T_JISSEKI WHERE ${DENPYO_WHERE}`, denpyoParams(key)) > 0;
}

/** 削除できない理由(動荷重のバッチがあるとき)。なければ null。RULE-101。レガシー: FrmJisseki.Db.cs:132-151 */
export function getSakujoFukaRiyu(db: Db, key: DenpyoKey): string | null {
  const batches = count(db, `SELECT COUNT(DISTINCT BATCH_NO) FROM T_DOKAJU WHERE ${DENPYO_WHERE}`, denpyoParams(key));
  if (batches === 0) {
    return null;
  }
  return (
    `この出荷実績には動荷重（${batches} バッチ）が登録されているため、削除できません。\n` +
    "先に「動荷重（表面水含む）」の画面でバッチを削除してください。"
  );
}

/** 削除(トランザクション)。動荷重のガードをトランザクションの中で調べ直し、あれば例外。残りの番号は振り直さない。RULE-058 / RULE-101。レガシー: FrmJisseki.Db.cs:153-169 */
export function deleteJisseki(db: Db, key: DenpyoKey): void {
  runInImmediateTransaction(db, (tx) => {
    const riyu = getSakujoFukaRiyu(tx, key);
    if (riyu !== null) {
      throw new Error(riyu);
    }
    execute(tx, `DELETE FROM T_JISSEKI WHERE ${DENPYO_WHERE}`, denpyoParams(key));
  });
}

/** 保存する値(検査済み。seizoRyo は桁を保った decimal の文字)。レガシー: FrmJisseki.cs:429-439 (GetInputData) */
export interface SaveValues {
  readonly shaBan: string;
  readonly seizoRyo: string;
  readonly hatsuJikoku: string;
}

/** 更新: 車番・製造量・発時刻だけを書き換える。0 件なら false。RULE-129。レガシー: FrmJisseki.Db.cs:95-105 */
export function updateJisseki(db: Db, key: DenpyoKey, v: SaveValues): boolean {
  const n = execute(
    db,
    `UPDATE T_JISSEKI SET SHA_BAN = @SHA_BAN, SEIZO_RYO = @SEIZO_RYO, HATSU_JIKOKU = @HATSU_JIKOKU WHERE ${DENPYO_WHERE}`,
    denpyoParams(key, { SHA_BAN: v.shaBan, SEIZO_RYO: v.seizoRyo, HATSU_JIKOKU: v.hatsuJikoku }),
  );
  return n > 0;
}

/**
 * 追加: 次の累計台数・当日伝票累計台数をここで読み(呼び出し側のトランザクション内)、契約・配合を予定から写して追加する。
 * 予定がなければ null。RULE-001 / RULE-135。レガシー: FrmJisseki.Db.cs:111-130 (InsertJisseki)
 */
export function insertJisseki(db: Db, yotei: YoteiKey, v: SaveValues): DenpyoKey | null {
  if (count(db, `SELECT COUNT(*) FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams(yotei)) === 0) {
    return null;
  }
  const key = denpyoKeyOf(yotei, toInt(scalar(db, SQL_NEXT_DAISU, yoteiParams(yotei))) ?? 1);
  const tojitsu = toInt(scalar(db, SQL_NEXT_TOJITSU, { SHUKKA_BI: yotei.shukkaBi })) ?? 1;
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
      "SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, @RUIKEI_DAISU, Y.KEIYAKU_CD, Y.HAIGO_NO, @SHA_BAN, @SEIZO_RYO, @HATSU_JIKOKU, @TOJITSU " +
      `FROM T_YOTEI Y WHERE ${yoteiWhere("Y")}`,
    denpyoParams(key, { SHA_BAN: v.shaBan, SEIZO_RYO: v.seizoRyo, HATSU_JIKOKU: v.hatsuJikoku, TOJITSU: tojitsu }),
  );
  return key;
}
