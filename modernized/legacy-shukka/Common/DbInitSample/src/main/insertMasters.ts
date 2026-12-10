import { execute, type Db } from "@domain/Common/DbAccess";
import { YOSEKI_WARIMASHI_SHOKICHI } from "@domain/Common/DbInit";
import { SETTEI_ROWS } from "./data/settei";
import { BIN_ROWS } from "./data/bin";
import { KEIYAKU_ROWS } from "./data/keiyaku";
import { HAIGO_ROWS, HAIGO_TANNI_ROWS } from "./data/haigo";

/**
 * M_SETTEI(9件)。RULE-142 / D3: INSERT OR REPLACE(createTables が先に入れた KOJO_MEI の既定値も、この値で上書きする)。
 * レガシー: Common/DbInitSample.cs:47-68 (InsertSettei)
 */
export function insertSettei(db: Db): void {
  for (const [key, chi, biko] of SETTEI_ROWS) {
    execute(db, "INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES (@KEY, @CHI, @BIKO)", {
      KEY: key,
      CHI: chi,
      BIKO: biko,
    });
  }
}

/** M_BIN(13件。SHIYO_FLG は常に 1)。RULE-144。レガシー: DbInitSample.cs:70-102 (InsertBin) */
export function insertBin(db: Db): void {
  for (const [binNo, zairyoKbn, zairyoMei, keiryoKeta, binKigo] of BIN_ROWS) {
    execute(
      db,
      "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) " +
        "VALUES (@BIN_NO, @ZAIRYO_KBN, @ZAIRYO_MEI, @KEIRYO_KETA, 1, @BIN_KIGO)",
      { BIN_NO: binNo, ZAIRYO_KBN: zairyoKbn, ZAIRYO_MEI: zairyoMei, KEIRYO_KETA: keiryoKeta, BIN_KIGO: binKigo },
    );
  }
}

/** M_KEIYAKU(6件)。レガシー: DbInitSample.cs:104-123 (InsertKeiyaku) */
export function insertKeiyaku(db: Db): void {
  for (const [cd, sekosha, genba, jusho, tel, biko] of KEIYAKU_ROWS) {
    execute(
      db,
      "INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO) " +
        "VALUES (@CD, @SEKOSHA, @GENBA, @JUSHO, @TEL, @BIKO)",
      { CD: cd, SEKOSHA: sekosha, GENBA: genba, JUSHO: jusho, TEL: tel, BIKO: biko },
    );
  }
}

/**
 * M_HAIGO(5件。容積割増は全配合が初期値 1.015)と M_HAIGO_TANNI(39件)。
 * 小数は文字列のまま保存する(D1: C# の decimal は桁を持つので 3.30 は "3.30")。
 * レガシー: DbInitSample.cs:125-184 (InsertHaigo)
 */
export function insertHaigo(db: Db): void {
  const warimashi = YOSEKI_WARIMASHI_SHOKICHI.toFixed();
  for (const [no, yobikata, kyodo, slump, sunpo, cement, saikotsuzaiRitsu] of HAIGO_ROWS) {
    execute(
      db,
      "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU) " +
        "VALUES (@NO, @YOBIKATA, @KYODO, @SLUMP, @SUNPO, @CEMENT, @WARIMASHI, '', @SAIKOTSUZAI_RITSU)",
      {
        NO: no,
        YOBIKATA: yobikata,
        KYODO: kyodo,
        SLUMP: slump,
        SUNPO: sunpo,
        CEMENT: cement,
        WARIMASHI: warimashi,
        SAIKOTSUZAI_RITSU: saikotsuzaiRitsu,
      },
    );
  }
  for (const [no, bin, haigoRyo, ryo, hiritsu] of HAIGO_TANNI_ROWS) {
    execute(
      db,
      "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU) VALUES (@NO, @BIN, @HAIGO_RYO, @RYO, @HIRITSU)",
      { NO: no, BIN: bin, HAIGO_RYO: haigoRyo, RYO: ryo, HIRITSU: hiritsu },
    );
  }
}
