import { isKotsuzai, ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import { round, roundOrNull } from "@domain/Common/Marume";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type { TanniryoBatchGyo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { keisanRetsu, neri } from "./batchGyo";
import { div, divDec, emptyColumns, hoseiChi, HYAKU, ICHI, ritsuOrZero, ZERO } from "./decNull";
import type { MaybeDec } from "./decNull";

// 順算(RULE-010)と表面水補正(RULE-007)。レガシー: TanniryoCalc.Junsan.cs:38-135

export interface JunsanKekka {
  readonly yosekiHosho: readonly MaybeDec[];
  readonly marume: readonly MaybeDec[];
  readonly hyomensuiHoseiChi: readonly TanniryoBatchGyo[];
  readonly hyomensuiHosei: readonly TanniryoBatchGyo[];
  readonly yoryoHenko: readonly TanniryoBatchGyo[];
  readonly setteiChi: readonly TanniryoBatchGyo[];
  readonly setteiTanni: readonly TanniryoBatchGyo[];
}

/** 順算の表面水補正(1 バッチ分)。骨材 = 丸め × (1 + 表面水率 ÷ 100)、水 = 丸め − 骨材の表面水の合計。 */
function hyomensuiHosei(
  retsu: readonly TanniryoRetsuJoho[],
  sosaban: readonly MaybeDec[],
  ritsu: readonly MaybeDec[],
): MaybeDec[] {
  const hosei = emptyColumns(RETSU_SU);
  let hyomensuiKei = ZERO;
  for (const r of keisanRetsu(retsu).filter((x) => isKotsuzai(x.zairyoKbn))) {
    const s = sosaban[r.index] ?? null;
    if (s !== null) {
      const h = ritsuOrZero(ritsu[r.index] ?? null);
      hosei[r.index] = s.times(ICHI.plus(divDec(h, HYAKU)));
      hyomensuiKei = hyomensuiKei.plus(divDec(s.times(h), HYAKU));
    }
  }
  for (const r of keisanRetsu(retsu).filter((x) => x.zairyoKbn === ZAIRYO_KBN.MIZU)) {
    const s = sosaban[r.index] ?? null;
    if (s !== null) {
      hosei[r.index] = s.minus(hyomensuiKei);
    }
  }
  return hosei;
}

/**
 * 順算。容積保証 = 出荷指示配合値 × 容積割増、丸め、表面水補正、容量変更 = (表面水補正、ない列は丸め) × 練量、
 * 設定値 = 丸め(容量変更)、設定値単位量 = 設定値 ÷ 練量 ÷ 容積割増。warimashi が null なら容積保証以降は空欄。
 */
export function junsan(
  retsu: readonly TanniryoRetsuJoho[],
  shiji: readonly MaybeDec[],
  hyomensui: readonly TanniryoBatchGyo[],
  warimashi: MaybeDec,
): JunsanKekka {
  const yoseki = emptyColumns(RETSU_SU);
  const sosaban = emptyColumns(RETSU_SU);
  for (const r of keisanRetsu(retsu)) {
    const s = shiji[r.index] ?? null;
    if (s !== null && warimashi !== null) {
      yoseki[r.index] = s.times(warimashi);
      sosaban[r.index] = round(s.times(warimashi), r.keiryoKeta);
    }
  }

  const gyo = (b: TanniryoBatchGyo, atai: readonly MaybeDec[]): TanniryoBatchGyo => ({ ...b, atai });
  const hoseiChiList: TanniryoBatchGyo[] = [];
  const hoseiList: TanniryoBatchGyo[] = [];
  const yoryoList: TanniryoBatchGyo[] = [];
  const setteiList: TanniryoBatchGyo[] = [];
  const tanniList: TanniryoBatchGyo[] = [];
  for (const b of hyomensui) {
    const h = hyomensuiHosei(retsu, sosaban, b.atai);
    const y = emptyColumns(RETSU_SU);
    const st = emptyColumns(RETSU_SU);
    const tn = emptyColumns(RETSU_SU);
    const n = neri(b);
    for (const r of keisanRetsu(retsu)) {
      const moto = h[r.index] ?? sosaban[r.index] ?? null;
      if (moto === null || n === null) {
        continue;
      }
      y[r.index] = moto.times(n);
      const teisu = roundOrNull(y[r.index] ?? null, r.keiryoKeta);
      st[r.index] = teisu;
      tn[r.index] = div(div(teisu, n), warimashi);
    }
    hoseiChiList.push(gyo(b, hoseiChi(h, sosaban)));
    hoseiList.push(gyo(b, h));
    yoryoList.push(gyo(b, y));
    setteiList.push(gyo(b, st));
    tanniList.push(gyo(b, tn));
  }
  return {
    yosekiHosho: yoseki,
    marume: sosaban,
    hyomensuiHoseiChi: hoseiChiList,
    hyomensuiHosei: hoseiList,
    yoryoHenko: yoryoList,
    setteiChi: setteiList,
    setteiTanni: tanniList,
  };
}
