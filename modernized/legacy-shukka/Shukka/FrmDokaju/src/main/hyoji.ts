import type { Db } from "@domain/Common/DbAccess";
import { toDecimal as dbToDecimal } from "@domain/Common/DbAccess";
import { toHizuke } from "@domain/Common/GamenUtil";
import { formatSuchi } from "@domain/Common/NyuryokuCheck";
import { denpyoBangou, parseDenpyoKey, type DenpyoKey } from "@domain/Common/ShukkaKey";
import { CONTROLS_A, CONTROLS_B, CONTROLS_C, KETA_NERI_SHOSU, MSG_NO_SHUKKA } from "./constants";
import { getMeisai } from "./meisai";
import {
  getBatchIchiran,
  getKeiryoJikoku,
  getNeriRyo,
  getNextBatchNo as nextBatchNoOf,
  getNextRuikeiBatchNo,
  getRuikeiBatchNo,
  getSaishinShukkaBi,
  getShukkaList,
} from "./repository";
import type { BatchHyoji, ChangeShinkiResult, ShinkiResult, ShukkaBiHyoji } from "./types";

export { getBatchIchiran, getNextRuikeiBatchNo, getShukkaList };

/** 次のバッチ数(その伝票の最大 + 1。伝票のキーが読めなければ例外)。RULE-033。レガシー: FrmDokaju.Db.cs:129-133 */
export function getNextBatchNo(db: Db, shukkaBi: string, denpyoKey: string): number {
  const key = parseDenpyoKey(shukkaBi, denpyoKey);
  if (key === null) {
    return 1;
  }
  return nextBatchNoOf(db, key);
}

/** 開いたときの出荷日(出荷実績がある最新の日。なければ today)。RULE-163。レガシー: FrmDokaju.cs:252-255 (ShokiHyoji) */
export function getShokiShukkaBi(db: Db, today: string): string {
  return toHizuke(getSaishinShukkaBi(db)) ?? today;
}

/** 伝票のキーの文字(001-01-02)から、コンボの項目の配合・製造量のラベル。なければ "" */
function shukkaJohoOf(db: Db, shukkaBi: string, denpyoKey: string): string {
  return getShukkaList(db, shukkaBi).find((s) => s.denpyoKey === denpyoKey)?.shukkaJoho ?? "";
}

/** 入力欄を空にした状態 A(その日にバッチがない)。レガシー: FrmDokaju.cs:429-442 (ClearBatch) */
const STATE_A: BatchHyoji = {
  isShinki: false,
  controls: CONTROLS_A,
  denpyoKey: "",
  shukkaJoho: "",
  batchNo: "",
  ruikeiBatchNo: "",
  keiryoJikoku: "",
  neriRyo: "",
  rows: [],
};

function readBatch(db: Db, key: DenpyoKey, batchNo: number): BatchHyoji {
  const denpyoKey = denpyoBangou(key);
  const ruikei = getRuikeiBatchNo(db, key, batchNo);
  return {
    isShinki: false,
    controls: CONTROLS_C,
    denpyoKey,
    shukkaJoho: shukkaJohoOf(db, key.shukkaBi, denpyoKey),
    batchNo: String(batchNo),
    ruikeiBatchNo: ruikei === null ? "" : String(ruikei),
    keiryoJikoku: getKeiryoJikoku(db, key, batchNo),
    neriRyo: formatSuchi(getNeriRyo(db, key, batchNo), KETA_NERI_SHOSU),
    rows: getMeisai(db, key, batchNo),
  };
}

/**
 * 登録済みのバッチの表示(状態 C)。バッチがなくても読める(空の値と使用中のビン)。RULE-112。
 * レガシー: FrmDokaju.cs:366-391 (YomuBatch / ShowBatch)
 */
export function getBatch(db: Db, shukkaBi: string, denpyoKey: string, batchNo: number): BatchHyoji {
  const key = parseDenpyoKey(shukkaBi, denpyoKey);
  if (key === null) {
    throw new Error(`伝票のキーが正しくありません。(${denpyoKey})`);
  }
  return readBatch(db, key, batchNo);
}

/**
 * 出荷日を選んだときの表示。バッチがあれば一番早いバッチ(状態 C)、なければ状態 A。RULE-112。
 * 一覧の先頭の伝票のキーが読めないときも状態 A(U-16)。レガシー: FrmDokaju.cs:261-283 (ShowShukkaBi)
 */
export function getShukkaBi(db: Db, shukkaBi: string): ShukkaBiHyoji {
  const shukkaList = getShukkaList(db, shukkaBi);
  const ichiran = getBatchIchiran(db, shukkaBi);
  const first = ichiran[0];
  const key = first === undefined ? null : parseDenpyoKey(shukkaBi, first.denpyoKey);
  const batch = first !== undefined && key !== null ? readBatch(db, key, first.batchNo) : STATE_A;
  return { shukkaBi, shukkaList, ichiran, batch };
}

/**
 * 「新規」。伝票がその日になければ V22。あれば状態 B(選んでいた伝票を初めから選び、バッチ数はその伝票の最大 + 1、
 * 当日累計はその日の最大 + 1)。RULE-055 / RULE-033。レガシー: FrmDokaju.cs:143-159, 397-413
 */
export function getShinkiBatch(db: Db, shukkaBi: string, denpyoKey: string): ShinkiResult {
  const list = getShukkaList(db, shukkaBi);
  if (list.length === 0) {
    return { ok: false, error: { field: "shukkaBi", message: MSG_NO_SHUKKA } };
  }
  const key = parseDenpyoKey(shukkaBi, denpyoKey);
  const key2 = key === null ? "" : denpyoBangou(key);
  return {
    ok: true,
    batch: {
      isShinki: true,
      controls: CONTROLS_B,
      denpyoKey: key2,
      shukkaJoho: list.find((s) => s.denpyoKey === key2)?.shukkaJoho ?? "",
      batchNo: key === null ? "" : String(nextBatchNoOf(db, key)),
      ruikeiBatchNo: String(getNextRuikeiBatchNo(db, shukkaBi)),
      keiryoJikoku: "",
      neriRyo: "",
      rows: getMeisai(db, null, 0),
    },
  };
}

/** 新規で伝票を選び直したとき。ラベルと、バッチ数の初期値(新規のときだけ。null = 触らない)。U-8。レガシー: FrmDokaju.cs:418-426 */
export function changeShinkiShukka(db: Db, shukkaBi: string, denpyoKey: string, isShinki: boolean): ChangeShinkiResult {
  const key = parseDenpyoKey(shukkaBi, denpyoKey);
  const joho = shukkaJohoOf(db, shukkaBi, key === null ? denpyoKey : denpyoBangou(key));
  return { shukkaJoho: joho, batchNo: isShinki && key !== null ? String(nextBatchNoOf(db, key)) : null };
}
