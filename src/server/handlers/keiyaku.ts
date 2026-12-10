import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import {
  checkSakujoKeiyaku,
  deleteKeiyaku,
  getKeiyakuIchiran,
  kakuninTorokuKeiyaku,
  saveKeiyaku,
  type KeiyakuInput,
} from "@domain/Master/FrmKeiyaku";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

const INPUT_KEYS = ["keiyakuCd", "sekoshaMei", "genbaMei", "genbaJusho", "tel", "biko"] as const;

/** リクエスト本文 { input, isShinki } を検査して取り出す(外部入力は信用しない)。 */
function parseTorokuBody(body: unknown): { input: KeiyakuInput; isShinki: boolean } | null {
  if (!isRecord(body) || !isRecord(body["input"]) || typeof body["isShinki"] !== "boolean") {
    return null;
  }
  const raw = body["input"];
  const values = INPUT_KEYS.map((k) => asString(raw[k]));
  if (values.some((v) => v === null)) {
    return null;
  }
  const [keiyakuCd, sekoshaMei, genbaMei, genbaJusho, tel, biko] = values as string[];
  return {
    input: { keiyakuCd: keiyakuCd!, sekoshaMei: sekoshaMei!, genbaMei: genbaMei!, genbaJusho: genbaJusho!, tel: tel!, biko: biko! },
    isShinki: body["isShinki"],
  };
}

/** 一覧(GET /api/keiyaku) */
export function listKeiyaku(db: Db): ApiResult {
  try {
    return ok({ rows: getKeiyakuIchiran(db) });
  } catch (error) {
    return serverError("契約の一覧を読み込めませんでした。", error);
  }
}

/** 登録の確認(POST /api/keiyaku/kakunin): 検査・重複のあと確認文言を返す */
export function kakuninKeiyaku(db: Db, body: unknown): ApiResult {
  const parsed = parseTorokuBody(body);
  if (parsed === null) {
    return badRequest("リクエストの形が正しくありません。");
  }
  try {
    return ok(kakuninTorokuKeiyaku(db, parsed.input, parsed.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

/** 登録(POST /api/keiyaku) */
export function torokuKeiyaku(db: Db, body: unknown): ApiResult {
  const parsed = parseTorokuBody(body);
  if (parsed === null) {
    return badRequest("リクエストの形が正しくありません。");
  }
  try {
    return ok(saveKeiyaku(db, parsed.input, parsed.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

/** 削除の確認(GET /api/keiyaku/sakujo-check?cd=): 削除ガードのあと確認文言を返す */
export function sakujoCheckKeiyaku(db: Db, keiyakuCd: string | null): ApiResult {
  if (keiyakuCd === null) {
    return badRequest("契約コードが指定されていません。");
  }
  try {
    return ok(checkSakujoKeiyaku(db, keiyakuCd));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** 削除(DELETE /api/keiyaku?cd=): ガードを再確認してから削除する */
export function sakujoKeiyaku(db: Db, keiyakuCd: string | null): ApiResult {
  if (keiyakuCd === null) {
    return badRequest("契約コードが指定されていません。");
  }
  try {
    // ガード判定と削除を 1 つの書き込みトランザクションにする(判定後の追加と競合しない)
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoKeiyaku(tx, keiyakuCd);
        if (check.ok) {
          deleteKeiyaku(tx, check.keiyakuCd);
        }
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
