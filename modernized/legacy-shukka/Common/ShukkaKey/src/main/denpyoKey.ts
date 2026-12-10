import { toSuji } from "./toSuji";
import { pad } from "./pad";
import { yoteiBangou } from "./yoteiKey";
import type { YoteiKey } from "./yoteiKey";

/** 伝票(出荷実績)のキー。予定のキー + 累計台数。RULE-001(キー構造) / RULE-063 / レガシー: ShukkaKey.cs:82-144 */
export interface DenpyoKey extends YoteiKey {
  /** 累計台数(その予定の何台目か) */
  readonly ruikeiDaisu: number;
}

export function denpyoKeyOf(yotei: YoteiKey, ruikeiDaisu: number): DenpyoKey {
  return { shukkaBi: yotei.shukkaBi, shukkaNo: yotei.shukkaNo, edaban: yotei.edaban, ruikeiDaisu };
}

export function yoteiOf(denpyo: DenpyoKey): YoteiKey {
  return { shukkaBi: denpyo.shukkaBi, shukkaNo: denpyo.shukkaNo, edaban: denpyo.edaban };
}

/** キーの文字「出荷No-枝番-累計台数」(例: 001-01-02) */
export function denpyoBangou(key: DenpyoKey): string {
  return `${yoteiBangou(key)}-${pad(key.ruikeiDaisu, 2)}`;
}

/** 伝票No(累計台数の数字そのまま。例: 2) */
export function denpyoNo(key: DenpyoKey): string {
  return String(key.ruikeiDaisu);
}

/** メッセージに出す伝票の名前(例: 出荷No 001-01 の伝票No 2) */
export function denpyoHyoji(key: DenpyoKey): string {
  return `出荷No ${yoteiBangou(key)} の伝票No ${denpyoNo(key)}`;
}

/** 出荷日とキーの文字(例: 001-01-02)からキーを作る。形が違えば null */
export function parseDenpyoKey(shukkaBi: string, bangou: string | null | undefined): DenpyoKey | null {
  const numbers = toSuji(bangou, 3);
  if (numbers === null) {
    return null;
  }
  const [shukkaNo, edaban, ruikeiDaisu] = numbers;
  if (shukkaNo === undefined || edaban === undefined || ruikeiDaisu === undefined) {
    return null;
  }
  return { shukkaBi, shukkaNo, edaban, ruikeiDaisu };
}
