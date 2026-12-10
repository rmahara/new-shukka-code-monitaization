import { Dec, round } from "@domain/Common/Marume";
import { getMei } from "@domain/Common/ZairyoKbn";
import type { HaneiKekka, HaneiNyuryoku, HaneiResult } from "./types";

/** 比率の合計(%) */
const HIRITSU_GOKEI = new Dec(100);

const sumOf = (values: readonly Dec[]): Dec => values.reduce((acc, v) => acc.plus(v), new Dec(0));

/** .NET の ToString("0.#") 相当(小数 1 桁へ四捨五入し、末尾の 0 を落とす)。 */
function formatOneDecimal(value: Dec): string {
  return round(value, 1).toFixed();
}

/** 1 区分を反映する。エラー文言か、ビン番号→結果の対応を返す。 */
function haneiKbn(
  kbn: number,
  bins: readonly HaneiNyuryoku[],
): { readonly error: string } | { readonly byBin: ReadonlyMap<number, HaneiKekka> } {
  const byBin = new Map<number, HaneiKekka>();
  const put = (binNo: number, tanniRyo: Dec | null): void => {
    byBin.set(binNo, { binNo, tanniRyo });
  };

  // 比率が 1 つもない区分は入力値をそのまま写す
  if (bins.every((b) => b.hiritsu === null)) {
    bins.forEach((b) => put(b.binNo, b.haigoRyo));
    return { byBin };
  }
  // 入力値が全部空欄なら全ビン空欄(比率の合計は見ない)
  if (bins.every((b) => b.haigoRyo === null)) {
    bins.forEach((b) => put(b.binNo, null));
    return { byBin };
  }

  const hiritsuGokei = sumOf(bins.map((b) => b.hiritsu ?? new Dec(0)));
  if (!hiritsuGokei.eq(HIRITSU_GOKEI)) {
    return {
      error: `${getMei(kbn)}の比率の合計が 100 になっていません（合計 ${formatOneDecimal(hiritsuGokei)}）。比率を直してください。`,
    };
  }

  // 合計は比率のないビンに入れた値も含める
  const gokei = sumOf(bins.map((b) => b.haigoRyo ?? new Dec(0)));
  const hiritsuBins = bins.filter((b) => b.hiritsu !== null);
  let wariate = new Dec(0);
  hiritsuBins.forEach((b, i) => {
    // 最後のビンは丸めず、合計から割当済みを引く(和を合計にそろえる)
    const ryo =
      i === hiritsuBins.length - 1
        ? gokei.minus(wariate)
        : round(gokei.times(b.hiritsu as Dec).div(HIRITSU_GOKEI), b.keta);
    wariate = wariate.plus(ryo);
    put(b.binNo, ryo);
  });
  bins.filter((b) => b.hiritsu === null).forEach((b) => put(b.binNo, null));
  return { byBin };
}

/** 昇順の安定ソート(入力を変更しない)。 */
const sortedBy = <T>(items: readonly T[], key: (item: T) => number): T[] =>
  [...items].sort((a, b) => key(a) - key(b));

/**
 * 配合表単位量へ反映する(RULE-003)。結果は入力と同じ並び。
 * 全ビン空欄ならエラーにせず全ビン null。
 */
export function hanei(nyuryoku: readonly HaneiNyuryoku[]): HaneiResult {
  if (nyuryoku.every((n) => n.haigoRyo === null)) {
    return { ok: true, kekka: nyuryoku.map((n) => ({ binNo: n.binNo, tanniRyo: null })) };
  }

  const kbnGroups = new Map<number, HaneiNyuryoku[]>();
  for (const n of nyuryoku) {
    kbnGroups.set(n.zairyoKbn, [...(kbnGroups.get(n.zairyoKbn) ?? []), n]);
  }

  const kekkaByBin = new Map<number, HaneiKekka>();
  for (const kbn of sortedBy([...kbnGroups.keys()], (k) => k)) {
    const result = haneiKbn(kbn, sortedBy(kbnGroups.get(kbn) ?? [], (n) => n.binNo));
    if ("error" in result) {
      return { ok: false, error: result.error };
    }
    result.byBin.forEach((v, k) => kekkaByBin.set(k, v));
  }
  return { ok: true, kekka: nyuryoku.map((n) => kekkaByBin.get(n.binNo) as HaneiKekka) };
}
