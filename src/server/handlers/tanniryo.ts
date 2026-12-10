import type { Db } from "@domain/Common/DbAccess";
import { exceptionMessage, toHizuke } from "@domain/Common/GamenUtil";
import {
  JOKEN_KIJUN_MEI,
  SHUKKA_BI_MAX,
  SHUKKA_BI_MIN,
  getShokiHyoji,
  prepareTanniryoPreview,
  preparePreview,
  renderTanniryoPdf,
  type JokenInput,
  type PdfOptions,
  type TanniryoPage,
} from "@domain/Report/TanniryoPrint";
import { badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

// 単位量計量印字記録の API ハンドラー。条件の検査・設定の保存・伝票の検索は Report/TanniryoPrint のサービスを、画面の入力を信用せずサーバーで必ず実行する。

const BAD = "リクエストの形が正しくありません。";
/** 入力欄の文字の長さの上限(画面の MaxLength より十分大きい値。極端に長い値を弾くだけ) */
const TEXT_MAX = 64;

const isText = (v: unknown): v is string => typeof v === "string" && v.length <= TEXT_MAX;
const isShukkaBi = (v: unknown): v is string => isText(v) && toHizuke(v) !== null && v >= SHUKKA_BI_MIN && v <= SHUKKA_BI_MAX;

/** 本文の形を確かめて JokenInput にする。形が違えば null */
export function parseJokenInput(raw: unknown): JokenInput | null {
  if (!isRecord(raw)) return null;
  const { shukkaBiFrom, shukkaBiTo, shukkaNoFrom, shukkaNoTo, kijun, gosaKeta, isKijunInji } = raw;
  if (!isShukkaBi(shukkaBiFrom) || !isShukkaBi(shukkaBiTo) || !isText(shukkaNoFrom) || !isText(shukkaNoTo) || !isText(gosaKeta)) return null;
  if (!Array.isArray(kijun) || kijun.length !== JOKEN_KIJUN_MEI.length || !kijun.every(isText) || typeof isKijunInji !== "boolean") return null;
  return { shukkaBiFrom, shukkaBiTo, shukkaNoFrom, shukkaNoTo, kijun: kijun as string[], gosaKeta, isKijunInji };
}

/** 問い合わせ文字列(GET)から JokenInput の形の値を作る。isKijunInji は "1" か "0" */
export function jokenBodyOf(params: URLSearchParams): unknown {
  const flag = params.get("isKijunInji");
  return {
    shukkaBiFrom: params.get("shukkaBiFrom"),
    shukkaBiTo: params.get("shukkaBiTo"),
    shukkaNoFrom: params.get("shukkaNoFrom"),
    shukkaNoTo: params.get("shukkaNoTo"),
    kijun: JOKEN_KIJUN_MEI.map((_, i) => params.get(`kijun${i + 1}`)),
    gosaKeta: params.get("gosaKeta"),
    isKijunInji: flag === "1" ? true : flag === "0" ? false : null,
  };
}

/** 条件画面の初期表示(出荷日の範囲・合否判定基準・差の桁。読めなかった部分は null とメッセージ) */
export function shokiTanniryo(db: Db, today: string): ApiResult {
  try {
    return ok(getShokiHyoji(db, today));
  } catch (error) {
    return serverError("条件の初期表示を読み込めませんでした。", error);
  }
}

/** 1 回の PDF に含める伝票数の上限(同期計算とメモリの保護。批評 H2。レガシーにない制限) */
export const MAX_DENPYO = 500;
const msgTooMany = (n: number): string => `対象の伝票が ${n} 件あります。${MAX_DENPYO} 件以下になるよう、出荷日や出荷No の範囲を絞ってください。`;

/**
 * 「プレビュー」の確認: 検査 → 設定の保存 → 伝票の検索 → 帳票の作成(計算)まで行い、開いてよいかを返す。
 * ok:false は入力エラー(field あり)か準備の失敗(field "none")。ok:true は 0 件(infoMessage)かページ数と警告
 */
export function kakuninTanniryo(db: Db, body: unknown): ApiResult {
  const input = parseJokenInput(body);
  if (input === null) return badRequest(BAD);
  try {
    const prep = prepareTanniryoPreview(db, input);
    if (!prep.ok) return ok(prep);
    if (prep.denpyoList.length > MAX_DENPYO) return ok({ ok: false, error: { field: "none", message: msgTooMany(prep.denpyoList.length) } });
    if (prep.denpyoList.length === 0) return ok({ ok: true, pageSu: 0, infoMessage: prep.infoMessage, keikokuMessage: null });
    const view = preparePreview(db, prep.denpyoList, prep.isKijunInji);
    if (!view.ok) return ok({ ok: false, error: { field: "none", message: view.message } });
    return ok({ ok: true, pageSu: view.pages.length, infoMessage: null, keikokuMessage: view.keikokuMessage });
  } catch (error) {
    return serverError("プレビューの準備に失敗しました。", error);
  }
}

export type PdfPagesResult =
  | { readonly ok: true; readonly pages: readonly TanniryoPage[] }
  | { readonly ok: false; readonly result: ApiResult };

/** PDF にするページを作る。条件はここでも検査する(確認を通っていても信用しない)。エラーは JSON(field / message) */
export function pagesTanniryo(db: Db, params: URLSearchParams): PdfPagesResult {
  const input = parseJokenInput(jokenBodyOf(params));
  if (input === null) return { ok: false, result: badRequest(BAD) };
  try {
    const prep = prepareTanniryoPreview(db, input, false); // GET は副作用なし: 設定の保存は確認(POST)だけ(批評 H1)
    if (!prep.ok) return { ok: false, result: { status: 400, body: prep } };
    if (prep.denpyoList.length > MAX_DENPYO) {
      return { ok: false, result: { status: 422, body: { ok: false, error: { field: "none", message: msgTooMany(prep.denpyoList.length) } } } };
    }
    if (prep.infoMessage !== null) {
      return { ok: false, result: { status: 404, body: { ok: false, error: { field: "none", message: prep.infoMessage } } } };
    }
    const view = preparePreview(db, prep.denpyoList, prep.isKijunInji);
    if (!view.ok) return { ok: false, result: { status: 500, body: { ok: false, error: { field: "none", message: view.message } } } };
    return { ok: true, pages: view.pages };
  } catch (error) {
    return { ok: false, result: serverError("帳票を作成できませんでした。", error) };
  }
}

export type PdfResult = { readonly ok: true; readonly bytes: Uint8Array } | { readonly ok: false; readonly result: ApiResult };

/** ページを PDF にする。フォントが無いなどの失敗は 500 の JSON(error 文言) */
export async function renderPdfTanniryo(pages: readonly TanniryoPage[], options: PdfOptions = {}): Promise<PdfResult> {
  try {
    return { ok: true, bytes: await renderTanniryoPdf(pages, options) };
  } catch (error) {
    return { ok: false, result: { status: 500, body: { error: exceptionMessage("PDF を作成できませんでした。", error) } } };
  }
}
