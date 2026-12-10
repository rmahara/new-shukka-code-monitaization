import { execute, type Db } from "@domain/Common/DbAccess";
import { BIN_ORDER, DOKAJU_BATCHES, type DokajuBatch } from "./data/dokaju";
import { denpyoKeyFromText } from "./insertSchedule";

const INSERT_DOKAJU_SQL =
  "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, " +
  "NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) " +
  "VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @RUIKEI_DAISU, @BATCH, @BIN, @RUIKEI, @JIKOKU, @NERI, @SETTEI, @KEIRYO, @HYOMENSUI)";

/**
 * 1バッチ分(ビンごとに1行)を入れる。RULE-143。バッチ単位の値(当日累計バッチ数・計量時刻・練量)は全ビンの行に同じ値を入れる。
 * レガシー: Common/DbInitSample.cs:625-639 (InsertBatch)
 */
function insertBatch(db: Db, batch: DokajuBatch): void {
  const [shukkaBi, bangou, batchNo, ruikeiBatchNo, keiryoJikoku, neriRyo, haigoNo, settei, keiryo, hyomensui] = batch;
  const key = denpyoKeyFromText(shukkaBi, bangou);
  const bins = BIN_ORDER[haigoNo];
  if (bins === undefined) {
    throw new Error(`動荷重のビンの並びがない配合です: ${haigoNo}`);
  }
  bins.forEach((bin, i) => {
    execute(db, INSERT_DOKAJU_SQL, {
      SHUKKA_BI: key.shukkaBi,
      SHUKKA_NO: key.shukkaNo,
      EDABAN: key.edaban,
      RUIKEI_DAISU: key.ruikeiDaisu,
      BATCH: batchNo,
      BIN: bin,
      RUIKEI: ruikeiBatchNo,
      JIKOKU: keiryoJikoku,
      NERI: neriRyo,
      SETTEI: settei[i],
      KEIRYO: keiryo[i],
      HYOMENSUI: hyomensui[i],
    });
  });
}

/** T_DOKAJU(66バッチ、536行)。レガシー: DbInitSample.cs:302-620 (InsertDokaju1 / InsertDokaju2) */
export function insertDokaju(db: Db): void {
  for (const batch of DOKAJU_BATCHES) {
    insertBatch(db, batch);
  }
}
