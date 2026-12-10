import { getMei, ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import {
  DEFAULT_KEIRYO_KETA,
  RETSU_SAIKOTSUZAI_KEI,
  RETSU_SOKOTSUZAI_KEI,
  RETSU_SU,
} from "@domain/Report/TanniryoModel";
import type { BinJoho, BinRetsuTaio, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";

// 材料区分と帳票の列の対応(RULE-155 / RULE-035)。レガシー: TanniryoCalc.cs:46-149

/** 材料区分ごとの帳票の列の位置(①②③の順)。列の数がその区分のビンの数の上限。 */
const KBN_RETSU: ReadonlyMap<number, readonly number[]> = new Map([
  [ZAIRYO_KBN.CEMENT, [0]],
  [ZAIRYO_KBN.KONWAZAI, [1, 2]],
  [ZAIRYO_KBN.MIZU, [3]],
  [ZAIRYO_KBN.SAIKOTSUZAI, [4, 5, 6]],
  [ZAIRYO_KBN.SOKOTSUZAI, [8, 9, 10]],
  [ZAIRYO_KBN.KONWAZAI_EKI, [12, 13, 14]],
]);

const MARU_SUJI = ["①", "②", "③"] as const;

function makeRetsuMei(): readonly string[] {
  const mei = Array.from({ length: RETSU_SU }, () => "");
  for (const [kbn, retsu] of KBN_RETSU) {
    retsu.forEach((col, i) => {
      mei[col] = getMei(kbn) + (retsu.length === 1 ? "" : (MARU_SUJI[i] ?? ""));
    });
  }
  mei[RETSU_SAIKOTSUZAI_KEI] = getMei(ZAIRYO_KBN.SAIKOTSUZAI) + "計";
  mei[RETSU_SOKOTSUZAI_KEI] = getMei(ZAIRYO_KBN.SOKOTSUZAI) + "計";
  return mei;
}

const RETSU_MEI = makeRetsuMei();

/** 配合表の列の名前(例: 粗骨材①)。範囲外は RangeError(C# は IndexOutOfRangeException)。 */
export function getRetsuMei(retsu: number): string {
  const mei = Number.isInteger(retsu) ? RETSU_MEI[retsu] : undefined;
  if (mei === undefined) {
    throw new RangeError(`列の位置が範囲外です: ${retsu}`);
  }
  return mei;
}

/** 材料区分ごとのビンの数の上限(帳票の列の数)。区分が不正なら 0。 */
export function getBinSuMax(zairyoKbn: number): number {
  return KBN_RETSU.get(zairyoKbn)?.length ?? 0;
}

function distinctSorted(values: Iterable<number>): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

/**
 * 配合ごとに、ビン番号 → 帳票の列の位置(0〜14)を作る(列を詰める)。
 * 使用を外したビン・M_BIN にないビン・区分が不正なビンは列に入れない。区分の列を超えたビンは afureBinNo。
 */
export function getBinRetsu(
  bins: readonly BinJoho[],
  haigoBinNos: Iterable<number>,
  tsuikaBinNos: Iterable<number> = [],
): BinRetsuTaio {
  const binByNo = new Map<number, BinJoho>();
  for (const b of bins) {
    if (b.shiyo && KBN_RETSU.has(b.zairyoKbn) && !binByNo.has(b.binNo)) {
      binByNo.set(b.binNo, b);
    }
  }
  const haigo = distinctSorted([...haigoBinNos].filter((n) => binByNo.has(n)));
  const tsuika = distinctSorted([...tsuikaBinNos].filter((n) => binByNo.has(n) && !haigo.includes(n)));

  const retsu = new Map<number, number>();
  const afure: number[] = [];
  const tsumetaSu = new Map<number, number>();
  for (const binNo of [...haigo, ...tsuika]) {
    const kbn = (binByNo.get(binNo) as BinJoho).zairyoKbn;
    const cols = KBN_RETSU.get(kbn) as readonly number[];
    const n = tsumetaSu.get(kbn) ?? 0;
    if (n >= cols.length) {
      afure.push(binNo);
      continue;
    }
    retsu.set(binNo, cols[n] as number);
    tsumetaSu.set(kbn, n + 1);
  }
  return { retsu, afureBinNo: afure };
}

/** 配合のビン番号 → 配合表の列の名前(例: 粗骨材①)。 */
export function getBinRetsuMei(bins: readonly BinJoho[], haigoBinNos: Iterable<number>): ReadonlyMap<number, string> {
  const taio = getBinRetsu(bins, haigoBinNos);
  return new Map([...taio.retsu].map(([binNo, col]) => [binNo, RETSU_MEI[col] as string]));
}

function makeKeiRetsu(index: number, kbn: number, list: readonly TanniryoRetsuJoho[]): TanniryoRetsuJoho {
  const first = list.find((r) => !r.isKei && r.shiyo && r.zairyoKbn === kbn);
  return {
    index,
    binNo: null,
    zairyoKbn: kbn,
    midashi: RETSU_MEI[index] as string,
    isKei: true,
    shiyo: first !== undefined,
    keiryoKeta: first?.keiryoKeta ?? DEFAULT_KEIRYO_KETA,
    binKigo: "",
  };
}

/** 15 列の列情報を作る。ビンが入らない列は未使用の空欄。 */
export function makeRetsu(bins: readonly BinJoho[], binRetsu: ReadonlyMap<number, number>): readonly TanniryoRetsuJoho[] {
  const binByNo = new Map<number, BinJoho>();
  for (const b of bins) {
    if (!binByNo.has(b.binNo)) {
      binByNo.set(b.binNo, b);
    }
  }
  const list: TanniryoRetsuJoho[] = Array.from({ length: RETSU_SU }, (_, index) => ({
    index,
    binNo: null,
    zairyoKbn: 0,
    midashi: RETSU_MEI[index] as string,
    isKei: false,
    shiyo: false,
    keiryoKeta: DEFAULT_KEIRYO_KETA,
    binKigo: "",
  }));
  for (const [binNo, index] of binRetsu) {
    const b = binByNo.get(binNo) as BinJoho;
    list[index] = {
      index,
      binNo,
      zairyoKbn: b.zairyoKbn,
      midashi: RETSU_MEI[index] as string,
      isKei: false,
      shiyo: b.shiyo,
      keiryoKeta: b.keiryoKeta,
      binKigo: b.binKigo,
    };
  }
  list[RETSU_SAIKOTSUZAI_KEI] = makeKeiRetsu(RETSU_SAIKOTSUZAI_KEI, ZAIRYO_KBN.SAIKOTSUZAI, list);
  list[RETSU_SOKOTSUZAI_KEI] = makeKeiRetsu(RETSU_SOKOTSUZAI_KEI, ZAIRYO_KBN.SOKOTSUZAI, list);
  return list;
}
