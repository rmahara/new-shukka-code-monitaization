import { execute, query, runInTransaction, scalar, toStr, type Db } from "@domain/Common/DbAccess";
import type { KeiyakuInput, KeiyakuRow } from "./types";

const SQL_ICHIRAN =
  "SELECT KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO FROM M_KEIYAKU ORDER BY KEIYAKU_CD";
const SQL_COUNT = "SELECT COUNT(*) FROM M_KEIYAKU WHERE KEIYAKU_CD = @KEIYAKU_CD";
const SQL_UPDATE =
  "UPDATE M_KEIYAKU SET SEKOSHA_MEI = @SEKOSHA_MEI, GENBA_MEI = @GENBA_MEI, GENBA_JUSHO = @GENBA_JUSHO, " +
  "TEL = @TEL, BIKO = @BIKO WHERE KEIYAKU_CD = @KEIYAKU_CD";
const SQL_INSERT =
  "INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI, GENBA_JUSHO, TEL, BIKO) " +
  "VALUES (@KEIYAKU_CD, @SEKOSHA_MEI, @GENBA_MEI, @GENBA_JUSHO, @TEL, @BIKO)";

/** 一覧(契約コード順)。レガシー: FrmKeiyaku.cs:278-282 (GetIchiran) */
export function getKeiyakuIchiran(db: Db): readonly KeiyakuRow[] {
  return query(db, SQL_ICHIRAN).map((r) => ({
    keiyakuCd: toStr(r["KEIYAKU_CD"]),
    sekoshaMei: toStr(r["SEKOSHA_MEI"]),
    genbaMei: toStr(r["GENBA_MEI"]),
    genbaJusho: toStr(r["GENBA_JUSHO"]),
    tel: toStr(r["TEL"]),
    biko: toStr(r["BIKO"]),
  }));
}

/** 契約コードが登録済みか(渡された文字列のまま照合する)。レガシー: FrmKeiyaku.cs:285-289 (IsSonzai) */
export function isSonzai(db: Db, keiyakuCd: string): boolean {
  return Number(scalar(db, SQL_COUNT, { KEIYAKU_CD: keiyakuCd })) > 0;
}

/** 保存用に各値を Trim した入力 */
export function toTrimmed(input: KeiyakuInput, trim: (s: string) => string): KeiyakuInput {
  return {
    keiyakuCd: trim(input.keiyakuCd),
    sekoshaMei: trim(input.sekoshaMei),
    genbaMei: trim(input.genbaMei),
    genbaJusho: trim(input.genbaJusho),
    tel: trim(input.tel),
    biko: trim(input.biko),
  };
}

/**
 * 登録(トランザクション)。新規で既存なら例外(既存を置き換えない)。更新で行がなければ追加。
 * 値は Trim 済みで渡す。空文字は NULL にしない。レガシー: FrmKeiyaku.cs:296-319 (SaveKeiyaku)
 */
export function insertOrUpdateKeiyaku(db: Db, data: KeiyakuInput, isShinki: boolean): void {
  runInTransaction(db, (tx) => {
    const exists = isSonzai(tx, data.keiyakuCd);
    if (isShinki && exists) {
      throw new Error(`契約コード ${data.keiyakuCd} はすでに登録されています。`);
    }
    execute(tx, exists ? SQL_UPDATE : SQL_INSERT, {
      KEIYAKU_CD: data.keiyakuCd,
      SEKOSHA_MEI: data.sekoshaMei,
      GENBA_MEI: data.genbaMei,
      GENBA_JUSHO: data.genbaJusho,
      TEL: data.tel,
      BIKO: data.biko,
    });
  });
}

/** 契約を削除する(検査は含まない)。レガシー: FrmKeiyaku.cs:343-346 (DeleteKeiyaku) */
export function deleteKeiyaku(db: Db, keiyakuCd: string): void {
  execute(db, "DELETE FROM M_KEIYAKU WHERE KEIYAKU_CD = @KEIYAKU_CD", { KEIYAKU_CD: keiyakuCd });
}

/** 削除できない理由(実績 → 予定の順)。なければ null。RULE-044。レガシー: FrmKeiyaku.cs:325-340 */
export function getSakujoFukaRiyu(db: Db, keiyakuCd: string): string | null {
  const jisseki = Number(scalar(db, "SELECT COUNT(*) FROM T_JISSEKI WHERE KEIYAKU_CD = @KEIYAKU_CD", { KEIYAKU_CD: keiyakuCd }));
  if (jisseki > 0) {
    return `この契約は出荷実績（${jisseki} 件）で使われているため、削除できません。`;
  }
  const yotei = Number(scalar(db, "SELECT COUNT(*) FROM T_YOTEI WHERE KEIYAKU_CD = @KEIYAKU_CD", { KEIYAKU_CD: keiyakuCd }));
  if (yotei > 0) {
    return `この契約は出荷予定（${yotei} 件）で使われているため、削除できません。`;
  }
  return null;
}
