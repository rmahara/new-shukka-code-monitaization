import { execute, query, runInTransaction, scalar, toDecimal, toStr, type Db, type Row } from "@domain/Common/DbAccess";
import { formatSuchi } from "@domain/Common/NyuryokuCheck";
import { KETA_SAIKOTSUZAI_SHOSU, KETA_WARIMASHI_SHOSU } from "./constants";
import type { HaigoData, HaigoRow, TanniData } from "./types";

const count = (db: Db, sql: string, params: Record<string, unknown>): number => Number(scalar(db, sql, params));

/** 一覧(配合番号順。ORDER BY は照合順なしの TEXT 昇順)。小数は表示の桁で文字にする。レガシー: FrmHaigo.Db.cs:38-44 (GetIchiran)、FrmHaigo.cs:299-313 */
export function getHaigoIchiran(db: Db): readonly HaigoRow[] {
  const rows = query(
    db,
    "SELECT HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU " +
      "FROM M_HAIGO ORDER BY HAIGO_NO",
  );
  return rows.map((r) => ({
    haigoNo: toStr(r["HAIGO_NO"]),
    yobikata: toStr(r["YOBIKATA"]),
    yobiKyodo: toStr(r["YOBI_KYODO"]),
    slump: toStr(r["SLUMP"]),
    saidaiSunpo: toStr(r["SAIDAI_SUNPO"]),
    cementShurui: toStr(r["CEMENT_SHURUI"]),
    yosekiWarimashi: formatSuchi(toDecimal(r["YOSEKI_WARIMASHI"]), KETA_WARIMASHI_SHOSU),
    biko: toStr(r["BIKO"]),
    saikotsuzaiRitsu: formatSuchi(toDecimal(r["SAIKOTSUZAI_RITSU"]), KETA_SAIKOTSUZAI_SHOSU),
  }));
}

/** 配合番号が登録済みか(渡された文字列のまま照合する)。レガシー: FrmHaigo.Db.cs:47-50 (IsSonzai) */
export function isSonzai(db: Db, haigoNo: string): boolean {
  return count(db, "SELECT COUNT(*) FROM M_HAIGO WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo }) > 0;
}

/**
 * 使用中(SHIYO_FLG=1)のビンと、その配合の単位量(未登録は NULL)。ビン番号順。
 * レガシー: FrmHaigo.Db.cs:56-66 (GetMeisai)
 */
export function selectMeisaiRows(db: Db, haigoNo: string): Row[] {
  return query(
    db,
    "SELECT B.BIN_NO, B.BIN_KIGO, B.ZAIRYO_MEI, B.ZAIRYO_KBN, B.KEIRYO_KETA, " +
      "T.HAIGO_RYO, T.TANNI_RYO, T.KONGO_HIRITSU " +
      "FROM M_BIN B " +
      "LEFT JOIN M_HAIGO_TANNI T ON T.BIN_NO = B.BIN_NO AND T.HAIGO_NO = @HAIGO_NO " +
      "WHERE B.SHIYO_FLG = 1 " +
      "ORDER BY B.BIN_NO",
    { HAIGO_NO: haigoNo },
  );
}

/** 配合の単位量の登録件数。レガシー: FrmHaigo.Db.cs:69-72 (GetTanniKensu) */
export function getTanniKensu(db: Db, haigoNo: string): number {
  return count(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo });
}

/** 配合を使っている出荷実績の件数。レガシー: FrmHaigo.Db.cs:196-199 (GetJissekiKensu) */
function getJissekiKensu(db: Db, haigoNo: string): number {
  return count(db, "SELECT COUNT(*) FROM T_JISSEKI WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo });
}

/** そのビンに、登録済みの配合表単位量(NULL でない)があるか。レガシー: FrmHaigo.Db.cs:178-180 */
function hasStoredTanni(db: Db, haigoNo: string, binNo: number): boolean {
  return (
    count(
      db,
      "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO = @BIN_NO AND TANNI_RYO IS NOT NULL",
      { HAIGO_NO: haigoNo, BIN_NO: binNo },
    ) > 0
  );
}

/**
 * 登録できない理由。出荷実績がある配合で、登録済みの配合表単位量を空欄にする行が 1 つでもあれば止める。RULE-048 / RULE-054。
 * blankBinNos = 配合表単位量が空欄の行のビン番号。レガシー: FrmHaigo.Db.cs:176-193 (GetTorokuFukaRiyu)
 */
export function getTorokuFukaRiyu(db: Db, haigoNo: string, blankBinNos: readonly number[]): string | null {
  if (!blankBinNos.some((binNo) => hasStoredTanni(db, haigoNo, binNo))) {
    return null;
  }
  const jisseki = getJissekiKensu(db, haigoNo);
  if (jisseki === 0) {
    return null;
  }
  return (
    "登録済みの配合表単位量を空欄にすると、その単位量は削除されます。\n" +
    `この配合は出荷実績（${jisseki} 件）で使われているため、配合表単位量を削除できません。\n` +
    "（帳票の配合計画値に使います）"
  );
}

/** 削除できない理由(実績 → 予定の順)。なければ null。RULE-042。レガシー: FrmHaigo.Db.cs:205-219 (GetSakujoFukaRiyu) */
export function getSakujoFukaRiyu(db: Db, haigoNo: string): string | null {
  const jisseki = getJissekiKensu(db, haigoNo);
  if (jisseki > 0) {
    return `この配合は出荷実績（${jisseki} 件）で使われているため、削除できません。`;
  }
  const yotei = count(db, "SELECT COUNT(*) FROM T_YOTEI WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo });
  if (yotei > 0) {
    return `この配合は出荷予定（${yotei} 件）で使われているため、削除できません。`;
  }
  return null;
}

/** 配合と単位量を削除する(検査は含まない。同じトランザクション)。レガシー: FrmHaigo.Db.cs:225-232 (DeleteHaigo) */
export function deleteHaigo(db: Db, haigoNo: string): void {
  runInTransaction(db, (tx) => {
    execute(tx, "DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo });
    execute(tx, "DELETE FROM M_HAIGO WHERE HAIGO_NO = @HAIGO_NO", { HAIGO_NO: haigoNo });
  });
}

const SQL_UPDATE =
  "UPDATE M_HAIGO SET YOBIKATA = @YOBIKATA, YOBI_KYODO = @YOBI_KYODO, SLUMP = @SLUMP, " +
  "SAIDAI_SUNPO = @SAIDAI_SUNPO, CEMENT_SHURUI = @CEMENT_SHURUI, YOSEKI_WARIMASHI = @YOSEKI_WARIMASHI, " +
  "BIKO = @BIKO, SAIKOTSUZAI_RITSU = @SAIKOTSUZAI_RITSU WHERE HAIGO_NO = @HAIGO_NO";
const SQL_INSERT =
  "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU) " +
  "VALUES (@HAIGO_NO, @YOBIKATA, @YOBI_KYODO, @SLUMP, @SAIDAI_SUNPO, @CEMENT_SHURUI, @YOSEKI_WARIMASHI, @BIKO, @SAIKOTSUZAI_RITSU)";

/**
 * 単位量の行を登録する。入力した単位量・比率・配合表単位量のどれかがあれば追加(先に消す)、全部空欄ならそのビンの行を消す。
 * 未使用のビン(SHIYO_FLG = 0)の行は消す。RULE-109。レガシー: FrmHaigo.Db.cs:149-169 (SaveTanni)
 */
function saveTanni(db: Db, haigoNo: string, meisai: readonly TanniData[]): void {
  execute(
    db,
    "DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO IN (SELECT BIN_NO FROM M_BIN WHERE SHIYO_FLG = 0)",
    { HAIGO_NO: haigoNo },
  );
  for (const gyo of meisai) {
    execute(db, "DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO AND BIN_NO = @BIN_NO", {
      HAIGO_NO: haigoNo,
      BIN_NO: gyo.binNo,
    });
    if (gyo.haigoRyo === null && gyo.tanniRyo === null && gyo.hiritsu === null) {
      continue;
    }
    execute(
      db,
      "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU) " +
        "VALUES (@HAIGO_NO, @BIN_NO, @HAIGO_RYO, @TANNI_RYO, @KONGO_HIRITSU)",
      { HAIGO_NO: haigoNo, BIN_NO: gyo.binNo, HAIGO_RYO: gyo.haigoRyo, TANNI_RYO: gyo.tanniRyo, KONGO_HIRITSU: gyo.hiritsu },
    );
  }
}

/**
 * 登録(トランザクション)。配合と単位量を同じトランザクションで登録する。RULE-111 / RULE-116。
 * 新規で既存なら例外(既存を置き換えない)。更新で行がなければ追加。レガシー: FrmHaigo.Db.cs:111-142 (SaveHaigo)
 */
export function insertOrUpdateHaigo(db: Db, data: HaigoData, isShinki: boolean, meisai: readonly TanniData[]): void {
  runInTransaction(db, (tx) => {
    const exists = isSonzai(tx, data.haigoNo);
    if (isShinki && exists) {
      throw new Error(`配合番号 ${data.haigoNo} はすでに登録されています。`);
    }
    execute(tx, exists ? SQL_UPDATE : SQL_INSERT, {
      HAIGO_NO: data.haigoNo,
      YOBIKATA: data.yobikata,
      YOBI_KYODO: data.yobiKyodo,
      SLUMP: data.slump,
      SAIDAI_SUNPO: data.saidaiSunpo,
      CEMENT_SHURUI: data.cementShurui,
      YOSEKI_WARIMASHI: data.yosekiWarimashi,
      BIKO: data.biko,
      SAIKOTSUZAI_RITSU: data.saikotsuzaiRitsu,
    });
    saveTanni(tx, data.haigoNo, meisai);
  });
}
