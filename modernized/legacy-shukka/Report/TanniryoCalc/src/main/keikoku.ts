import { getMei } from "@domain/Common/ZairyoKbn";
import type { BinJoho, BinRetsuTaio, DokajuJoho, TanniryoNyuryoku } from "@domain/Report/TanniryoModel";
import { hasAtai } from "./batchGyo";
import { getBinSuMax } from "./columns";

// 帳票に出さないビンの警告(RULE-095)。レガシー: TanniryoCalc.cs:398-443

function ataiBinNo(dokaju: readonly DokajuJoho[], joken: (binNo: number) => boolean): number[] {
  const nos = dokaju.filter((d) => joken(d.binNo) && hasAtai(d)).map((d) => d.binNo);
  return [...new Set(nos)].sort((a, b) => a - b);
}

function zairyoKbnOf(bins: readonly BinJoho[], binNo: number): number {
  const bin = bins.find((b) => b.binNo === binNo);
  if (bin === undefined) {
    throw new Error(`ビン ${binNo} が計量ビンにありません。`);
  }
  return bin.zairyoKbn;
}

function afureKeikoku(bins: readonly BinJoho[], binNo: number): string {
  const kbn = zairyoKbnOf(bins, binNo);
  const kbnMei = getMei(kbn);
  return `ビン ${binNo}（${kbnMei}）は${kbnMei}の列（${getBinSuMax(kbn)}列）に入りきらないため、帳票に出していません。`;
}

function mishiyoKeikoku(bins: readonly BinJoho[], binNo: number): string {
  const kbnMei = getMei(zairyoKbnOf(bins, binNo));
  const kbn = kbnMei.length > 0 ? `（${kbnMei}）` : "";
  return `ビン ${binNo}${kbn}は計量ビンマスタで未使用のため、帳票に出していません。`;
}

/** 警告(あふれ → 未使用 → マスタになし の順)。 */
export function makeKeikoku(nyuryoku: TanniryoNyuryoku, taio: BinRetsuTaio): readonly string[] {
  const { bins, dokaju } = nyuryoku;
  const mishiyo = new Set(bins.filter((b) => !b.shiyo).map((b) => b.binNo));
  const aru = new Set(bins.map((b) => b.binNo));
  return [
    ...taio.afureBinNo.map((n) => afureKeikoku(bins, n)),
    ...ataiBinNo(dokaju, (n) => mishiyo.has(n)).map((n) => mishiyoKeikoku(bins, n)),
    ...ataiBinNo(dokaju, (n) => !aru.has(n)).map((n) => `ビン ${n} は計量ビンマスタにないため、帳票に出していません。`),
  ];
}
