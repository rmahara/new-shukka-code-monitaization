import type { Db } from "@domain/Common/DbAccess";
import { isSeisu, toInt, trimNet } from "@domain/Common/NyuryokuCheck";
import { denpyoBangou, denpyoHyoji, parseDenpyoKey } from "@domain/Common/ShukkaKey";
import { KETA_BATCH_NO, MSG_DENPYO_LABEL, MSG_SAKUJO_SELECT } from "./constants";
import { decimalText, requiredDecimalText } from "./convert";
import { checkMeisai } from "./meisai";
import { deleteBatch, isBatchSonzai, saveBatch, type GyoData } from "./repository";
import type { BatchInput, KakuninTorokuResult, MeisaiRow, SakujoCheckResult, SakujoSelect, SaveResult } from "./types";
import { checkBatchNoJufuku, checkRuikeiBatchNoJufuku, keyOf, validateBatchHeader } from "./validate";

/**
 * 登録ボタンの確認ダイアログの前まで。順序は V1 → ヘッダー → 明細 → V20 → V21。追加か更新かは画面の状態(isShinki)で決める。
 * RULE-112 / RULE-055〜057 / RULE-099 / RULE-100。レガシー: FrmDokaju.cs:197-214 (Toroku)
 */
export function kakuninTorokuDokaju(db: Db, input: BatchInput, rows: readonly MeisaiRow[], isShinki: boolean): KakuninTorokuResult {
  const header = validateBatchHeader(input);
  if (header !== null) {
    return { ok: false, error: header };
  }
  const key = keyOf(input);
  if (key === null) {
    return { ok: false, error: { field: "denpyoKey", message: `${MSG_DENPYO_LABEL}を選んでください。` } };
  }
  const rowError = checkMeisai(rows);
  if (rowError !== null) {
    return { ok: false, error: { field: "meisai", ...rowError } };
  }
  const jufuku = checkBatchNoJufuku(db, input, isShinki) ?? checkRuikeiBatchNoJufuku(db, input, isShinki);
  if (jufuku !== null) {
    return { ok: false, error: jufuku };
  }
  const batch = `バッチ数 ${toInt(input.batchNo)}（当日累計 ${toInt(input.ruikeiBatchNo)}）`;
  const confirmMessage = isShinki
    ? `${denpyoHyoji(key)} に${batch}を追加します。よろしいですか？`
    : `${denpyoHyoji(key)} の${batch}を更新します。よろしいですか？`;
  return { ok: true, confirmMessage };
}

/** 設定値が空欄の行は入れない。レガシー: FrmDokaju.cs:682-701 (GetMeisaiData) */
function toGyoData(rows: readonly MeisaiRow[]): readonly GyoData[] {
  return rows
    .filter((r) => trimNet(r.setteiChi) !== "")
    .map((r) => ({
      binNo: r.binNo,
      setteiChi: requiredDecimalText(r.setteiChi),
      keiryoChi: requiredDecimalText(r.keiryoChi),
      hyomensuiRitsu: decimalText(r.hyomensuiRitsu),
    }));
}

/**
 * 登録(トランザクション)。そのバッチの行を全部消して入れ直す。画面の検査(V1〜V21)は再実行しない(kakuninTorokuDokaju で済ませる)。
 * 伝票・番号の再検査はトランザクションの中で行い、違えば例外。小数は入力の桁を保った文字で保存する。
 * RULE-128 / RULE-162。レガシー: FrmDokaju.cs:208-220, 667-701、FrmDokaju.Db.cs:163-186
 */
export function saveDokaju(db: Db, input: BatchInput, rows: readonly MeisaiRow[], isShinki: boolean): SaveResult {
  const key = keyOf(input);
  if (key === null) {
    throw new Error(`伝票のキーが正しくありません。(${input.denpyoKey})`);
  }
  const batchNo = toInt(input.batchNo);
  saveBatch(
    db,
    {
      key,
      batchNo,
      ruikeiBatchNo: toInt(input.ruikeiBatchNo),
      keiryoJikoku: trimNet(input.keiryoJikoku),
      neriRyo: requiredDecimalText(input.neriRyo),
    },
    toGyoData(rows),
    isShinki,
  );
  return { ok: true, denpyoKey: denpyoBangou(key), batchNo };
}

/**
 * 削除ボタンの確認ダイアログの前まで。新規状態・伝票未選択・バッチ数が 1〜2 桁の数字でない・T_DOKAJU にない、のどれかなら拒否。
 * RULE-113。レガシー: FrmDokaju.cs:227-237 (Sakujo)
 */
export function checkSakujoDokaju(db: Db, sel: SakujoSelect, isShinki: boolean): SakujoCheckResult {
  const key = parseDenpyoKey(sel.shukkaBi, sel.denpyoKey);
  const batchNo = isSeisu(sel.batchNo, KETA_BATCH_NO) ? toInt(sel.batchNo) : null;
  if (isShinki || key === null || batchNo === null || !isBatchSonzai(db, key, batchNo)) {
    return { ok: false, error: { field: "ichiran", message: MSG_SAKUJO_SELECT } };
  }
  return {
    ok: true,
    denpyoKey: denpyoBangou(key),
    batchNo,
    confirmMessage: `${denpyoHyoji(key)} のバッチ数 ${batchNo} のバッチを削除します。よろしいですか？`,
  };
}

/** バッチを削除する(単一の DELETE。検査は含まない)。RULE-128。レガシー: FrmDokaju.Db.cs:216-219 */
export function deleteDokaju(db: Db, shukkaBi: string, denpyoKey: string, batchNo: number): void {
  const key = parseDenpyoKey(shukkaBi, denpyoKey);
  if (key === null) {
    throw new Error(`伝票のキーが正しくありません。(${denpyoKey})`);
  }
  deleteBatch(db, key, batchNo);
}
