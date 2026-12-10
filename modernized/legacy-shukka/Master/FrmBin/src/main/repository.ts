import { execute, query, runInTransaction, scalar, toInt, toStr, type Db } from "@domain/Common/DbAccess";
import { getMei } from "@domain/Common/ZairyoKbn";
import { trimNet } from "@domain/Common/NyuryokuCheck";
import { getBinSuMax } from "@domain/Report/TanniryoCalc";
import type { BinData, BinRow } from "./types";

const count = (db: Db, sql: string, params: Record<string, unknown>): number => Number(scalar(db, sql, params));

/** 一覧(ビン番号順)。材料区分名と使用の表示を足す。レガシー: FrmBin.Db.cs:54-66 (GetIchiran) */
export function getBinIchiran(db: Db): readonly BinRow[] {
  const rows = query(
    db,
    "SELECT BIN_NO, BIN_KIGO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG FROM M_BIN ORDER BY BIN_NO",
  );
  return rows.map((r) => {
    const kbn = toInt(r["ZAIRYO_KBN"]) ?? 0;
    const shiyo = toInt(r["SHIYO_FLG"]);
    return {
      binNo: toInt(r["BIN_NO"]) ?? 0,
      binKigo: toStr(r["BIN_KIGO"]),
      zairyoKbn: kbn,
      zairyoKbnMei: getMei(kbn),
      zairyoMei: toStr(r["ZAIRYO_MEI"]),
      keiryoKeta: toInt(r["KEIRYO_KETA"]) ?? 0,
      shiyoFlg: shiyo ?? 0,
      shiyoMei: shiyo === 1 ? "使用" : "未使用",
    };
  });
}

/** ビン番号が登録済みか。レガシー: FrmBin.Db.cs:69-73 */
export function isSonzai(db: Db, binNo: number): boolean {
  return count(db, "SELECT COUNT(*) FROM M_BIN WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo }) > 0;
}

/** ビン記号が binNo 以外のビンで使われているか(大文字小文字の違いだけも同じ)。レガシー: FrmBin.Db.cs:76-79 */
export function isBinKigoJufuku(db: Db, binKigo: string, binNo: number): boolean {
  return (
    count(db, "SELECT COUNT(*) FROM M_BIN WHERE UPPER(BIN_KIGO) = UPPER(@BIN_KIGO) AND BIN_NO <> @BIN_NO", {
      BIN_KIGO: trimNet(binKigo),
      BIN_NO: binNo,
    }) > 0
  );
}

const SQL_UPDATE =
  "UPDATE M_BIN SET ZAIRYO_KBN = @ZAIRYO_KBN, ZAIRYO_MEI = @ZAIRYO_MEI, KEIRYO_KETA = @KEIRYO_KETA, " +
  "SHIYO_FLG = @SHIYO_FLG, BIN_KIGO = @BIN_KIGO WHERE BIN_NO = @BIN_NO";
const SQL_INSERT =
  "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) " +
  "VALUES (@BIN_NO, @ZAIRYO_KBN, @ZAIRYO_MEI, @KEIRYO_KETA, @SHIYO_FLG, @BIN_KIGO)";

/** 登録(トランザクション)。新規で既存なら例外。更新で行がなければ追加。レガシー: FrmBin.Db.cs:85-108 (SaveBin) */
export function insertOrUpdateBin(db: Db, data: BinData, isShinki: boolean): void {
  runInTransaction(db, (tx) => {
    const exists = isSonzai(tx, data.binNo);
    if (isShinki && exists) {
      throw new Error(`ビン番号 ${data.binNo} はすでに登録されています。`);
    }
    execute(tx, exists ? SQL_UPDATE : SQL_INSERT, {
      BIN_NO: data.binNo,
      ZAIRYO_KBN: data.zairyoKbn,
      ZAIRYO_MEI: data.zairyoMei,
      KEIRYO_KETA: data.keiryoKeta,
      SHIYO_FLG: data.isShiyo ? 1 : 0,
      BIN_KIGO: trimNet(data.binKigo),
    });
  });
}

/** 配合表単位量・動荷重で使われているビンか。レガシー: FrmBin.Db.cs:148-152 */
function isShiyoChu(db: Db, binNo: number): boolean {
  return (
    count(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo }) > 0 ||
    count(db, "SELECT COUNT(*) FROM T_DOKAJU WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo }) > 0
  );
}

/** 小数桁を減らすときの警告。なければ null。RULE-053。レガシー: FrmBin.Db.cs:113-127 */
export function ketaGenshoKakuninOf(db: Db, data: BinData): string | null {
  const rows = query(db, "SELECT KEIRYO_KETA FROM M_BIN WHERE BIN_NO = @BIN_NO", { BIN_NO: data.binNo });
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  const isGensho = data.keiryoKeta < (toInt(row["KEIRYO_KETA"]) ?? 0);
  if (!isGensho || !isShiyoChu(db, data.binNo)) {
    return null;
  }
  return (
    "このビンは使用中です（動荷重または配合表単位量で使われています）。\n" +
    "小数桁を減らしても既存のデータは変更されませんが、帳票の表示桁が変わります。"
  );
}

/** 材料区分のビン数が上限(帳票のその区分の列の数)を超えるときのエラー。使用を外したビンも数える。RULE-083。レガシー: FrmBin.Db.cs:133-145 */
export function kbnJogenErrorOf(db: Db, data: BinData): string | null {
  const jogen = getBinSuMax(data.zairyoKbn);
  const hoka = count(db, "SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @ZAIRYO_KBN AND BIN_NO <> @BIN_NO", {
    ZAIRYO_KBN: data.zairyoKbn,
    BIN_NO: data.binNo,
  });
  if (hoka < jogen) {
    return null;
  }
  const mei = getMei(data.zairyoKbn);
  return (
    `${mei}のビンは ${jogen} つまでです（帳票の${mei}の列が ${jogen} 列のため）。\n` +
    "使わなくなったビンを削除するか、ほかの材料区分にしてから登録してください。"
  );
}

/** 削除できない理由(配合表単位量 → 動荷重の順)。なければ null。RULE-078。レガシー: FrmBin.Db.cs:158-173 */
export function getSakujoFukaRiyu(db: Db, binNo: number): string | null {
  const tanni = count(db, "SELECT COUNT(*) FROM M_HAIGO_TANNI WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo });
  if (tanni > 0) {
    return `このビンは配合表単位量（${tanni} 件）で使われているため、削除できません。\n使わなくなったビンは「使用する」を外して登録してください。`;
  }
  const dokaju = count(db, "SELECT COUNT(*) FROM T_DOKAJU WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo });
  if (dokaju > 0) {
    return `このビンは動荷重（${dokaju} 件）で使われているため、削除できません。\n使わなくなったビンは「使用する」を外して登録してください。`;
  }
  return null;
}

/** ビンを削除する(検査は含まない)。レガシー: FrmBin.Db.cs:176-179 */
export function deleteBin(db: Db, binNo: number): void {
  execute(db, "DELETE FROM M_BIN WHERE BIN_NO = @BIN_NO", { BIN_NO: binNo });
}
