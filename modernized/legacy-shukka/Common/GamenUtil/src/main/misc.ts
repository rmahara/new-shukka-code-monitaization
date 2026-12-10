import { getShosuKeta, toDecimal } from "@domain/Common/NyuryokuCheck";

// 画面共通の小さな部品。レガシー: GamenUtil.cs / GamenFont.cs

/** 画面フォント。レガシー: GamenFont.cs:12-21(MS UI Gothic、14pt、一覧の行高の余白 8px) */
export const GAMEN_FONT_NAME = "MS UI Gothic";
export const GAMEN_FONT_SIZE_PT = 14;
export const GAMEN_GYO_YOHAKU_PX = 8;
/** Web 用のフォント指定(MS UI Gothic は Windows 専用なので代替を並べる。レガシーに対応物なし) */
export const GAMEN_FONT_FAMILY_CSS = '"MS UI Gothic", "Yu Gothic UI", "Meiryo UI", sans-serif';

/**
 * 入力検査で許す小数桁。表示したまま変更していない値(tag と text が同じ)は表示した桁まで、
 * 新しく打った値はビンの桁 keta まで。レガシー: GamenUtil.cs:229-236 (GetKyoyoShosuKeta)
 * 差異: 数値として読めない tag(負数など)で、レガシーは FormatException。ここでは keta を返す(ユーザー承認済み)。
 */
export function getKyoyoShosuKeta(tag: string | null, text: string, keta: number): number {
  if (tag === null || tag === "" || tag !== text) {
    return keta;
  }
  try {
    return Math.max(keta, getShosuKeta(toDecimal(text)));
  } catch {
    return keta;
  }
}

const HIZUKE_PATTERN = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

/**
 * yyyy-MM-dd の文字列(DB の値)が日付なら同じ文字列、でなければ null。年の範囲は見ない(1〜9999)。
 * レガシー: GamenUtil.cs:243-252 (ToHizuke。DateTime? の代わりに文字列を返す)。前後の空白は除かない。
 */
export function toHizuke(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const match = HIZUKE_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1) {
    return null;
  }
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  const isReal = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isReal ? value : null;
}

/** 例外の画面メッセージ(利用者向け文言 + 空行 + 詳細)。レガシー: GamenUtil.cs:52-55 (ShowException) */
export function exceptionMessage(userMessage: string, error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return `${userMessage}\n\n詳細: ${detail}`;
}
