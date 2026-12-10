import { execute, query, runInTransaction, scalar, toDecimal, toInt, toStr, type Db, type Row } from "@domain/Common/DbAccess";
import { exists } from "@domain/Common/DbHojo";
import { formatSuchi } from "@domain/Common/NyuryokuCheck";
import {
  DENPYO_WHERE,
  denpyoBangouSql,
  denpyoHyojiSql,
  denpyoOn,
  denpyoParams,
  denpyoWhere,
  denpyoHyoji,
  yoteiBangouSql,
  type DenpyoKey,
} from "@domain/Common/ShukkaKey";
import { KETA_NERI_SHOSU } from "./constants";
import type { IchiranRow, ShukkaItem } from "./types";

/** どの伝票にも当たらないキー(新規のバッチの明細を読むときに使う)。レガシー: FrmDokaju.Db.cs:91 (NASHI_KEY) */
const NASHI_KEY: DenpyoKey = { shukkaBi: "", shukkaNo: 0, edaban: 0, ruikeiDaisu: 0 };

const WHERE_BATCH = `${DENPYO_WHERE} AND BATCH_NO = @BATCH_NO`;
const SQL_RUIKEI_BATCH_NO = `SELECT MAX(RUIKEI_BATCH_NO) FROM T_DOKAJU WHERE ${WHERE_BATCH}`;
const SQL_BATCH_SONZAI = `SELECT COUNT(*) FROM T_DOKAJU WHERE ${WHERE_BATCH}`;

const batchParams = (key: DenpyoKey, batchNo: number) => denpyoParams(key, { BATCH_NO: batchNo });

/** 製造量などの小数を、小数 keta 桁の文字にする(NULL は "")。レガシー: NyuryokuCheck.cs:140-143 (FormatSuchi) */
const fmt = (value: unknown, keta: number): string => formatSuchi(toDecimal(value), keta);

/** 出荷実績の最新の出荷日(なければ null)。レガシー: FrmJisseki.Db.cs:51-54 (GetSaishinShukkaBi) */
export function getSaishinShukkaBi(db: Db): unknown {
  return scalar(db, "SELECT MAX(SHUKKA_BI) FROM T_JISSEKI");
}

/**
 * 出荷日の伝票の一覧(発時刻順)。値はキーの文字、表示は「出荷No-枝番　伝票No n　発時刻　現場名」。
 * レガシー: FrmDokaju.Db.cs:19-31 (GetShukkaList)、FrmDokaju.cs:298-306 (GetShukkaJoho)
 */
export function getShukkaList(db: Db, shukkaBi: string): readonly ShukkaItem[] {
  const rows = query(
    db,
    `SELECT ${denpyoBangouSql("J")} AS DENPYO_KEY, ` +
      `${yoteiBangouSql("J")} || '　伝票No ' || J.RUIKEI_DAISU || '　' || IFNULL(J.HATSU_JIKOKU, '') || '　' || ` +
      "IFNULL(K.GENBA_MEI, '') AS HYOJI, " +
      "J.HAIGO_NO, J.SEIZO_RYO " +
      "FROM T_JISSEKI J " +
      "LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD " +
      "WHERE J.SHUKKA_BI = @SHUKKA_BI " +
      "ORDER BY J.HATSU_JIKOKU, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU",
    { SHUKKA_BI: shukkaBi },
  );
  return rows.map((r) => ({
    denpyoKey: toStr(r["DENPYO_KEY"]),
    hyoji: toStr(r["HYOJI"]),
    shukkaJoho: `配合 ${toStr(r["HAIGO_NO"])}　製造量 ${fmt(r["SEIZO_RYO"], 2)} m³`,
  }));
}

/**
 * 出荷日のバッチの一覧(計量時刻順、同じ時刻は当日累計順)。伝票が T_JISSEKI にないバッチは出ない(内部結合)。
 * 練量は数値として大きい値を取り、0.00 の書式の文字にする。レガシー: FrmDokaju.Db.cs:41-56 (GetBatchIchiran)
 */
export function getBatchIchiran(db: Db, shukkaBi: string): readonly IchiranRow[] {
  const rows = query(
    db,
    "SELECT IFNULL(MAX(D.KEIRYO_JIKOKU), '') AS KEIRYO_JIKOKU, MAX(D.RUIKEI_BATCH_NO) AS RUIKEI_BATCH_NO, " +
      `${denpyoBangouSql("D")} AS DENPYO_KEY, ${yoteiBangouSql("D")} AS YOTEI_BANGOU, D.RUIKEI_DAISU AS DENPYO_NO, ` +
      "D.BATCH_NO, J.SHA_BAN, K.GENBA_MEI, J.HAIGO_NO, " +
      `(SELECT D2.NERI_RYO FROM T_DOKAJU D2 WHERE ${denpyoOn("D2", "D")} AND D2.BATCH_NO = D.BATCH_NO ` +
      " ORDER BY CAST(D2.NERI_RYO AS NUMERIC) DESC LIMIT 1) AS NERI_RYO " +
      "FROM T_DOKAJU D " +
      `JOIN T_JISSEKI J ON ${denpyoOn("J", "D")} ` +
      "LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD " +
      "WHERE D.SHUKKA_BI = @SHUKKA_BI " +
      "GROUP BY D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO, J.SHA_BAN, K.GENBA_MEI, J.HAIGO_NO " +
      "ORDER BY KEIRYO_JIKOKU, RUIKEI_BATCH_NO, D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU, D.BATCH_NO",
    { SHUKKA_BI: shukkaBi },
  );
  return rows.map((r) => ({
    keiryoJikoku: toStr(r["KEIRYO_JIKOKU"]),
    ruikeiBatchNo: toInt(r["RUIKEI_BATCH_NO"]),
    denpyoKey: toStr(r["DENPYO_KEY"]),
    yoteiBangou: toStr(r["YOTEI_BANGOU"]),
    denpyoNo: toInt(r["DENPYO_NO"]) ?? 0,
    batchNo: toInt(r["BATCH_NO"]) ?? 0,
    shaBan: toStr(r["SHA_BAN"]),
    genbaMei: toStr(r["GENBA_MEI"]),
    haigoNo: toStr(r["HAIGO_NO"]),
    neriRyo: fmt(r["NERI_RYO"], KETA_NERI_SHOSU),
  }));
}

/**
 * バッチのビンごとの値。使用中のビンと、そのバッチに登録済みのビンを行にする(未登録の値は NULL)。M_BIN にないビンは出ない。
 * key が null(新規のバッチ)なら、使用中のビンが空欄で並ぶ。レガシー: FrmDokaju.Db.cs:62-71 (GetMeisai)
 */
export function selectMeisaiRows(db: Db, key: DenpyoKey | null, batchNo: number): Row[] {
  return query(
    db,
    "SELECT B.BIN_NO, B.BIN_KIGO, B.ZAIRYO_MEI, B.ZAIRYO_KBN, B.KEIRYO_KETA, D.SETTEI_CHI, D.KEIRYO_CHI, D.HYOMENSUI_RITSU " +
      "FROM M_BIN B " +
      `LEFT JOIN T_DOKAJU D ON D.BIN_NO = B.BIN_NO AND ${denpyoWhere("D")} AND D.BATCH_NO = @BATCH_NO ` +
      "WHERE B.SHIYO_FLG = 1 OR D.BIN_NO IS NOT NULL " +
      "ORDER BY B.BIN_NO",
    batchParams(key ?? NASHI_KEY, batchNo),
  );
}

/** バッチの練量(なければ null)。数値として大きい値を取る。レガシー: FrmDokaju.Db.cs:96-101 (GetNeriRyo) */
export function getNeriRyo(db: Db, key: DenpyoKey, batchNo: number) {
  return toDecimal(
    scalar(
      db,
      `SELECT NERI_RYO FROM T_DOKAJU WHERE ${WHERE_BATCH} ORDER BY CAST(NERI_RYO AS NUMERIC) DESC LIMIT 1`,
      batchParams(key, batchNo),
    ),
  );
}

/** バッチの計量時刻(ない・未入力なら "")。レガシー: FrmDokaju.Db.cs:104-108 */
export function getKeiryoJikoku(db: Db, key: DenpyoKey, batchNo: number): string {
  return toStr(scalar(db, `SELECT MAX(KEIRYO_JIKOKU) FROM T_DOKAJU WHERE ${WHERE_BATCH}`, batchParams(key, batchNo)));
}

/** バッチの当日累計バッチ数(ない・未入力なら null)。レガシー: FrmDokaju.Db.cs:111-114 */
export function getRuikeiBatchNo(db: Db, key: DenpyoKey, batchNo: number): number | null {
  return toInt(scalar(db, SQL_RUIKEI_BATCH_NO, batchParams(key, batchNo)));
}

/** 次の当日累計バッチ数(その出荷日の最大 + 1。なければ 1)。RULE-033。レガシー: FrmDokaju.Db.cs:120-126 */
export function getNextRuikeiBatchNo(db: Db, shukkaBi: string): number {
  const value = scalar(db, "SELECT IFNULL(MAX(RUIKEI_BATCH_NO), 0) + 1 FROM T_DOKAJU WHERE SHUKKA_BI = @SHUKKA_BI", {
    SHUKKA_BI: shukkaBi,
  });
  return toInt(value) ?? 1;
}

/** 次のバッチ数(その伝票の最大 + 1。なければ 1)。RULE-033。レガシー: FrmDokaju.Db.cs:129-133 */
export function getNextBatchNo(db: Db, key: DenpyoKey): number {
  const value = scalar(db, `SELECT IFNULL(MAX(BATCH_NO), 0) + 1 FROM T_DOKAJU WHERE ${DENPYO_WHERE}`, denpyoParams(key));
  return toInt(value) ?? 1;
}

/** バッチ(伝票とバッチ数)が T_DOKAJU に登録済みか。T_JISSEKI は見ない。レガシー: FrmDokaju.Db.cs:136-139 */
export function isBatchSonzai(db: Db, key: DenpyoKey, batchNo: number): boolean {
  return exists(db, SQL_BATCH_SONZAI, batchParams(key, batchNo));
}

const SQL_RUIKEI_SHIYO =
  `SELECT ${denpyoHyojiSql("D")} FROM T_DOKAJU D ` +
  "WHERE D.SHUKKA_BI = @SHUKKA_BI AND D.RUIKEI_BATCH_NO = @RUIKEI_BATCH_NO " +
  "AND NOT (D.SHUKKA_NO = @JOGAI_SHUKKA_NO AND D.EDABAN = @JOGAI_EDABAN AND D.RUIKEI_DAISU = @JOGAI_RUIKEI_DAISU " +
  "AND D.BATCH_NO = @JOGAI_BATCH_NO) " +
  "ORDER BY D.SHUKKA_NO, D.EDABAN, D.RUIKEI_DAISU LIMIT 1";

/**
 * 出荷日に当日累計バッチ数を使っている、ほかのバッチの伝票の名前(使っていなければ "")。
 * jogai と jogaiBatchNo のバッチ(直している自分のバッチ)は数えない。レガシー: FrmDokaju.Db.cs:147-163
 */
export function getRuikeiShiyoDenpyoNo(db: Db, shukkaBi: string, ruikeiBatchNo: number, jogai: DenpyoKey, jogaiBatchNo: number): string {
  return toStr(
    scalar(db, SQL_RUIKEI_SHIYO, {
      SHUKKA_BI: shukkaBi,
      RUIKEI_BATCH_NO: ruikeiBatchNo,
      JOGAI_SHUKKA_NO: jogai.shukkaNo,
      JOGAI_EDABAN: jogai.edaban,
      JOGAI_RUIKEI_DAISU: jogai.ruikeiDaisu,
      JOGAI_BATCH_NO: jogaiBatchNo,
    }),
  );
}

/** 保存する 1 ビン分(文字は桁を保った decimal の文字。表面水率の空欄は null) */
export interface GyoData {
  readonly binNo: number;
  readonly setteiChi: string;
  readonly keiryoChi: string;
  readonly hyomensuiRitsu: string | null;
}

/** 保存するバッチ単位の値 */
export interface BatchData {
  readonly key: DenpyoKey;
  readonly batchNo: number;
  readonly ruikeiBatchNo: number;
  readonly keiryoJikoku: string;
  readonly neriRyo: string;
}

/** 登録するバッチの伝票と 2 つの番号を調べて、伝票がない・番号が重なっていたら例外にする(トランザクションの中)。RULE-099 / RULE-100。レガシー: FrmDokaju.Db.cs:191-213 */
function checkBatchBangou(db: Db, data: BatchData, isShinki: boolean): void {
  const { key, batchNo, ruikeiBatchNo } = data;
  if (!exists(db, `SELECT COUNT(*) FROM T_JISSEKI WHERE ${DENPYO_WHERE}`, denpyoParams(key))) {
    throw new Error(`${denpyoHyoji(key)}（出荷日 ${key.shukkaBi}）の出荷実績がありません。`);
  }
  if (isShinki && isBatchSonzai(db, key, batchNo)) {
    throw new Error(`バッチ数 ${batchNo} は、${denpyoHyoji(key)} ですでに使っています。`);
  }
  if (!isShinki && getRuikeiBatchNo(db, key, batchNo) === ruikeiBatchNo) {
    return;
  }
  const shiyoNo = getRuikeiShiyoDenpyoNo(db, key.shukkaBi, ruikeiBatchNo, key, batchNo);
  if (shiyoNo !== "") {
    throw new Error(`当日累計バッチ数 ${ruikeiBatchNo} は、同じ出荷日の ${shiyoNo} で使っています。`);
  }
}

const SQL_INSERT =
  "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, " +
  "NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @RUIKEI_DAISU, @BATCH_NO, " +
  "@BIN_NO, @RUIKEI_BATCH_NO, @KEIRYO_JIKOKU, @NERI_RYO, @SETTEI_CHI, @KEIRYO_CHI, @HYOMENSUI_RITSU)";

/**
 * バッチを登録する(トランザクション)。そのバッチの行をいったん全部消して、gyoList の行を入れ直す。
 * 当日累計バッチ数・計量時刻・練量はバッチ単位の値なので、すべてのビンの行に同じ値を入れる。RULE-128。
 * レガシー: FrmDokaju.Db.cs:163-186 (SaveBatch)
 */
export function saveBatch(db: Db, data: BatchData, gyoList: readonly GyoData[], isShinki: boolean): void {
  if (gyoList.length === 0) {
    throw new Error("登録するビンがありません。");
  }
  runInTransaction(db, (tx) => {
    checkBatchBangou(tx, data, isShinki);
    execute(tx, `DELETE FROM T_DOKAJU WHERE ${WHERE_BATCH}`, batchParams(data.key, data.batchNo));
    for (const gyo of gyoList) {
      execute(
        tx,
        SQL_INSERT,
        {
          ...batchParams(data.key, data.batchNo),
          BIN_NO: gyo.binNo,
          RUIKEI_BATCH_NO: data.ruikeiBatchNo,
          KEIRYO_JIKOKU: data.keiryoJikoku,
          NERI_RYO: data.neriRyo,
          SETTEI_CHI: gyo.setteiChi,
          KEIRYO_CHI: gyo.keiryoChi,
          HYOMENSUI_RITSU: gyo.hyomensuiRitsu,
        },
      );
    }
  });
}

/** バッチを削除する(単一の DELETE。検査は含まない)。レガシー: FrmDokaju.Db.cs:216-219 (DeleteBatch) */
export function deleteBatch(db: Db, key: DenpyoKey, batchNo: number): void {
  execute(db, `DELETE FROM T_DOKAJU WHERE ${WHERE_BATCH}`, batchParams(key, batchNo));
}
