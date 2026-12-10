import type { Db } from "@domain/Common/DbAccess";
import { toHizuke } from "@domain/Common/GamenUtil";
import { parseDenpyoKey } from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import {
  getNonyushoData,
  getPdfFileName,
  makeNonyushoPdf,
  NonyushoNotFoundError,
  type NonyushoData,
  type PdfOptions,
} from "@domain/Report/Nonyusho";
import { badRequest, serverError, type ApiResult } from "../apiResult";

const BAD_DENPYO = "伝票の指定が正しくありません。(出荷日_出荷No-枝番-伝票No の形で指定してください)";
const MSG_FAILED = "納入書の作成に失敗しました。";
const MSG_PDF_FAILED = "納入書の PDF を作れませんでした。";

/** 読み込み済みの伝票(DB はここまで。PDF の生成は DB を使わない) */
export interface NonyushoReady {
  readonly status: 200;
  readonly data: NonyushoData;
  readonly fileName: string;
}

/** PDF の応答 */
export interface NonyushoPdfResult {
  readonly status: 200;
  readonly pdf: Uint8Array;
  readonly fileName: string;
}

/** クエリ denpyo(<出荷日>_<出荷No-枝番-伝票No>。例: 2026-12-01_001-01-02)から伝票のキーを読む。形が違えば null。 */
export function parseDenpyoParam(value: string | null): DenpyoKey | null {
  const parts = (value ?? "").split("_");
  const [shukkaBi, bangou] = parts;
  if (parts.length !== 2 || shukkaBi === undefined || toHizuke(shukkaBi) === null) {
    return null;
  }
  return parseDenpyoKey(shukkaBi, bangou);
}

/** 伝票のデータを読む(読むだけ)。形が不正は 400、伝票がなければ 404(原文のメッセージ)。 */
export function readNonyusho(db: Db, denpyo: string | null): NonyushoReady | ApiResult {
  const key = parseDenpyoParam(denpyo);
  if (key === null) return badRequest(BAD_DENPYO);
  try {
    return { status: 200, data: getNonyushoData(db, key), fileName: getPdfFileName(key) };
  } catch (error) {
    if (error instanceof NonyushoNotFoundError) return { status: 404, body: { error: error.message } };
    return serverError(MSG_FAILED, error);
  }
}

/** 読み込み済みの伝票から PDF を作る(フォントがなければ 500 のメッセージ)。 */
export async function renderNonyusho(ready: NonyushoReady, options: PdfOptions = {}): Promise<NonyushoPdfResult | ApiResult> {
  try {
    return { status: 200, pdf: await makeNonyushoPdf(ready.data, options), fileName: ready.fileName };
  } catch (error) {
    return serverError(MSG_PDF_FAILED, error);
  }
}

export const isReady = (r: NonyushoReady | ApiResult): r is NonyushoReady => "data" in r;
export const isPdf = (r: NonyushoPdfResult | ApiResult): r is NonyushoPdfResult => "pdf" in r;

/** 読み込みから PDF まで(テスト・まとめて呼ぶ用。DB は同期の読み込みの間だけ使う)。 */
export async function getNonyushoPdf(db: Db, denpyo: string | null, options: PdfOptions = {}): Promise<NonyushoPdfResult | ApiResult> {
  const ready = readNonyusho(db, denpyo);
  return isReady(ready) ? renderNonyusho(ready, options) : ready;
}
