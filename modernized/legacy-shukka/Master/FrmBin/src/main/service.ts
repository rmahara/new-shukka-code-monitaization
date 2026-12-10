import { isSeisu, toInt } from "@domain/Common/NyuryokuCheck";
import type { Db } from "@domain/Common/DbAccess";
import { BIN_MAX_LENGTH } from "./constants";
import { deleteBin, getSakujoFukaRiyu, insertOrUpdateBin, isSonzai, kbnJogenErrorOf, ketaGenshoKakuninOf } from "./repository";
import type { BinData, BinError, BinInput, KakuninTorokuResult, SakujoCheckResult, SaveResult } from "./types";
import { checkShinkiJufuku, toBinData, validateBin } from "./validate";

export { deleteBin };

/** 材料区分ごとのビン数の上限エラー(検査済みの入力に使う)。RULE-083。レガシー: FrmBin.Db.cs:133-145 */
export function getKbnJogenError(db: Db, input: BinInput): string | null {
  return kbnJogenErrorOf(db, toBinData(input));
}

/** 小数桁を減らすときの警告(検査済みの入力に使う)。RULE-053。レガシー: FrmBin.Db.cs:113-127 */
export function getKetaGenshoKakunin(db: Db, input: BinInput): string | null {
  return ketaGenshoKakuninOf(db, toBinData(input));
}

/** 検査 → 重複 → 材料区分ごとの上限。最初のエラーを返す(通れば保存用の値)。レガシー: FrmBin.cs:88-99 */
function checkAll(db: Db, input: BinInput, isShinki: boolean): { error: BinError } | { data: BinData } {
  const error = validateBin(db, input) ?? checkShinkiJufuku(db, input.binNo, isShinki);
  if (error !== null) {
    return { error };
  }
  const data = toBinData(input);
  const jogen = kbnJogenErrorOf(db, data);
  return jogen === null ? { data } : { error: { field: "zairyoKbn", message: jogen } };
}

/** 登録ボタンの確認ダイアログの前まで。警告(小数桁の減少)があれば確認文言の前に付け、既定は「いいえ」。レガシー: FrmBin.cs:84-113 */
export function kakuninTorokuBin(db: Db, input: BinInput, isShinki: boolean): KakuninTorokuResult {
  const checked = checkAll(db, input, isShinki);
  if ("error" in checked) {
    return { ok: false, error: checked.error };
  }
  const data = checked.data;
  const msg = `ビン番号 ${data.binNo} を${isShinki ? "追加" : "更新"}します。よろしいですか？`;
  const keikoku = ketaGenshoKakuninOf(db, data);
  return keikoku === null
    ? { ok: true, confirmMessage: msg, isDefaultNo: false }
    : { ok: true, confirmMessage: `${keikoku}\n\n${msg}`, isDefaultNo: true };
}

/** 検査・重複・上限を再実行して保存する。レガシー: FrmBin.cs:88-119(保存時の再検査はレガシーにない。API の安全のため) */
export function saveBin(db: Db, input: BinInput, isShinki: boolean): SaveResult {
  const checked = checkAll(db, input, isShinki);
  if ("error" in checked) {
    return { ok: false, error: checked.error };
  }
  insertOrUpdateBin(db, checked.data, isShinki);
  return { ok: true, binNo: checked.data.binNo };
}

/** 削除ボタンの確認ダイアログの前まで。レガシー: FrmBin.cs:127-146 */
export function checkSakujoBin(db: Db, rawBinNo: string): SakujoCheckResult {
  const binNo = isSeisu(rawBinNo, BIN_MAX_LENGTH.binNo) ? toInt(rawBinNo) : null;
  if (binNo === null || !isSonzai(db, binNo)) {
    return { ok: false, error: { field: "ichiran", message: "削除するビンを一覧から選んでください。" } };
  }
  const riyu = getSakujoFukaRiyu(db, binNo);
  if (riyu !== null) {
    return { ok: false, error: { field: "none", message: riyu } };
  }
  return { ok: true, binNo, confirmMessage: `ビン番号 ${binNo} を削除します。よろしいですか？` };
}
