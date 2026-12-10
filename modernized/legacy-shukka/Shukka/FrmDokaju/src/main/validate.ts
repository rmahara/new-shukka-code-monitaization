import { checkCombo, checkSuchi, checkTime } from "@domain/Common/GamenUtil";
import { toDecimal, toInt } from "@domain/Common/NyuryokuCheck";
import { denpyoHyoji, parseDenpyoKey, type DenpyoKey } from "@domain/Common/ShukkaKey";
import type { Db } from "@domain/Common/DbAccess";
import {
  KETA_BATCH_NO,
  KETA_NERI_SEISU,
  KETA_NERI_SHOSU,
  KETA_RUIKEI_BATCH_NO,
  MSG_DENPYO_LABEL,
} from "./constants";
import { getNextBatchNo, getNextRuikeiBatchNo, getRuikeiBatchNo, getRuikeiShiyoDenpyoNo, isBatchSonzai } from "./repository";
import type { BatchInput, DokajuError } from "./types";

type HeaderField = "denpyoKey" | "ruikeiBatchNo" | "batchNo" | "keiryoJikoku" | "neriRyo";

const err = (field: HeaderField, message: string | null): DokajuError | null =>
  message === null ? null : { field, message };

/** 番号(必須、1 以上の整数、keta 桁以内)。レガシー: FrmDokaju.cs:506-517 (CheckBangou) */
function checkBangou(field: HeaderField, text: string, komoku: string, keta: number): DokajuError | null {
  const base = err(field, checkSuchi(text, komoku, true, keta, 0));
  if (base !== null) {
    return base;
  }
  return toInt(text) < 1 ? { field, message: `${komoku}は 1 以上を入力してください。` } : null;
}

/** 練量(必須、整数 2 桁・小数 2 桁、0 より大きい)。レガシー: FrmDokaju.cs:494-501 */
function checkNeriRyo(text: string): DokajuError | null {
  const base = err("neriRyo", checkSuchi(text, "練量", true, KETA_NERI_SEISU, KETA_NERI_SHOSU));
  if (base !== null) {
    return base;
  }
  return toDecimal(text).lte(0) ? { field: "neriRyo", message: "練量は 0 より大きい値を入力してください。" } : null;
}

/**
 * ヘッダーの検査(V1 → V2〜V12)。最初のエラーで止まる(タブ順ではなくこの順)。RULE-055 / RULE-056。
 * レガシー: FrmDokaju.cs:199 (V1)、484-503 (CheckBatch)
 */
export function validateBatchHeader(input: BatchInput): DokajuError | null {
  return (
    err("denpyoKey", checkCombo(input.denpyoKey, MSG_DENPYO_LABEL)) ??
    checkBangou("ruikeiBatchNo", input.ruikeiBatchNo, "当日累計バッチ数", KETA_RUIKEI_BATCH_NO) ??
    checkBangou("batchNo", input.batchNo, "バッチ数", KETA_BATCH_NO) ??
    err("keiryoJikoku", checkTime(input.keiryoJikoku, "計量時刻", true)) ??
    checkNeriRyo(input.neriRyo)
  );
}

/** 入力欄のコンボの値から伝票のキーを作る(出荷日は上で選んだ日)。形が違えば null */
export function keyOf(input: Pick<BatchInput, "shukkaBi" | "denpyoKey">): DenpyoKey | null {
  return parseDenpyoKey(input.shukkaBi, input.denpyoKey);
}

/** 新規のバッチ数が、その伝票ですでに使われていないか(V20)。RULE-099。レガシー: FrmDokaju.cs:522-538 */
export function checkBatchNoJufuku(db: Db, input: BatchInput, isShinki: boolean): DokajuError | null {
  const key = keyOf(input);
  if (!isShinki || key === null) {
    return null;
  }
  const batchNo = toInt(input.batchNo);
  if (!isBatchSonzai(db, key, batchNo)) {
    return null;
  }
  return {
    field: "batchNo",
    message:
      `バッチ数 ${batchNo} は、${denpyoHyoji(key)} ですでに使っています。\n` +
      `バッチ数は伝票の中の番号です。ほかの番号（次の番号は ${getNextBatchNo(db, key)}）を入力してください。`,
  };
}

/**
 * 当日累計バッチ数が、その出荷日のほかのバッチと重ならないか(V21)。登録済みのバッチで番号を変えていないときは調べない。
 * RULE-100。レガシー: FrmDokaju.cs:544-562
 */
export function checkRuikeiBatchNoJufuku(db: Db, input: BatchInput, isShinki: boolean): DokajuError | null {
  const key = keyOf(input);
  if (key === null) {
    return null;
  }
  const batchNo = toInt(input.batchNo);
  const ruikei = toInt(input.ruikeiBatchNo);
  if (!isShinki && getRuikeiBatchNo(db, key, batchNo) === ruikei) {
    return null;
  }
  const shiyoNo = getRuikeiShiyoDenpyoNo(db, input.shukkaBi, ruikei, key, batchNo);
  if (shiyoNo === "") {
    return null;
  }
  return {
    field: "ruikeiBatchNo",
    message:
      `当日累計バッチ数 ${ruikei} は、この出荷日に ${shiyoNo} で使っています。\n` +
      `当日累計バッチ数は1日の通し番号です。ほかの番号（次の番号は ${getNextRuikeiBatchNo(db, input.shukkaBi)}）を入力してください。`,
  };
}
