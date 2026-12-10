import type { Db } from "@domain/Common/DbAccess";
import { trimNet } from "@domain/Common/NyuryokuCheck";
import { yoteiBangou, type YoteiKey } from "@domain/Common/ShukkaKey";
import { suryoText } from "./convert";
import { deleteYotei, getSakujoFukaRiyu, insertYotei, isSonzai, updateYotei } from "./repository";
import type { KakuninTorokuResult, SakujoCheckResult, SaveResult, YoteiData, YoteiInput } from "./types";
import { checkYotei } from "./validate";

export { deleteYotei };

const IDEOGRAPHIC_SPACE = "　";

/** 登録の確認のメッセージ。追加のときは番号を出さない(番号は登録した後に知らせる)。レガシー: FrmYotei.cs:485-490 (GetTorokuKakunin) */
function getTorokuKakunin(sentakuKey: YoteiKey | null): string {
  return sentakuKey === null
    ? "出荷予定を追加します（出荷No・枝番は登録のときに自動で振ります）。よろしいですか？"
    : `出荷No ${yoteiBangou(sentakuKey)} を更新します。よろしいですか？`;
}

/** 検査済みの入力から保存用の値を作る(自由文は Trim、空の備考は "" で NULL にしない)。レガシー: FrmYotei.cs:376-388 (GetInputData) */
function toYoteiData(input: YoteiInput, keiyakuCd: string, haigoNo: string): YoteiData {
  return {
    shukkaBi: trimNet(input.shukkaBi),
    keiyakuCd,
    haigoNo,
    yoteiSuryo: suryoText(input.yoteiSuryo),
    kaishiJikoku: trimNet(input.kaishiJikoku),
    biko: trimNet(input.biko),
  };
}

/** 登録ボタンの確認ダイアログの前まで(書き込まない)。sentakuKey = 表示中の登録済みの予定(null は新規)。RULE-045 / 108。レガシー: FrmYotei.cs:113-122 */
export function kakuninTorokuYotei(db: Db, input: YoteiInput, sentakuKey: YoteiKey | null): KakuninTorokuResult {
  const { error } = checkYotei(db, input, sentakuKey);
  return error !== null ? { ok: false, error } : { ok: true, confirmMessage: getTorokuKakunin(sentakuKey) };
}

/**
 * 検査をやり直して登録する(レガシーはボタンで検査済み。API の安全のため)。キーがあれば更新、なければ採番して追加。
 * DB の失敗(桁あふれ・更新対象なし・書き込みエラー)は例外。RULE-013 / 045 / 108。レガシー: FrmYotei.cs:123-129, 498-524
 */
export function saveYotei(db: Db, input: YoteiInput, sentakuKey: YoteiKey | null): SaveResult {
  const { error, keiyakuCd, haigoNo } = checkYotei(db, input, sentakuKey);
  if (error !== null) {
    return { ok: false, error };
  }
  const data = toYoteiData(input, keiyakuCd, haigoNo);
  if (sentakuKey !== null) {
    updateYotei(db, sentakuKey, data);
  }
  const key = sentakuKey ?? insertYotei(db, data);
  return {
    ok: true,
    key,
    infoMessage: `登録しました（出荷日 ${key.shukkaBi}${IDEOGRAPHIC_SPACE}出荷No ${yoteiBangou(key)}）。`,
  };
}

/** 削除ボタンの確認ダイアログの前まで。選んでいない・登録がない → 一覧から選ぶ、出荷実績あり → 理由。RULE-041。レガシー: FrmYotei.cs:140-155 */
export function checkSakujoYotei(db: Db, sentakuKey: YoteiKey | null): SakujoCheckResult {
  if (sentakuKey === null || !isSonzai(db, sentakuKey)) {
    return { ok: false, error: { field: "ichiran", message: "削除する出荷予定を一覧から選んでください。" } };
  }
  const riyu = getSakujoFukaRiyu(db, sentakuKey);
  if (riyu !== null) {
    return { ok: false, error: { field: "none", message: riyu } };
  }
  return {
    ok: true,
    key: sentakuKey,
    confirmMessage: `出荷日 ${sentakuKey.shukkaBi} の出荷No ${yoteiBangou(sentakuKey)} を削除します。よろしいですか？`,
  };
}
