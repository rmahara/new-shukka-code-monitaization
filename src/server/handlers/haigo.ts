import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import {
  checkSakujoHaigo,
  deleteHaigo,
  getHaigoIchiran,
  getMeisai,
  haneiTekiyo,
  kakuninTorokuHaigo,
  saveHaigo,
  type HaigoInput,
  type MeisaiRow,
} from "@domain/Master/FrmHaigo";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

const BAD = "リクエストの形が正しくありません。";
const BAD_ROWS = "単位量の行が使用中のビンと一致しません。画面を開き直してください。";
const INPUT_KEYS = ["haigoNo", "yosekiWarimashi", "yobikata", "yobiKyodo", "slump", "saidaiSunpo", "saikotsuzaiRitsu", "cementShurui", "biko"] as const;

function parseInput(raw: unknown): HaigoInput | null {
  if (!isRecord(raw)) return null;
  const values = INPUT_KEYS.map((k) => asString(raw[k]));
  if (values.some((v) => v === null)) return null;
  return Object.fromEntries(INPUT_KEYS.map((k, i) => [k, values[i]])) as unknown as HaigoInput;
}

function parseRow(raw: unknown): MeisaiRow | null {
  if (!isRecord(raw) || !isRecord(raw["hyoji"])) return null;
  const hyoji = raw["hyoji"];
  const { binNo, zairyoKbn, keiryoKeta } = raw;
  const strs = [raw["binKigo"], raw["zairyoMei"], raw["hiritsu"], raw["haigoRyo"], raw["tanniRyo"], raw["haigoRetsuMei"], hyoji["hiritsu"], hyoji["haigoRyo"], hyoji["tanniRyo"]];
  if (!Number.isInteger(binNo) || !Number.isInteger(zairyoKbn) || !Number.isInteger(keiryoKeta) || strs.some((s) => typeof s !== "string")) {
    return null;
  }
  const [binKigo, zairyoMei, hiritsu, haigoRyo, tanniRyo, haigoRetsuMei, hh, hr, ht] = strs as string[];
  return {
    binNo: binNo as number, binKigo: binKigo!, zairyoMei: zairyoMei!, zairyoKbn: zairyoKbn as number, keiryoKeta: keiryoKeta as number,
    hiritsu: hiritsu!, haigoRyo: haigoRyo!, tanniRyo: tanniRyo!, haigoRetsuMei: haigoRetsuMei!,
    hyoji: { hiritsu: hh!, haigoRyo: hr!, tanniRyo: ht! },
  };
}

function parseRows(raw: unknown): MeisaiRow[] | null {
  if (!Array.isArray(raw)) return null;
  const rows = raw.map(parseRow);
  return rows.some((r) => r === null) ? null : (rows as MeisaiRow[]);
}

/**
 * 明細の行を DB の使用中ビンと突き合わせる(クライアントの値を信用しない)。
 * ビン番号の集合が使用中ビンと一致しなければ null。ビン記号・材料名・区分・桁は DB の値で上書きする。
 */
function reconcileRows(db: Db, rows: readonly MeisaiRow[]): MeisaiRow[] | null {
  const master = getMeisai(db, "");
  if (rows.length !== master.length) return null;
  const merged: MeisaiRow[] = [];
  for (const m of master) {
    const row = rows.find((r) => r.binNo === m.binNo);
    if (row === undefined) return null;
    merged.push({ ...row, binKigo: m.binKigo, zairyoMei: m.zairyoMei, zairyoKbn: m.zairyoKbn, keiryoKeta: m.keiryoKeta });
  }
  return rows.length === new Set(rows.map((r) => r.binNo)).size ? merged : null;
}

function parseSave(body: unknown): { input: HaigoInput; rows: MeisaiRow[]; isShinki: boolean } | null {
  if (!isRecord(body) || typeof body["isShinki"] !== "boolean") return null;
  const input = parseInput(body["input"]);
  const rows = parseRows(body["rows"]);
  return input === null || rows === null ? null : { input, rows, isShinki: body["isShinki"] };
}

export function listHaigo(db: Db): ApiResult {
  try {
    return ok({ rows: getHaigoIchiran(db) });
  } catch (error) {
    return serverError("配合の一覧を読み込めませんでした。", error);
  }
}

export function meisaiHaigo(db: Db, haigoNo: string | null): ApiResult {
  if (haigoNo === null) return badRequest("配合番号が指定されていません。");
  try {
    return ok({ rows: getMeisai(db, haigoNo) });
  } catch (error) {
    return serverError("単位量の一覧を読み込めませんでした。", error);
  }
}

export function haneiHaigo(db: Db, body: unknown): ApiResult {
  const parsed = isRecord(body) ? parseRows(body["rows"]) : null;
  if (parsed === null) return badRequest(BAD);
  try {
    const rows = reconcileRows(db, parsed);
    if (rows === null) return badRequest(BAD_ROWS);
    return ok(haneiTekiyo(db, rows));
  } catch (error) {
    return serverError("配合表単位量に反映できませんでした。", error);
  }
}

export function kakuninHaigo(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    const rows = reconcileRows(db, p.rows);
    if (rows === null) return badRequest(BAD_ROWS);
    return ok(kakuninTorokuHaigo(db, p.input, rows, p.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function torokuHaigo(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    const rows = reconcileRows(db, p.rows);
    if (rows === null) return badRequest(BAD_ROWS);
    return ok(saveHaigo(db, p.input, rows, p.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function sakujoCheckHaigo(db: Db, haigoNo: string | null): ApiResult {
  if (haigoNo === null) return badRequest("配合番号が指定されていません。");
  try {
    return ok(checkSakujoHaigo(db, haigoNo));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** ガードを再確認してから削除する */
export function sakujoHaigo(db: Db, haigoNo: string | null): ApiResult {
  if (haigoNo === null) return badRequest("配合番号が指定されていません。");
  try {
    // ガード判定と削除を 1 つの書き込みトランザクションにする(判定後の追加と競合しない)
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoHaigo(tx, haigoNo);
        if (check.ok) deleteHaigo(tx, check.haigoNo);
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
