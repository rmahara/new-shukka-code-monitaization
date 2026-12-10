import type { Db } from "@domain/Common/DbAccess";
import type { Dec } from "@domain/Common/Marume";
import { toDecimalOrNull, trimNet } from "@domain/Common/NyuryokuCheck";
import { hanei } from "@domain/Master/HaigoHanei";
import { MSG_HANEI_MAE } from "./constants";
import { toHaneiNyuryoku } from "./convert";
import { getTorokuFukaRiyu } from "./repository";
import type { MeisaiHyoji, MeisaiRow } from "./types";

const sameDec = (a: Dec | null, b: Dec | null): boolean => (a === null || b === null ? a === b : a.eq(b));

/** 比べる値(ビン番号、比率、入力した単位量、配合表単位量)を decimal として読む。空欄は null。レガシー: FrmHaigo.cs:427-430 (ToHikaku) */
function hikakuOf(binNo: number, v: MeisaiHyoji): readonly [number, Dec | null, Dec | null, Dec | null] {
  return [binNo, toDecimalOrNull(v.hiritsu), toDecimalOrNull(v.haigoRyo), toDecimalOrNull(v.tanniRyo)];
}

/** 表示したときから一覧を変えていないか(数値で比べる。配合表の列の名前は含めない)。レガシー: FrmHaigo.cs:422 */
function isUnchanged(rows: readonly MeisaiRow[]): boolean {
  return rows.every((r) => {
    const now = hikakuOf(r.binNo, r);
    const shown = hikakuOf(r.binNo, r.hyoji);
    return now.every((v, i) => (i === 0 ? v === shown[0] : sameDec(v as Dec | null, shown[i] as Dec | null)));
  });
}

/**
 * 反映し直した結果と一覧の配合表単位量が同じか。違えば理由を返す(同じなら null)。
 * 入力も結果も全部空欄なら、単位量なしの配合として登録できる。RULE-043。レガシー: FrmHaigo.Db.cs:78-97 (GetHaneiMachigaiRiyu)
 */
function getHaneiMachigaiRiyu(rows: readonly MeisaiRow[]): string | null {
  if (rows.every((r) => toDecimalOrNull(r.haigoRyo) === null && toDecimalOrNull(r.tanniRyo) === null)) {
    return null;
  }
  const result = hanei(toHaneiNyuryoku(rows));
  if (!result.ok) {
    return result.error;
  }
  const isMachigai = rows.some((r, i) => !sameDec(toDecimalOrNull(r.tanniRyo), result.kekka[i]?.tanniRyo ?? null));
  return isMachigai ? MSG_HANEI_MAE : null;
}

/**
 * 一覧で登録できない理由(登録できるときは null)。一覧の行の検査は済んでいること。
 * 表示したときから変えていなければ反映し直しは求めない(前の版の DB から移した配合は、分け直すと値が変わることがある)。
 * そのあと、出荷実績がある配合で配合表単位量を空欄にしないか調べる。RULE-043 / RULE-048 / RULE-054。レガシー: FrmHaigo.cs:419-424
 */
export function getTorokuMeisaiRiyu(db: Db, haigoNo: string, rows: readonly MeisaiRow[]): string | null {
  const machigai = isUnchanged(rows) ? null : getHaneiMachigaiRiyu(rows);
  if (machigai !== null) {
    return machigai;
  }
  const blankBinNos = rows.filter((r) => toDecimalOrNull(r.tanniRyo) === null).map((r) => r.binNo);
  return getTorokuFukaRiyu(db, trimNet(haigoNo), blankBinNos);
}
