import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import { toDecimal, trimNet } from "@domain/Common/NyuryokuCheck";
import {
  denpyoHyoji,
  formatBangou,
  parseYoteiKey,
  yoteiBangou,
  type DenpyoKey,
  type YoteiKey,
} from "@domain/Common/ShukkaKey";
import { MSG_SELECT_DENPYO } from "./constants";
import {
  deleteJisseki,
  getNextRuikeiDaisu,
  getNextTojitsuRuikeiDaisu,
  getSakujoFukaRiyu,
  getYoteiKeiyakuHaigo,
  insertJisseki,
  isSonzai,
  updateJisseki,
  type SaveValues,
} from "./repository";
import type {
  JissekiError,
  JissekiInput,
  JissekiTarget,
  KakuninTorokuResult,
  SakujoCheckResult,
  SaveResult,
  YoteiPreview,
} from "./types";
import { checkYotei, validateJissekiInput } from "./validate";

export { deleteJisseki };

/**
 * 入力欄の文字を decimal.Parse してから文字に戻したもの(先頭の 0 は消え、小数桁は保つ)。
 * 例: "01.50" → "1.50"、"3" → "3"。差異 D2: Dec は桁を持たないので、文字の小数桁で toFixed する(FrmHaigo の convert.ts と同じ扱い)。
 * レガシー: NyuryokuCheck.cs:85-89 (ToDecimal) + DbAccess.cs:58-69 (P)
 */
function seizoRyoText(text: string): string {
  return toDecimal(text).toFixed(trimNet(text).split(".")[1]?.length ?? 0);
}

function toSaveValues(input: JissekiInput): SaveValues {
  return {
    shaBan: trimNet(input.shaBan),
    seizoRyo: seizoRyoText(input.seizoRyo),
    hatsuJikoku: trimNet(input.hatsuJikoku),
  };
}

/** 新規の予定のキー。形が違えば例外(レガシーは null 参照で例外。FrmJisseki.cs:431)。 */
function toYoteiKey(shukkaBi: string, bangou: string | null): YoteiKey {
  const key = parseYoteiKey(shukkaBi, bangou);
  if (key === null) {
    throw new Error(`予定番号の形が正しくありません。(${bangou ?? ""})`);
  }
  return key;
}

/** 予定 → 車番 → 製造量 → 発時刻の順の検査。レガシー: FrmJisseki.cs:389-395 (InputCheck) */
function checkInput(db: Db, target: JissekiTarget, input: JissekiInput): JissekiError | null {
  return checkYotei(db, target) ?? validateJissekiInput(input);
}

/** 登録ボタンの確認ダイアログの前まで(既定ボタンは「はい」)。新規か更新かは画面の状態で決める。RULE-114。レガシー: FrmJisseki.cs:163-175 */
export function kakuninTorokuJisseki(db: Db, target: JissekiTarget, input: JissekiInput): KakuninTorokuResult {
  const error = checkInput(db, target, input);
  if (error !== null) {
    return { ok: false, error };
  }
  const confirmMessage = target.isShinki
    ? `予定 ${yoteiBangou(toYoteiKey(target.shukkaBi, target.yoteiBangou))} の伝票を追加します。よろしいですか？`
    : `${denpyoHyoji(target.key)} を更新します。よろしいですか？`;
  return { ok: true, confirmMessage };
}

/** 更新は 0 件なら例外、新規は予定がなければ例外。レガシー: FrmJisseki.Db.cs:95-130 */
function write(db: Db, target: JissekiTarget, values: SaveValues): DenpyoKey {
  if (!target.isShinki) {
    if (!updateJisseki(db, target.key, values)) {
      throw new Error(`${denpyoHyoji(target.key)}（出荷日 ${target.key.shukkaBi}）の伝票がありません。`);
    }
    return target.key;
  }
  const yotei = toYoteiKey(target.shukkaBi, target.yoteiBangou);
  const key = insertJisseki(db, yotei, values);
  if (key === null) {
    throw new Error(`出荷日 ${yotei.shukkaBi} の予定 ${yoteiBangou(yotei)} がありません。`);
  }
  return key;
}

/**
 * 検査を登録ボタンと同じ順で再実行して保存する(レガシーの SaveJisseki に再検査はない。API の安全のため)。
 * 1 つの書き込みトランザクションで、番号をトランザクション内で読み直す。RULE-001 / RULE-114 / RULE-129 / RULE-135。
 */
export function saveJisseki(db: Db, target: JissekiTarget, input: JissekiInput): SaveResult {
  const error = checkInput(db, target, input);
  if (error !== null) {
    return { ok: false, error };
  }
  const values = toSaveValues(input);
  const key = runInImmediateTransaction(db, (tx) => write(tx, target, values));
  return { ok: true, key, infoMessage: `登録しました（${denpyoHyoji(key)}）。` };
}

/** 削除ボタンの確認ダイアログの前まで(既定ボタンは「いいえ」)。RULE-058 / RULE-101。レガシー: FrmJisseki.cs:196-208 */
export function checkSakujoJisseki(db: Db, isShinki: boolean, key: DenpyoKey | null): SakujoCheckResult {
  if (isShinki || key === null || !isSonzai(db, key)) {
    return { ok: false, error: { field: "ichiran", message: MSG_SELECT_DENPYO } };
  }
  const riyu = getSakujoFukaRiyu(db, key);
  if (riyu !== null) {
    return { ok: false, error: { field: "none", message: riyu } };
  }
  return { ok: true, key, confirmMessage: `${denpyoHyoji(key)} を削除します。よろしいですか？` };
}

/**
 * 予定を選んだときの表示(契約・配合・見込みの伝票No・当日累計台数)。見込みで、実際の番号は登録時に振る。RULE-001 / RULE-135。
 * 差異: コンボの行の代わりに T_YOTEI から読む。予定がなければ例外。レガシー: FrmJisseki.cs:341-355
 */
export function changeYotei(db: Db, shukkaBi: string, bangou: string): YoteiPreview {
  const yotei = toYoteiKey(shukkaBi, bangou);
  const plan = getYoteiKeiyakuHaigo(db, yotei);
  if (plan === undefined) {
    throw new Error(`出荷日 ${shukkaBi} の予定 ${formatBangou(yotei.shukkaNo, yotei.edaban)} がありません。`);
  }
  return {
    keiyakuCd: plan.keiyakuCd,
    haigoNo: plan.haigoNo,
    denpyoNo: String(getNextRuikeiDaisu(db, yotei)),
    tojitsuRuikeiDaisu: String(getNextTojitsuRuikeiDaisu(db, shukkaBi)),
  };
}
