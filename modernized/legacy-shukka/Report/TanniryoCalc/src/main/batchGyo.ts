import type { Dec } from "@domain/Common/Marume";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type { DokajuJoho, TanniryoBatchGyo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { emptyColumns, ZERO } from "./decNull";
import type { MaybeDec } from "./decNull";

/** ビン番号 → 列の位置。ないビンは例外(C# の KeyNotFoundException)。 */
export function colOf(binRetsu: ReadonlyMap<number, number>, binNo: number): number {
  const col = binRetsu.get(binNo);
  if (col === undefined) {
    throw new Error(`ビン ${binNo} の列がありません。`);
  }
  return col;
}

/** 動荷重の行に値(設定値か計量値)があれば true。表面水率だけでは値があるとしない。 */
export function hasAtai(d: DokajuJoho): boolean {
  return d.setteiChi !== null || d.keiryoChi !== null;
}

/** 計算に使う列(使用中で計の列でない列)。 */
export function keisanRetsu(retsu: readonly TanniryoRetsuJoho[]): TanniryoRetsuJoho[] {
  return retsu.filter((r) => !r.isKei && r.shiyo);
}

/** 練量が使える値(正の数)なら返す。 */
export function neri(b: TanniryoBatchGyo): Dec | null {
  return b.neriRyo !== null && b.neriRyo.gt(ZERO) ? b.neriRyo : null;
}

/** バッチごとの行を作る(列のないビンは使わない。未使用のビンは空欄)。 */
export function makeBatchGyo(
  zenbu: readonly DokajuJoho[],
  shiyoBun: readonly DokajuJoho[],
  batchNos: readonly number[],
  binRetsu: ReadonlyMap<number, number>,
  selector: (d: DokajuJoho) => MaybeDec,
): readonly TanniryoBatchGyo[] {
  return batchNos.map((batchNo) => {
    const neriRyo = zenbu.find((d) => d.batchNo === batchNo && d.neriRyo !== null)?.neriRyo ?? null;
    const atai = emptyColumns(RETSU_SU);
    for (const d of shiyoBun.filter((x) => x.batchNo === batchNo)) {
      atai[colOf(binRetsu, d.binNo)] = selector(d);
    }
    return { batchNo, neriRyo, atai };
  });
}
