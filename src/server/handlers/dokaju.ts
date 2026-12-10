import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import { toHizuke } from "@domain/Common/GamenUtil";
import { isSeisu, toInt } from "@domain/Common/NyuryokuCheck";
import { parseDenpyoKey } from "@domain/Common/ShukkaKey";
import {
  changeShinkiShukka,
  checkSakujoDokaju,
  deleteDokaju,
  getBatch,
  getMeisai,
  getShinkiBatch,
  getShokiShukkaBi,
  getShukkaBi,
  kakuninTorokuDokaju,
  saveDokaju,
  type BatchInput,
  type MeisaiRow,
  type SakujoSelect,
} from "@domain/Shukka/FrmDokaju";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

const BAD = "リクエストの形が正しくありません。";
const BAD_ROWS = "ビンの行が画面の表示と一致しません。画面を開き直してください。";
const BAD_PARAM = "出荷日・伝票・バッチ数の指定が正しくありません。";
const INPUT_KEYS = ["shukkaBi", "denpyoKey", "ruikeiBatchNo", "batchNo", "keiryoJikoku", "neriRyo"] as const;
const BATCH_KETA = 2;

/** URL のクエリ(URLSearchParams の get だけを使う) */
export interface QueryParams {
  get(name: string): string | null;
}

const isHizuke = (value: string | null): value is string => value !== null && toHizuke(value) !== null;

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseInput(raw: unknown): BatchInput | null {
  if (!isRecord(raw)) return null;
  const values = INPUT_KEYS.map((k) => asString(raw[k]));
  if (values.some((v) => v === null)) return null;
  return Object.fromEntries(INPUT_KEYS.map((k, i) => [k, values[i]])) as unknown as BatchInput;
}

function parseRow(raw: unknown): MeisaiRow | null {
  if (!isRecord(raw)) return null;
  const { binNo } = raw;
  const strs = [raw["setteiChi"], raw["keiryoChi"], raw["hyomensuiRitsu"]];
  if (!Number.isInteger(binNo) || strs.some((s) => typeof s !== "string")) return null;
  const [setteiChi, keiryoChi, hyomensuiRitsu] = strs as string[];
  // 以下の項目は reconcileRows が DB の値で上書きする(クライアントの値は使わない)
  return {
    binNo: binNo as number, binKigo: "", zairyoMei: "", zairyoKbn: 0, keiryoKeta: 0,
    setteiChi: setteiChi!, keiryoChi: keiryoChi!, hyomensuiRitsu: hyomensuiRitsu!, hyomensuiReadOnly: false,
    hyoji: { setteiChi: "", keiryoChi: "" },
  };
}

function parseRows(raw: unknown): MeisaiRow[] | null {
  if (!Array.isArray(raw)) return null;
  const rows = raw.map(parseRow);
  return rows.some((r) => r === null) ? null : (rows as MeisaiRow[]);
}

/**
 * 明細の行を DB のビンと突き合わせる(クライアントの値を信用しない)。
 * 比べる相手は、画面がそのバッチに出す行(新規 = 使用中のビン、更新 = 使用中 + そのバッチに登録済みのビン)。
 * ビン番号の集合が一致しなければ null。記号・材料名・区分・桁・「表示した文字(hyoji)」は DB の値で上書きし、入力した 3 つのセルだけを使う。
 */
function reconcileRows(db: Db, input: BatchInput, isShinki: boolean, rows: readonly MeisaiRow[]): MeisaiRow[] | null {
  const key = isShinki ? null : parseDenpyoKey(input.shukkaBi, input.denpyoKey);
  const batchNo = isSeisu(input.batchNo, BATCH_KETA) ? toInt(input.batchNo) : 0;
  const master = getMeisai(db, key, batchNo);
  if (rows.length !== master.length || rows.length !== new Set(rows.map((r) => r.binNo)).size) return null;
  const merged: MeisaiRow[] = [];
  for (const m of master) {
    const row = rows.find((r) => r.binNo === m.binNo);
    if (row === undefined) return null;
    // 表面水率は骨材のビンだけ入力できる。読み取り専用のビンは、クライアントの値を捨てて DB の表示値を使う
    merged.push({ ...m, setteiChi: row.setteiChi, keiryoChi: row.keiryoChi, hyomensuiRitsu: m.hyomensuiReadOnly ? m.hyomensuiRitsu : row.hyomensuiRitsu });
  }
  return merged;
}

function parseSave(body: unknown): { input: BatchInput; rows: MeisaiRow[]; isShinki: boolean } | null {
  if (!isRecord(body) || typeof body["isShinki"] !== "boolean") return null;
  const input = parseInput(body["input"]);
  const rows = parseRows(body["rows"]);
  return input === null || rows === null || !isHizuke(input.shukkaBi) ? null : { input, rows, isShinki: body["isShinki"] };
}

function parseSakujo(params: QueryParams): { sel: SakujoSelect; isShinki: boolean } | null {
  const shukkaBi = params.get("shukkaBi");
  const denpyoKey = params.get("denpyoKey");
  const batchNo = params.get("batchNo");
  if (!isHizuke(shukkaBi) || denpyoKey === null || batchNo === null) return null;
  return { sel: { shukkaBi, denpyoKey, batchNo }, isShinki: params.get("isShinki") === "1" };
}

/** 出荷日の一覧と、最初のバッチ(状態 C)または状態 A。shukkaBi がなければ開いたときの日(最新の実績の日)。RULE-163 */
export function listDokaju(db: Db, params: QueryParams): ApiResult {
  const given = params.get("shukkaBi");
  if (given !== null && !isHizuke(given)) return badRequest(BAD_PARAM);
  try {
    return ok(getShukkaBi(db, given ?? getShokiShukkaBi(db, today())));
  } catch (error) {
    return serverError("動荷重の一覧を読み込めませんでした。", error);
  }
}

export function batchDokaju(db: Db, params: QueryParams): ApiResult {
  const shukkaBi = params.get("shukkaBi");
  const denpyoKey = params.get("denpyoKey") ?? "";
  const batchNo = params.get("batchNo") ?? "";
  if (!isHizuke(shukkaBi) || parseDenpyoKey(shukkaBi, denpyoKey) === null || !isSeisu(batchNo, BATCH_KETA)) {
    return badRequest(BAD_PARAM);
  }
  try {
    return ok(getBatch(db, shukkaBi, denpyoKey, toInt(batchNo)));
  } catch (error) {
    return serverError("バッチを読み込めませんでした。", error);
  }
}

export function shinkiDokaju(db: Db, params: QueryParams): ApiResult {
  const shukkaBi = params.get("shukkaBi");
  if (!isHizuke(shukkaBi)) return badRequest(BAD_PARAM);
  try {
    return ok(getShinkiBatch(db, shukkaBi, params.get("denpyoKey") ?? ""));
  } catch (error) {
    return serverError("バッチを追加できませんでした。", error);
  }
}

export function denpyoDokaju(db: Db, params: QueryParams): ApiResult {
  const shukkaBi = params.get("shukkaBi");
  if (!isHizuke(shukkaBi)) return badRequest(BAD_PARAM);
  try {
    return ok(changeShinkiShukka(db, shukkaBi, params.get("denpyoKey") ?? "", params.get("isShinki") === "1"));
  } catch (error) {
    return serverError("伝票の情報を読み込めませんでした。", error);
  }
}

export function kakuninDokaju(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    const rows = reconcileRows(db, p.input, p.isShinki, p.rows);
    if (rows === null) return badRequest(BAD_ROWS);
    return ok(kakuninTorokuDokaju(db, p.input, rows, p.isShinki));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

/** 確認検査(kakunin)を必ず通してから保存する。検査と保存は 1 つの書き込みトランザクション。不正な入力は保存しない */
export function torokuDokaju(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    const result = runInImmediateTransaction(db, (tx) => {
      const rows = reconcileRows(tx, p.input, p.isShinki, p.rows);
      if (rows === null) return null;
      const kakunin = kakuninTorokuDokaju(tx, p.input, rows, p.isShinki);
      return kakunin.ok ? saveDokaju(tx, p.input, rows, p.isShinki) : kakunin;
    });
    return result === null ? badRequest(BAD_ROWS) : ok(result);
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function sakujoCheckDokaju(db: Db, params: QueryParams): ApiResult {
  const p = parseSakujo(params);
  if (p === null) return badRequest(BAD_PARAM);
  try {
    return ok(checkSakujoDokaju(db, p.sel, p.isShinki));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** 判定と削除を 1 つの書き込みトランザクションにする(判定後の変更と競合しない) */
export function sakujoDokaju(db: Db, params: QueryParams): ApiResult {
  const p = parseSakujo(params);
  if (p === null) return badRequest(BAD_PARAM);
  try {
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoDokaju(tx, p.sel, p.isShinki);
        if (check.ok) deleteDokaju(tx, p.sel.shukkaBi, check.denpyoKey, check.batchNo);
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
