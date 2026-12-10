import { runInImmediateTransaction, type Db } from "@domain/Common/DbAccess";
import { getHaigoList, getKeiyakuList, toHizuke } from "@domain/Common/GamenUtil";
import { parseDenpyoKey, type DenpyoKey } from "@domain/Common/ShukkaKey";
import {
  changeYotei,
  checkSakujoJisseki,
  deleteJisseki,
  getJissekiIchiran,
  getShokiShukkaBi,
  getYoteiList,
  kakuninTorokuJisseki,
  saveJisseki,
  type JissekiInput,
  type JissekiTarget,
} from "@domain/Shukka/FrmJisseki";
import { asString, badRequest, isRecord, ok, serverError, type ApiResult } from "../apiResult";

const BAD = "リクエストの形が正しくありません。";
const BAD_DATE = "出荷日の形が正しくありません。";
const INPUT_KEYS = ["shaBan", "seizoRyo", "hatsuJikoku"] as const;

/** 今日(サーバーの日付)の yyyy-MM-dd。実績が 1 件もないときの初期の出荷日。 */
export function todayText(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parseInput(raw: unknown): JissekiInput | null {
  if (!isRecord(raw)) return null;
  const [shaBan, seizoRyo, hatsuJikoku] = INPUT_KEYS.map((k) => asString(raw[k]));
  return shaBan == null || seizoRyo == null || hatsuJikoku == null ? null : { shaBan, seizoRyo, hatsuJikoku };
}

function parseKey(raw: unknown): DenpyoKey | null {
  if (!isRecord(raw)) return null;
  const { shukkaBi, shukkaNo, edaban, ruikeiDaisu } = raw;
  if (typeof shukkaBi !== "string" || toHizuke(shukkaBi) === null) return null;
  if (![shukkaNo, edaban, ruikeiDaisu].every((n) => Number.isInteger(n) && (n as number) >= 1)) return null;
  return { shukkaBi, shukkaNo: shukkaNo as number, edaban: edaban as number, ruikeiDaisu: ruikeiDaisu as number };
}

/** 新規は出荷日と予定番号だけ、更新は伝票のキーだけを受ける(契約・配合・採番済みの番号は受けない。サーバーが DB から決める)。 */
function parseTarget(raw: unknown): JissekiTarget | null {
  if (!isRecord(raw) || typeof raw["isShinki"] !== "boolean") return null;
  if (!raw["isShinki"]) {
    const key = parseKey(raw["key"]);
    return key === null ? null : { isShinki: false, key };
  }
  const { shukkaBi, yoteiBangou } = raw;
  if (typeof shukkaBi !== "string" || toHizuke(shukkaBi) === null) return null;
  return yoteiBangou === null || typeof yoteiBangou === "string" ? { isShinki: true, shukkaBi, yoteiBangou } : null;
}

function parseSave(body: unknown): { target: JissekiTarget; input: JissekiInput } | null {
  if (!isRecord(body)) return null;
  const target = parseTarget(body["target"]);
  const input = parseInput(body["input"]);
  return target === null || input === null ? null : { target, input };
}

/** 出荷日の一覧と予定コンボ、契約・配合のコンボ。date なしなら実績のある最新日(なければ today)。RULE-163。 */
export function listJisseki(db: Db, date: string | null, today: string = todayText()): ApiResult {
  if (date !== null && toHizuke(date) === null) return badRequest(BAD_DATE);
  try {
    const shukkaBi = date ?? getShokiShukkaBi(db, today);
    return ok({
      shukkaBi,
      rows: getJissekiIchiran(db, shukkaBi),
      yotei: getYoteiList(db, shukkaBi),
      // 契約・配合の表示用コンボ(読み取り専用の欄にコードの名前を出す)。レガシー: FrmJisseki.cs:236-237
      keiyaku: getKeiyakuList(db),
      haigo: getHaigoList(db).map(({ code, hyoji }) => ({ code, hyoji })),
    });
  } catch (error) {
    return serverError("出荷実績の一覧を読み込めませんでした。", error);
  }
}

export function yoteiListJisseki(db: Db, date: string | null): ApiResult {
  if (date === null || toHizuke(date) === null) return badRequest(BAD_DATE);
  try {
    return ok({ items: getYoteiList(db, date) });
  } catch (error) {
    return serverError("予定の情報を読み込めませんでした。", error);
  }
}

/** 予定を選んだときの見込み(契約・配合・伝票No・当日累計台数) */
export function yoteiPreviewJisseki(db: Db, date: string | null, no: string | null): ApiResult {
  if (date === null || toHizuke(date) === null || no === null) return badRequest(BAD_DATE);
  try {
    return ok(changeYotei(db, date, no));
  } catch (error) {
    return serverError("予定の情報を読み込めませんでした。", error);
  }
}

export function kakuninJisseki(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    return ok(kakuninTorokuJisseki(db, p.target, p.input));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

export function torokuJisseki(db: Db, body: unknown): ApiResult {
  const p = parseSave(body);
  if (p === null) return badRequest(BAD);
  try {
    return ok(saveJisseki(db, p.target, p.input));
  } catch (error) {
    return serverError("登録できませんでした。", error);
  }
}

/** 削除の対象。no(001-01-02)が無い・読めない場合は null(= 「一覧から選んでください」)。 */
function deleteKey(date: string | null, no: string | null): DenpyoKey | null | "bad" {
  if (date === null || toHizuke(date) === null) return "bad";
  return parseDenpyoKey(date, no);
}

export function sakujoCheckJisseki(db: Db, date: string | null, no: string | null): ApiResult {
  const key = deleteKey(date, no);
  if (key === "bad") return badRequest(BAD_DATE);
  try {
    return ok(checkSakujoJisseki(db, false, key));
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}

/** ガード判定と削除を 1 つの書き込みトランザクションにする(判定後の動荷重の追加と競合しない)。 */
export function sakujoJisseki(db: Db, date: string | null, no: string | null): ApiResult {
  const key = deleteKey(date, no);
  if (key === "bad") return badRequest(BAD_DATE);
  try {
    return ok(
      runInImmediateTransaction(db, (tx) => {
        const check = checkSakujoJisseki(tx, false, key);
        if (check.ok) deleteJisseki(tx, check.key);
        return check;
      }),
    );
  } catch (error) {
    return serverError("削除できませんでした。", error);
  }
}
