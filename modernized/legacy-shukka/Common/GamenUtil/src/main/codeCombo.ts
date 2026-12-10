import { trimNet } from "@domain/Common/NyuryokuCheck";

// コード入力欄 + 一覧コンボの連動(状態遷移だけ)。レガシー: CodeComboRendo.cs:94-190

export interface ComboItem {
  readonly code: string;
  readonly hyoji: string;
}

/** 確定後のコード欄の文字列と、コンボの選択位置(未選択は -1) */
export interface KakuteiResult {
  readonly text: string;
  readonly selectedIndex: number;
}

function equalsIgnoreCase(a: string, b: string): boolean {
  // OrdinalIgnoreCase は大文字へそろえて比べる(ß→SS のような展開はしない)
  return a.length === b.length && [...a].every((ch, i) => upperChar(ch) === upperChar(b[i] ?? ""));
}

function upperChar(ch: string): string {
  const up = ch.toUpperCase();
  return up.length === ch.length ? up : ch;
}

/** コードの項目の位置。表記が同じ項目を先に探し、なければ大文字小文字を無視して探す。なければ -1。レガシー: CodeComboRendo.cs:155-175 */
export function findComboIndex(items: readonly ComboItem[], text: string): number {
  const code = trimNet(text);
  if (code === "") {
    return -1;
  }
  let candidate = -1;
  for (const [i, item] of items.entries()) {
    if (item.code === code) {
      return i;
    }
    if (candidate < 0 && equalsIgnoreCase(item.code, code)) {
      candidate = i;
    }
  }
  return candidate;
}

/** コード欄の入力を確定する。一致あり: マスタの表記に直す。なし: Trim 後の入力を残し未選択。レガシー: Kakutei (:94-108) */
export function kakuteiCode(items: readonly ComboItem[], text: string): KakuteiResult {
  const nyuryoku = trimNet(text);
  const selectedIndex = findComboIndex(items, nyuryoku);
  const matched = items[selectedIndex];
  return { text: matched === undefined ? nyuryoku : matched.code, selectedIndex };
}

/** 入力のエラーメッセージ。なければ null。調べる前に確定する。レガシー: GetError (:129-141) */
export function getComboError(items: readonly ComboItem[], text: string, komoku: string): string | null {
  const kakutei = kakuteiCode(items, text);
  if (kakutei.text === "") {
    return `${komoku}を入力するか、一覧から選んでください。`;
  }
  if (kakutei.selectedIndex < 0) {
    return `未登録の${komoku}です（${kakutei.text}）。`;
  }
  return null;
}

/** コンボで項目を選んだときにコード欄へ入れる値(コード。範囲外は空文字)。レガシー: CodeComboRendo.cs:68-84 */
export function selectComboItem(items: readonly ComboItem[], index: number): string {
  return items[index]?.code ?? "";
}
