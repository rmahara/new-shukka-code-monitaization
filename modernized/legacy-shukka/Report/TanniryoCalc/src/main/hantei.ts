import type { Dec } from "@domain/Common/Marume";
import { round } from "@domain/Common/Marume";
import { ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import {
  RETSU_SAIKOTSUZAI_KEI,
  RETSU_SOKOTSUZAI_KEI,
  RETSU_SU,
  TANNI_KETA_TSUIKA,
} from "@domain/Report/TanniryoModel";
import type { TanniryoHeader, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { divDec, emptyColumns, HYAKU, sumOrNull, ZERO, zeroSeiki } from "./decNull";
import type { MaybeDec } from "./decNull";

// 単位量〔A〕〔B〕(RULE-011)と差・合否(RULE-012)。レガシー: TanniryoCalc.cs:507-588

/** 単位量を出すときの割る数(製造量 × 容積割増)。計算できないときは null。 */
export function warukazu(header: TanniryoHeader): MaybeDec {
  const { seizoRyo, yosekiWarimashi } = header;
  if (seizoRyo === null || !seizoRyo.gt(ZERO) || yosekiWarimashi === null || !yosekiWarimashi.gt(ZERO)) {
    return null;
  }
  return seizoRyo.times(yosekiWarimashi);
}

/** 材料区分の個別の列の合計。値が 1 つもなければ null。 */
function kubunGoukei(retsu: readonly TanniryoRetsuJoho[], values: readonly MaybeDec[], kbn: number): MaybeDec {
  return sumOrNull(
    retsu.filter((r) => !r.isKei && r.shiyo && r.zairyoKbn === kbn).map((r) => values[r.index] ?? null),
  );
}

/** 単位量〔A〕〔B〕= 丸め(合計 ÷ 製造量 ÷ 容積割増、KEIRYO_KETA + 1)。計の列は丸めた後の各骨材の合計。 */
export function tanniRyo(
  retsu: readonly TanniryoRetsuJoho[],
  goukei: readonly MaybeDec[],
  waru: MaybeDec,
): MaybeDec[] {
  const tanni = emptyColumns(RETSU_SU);
  for (const r of retsu.filter((x) => !x.isKei && x.shiyo)) {
    const kei = goukei[r.index] ?? null;
    if (kei !== null && waru !== null) {
      tanni[r.index] = round(divDec(kei, waru), r.keiryoKeta + TANNI_KETA_TSUIKA);
    }
  }
  tanni[RETSU_SAIKOTSUZAI_KEI] = kubunGoukei(retsu, tanni, ZAIRYO_KBN.SAIKOTSUZAI);
  tanni[RETSU_SOKOTSUZAI_KEI] = kubunGoukei(retsu, tanni, ZAIRYO_KBN.SOKOTSUZAI);
  return tanni;
}

/** 差を計算する列なら true(セメント・混和材・水・混和剤の個別列と、細骨材計・粗骨材計)。 */
function isSaKeisanRetsu(r: TanniryoRetsuJoho): boolean {
  if (r.isKei) {
    return true;
  }
  const kbn = r.zairyoKbn;
  return (
    kbn === ZAIRYO_KBN.CEMENT || kbn === ZAIRYO_KBN.KONWAZAI || kbn === ZAIRYO_KBN.MIZU || kbn === ZAIRYO_KBN.KONWAZAI_EKI
  );
}

export interface KyoyosaKekka {
  readonly sa: readonly MaybeDec[];
  readonly kijun: readonly MaybeDec[];
  readonly gohi: readonly (boolean | null)[];
}

/**
 * 許容差: 差(%) = 丸め((B − A) ÷ A × 100、GOSA_INJI_KETA)。丸めた後の A と B を使い、
 * −基準 ≦ 差 ≦ ＋基準 なら合格。
 */
export function kyoyosa(
  retsu: readonly TanniryoRetsuJoho[],
  tanniA: readonly MaybeDec[],
  tanniB: readonly MaybeDec[],
  hanteiKijun: ReadonlyMap<number, Dec>,
  gosaInjiKeta: number,
): KyoyosaKekka {
  const sa = emptyColumns(RETSU_SU);
  const kijun = emptyColumns(RETSU_SU);
  const gohi: (boolean | null)[] = Array.from({ length: RETSU_SU }, () => null);
  for (const r of retsu.filter((x) => x.shiyo && isSaKeisanRetsu(x))) {
    const a = tanniA[r.index] ?? null;
    const b = tanniB[r.index] ?? null;
    if (a === null || a.isZero() || b === null) {
      continue;
    }
    const s = zeroSeiki(round(divDec(b.minus(a), a).times(HYAKU), gosaInjiKeta));
    sa[r.index] = s;
    const k = hanteiKijun.get(r.zairyoKbn);
    if (k !== undefined) {
      kijun[r.index] = k;
      gohi[r.index] = k.negated().lte(s) && s.lte(k);
    }
  }
  return { sa, kijun, gohi };
}
