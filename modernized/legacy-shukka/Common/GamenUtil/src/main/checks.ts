import { DATE_NEN_MAX, DATE_NEN_MIN, isCode, isDate, isHissu, isKetaNai, isSuchi, isTime } from "@domain/Common/NyuryokuCheck";
import { toStr } from "@domain/Common/DbAccess";

// 入力検査。エラーならメッセージ文字列、問題なければ null を返す(メッセージ表示とフォーカスは画面層の仕事)。
// レガシー: GamenUtil.cs:62-148 (Check*)。RULE-070〜: 検査の順序とメッセージ原文は C# のまま。

/** 文字列の入力検査(必須、桁)。レガシー: GamenUtil.cs:62-73 */
export function checkMojiretsu(txt: string, komoku: string, isRequired: boolean, maxLength: number): string | null {
  if (!isHissu(txt)) {
    return isRequired ? `${komoku}を入力してください。` : null;
  }
  if (!isKetaNai(txt, maxLength)) {
    return `${komoku}は ${maxLength} 文字以内で入力してください。`;
  }
  return null;
}

/** コードの入力検査(必須、桁、半角英数字とハイフン)。レガシー: GamenUtil.cs:76-87 */
export function checkCode(txt: string, komoku: string, maxLength: number): string | null {
  const error = checkMojiretsu(txt, komoku, true, maxLength);
  if (error !== null) {
    return error;
  }
  return isCode(txt) ? null : `${komoku}は半角英数字とハイフンで入力してください。`;
}

/** 「3 桁以内の整数」「整数 3 桁、小数 2 桁以内の数値」の説明。レガシー: GamenUtil.cs:143-148 */
export function suchiKetaSetsumei(seisuKeta: number, shosuKeta: number): string {
  return shosuKeta > 0
    ? `整数 ${seisuKeta} 桁、小数 ${shosuKeta} 桁以内の数値`
    : `${seisuKeta} 桁以内の整数`;
}

/** 数値の入力検査(必須、整数部と小数部の桁)。レガシー: GamenUtil.cs:90-101 */
export function checkSuchi(
  txt: string,
  komoku: string,
  isRequired: boolean,
  seisuKeta: number,
  shosuKeta: number,
): string | null {
  if (!isHissu(txt)) {
    return isRequired ? `${komoku}を入力してください。` : null;
  }
  return isSuchi(txt, seisuKeta, shosuKeta)
    ? null
    : `${komoku}は${suchiKetaSetsumei(seisuKeta, shosuKeta)}で入力してください。`;
}

/** 日付の入力検査(必須、yyyy-MM-dd、年は 2000〜2099)。レガシー: GamenUtil.cs:104-116 */
export function checkDate(txt: string, komoku: string, isRequired: boolean): string | null {
  if (!isHissu(txt)) {
    return isRequired ? `${komoku}を入力してください。` : null;
  }
  return isDate(txt)
    ? null
    : `${komoku}は yyyy-MM-dd の形（例: 2026-12-01）で、年は ${DATE_NEN_MIN}～${DATE_NEN_MAX} で入力してください。`;
}

/** 時刻の入力検査(必須、HH:mm)。レガシー: GamenUtil.cs:119-130 */
export function checkTime(txt: string, komoku: string, isRequired: boolean): string | null {
  if (!isHissu(txt)) {
    return isRequired ? `${komoku}を入力してください。` : null;
  }
  return isTime(txt) ? null : `${komoku}は HH:mm の形（例: 08:30）で入力してください。`;
}

/** コンボの選択検査(必須)。未選択(null / undefined)と空文字はエラー。レガシー: GamenUtil.cs:133-140 */
export function checkCombo(selectedValue: string | null | undefined, komoku: string): string | null {
  if (selectedValue === null || selectedValue === undefined || toStr(selectedValue) === "") {
    return `${komoku}を選んでください。`;
  }
  return null;
}
