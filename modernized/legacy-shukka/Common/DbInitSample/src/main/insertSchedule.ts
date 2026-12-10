import { execute, type Db } from "@domain/Common/DbAccess";
import { parseDenpyoKey, type DenpyoKey } from "@domain/Common/ShukkaKey";
import { YOTEI_ROWS, SHIJI_YOTEI_KEY, SHIJI_ROWS } from "./data/yotei";
import { JISSEKI_ROWS } from "./data/jisseki";

/** 伝票のキーの文字(出荷No-枝番-累計台数)をキーにする。形が違えばエラー(レガシーは ArgumentException) */
export function denpyoKeyFromText(shukkaBi: string, bangou: string): DenpyoKey {
  const key = parseDenpyoKey(shukkaBi, bangou);
  if (key === null) {
    throw new Error(`伝票のキーの形が違います: ${bangou}`);
  }
  return key;
}

/** T_YOTEI(15件)。RULE-141。レガシー: Common/DbInitSample.cs:190-218 (InsertYotei) */
export function insertYotei(db: Db): void {
  for (const [shukkaBi, shukkaNo, edaban, keiyaku, haigo, suryo, jikoku, biko] of YOTEI_ROWS) {
    execute(
      db,
      "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO) " +
        "VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @KEIYAKU, @HAIGO, @SURYO, @JIKOKU, @BIKO)",
      {
        SHUKKA_BI: shukkaBi,
        SHUKKA_NO: shukkaNo,
        EDABAN: edaban,
        KEIYAKU: keiyaku,
        HAIGO: haigo,
        SURYO: suryo,
        JIKOKU: jikoku,
        BIKO: biko,
      },
    );
  }
}

/** T_YOTEI_SHIJI(2件。12/01 の予定 001-01 だけ)。レガシー: DbInitSample.cs:224-238 (InsertYoteiShiji) */
export function insertYoteiShiji(db: Db): void {
  const { shukkaBi, shukkaNo, edaban } = SHIJI_YOTEI_KEY;
  for (const [bin, ryo] of SHIJI_ROWS) {
    execute(
      db,
      "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @BIN, @RYO)",
      { SHUKKA_BI: shukkaBi, SHUKKA_NO: shukkaNo, EDABAN: edaban, BIN: bin, RYO: ryo },
    );
  }
}

/**
 * T_JISSEKI(36件)。契約・配合は予定から写す(INSERT … SELECT)。
 * D2: 親の予定がなければ 0 行しか入らないので、黙って進めずエラーにする(RULE-141 は「何も入れない」だが、実データでは起きない)。
 * レガシー: DbInitSample.cs:244-296 (InsertJisseki)
 */
export function insertJisseki(db: Db): void {
  for (const [shukkaBi, bangou, tojitsu, shaBan, seizo, jikoku] of JISSEKI_ROWS) {
    const key = denpyoKeyFromText(shukkaBi, bangou);
    const changes = execute(
      db,
      "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
        "SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, @RUIKEI_DAISU, Y.KEIYAKU_CD, Y.HAIGO_NO, @SHABAN, @SEIZO, @JIKOKU, @TOJITSU " +
        "FROM T_YOTEI Y WHERE Y.SHUKKA_BI = @SHUKKA_BI AND Y.SHUKKA_NO = @SHUKKA_NO AND Y.EDABAN = @EDABAN",
      {
        SHUKKA_BI: key.shukkaBi,
        SHUKKA_NO: key.shukkaNo,
        EDABAN: key.edaban,
        RUIKEI_DAISU: key.ruikeiDaisu,
        SHABAN: shaBan,
        SEIZO: seizo,
        JIKOKU: jikoku,
        TOJITSU: tojitsu,
      },
    );
    if (changes !== 1) {
      throw new Error(`親の出荷予定がないため伝票を入れられません: ${shukkaBi} ${bangou}`);
    }
  }
}
