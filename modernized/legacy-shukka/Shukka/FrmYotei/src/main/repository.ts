import { execute, query, runInImmediateTransaction, scalar, toDecimal, toInt, toStr, type Db } from "@domain/Common/DbAccess";
import { formatSuchi } from "@domain/Common/NyuryokuCheck";
import { count } from "@domain/Common/DbHojo";
import {
  EDABAN_MAX,
  SHUKKA_NO_MAX,
  YOTEI_WHERE,
  yoteiBangou,
  yoteiBangouSql,
  yoteiParams,
  type YoteiKey,
} from "@domain/Common/ShukkaKey";
import { YOTEI_SURYO_KETA } from "./constants";
import type { YoteiData, YoteiRow } from "./types";

const pad3 = (n: number): string => String(n).padStart(3, "0");

/**
 * 一覧(出荷日・出荷No・枝番の順)。shukkaBi を渡すとその日だけ、null なら全部。"" は一致なし。
 * 数量は一覧の書式(小数 2 桁)の文字にする。レガシー: FrmYotei.cs:398-410 (GetIchiran)、:309 (FormatSuchi)
 */
export function getYoteiIchiran(db: Db, shukkaBi: string | null): readonly YoteiRow[] {
  const rows = query(
    db,
    "SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, " + yoteiBangouSql("Y") + " AS YOTEI_BANGOU, " +
      "Y.KAISHI_JIKOKU, Y.KEIYAKU_CD, K.GENBA_MEI, Y.HAIGO_NO, H.YOBIKATA, Y.YOTEI_SURYO, Y.BIKO " +
      "FROM T_YOTEI Y " +
      "LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = Y.KEIYAKU_CD " +
      "LEFT JOIN M_HAIGO H ON H.HAIGO_NO = Y.HAIGO_NO " +
      "WHERE @SHUKKA_BI IS NULL OR Y.SHUKKA_BI = @SHUKKA_BI " +
      "ORDER BY Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN",
    { SHUKKA_BI: shukkaBi },
  );
  return rows.map((r) => ({
    shukkaBi: toStr(r["SHUKKA_BI"]),
    shukkaNo: toInt(r["SHUKKA_NO"]) ?? 0,
    edaban: toInt(r["EDABAN"]) ?? 0,
    yoteiBangou: toStr(r["YOTEI_BANGOU"]),
    kaishiJikoku: toStr(r["KAISHI_JIKOKU"]),
    keiyakuCd: toStr(r["KEIYAKU_CD"]),
    genbaMei: toStr(r["GENBA_MEI"]),
    haigoNo: toStr(r["HAIGO_NO"]),
    yobikata: toStr(r["YOBIKATA"]),
    yoteiSuryo: formatSuchi(toDecimal(r["YOTEI_SURYO"]), YOTEI_SURYO_KETA.shosu),
    biko: toStr(r["BIKO"]),
  }));
}

/** 日付のプルダウン用。予定がある出荷日を新しい順に返す。レガシー: FrmYotei.cs:413-416 (GetShukkaBiList) */
export function getShukkaBiList(db: Db): readonly string[] {
  return query(db, "SELECT DISTINCT SHUKKA_BI FROM T_YOTEI ORDER BY SHUKKA_BI DESC").map((r) => toStr(r["SHUKKA_BI"]));
}

/** 予定が登録済みか。レガシー: FrmYotei.cs:419-422 (IsSonzai) */
export function isSonzai(db: Db, key: YoteiKey): boolean {
  return count(db, `SELECT COUNT(*) FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams(key)) > 0;
}

/** 登録済みの予定の出荷日・契約・配合(画面の読み取り専用欄に出る値)。なければ null。レガシー: FrmYotei.cs:303-312 (ShowSentakuGyo) */
export function getYoteiKeyFields(
  db: Db,
  key: YoteiKey,
): { readonly shukkaBi: string; readonly keiyakuCd: string; readonly haigoNo: string } | null {
  const row = query(db, `SELECT SHUKKA_BI, KEIYAKU_CD, HAIGO_NO FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams(key))[0];
  return row === undefined
    ? null
    : { shukkaBi: toStr(row["SHUKKA_BI"]), keiyakuCd: toStr(row["KEIYAKU_CD"]), haigoNo: toStr(row["HAIGO_NO"]) };
}

/** 同じ出荷日・契約・配合の予定のキー(なければ null。複数なら出荷No・枝番が小さい方)。RULE-046。レガシー: FrmYotei.cs:425-442 */
export function getJufukuKey(db: Db, shukkaBi: string, keiyakuCd: string, haigoNo: string): YoteiKey | null {
  const row = query(
    db,
    "SELECT SHUKKA_NO, EDABAN FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND KEIYAKU_CD = @KEIYAKU_CD AND HAIGO_NO = @HAIGO_NO " +
      "ORDER BY SHUKKA_NO, EDABAN LIMIT 1",
    { SHUKKA_BI: shukkaBi, KEIYAKU_CD: keiyakuCd, HAIGO_NO: haigoNo },
  )[0];
  return row === undefined ? null : { shukkaBi, shukkaNo: toInt(row["SHUKKA_NO"]) ?? 0, edaban: toInt(row["EDABAN"]) ?? 0 };
}

/**
 * 新しい予定に振るキー(計算だけで書き込まない)。同じ出荷日・契約の予定があればその出荷No(最小)で枝番を最大+1、
 * なければその日の出荷No の最大+1 で枝番 1。上限(999 / 99)を超えるなら例外。RULE-013。レガシー: FrmYotei.cs:448-479 (GetFuriKey)
 */
export function getFuriKey(db: Db, shukkaBi: string, keiyakuCd: string): YoteiKey {
  const minNo = toInt(
    scalar(db, "SELECT MIN(SHUKKA_NO) FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND KEIYAKU_CD = @KEIYAKU_CD", {
      SHUKKA_BI: shukkaBi,
      KEIYAKU_CD: keiyakuCd,
    }),
  );
  if (minNo === null) {
    const no = toInt(scalar(db, "SELECT IFNULL(MAX(SHUKKA_NO), 0) + 1 FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI", { SHUKKA_BI: shukkaBi })) ?? 1;
    if (no > SHUKKA_NO_MAX) {
      throw new Error(`出荷日 ${shukkaBi} の出荷No は ${SHUKKA_NO_MAX} まで使っているため、新しい契約の予定を追加できません。`);
    }
    return { shukkaBi, shukkaNo: no, edaban: 1 };
  }
  const eda =
    toInt(
      scalar(db, "SELECT IFNULL(MAX(EDABAN), 0) + 1 FROM T_YOTEI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO", {
        SHUKKA_BI: shukkaBi,
        SHUKKA_NO: minNo,
      }),
    ) ?? 1;
  if (eda > EDABAN_MAX) {
    throw new Error(
      `出荷日 ${shukkaBi} の出荷No ${pad3(minNo)} の枝番は ${EDABAN_MAX} まで使っているため、この契約の予定を追加できません。`,
    );
  }
  return { shukkaBi, shukkaNo: minNo, edaban: eda };
}

/** 削除できない理由(出荷実績=伝票がある)。なければ null。RULE-041。レガシー: FrmYotei.cs:547-561 (GetSakujoFukaRiyu) */
export function getSakujoFukaRiyu(db: Db, key: YoteiKey): string | null {
  const jisseki = count(db, `SELECT COUNT(*) FROM T_JISSEKI WHERE ${YOTEI_WHERE}`, yoteiParams(key));
  return jisseki > 0 ? `この予定には出荷実績（${jisseki} 件）があるため、削除できません。` : null;
}

/** 追加(書き込みトランザクション。読んでから書くので最初から書き込みロックを取り、同時登録は待たせる)。重複の再検査 → 採番 → INSERT を 1 つにする。登録したキーを返す。RULE-013。レガシー: FrmYotei.cs:506-523 (SaveYotei) */
export function insertYotei(db: Db, data: YoteiData): YoteiKey {
  return runInImmediateTransaction(db, (tx) => {
    // 画面でも調べるが、調べた後にほかの PC が同じ予定を足すことがあるので、トランザクションの中でも調べる(文言は 2 行目なし)
    const jufuku = getJufukuKey(tx, data.shukkaBi, data.keiyakuCd, data.haigoNo);
    if (jufuku !== null) {
      throw new Error(`出荷日 ${data.shukkaBi} に、同じ契約・配合の出荷予定（出荷No ${yoteiBangou(jufuku)}）がすでにあります。`);
    }
    const key = getFuriKey(tx, data.shukkaBi, data.keiyakuCd);
    execute(
      tx,
      "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN, KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, KAISHI_JIKOKU, BIKO) " +
        "VALUES (@SHUKKA_BI, @SHUKKA_NO, @EDABAN, @KEIYAKU_CD, @HAIGO_NO, @YOTEI_SURYO, @KAISHI_JIKOKU, @BIKO)",
      yoteiParams(key, {
        KEIYAKU_CD: data.keiyakuCd,
        HAIGO_NO: data.haigoNo,
        YOTEI_SURYO: data.yoteiSuryo,
        KAISHI_JIKOKU: data.kaishiJikoku,
        BIKO: data.biko,
      }),
    );
    return key;
  });
}

/** 更新(予定数量・開始時刻・備考だけ)。0 件なら例外。RULE-108。レガシー: FrmYotei.cs:527-541 (UpdateYotei) */
export function updateYotei(db: Db, key: YoteiKey, data: YoteiData): void {
  runInImmediateTransaction(db, (tx) => {
    const kensu = execute(
      tx,
      `UPDATE T_YOTEI SET YOTEI_SURYO = @YOTEI_SURYO, KAISHI_JIKOKU = @KAISHI_JIKOKU, BIKO = @BIKO WHERE ${YOTEI_WHERE}`,
      yoteiParams(key, { YOTEI_SURYO: data.yoteiSuryo, KAISHI_JIKOKU: data.kaishiJikoku, BIKO: data.biko }),
    );
    if (kensu === 0) {
      throw new Error(
        `出荷日 ${key.shukkaBi} の出荷No ${yoteiBangou(key)} の予定がありません（ほかの PC で削除されたかもしれません）。`,
      );
    }
  });
}

/** 削除(トランザクション)。ガードを中で調べ直し、出荷指示配合値(T_YOTEI_SHIJI)と予定を消す。RULE-041。レガシー: FrmYotei.cs:567-579 */
export function deleteYotei(db: Db, key: YoteiKey): void {
  runInImmediateTransaction(db, (tx) => {
    const riyu = getSakujoFukaRiyu(tx, key);
    if (riyu !== null) {
      throw new Error(riyu);
    }
    execute(tx, `DELETE FROM T_YOTEI_SHIJI WHERE ${YOTEI_WHERE}`, yoteiParams(key));
    execute(tx, `DELETE FROM T_YOTEI WHERE ${YOTEI_WHERE}`, yoteiParams(key));
  });
}
