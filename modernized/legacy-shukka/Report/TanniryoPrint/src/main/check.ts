import { DECIMAL_MAX, Dec } from "@domain/Common/Marume";
import { trimNet } from "@domain/Common/NyuryokuCheck";
import { GOSA_KETA_MAX, GOSA_KETA_MIN, JOKEN_KIJUN_MEI } from "./constants";
import type { JokenCheckResult, JokenError, JokenInput } from "./types";

// 出力条件の入力検査。レガシー: Report/TanniryoJokenCheck.cs と FrmTanniryoJoken.cs:140-168 (CheckNyuryoku)

/** .NET の NumberStyles の前後の空白(U+0009〜U+000D と U+0020 だけ。U+3000 は入らない) */
const KIJUN_PATTERN = /^[\t-\r ]*([0-9]+\.?[0-9]*|\.[0-9]+)[\t-\r ]*$/;
const GOSA_PATTERN = /^[\t-\r ]*([0-9]+)[\t-\r ]*$/;
const SHUKKA_NO_PATTERN = /^[0-9]{3}(-[0-9]{2,3}){0,2}$/;

const MSG_BI = "出荷日の開始が終了より後になっています。";
const MSG_NO_FORM = "出荷No は 001、001-01、001-01-02 の形（出荷No、出荷No-枝番、出荷No-枝番-伝票No）で入力してください。";
const MSG_NO_ORDER = "出荷No の開始が終了より後になっています。";

const isBlank = (text: string | null | undefined): boolean => text === null || text === undefined || trimNet(text) === "";

/**
 * 合否判定基準(±%)を読む。0 以上の数値(小数可)なら Dec、それ以外は null。符号・桁区切り・指数は受け付けない。
 * 未確認: .NET の AllowDecimalPoint が ".5"・"1." を受けると理解している(実行では確かめていない)。
 */
export function tryParseKijun(text: string | null): Dec | null {
  if (text === null || isBlank(text)) return null;
  const body = KIJUN_PATTERN.exec(text)?.[1];
  if (body === undefined) return null;
  const value = new Dec(body);
  return value.greaterThan(DECIMAL_MAX) ? null : value;
}

/** 差(%)の小数桁を読む。0〜2 の整数なら数、それ以外は null */
export function tryParseGosaKeta(text: string | null): number | null {
  if (text === null) return null;
  const digits = GOSA_PATTERN.exec(text)?.[1];
  if (digits === undefined) return null;
  const value = Number(digits);
  return value >= GOSA_KETA_MIN && value <= GOSA_KETA_MAX ? value : null;
}

/** 出荷日の範囲。開始が終了より後ならメッセージ(yyyy-MM-dd の文字比較) */
export function checkShukkaBi(from: string, to: string): string | null {
  return from > to ? MSG_BI : null;
}

/**
 * 出荷No の範囲。入力した方は 001 / 001-01 / 001-01-02 の形。両方あるときは、短い方の長さまでを文字コード順で比べて
 * 開始が終了より後ならエラー。レガシー: TanniryoJokenCheck.cs:70-91
 */
export function checkShukkaNo(from: string | null, to: string | null): string | null {
  for (const s of [from, to]) {
    if (s !== null && !isBlank(s) && !SHUKKA_NO_PATTERN.test(trimNet(s))) return MSG_NO_FORM;
  }
  if (from === null || to === null || isBlank(from) || isBlank(to)) return null;
  const kaishi = trimNet(from);
  const shuryo = trimNet(to);
  const nagasa = Math.min(kaishi.length, shuryo.length);
  return kaishi.slice(0, nagasa) > shuryo.slice(0, nagasa) ? MSG_NO_ORDER : null;
}

const fail = (error: JokenError): JokenCheckResult => ({ ok: false, error });

function checkKijun(texts: readonly string[]): JokenError | readonly Dec[] {
  const values: Dec[] = [];
  for (let i = 0; i < JOKEN_KIJUN_MEI.length; i++) {
    const value = tryParseKijun(texts[i] ?? "");
    if (value === null) {
      return { field: `kijun${i + 1}` as JokenError["field"], message: `合否判定基準（${JOKEN_KIJUN_MEI[i]}）は 0 以上の数値を入力してください。` };
    }
    values.push(value);
  }
  return values;
}

/** 入力を 4 段階(出荷日 → 出荷No → 合否判定基準 → 差の桁)で検査する。最初のエラーで止まる。DB は使わない。 */
export function validateJoken(input: JokenInput): JokenCheckResult {
  const biMsg = checkShukkaBi(input.shukkaBiFrom, input.shukkaBiTo);
  if (biMsg !== null) return fail({ field: "shukkaBiFrom", message: biMsg });
  const noMsg = checkShukkaNo(input.shukkaNoFrom, input.shukkaNoTo);
  if (noMsg !== null) return fail({ field: "shukkaNoFrom", message: noMsg });
  const kijun = checkKijun(input.kijun);
  if ("field" in kijun) return fail(kijun);
  const gosaKeta = tryParseGosaKeta(input.gosaKeta);
  if (gosaKeta === null) {
    return fail({ field: "gosaKeta", message: `差の小数桁は ${GOSA_KETA_MIN}～${GOSA_KETA_MAX} の整数を入力してください。` });
  }
  return { ok: true, kijun, gosaKeta };
}
