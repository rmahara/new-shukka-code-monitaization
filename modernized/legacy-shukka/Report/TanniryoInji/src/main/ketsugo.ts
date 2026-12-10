import { ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import { RETSU_SAIKOTSUZAI_KEI, RETSU_SOKOTSUZAI_KEI } from "@domain/Report/TanniryoModel";
import type { TanniryoKetsugo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";


/** 骨材の値を区分ごとに 1 つにまとめて出す範囲(細骨材 → 粗骨材。使っている区分だけ)。列は詰めてあるので区分ごとに続く。 */
export function makeKetsugoHani(hyojiRetsu: readonly TanniryoRetsuJoho[]): readonly TanniryoKetsugo[] {
  const kubun = [
    { kbn: ZAIRYO_KBN.SAIKOTSUZAI, keiRetsu: RETSU_SAIKOTSUZAI_KEI },
    { kbn: ZAIRYO_KBN.SOKOTSUZAI, keiRetsu: RETSU_SOKOTSUZAI_KEI },
  ];
  return kubun.flatMap(({ kbn, keiRetsu }) => {
    const ichi = hyojiRetsu.flatMap((r, i) => (r.zairyoKbn === kbn ? [i] : []));
    const kaishi = ichi[0];
    return kaishi === undefined ? [] : [{ kaishi, su: ichi.length, keiRetsu }];
  });
}
