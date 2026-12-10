import { pad } from "./pad";
import { toSuji } from "./toSuji";

/** 出荷予定のキー(出荷日 + 出荷No + 枝番)。RULE-063 / レガシー: ShukkaKey.cs:14-71 */
export interface YoteiKey {
  /** 出荷日(yyyy-MM-dd) */
  readonly shukkaBi: string;
  /** 出荷No(通常 1〜999) */
  readonly shukkaNo: number;
  /** 枝番(通常 1〜99) */
  readonly edaban: number;
}

/** 出荷No の上限(3桁)。宣言のみで、解析では強制しない(レガシーと同じ) */
export const SHUKKA_NO_MAX = 999;

/** 枝番の上限(2桁)。宣言のみで、解析では強制しない(レガシーと同じ) */
export const EDABAN_MAX = 99;

/** 「出荷No-枝番」にする(例: 1, 2 → 001-02)。桁は切らない */
export function formatBangou(shukkaNo: number, edaban: number): string {
  return `${pad(shukkaNo, 3)}-${pad(edaban, 2)}`;
}

export function yoteiBangou(key: YoteiKey): string {
  return formatBangou(key.shukkaNo, key.edaban);
}

/** 出荷日と「出荷No-枝番」(例: 001-01)からキーを作る。形が違えば null */
export function parseYoteiKey(shukkaBi: string, bangou: string | null | undefined): YoteiKey | null {
  const numbers = toSuji(bangou, 2);
  if (numbers === null) {
    return null;
  }
  const [shukkaNo, edaban] = numbers;
  if (shukkaNo === undefined || edaban === undefined) {
    return null;
  }
  return { shukkaBi, shukkaNo, edaban };
}
