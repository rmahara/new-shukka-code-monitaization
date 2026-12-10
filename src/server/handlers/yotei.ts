import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import { getHaigoList, getKeiyakuList } from "@domain/Common/GamenUtil";
import type { YoteiKey } from "@domain/Common/ShukkaKey";
import {
  checkSakujoYotei,
  deleteYotei,
  getShukkaBiList,
  getYoteiIchiran,
  getYoteiKeyFields,
  kakuninTorokuYotei,
  saveYotei,
  selectHyojiBi,
  type YoteiInput,
} from "@domain/Shukka/FrmYotei";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

const BAD = "リクエストの形が正しくありません。";
const BAD_KEY = "出荷予定のキーが正しくありません。";
const INPUT_KEYS = ["shukkaBi", "keiyakuCd", "haigoNo", "yoteiSuryo", "kaishiJikoku", "biko"] as const;
const DIGITS = /^[0-9]{1,9}$/;

function parseInput(raw: unknown): YoteiInput | null {
  if (!isRecord(raw)) return null;
  const values = INPUT_KEYS.map((k) => asString(raw[k]));
  if (values.some((v) => v === null)) return null;
  return Object.fromEntries(INPUT_KEYS.map((k, i) => [k, values[i]])) as unknown as YoteiInput;
}

/** JSON のキー({shukkaBi, shukkaNo, edaban})。形が違えば undefined */
function parseKey(raw: unknown): YoteiKey | undefined {
  if (!isRecord(raw)) return undefined;
  const { shukkaBi, shukkaNo, edaban } = raw;
  if (typeof shukkaBi !== "string" || !Number.isInteger(shukkaNo) || !Number.isInteger(edaban)) return undefined;
  return { shukkaBi, shukkaNo: shukkaNo as number, edaban: edaban as number };
}

/** 登録の本文。sentakuKey は必須で、null なら新規 */
function parseSave(body: unknown): { input: YoteiInput; sentakuKey: YoteiKey | null } | null {
  if (!isRecord(body)) return null;
  const input = parseInput(body["input"]);
  const rawKey = body["sentakuKey"];
  const sentakuKey = rawKey === null ? null : parseKey(rawKey);
  return input === null || sentakuKey === undefined ? null : { input, sentakuKey };
}

/**
 * 更新のとき、出荷日・契約・配合は DB の行の値にそろえる(画面では読み取り専用の欄で、クライアントの値を信用しない)。
 * 行がなければそのまま(保存で「予定がありません」になる)。新規はそのまま。
 */
function reconcileInput(db: Db, input: YoteiInput, sentakuKey: YoteiKey | null): YoteiInput {
  const stored = sentakuKey === null ? null : getYoteiKeyFields(db, sentakuKey);
  return stored === null ? input : { ...input, ...stored };
}

/** 削除の問い合わせのキー。3 つとも無ければ null(未選択)、形が違えば undefined */
function parseQueryKey(shukkaBi: string | null, no: string | null, eda: string | null): YoteiKey | null | undefined {
  if (shukkaBi === null && no === null && eda === null) return null;
  if (shukkaBi === null || no === null || eda === null || !DIGITS.test(no) || !DIGITS.test(eda)) return undefined;
  return { shukkaBi, shukkaNo: Number(no), edaban: Number(eda) };
}

/** サーバーの今日(yyyy-MM-dd)。レガシー: DateTime.Today */
export function localToday(now: Date = new Date()): string {
  const p = (n: number, w: number) => String(n).padStart(w, "0");
  return `${p(now.getFullYear(), 4)}-${p(now.getMonth() + 1, 2)}-${p(now.getDate(), 2)}`;
}

/** 日付のプルダウンの中身・選ぶ日・その日の一覧・契約と配合のコンボ。wanted が null か予定がない日なら初めの日 */
export function listYotei(db: Db, wanted: string | null, today: string): ApiResult {
  try {
    const hizukeList = getShukkaBiList(db);
    const hyojiBi = selectHyojiBi(hizukeList, wanted, today);
    return ok({
      hizukeList,
      hyojiBi,
      rows: getYoteiIchiran(db, hyojiBi),
      keiyakuList: getKeiyakuList(db),
      haigoList: getHaigoList(db).map(({ code, hyoji }) => ({ code, hyoji })),
    });
  } catch (error) {
    return serverError("出荷予定の一覧を読み込めませんでした。", error);
  }
}

export function kakuninYotei(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    return ok(kakuninTorokuYotei(db, reconcileInput(db, p.input, p.sentakuKey), p.sentakuKey));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function torokuYotei(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    return ok(saveYotei(db, reconcileInput(db, p.input, p.sentakuKey), p.sentakuKey));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function sakujoCheckYotei(db: Db, shukkaBi: string | null, no: string | null, eda: string | null): ApiResult {
  const key = parseQueryKey(shukkaBi, no, eda);
  if (key === undefined) return badRequest(BAD_KEY);
  try {
    return ok(checkSakujoYotei(db, key));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** ガードを再確認してから削除する */
export function sakujoYotei(db: Db, shukkaBi: string | null, no: string | null, eda: string | null): ApiResult {
  const key = parseQueryKey(shukkaBi, no, eda);
  if (key === undefined) return badRequest(BAD_KEY);
  try {
    // ガード判定と削除を 1 つの書き込みトランザクションにする(判定後の伝票の追加と競合しない)
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoYotei(tx, key);
        if (check.ok) deleteYotei(tx, check.key);
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
