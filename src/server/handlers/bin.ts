import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import {
  checkSakujoBin,
  deleteBin,
  getBinIchiran,
  kakuninTorokuBin,
  saveBin,
  type BinInput,
} from "@domain/Master/FrmBin";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

/** リクエスト本文 { input, isShinki } を検査して取り出す(外部入力は信用しない)。 */
function parseBody(body: unknown): { input: BinInput; isShinki: boolean } | null {
  if (!isRecord(body) || !isRecord(body["input"]) || typeof body["isShinki"] !== "boolean") {
    return null;
  }
  const raw = body["input"];
  const binNo = asString(raw["binNo"]);
  const zairyoKbn = asString(raw["zairyoKbn"]);
  const zairyoMei = asString(raw["zairyoMei"]);
  const keiryoKeta = asString(raw["keiryoKeta"]);
  const binKigo = asString(raw["binKigo"]);
  const isShiyo = raw["isShiyo"];
  if (binNo === null || zairyoKbn === null || zairyoMei === null || keiryoKeta === null || binKigo === null || typeof isShiyo !== "boolean") {
    return null;
  }
  return { input: { binNo, zairyoKbn, zairyoMei, keiryoKeta, binKigo, isShiyo }, isShinki: body["isShinki"] };
}

const BAD = "リクエストの形が正しくありません。";

export function listBin(db: Db): ApiResult {
  try {
    return ok({ rows: getBinIchiran(db) });
  } catch (error) {
    return serverError("ビンの一覧を読み込めませんでした。", error);
  }
}

export function kakuninBin(db: Db, body: unknown): ApiResult {
  const parsed = parseBody(body);
  if (parsed === null) return badRequest(BAD);
  try {
    return ok(kakuninTorokuBin(db, parsed.input, parsed.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function torokuBin(db: Db, body: unknown): ApiResult {
  const parsed = parseBody(body);
  if (parsed === null) return badRequest(BAD);
  try {
    return ok(saveBin(db, parsed.input, parsed.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function sakujoCheckBin(db: Db, binNo: string | null): ApiResult {
  if (binNo === null) return badRequest("ビン番号が指定されていません。");
  try {
    return ok(checkSakujoBin(db, binNo));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** ガードを再確認してから削除する */
export function sakujoBin(db: Db, binNo: string | null): ApiResult {
  if (binNo === null) return badRequest("ビン番号が指定されていません。");
  try {
    // ガード判定と削除を 1 つの書き込みトランザクションにする(判定後の追加と競合しない)
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoBin(tx, binNo);
        if (check.ok) {
          deleteBin(tx, check.binNo);
        }
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
