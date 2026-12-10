import { isKotsuzai, ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import { round, roundOrNull } from "@domain/Common/Marume";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type { TanniryoBatchGyo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { keisanRetsu, neri } from "./batchGyo";
import { div, divDec, emptyColumns, hoseiChi, HYAKU, ICHI, ritsuOrZero, ZERO } from "./decNull";
import type { MaybeDec } from "./decNull";

// 逆算(RULE-008)と逆算した配合値(RULE-009)。レガシー: TanniryoCalc.Junsan.cs:141-232

export interface GyakusanKekka {
  readonly yoryoHenko: readonly TanniryoBatchGyo[];
  readonly hyomensuiHoseiChi: readonly TanniryoBatchGyo[];
  readonly hyomensuiHosei: readonly TanniryoBatchGyo[];
  readonly marume: readonly TanniryoBatchGyo[];
  readonly yosekiHosho: readonly TanniryoBatchGyo[];
  readonly marume2: readonly TanniryoBatchGyo[];
  readonly haigoChi: readonly MaybeDec[];
}

/** 逆算の表面水補正(1 バッチ分)。骨材 = 容量変更 ÷ (1 + 表面水率 ÷ 100)、水 = 容量変更 + 骨材から除いた表面水の合計。 */
function gyakuHyomensuiHosei(
  retsu: readonly TanniryoRetsuJoho[],
  yoryo: readonly MaybeDec[],
  ritsu: readonly MaybeDec[],
): MaybeDec[] {
  const hosei = emptyColumns(RETSU_SU);
  let modoshi = ZERO;
  for (const r of keisanRetsu(retsu).filter((x) => isKotsuzai(x.zairyoKbn))) {
    const y = yoryo[r.index] ?? null;
    if (y !== null) {
      const kotsuzai = divDec(y, ICHI.plus(divDec(ritsuOrZero(ritsu[r.index] ?? null), HYAKU)));
      hosei[r.index] = kotsuzai;
      modoshi = modoshi.plus(y.minus(kotsuzai));
    }
  }
  for (const r of keisanRetsu(retsu).filter((x) => x.zairyoKbn === ZAIRYO_KBN.MIZU)) {
    const y = yoryo[r.index] ?? null;
    if (y !== null) {
      hosei[r.index] = y.plus(modoshi);
    }
  }
  return hosei;
}

/** 逆算した配合値 = 丸め(Σ(2 つ目の丸めの値 × 練量) ÷ Σ 練量)。値のあるバッチだけで計算する。 */
function gyakusanHaigo(retsu: readonly TanniryoRetsuJoho[], marume2: readonly TanniryoBatchGyo[]): MaybeDec[] {
  const haigo = emptyColumns(RETSU_SU);
  for (const r of keisanRetsu(retsu)) {
    const items = marume2.flatMap((b) => {
      const atai = b.atai[r.index] ?? null;
      const n = neri(b);
      return atai !== null && n !== null ? [{ atai, n }] : [];
    });
    if (items.length > 0) {
      const sumAtaiNeri = items.reduce((acc, i) => acc.plus(i.atai.times(i.n)), ZERO);
      const sumNeri = items.reduce((acc, i) => acc.plus(i.n), ZERO);
      haigo[r.index] = round(divDec(sumAtaiNeri, sumNeri), r.keiryoKeta);
    }
  }
  return haigo;
}

/**
 * 逆算。容量変更 = 計量値 ÷ 練量、表面水補正、丸め、容積保証 = 丸めた値 ÷ 容積割増、丸め、
 * 逆算した配合値 = 丸め(2 つ目の丸めの値を練量で重み付けした平均)。
 */
export function gyakusan(
  retsu: readonly TanniryoRetsuJoho[],
  keiryo: readonly TanniryoBatchGyo[],
  hyomensui: readonly TanniryoBatchGyo[],
  warimashi: MaybeDec,
): GyakusanKekka {
  const gyo = (b: TanniryoBatchGyo, atai: readonly MaybeDec[]): TanniryoBatchGyo => ({ ...b, atai });
  const lists = {
    yoryo: [] as TanniryoBatchGyo[],
    hoseiChi: [] as TanniryoBatchGyo[],
    hosei: [] as TanniryoBatchGyo[],
    marume: [] as TanniryoBatchGyo[],
    yoseki: [] as TanniryoBatchGyo[],
    marume2: [] as TanniryoBatchGyo[],
  };
  for (const b of keiryo) {
    const y = emptyColumns(RETSU_SU);
    const n = neri(b);
    if (n !== null) {
      for (const r of keisanRetsu(retsu)) {
        y[r.index] = div(b.atai[r.index] ?? null, n);
      }
    }
    const ritsu = hyomensui.find((g) => g.batchNo === b.batchNo)?.atai;
    if (ritsu === undefined) {
      throw new Error(`バッチ ${b.batchNo} の表面水率の行がありません。`);
    }
    const h = gyakuHyomensuiHosei(retsu, y, ritsu);
    const m = emptyColumns(RETSU_SU);
    const ys = emptyColumns(RETSU_SU);
    const m2 = emptyColumns(RETSU_SU);
    for (const r of keisanRetsu(retsu)) {
      m[r.index] = roundOrNull(h[r.index] ?? y[r.index] ?? null, r.keiryoKeta);
      ys[r.index] = div(m[r.index] ?? null, warimashi);
      m2[r.index] = roundOrNull(ys[r.index] ?? null, r.keiryoKeta);
    }
    lists.yoryo.push(gyo(b, y));
    lists.hoseiChi.push(gyo(b, hoseiChi(h, y)));
    lists.hosei.push(gyo(b, h));
    lists.marume.push(gyo(b, m));
    lists.yoseki.push(gyo(b, ys));
    lists.marume2.push(gyo(b, m2));
  }
  return {
    yoryoHenko: lists.yoryo,
    hyomensuiHoseiChi: lists.hoseiChi,
    hyomensuiHosei: lists.hosei,
    marume: lists.marume,
    yosekiHosho: lists.yoseki,
    marume2: lists.marume2,
    haigoChi: gyakusanHaigo(retsu, lists.marume2),
  };
}
