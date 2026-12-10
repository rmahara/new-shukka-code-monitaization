import { trimNet } from "@domain/Common/NyuryokuCheck";
import type { Db } from "@domain/Common/DbAccess";
import { deleteKeiyaku, getSakujoFukaRiyu, insertOrUpdateKeiyaku, isSonzai, toTrimmed } from "./repository";
import type { KakuninTorokuResult, KeiyakuError, KeiyakuInput, SakujoCheckResult, SaveResult } from "./types";
import { validateKeiyaku } from "./validate";

export { deleteKeiyaku };

/** 新規のとき、契約コードが未登録か(既存を置き換えない)。レガシー: FrmKeiyaku.cs:228-238 */
export function checkShinkiJufuku(db: Db, keiyakuCd: string, isShinki: boolean): KeiyakuError | null {
  const cd = trimNet(keiyakuCd);
  if (!isShinki || !isSonzai(db, cd)) {
    return null;
  }
  return {
    field: "keiyakuCd",
    message: `契約コード ${cd} はすでに登録されています。\nその契約を直すときは、一覧から選んでください。`,
  };
}

/** 検査 → 重複。最初のエラーを返す */
function checkInput(db: Db, input: KeiyakuInput, isShinki: boolean): KeiyakuError | null {
  return validateKeiyaku(input) ?? checkShinkiJufuku(db, input.keiyakuCd, isShinki);
}

/** 登録ボタンの確認ダイアログの前まで。レガシー: FrmKeiyaku.cs:90-103 */
export function kakuninTorokuKeiyaku(db: Db, input: KeiyakuInput, isShinki: boolean): KakuninTorokuResult {
  const error = checkInput(db, input, isShinki);
  if (error !== null) {
    return { ok: false, error };
  }
  const cd = trimNet(input.keiyakuCd);
  return { ok: true, confirmMessage: `契約コード ${cd} を${isShinki ? "追加" : "更新"}します。よろしいですか？` };
}

/** 検査と重複を再実行して保存する。レガシー: FrmKeiyaku.cs:94-110 */
export function saveKeiyaku(db: Db, input: KeiyakuInput, isShinki: boolean): SaveResult {
  const error = checkInput(db, input, isShinki);
  if (error !== null) {
    return { ok: false, error };
  }
  const data = toTrimmed(input, trimNet);
  insertOrUpdateKeiyaku(db, data, isShinki);
  return { ok: true, keiyakuCd: data.keiyakuCd };
}

/** 削除ボタンの確認ダイアログの前まで。レガシー: FrmKeiyaku.cs:120-135 */
export function checkSakujoKeiyaku(db: Db, rawKeiyakuCd: string): SakujoCheckResult {
  const cd = trimNet(rawKeiyakuCd);
  if (cd === "" || !isSonzai(db, cd)) {
    return { ok: false, error: { field: "ichiran", message: "削除する契約を一覧から選んでください。" } };
  }
  const riyu = getSakujoFukaRiyu(db, cd);
  if (riyu !== null) {
    return { ok: false, error: { field: "none", message: riyu } };
  }
  return { ok: true, keiyakuCd: cd, confirmMessage: `契約コード ${cd} を削除します。よろしいですか？` };
}
