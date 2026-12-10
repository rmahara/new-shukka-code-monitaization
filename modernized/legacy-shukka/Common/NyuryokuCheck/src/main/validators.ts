import { trimNet } from "./whitespace";

/** 日付の書式。レガシー: NyuryokuCheck.cs:13 */
export const DATE_FORMAT = "yyyy-MM-dd";
/** 時刻の書式。レガシー: NyuryokuCheck.cs:16 */
export const TIME_FORMAT = "HH:mm";
/** 日付の年の下限(年の打ち間違いを弾く) */
export const DATE_NEN_MIN = 2000;
/** 日付の年の上限 */
export const DATE_NEN_MAX = 2099;

const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const CODE_PATTERN = /^[0-9A-Za-z-]+$/;
const DATE_PATTERN = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

/** 文字数が maxLength 以内か(前後の空白を除いて数える)。RULE-072。レガシー: NyuryokuCheck.cs:31-34 */
export function isKetaNai(text: string, maxLength: number): boolean {
  return trimNet(text).length <= maxLength;
}

/**
 * 数値か(マイナス不可)。整数部 seisuKeta 桁以内、小数部 shosuKeta 桁以内。ASCII の数字だけ。RULE-076。
 * レガシー: NyuryokuCheck.cs:36-52 (IsSuchi)
 * shosuKeta が 0 以下なら整数だけ。
 * 差異 D3: seisuKeta が 1 未満、または桁数が整数でないときは RangeError(レガシーは不正な正規表現で例外)。
 */
export function isSuchi(text: string, seisuKeta: number, shosuKeta: number): boolean {
  if (!Number.isInteger(seisuKeta) || seisuKeta < 1) {
    throw new RangeError(`整数部の桁数は 1 以上の整数です。(${String(seisuKeta)})`);
  }
  if (!Number.isInteger(shosuKeta)) {
    throw new RangeError(`小数部の桁数は整数です。(${String(shosuKeta)})`);
  }
  const integerPart = `[0-9]{1,${seisuKeta}}`;
  const pattern = shosuKeta > 0 ? `^${integerPart}(\\.[0-9]{1,${shosuKeta}})?$` : `^${integerPart}$`;
  return new RegExp(pattern).test(trimNet(text));
}

/** 整数か(マイナス不可、keta 桁以内)。レガシー: NyuryokuCheck.cs:55-58 (IsSeisu) */
export function isSeisu(text: string, keta: number): boolean {
  return isSuchi(text, keta, 0);
}

/**
 * 日付(yyyy-MM-dd)として正しく、年が 2000〜2099 か。RULE-077。
 * レガシー: NyuryokuCheck.cs:60-70 (IsDate)
 * 差異 D4: ASCII の ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ に限り、暦に実在する日付かを確かめる。
 */
export function isDate(text: string): boolean {
  const match = DATE_PATTERN.exec(trimNet(text));
  if (match === null) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < DATE_NEN_MIN || year > DATE_NEN_MAX) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** 時刻(HH:mm)として正しいか。RULE-074。レガシー: NyuryokuCheck.cs:72-76 (IsTime) */
export function isTime(text: string): boolean {
  return TIME_PATTERN.test(trimNet(text));
}

/** コード(半角英数字とハイフン)か。RULE-073。レガシー: NyuryokuCheck.cs:78-82 (IsCode) */
export function isCode(text: string): boolean {
  return CODE_PATTERN.test(trimNet(text));
}
