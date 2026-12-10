import type { Dec } from "@domain/Common/Marume";
import type { HaneiHenko, HaneiKekka, HaneiNyuryoku } from "./types";

function same(a: Dec | null, b: Dec | null): boolean {
  return a === null || b === null ? a === b : a.eq(b);
}

/**
 * 反映の前に確認する行(RULE-043)。表示中の値があり、結果がそれと違い、入力した単位量とも違う行。
 * 添字は kekka の長さで回す。hyojiTanniRyo は常に読み、nyuryoku は必要になったときだけ読む(C# と同じ)。
 */
export function getKakuninGyo(
  nyuryoku: readonly HaneiNyuryoku[],
  hyojiTanniRyo: readonly (Dec | null)[],
  kekka: readonly HaneiKekka[],
): readonly HaneiHenko[] {
  const henko: HaneiHenko[] = [];
  kekka.forEach((k, i) => {
    const mae = readAt(hyojiTanniRyo, i);
    const ato = k.tanniRyo;
    if (mae !== null && !same(ato, mae) && !same(ato, readAt(nyuryoku, i).haigoRyo)) {
      henko.push({ binNo: k.binNo, mae, ato });
    }
  });
  return henko;
}

function readAt<T>(items: readonly T[], index: number): T {
  if (index >= items.length) {
    throw new RangeError(`index ${index} is out of range (length ${items.length})`);
  }
  return items[index]!;
}
