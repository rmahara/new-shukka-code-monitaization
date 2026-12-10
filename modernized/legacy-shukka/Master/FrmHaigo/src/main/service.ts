import type { Db } from "@domain/Common/DbAccess";
import { toIntOrNull, trimNet } from "@domain/Common/NyuryokuCheck";
import { decimalText, requiredDecimalText, toTanniData } from "./convert";
import { checkMeisai } from "./meisai";
import { deleteHaigo, getSakujoFukaRiyu, getTanniKensu, insertOrUpdateHaigo, isSonzai } from "./repository";
import { getTorokuMeisaiRiyu } from "./torokuCheck";
import type {
  HaigoData,
  HaigoError,
  HaigoInput,
  KakuninTorokuResult,
  MeisaiRow,
  SakujoCheckResult,
  SaveResult,
} from "./types";
import { checkShinkiJufuku, validateHaigoHeader } from "./validate";

export { deleteHaigo };

/** 検査済みの入力から保存用の値を作る(自由文は Trim、空欄は "" で NULL にしない)。レガシー: FrmHaigo.cs:397-411 (GetInputData) */
function toHaigoData(input: HaigoInput): HaigoData {
  return {
    haigoNo: trimNet(input.haigoNo),
    yobikata: trimNet(input.yobikata),
    yobiKyodo: toIntOrNull(input.yobiKyodo),
    slump: toIntOrNull(input.slump),
    saidaiSunpo: toIntOrNull(input.saidaiSunpo),
    cementShurui: trimNet(input.cementShurui),
    yosekiWarimashi: requiredDecimalText(input.yosekiWarimashi),
    biko: trimNet(input.biko),
    saikotsuzaiRitsu: decimalText(input.saikotsuzaiRitsu),
  };
}

/**
 * 登録ボタンの確認ダイアログの前までの検査。最初のエラーを返す。
 * 入力 → 重複 → 一覧の行(meisai)→ 反映の整合・空欄にしない(hanei)の順。レガシー: FrmHaigo.cs:162-177
 */
function checkToroku(db: Db, input: HaigoInput, rows: readonly MeisaiRow[], isShinki: boolean): HaigoError | null {
  const header = validateHaigoHeader(input) ?? checkShinkiJufuku(db, input.haigoNo, isShinki);
  if (header !== null) {
    return header;
  }
  const rowError = checkMeisai(rows);
  if (rowError !== null) {
    return { field: "meisai", message: rowError.message };
  }
  const riyu = getTorokuMeisaiRiyu(db, input.haigoNo, rows);
  return riyu === null ? null : { field: "hanei", message: riyu };
}

/** 登録ボタンの確認ダイアログの前まで。追加か更新かは画面の状態(isShinki)で決める。RULE-111。レガシー: FrmHaigo.cs:158-185 */
export function kakuninTorokuHaigo(
  db: Db,
  input: HaigoInput,
  rows: readonly MeisaiRow[],
  isShinki: boolean,
): KakuninTorokuResult {
  const error = checkToroku(db, input, rows, isShinki);
  if (error !== null) {
    return { ok: false, error };
  }
  return {
    ok: true,
    confirmMessage: `配合番号 ${trimNet(input.haigoNo)} を${isShinki ? "追加" : "更新"}します。よろしいですか？`,
  };
}

/** 検査を btnToroku_Click と同じ順で再実行して保存する(レガシーの SaveHaigo にはない。API の安全のため)。RULE-111。レガシー: FrmHaigo.cs:186-188, 435-441 */
export function saveHaigo(db: Db, input: HaigoInput, rows: readonly MeisaiRow[], isShinki: boolean): SaveResult {
  const error = checkToroku(db, input, rows, isShinki);
  if (error !== null) {
    return { ok: false, error };
  }
  const data = toHaigoData(input);
  insertOrUpdateHaigo(db, data, isShinki, toTanniData(rows));
  return { ok: true, haigoNo: data.haigoNo };
}

/** 削除の確認メッセージ。配合表単位量もいっしょに消えることを知らせる。レガシー: FrmHaigo.cs:446-455 */
function getSakujoKakuninMsg(db: Db, haigoNo: string): string {
  const tanni = getTanniKensu(db, haigoNo);
  const tanniLine = tanni > 0 ? `\nこの配合の配合表単位量（${tanni} 件）もいっしょに削除します。` : "";
  return `配合番号 ${haigoNo} を削除します。${tanniLine}\nよろしいですか？`;
}

/** 削除ボタンの確認ダイアログの前まで(新規状態の判定はない)。RULE-107。レガシー: FrmHaigo.cs:195-211 */
export function checkSakujoHaigo(db: Db, rawHaigoNo: string): SakujoCheckResult {
  const haigoNo = trimNet(rawHaigoNo);
  if (haigoNo === "" || !isSonzai(db, haigoNo)) {
    return { ok: false, error: { field: "ichiran", message: "削除する配合を一覧から選んでください。" } };
  }
  const riyu = getSakujoFukaRiyu(db, haigoNo);
  if (riyu !== null) {
    return { ok: false, error: { field: "none", message: riyu } };
  }
  return { ok: true, haigoNo, confirmMessage: getSakujoKakuninMsg(db, haigoNo) };
}
