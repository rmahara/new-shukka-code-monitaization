import { isKotsuzai } from "@domain/Common/ZairyoKbn";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type {
  DokajuJoho,
  HaigoTanniJoho,
  TanniryoBatchGyo,
  TanniryoKekka,
  TanniryoNyuryoku,
  TanniryoRetsuJoho,
} from "@domain/Report/TanniryoModel";
import { colOf, hasAtai, makeBatchGyo } from "./batchGyo";
import { getBinRetsu, makeRetsu } from "./columns";
import { emptyColumns, sumOrNull, ZERO } from "./decNull";
import type { MaybeDec } from "./decNull";
import { gyakusan } from "./gyakusan";
import { kyoyosa, tanniRyo, warukazu } from "./hantei";
import { junsan } from "./junsan";
import { makeKeikoku } from "./keikoku";

// 1 出荷分の帳票の値の計算(DB は使わない)。レガシー: TanniryoCalc.cs:319-389

/** バッチの値を列ごとに合計する。どのバッチにも値がない列は null。 */
function goukei(batchGyo: readonly TanniryoBatchGyo[]): MaybeDec[] {
  return Array.from({ length: RETSU_SU }, (_, i) => sumOrNull(batchGyo.map((g) => g.atai[i] ?? null)));
}

/** バッチごとの計量時刻(バッチの中で最初に入っている時刻。ないバッチは空文字)。 */
function batchJikoku(dokaju: readonly DokajuJoho[], batchNos: readonly number[]): string[] {
  return batchNos.map((n) => dokaju.find((d) => d.batchNo === n && d.keiryoJikoku !== "")?.keiryoJikoku ?? "");
}

/** 配合計画値と出荷指示配合値を列に並べる。指示がないビンは配合計画値。 */
function haigoTanni(
  retsu: readonly TanniryoRetsuJoho[],
  binRetsu: ReadonlyMap<number, number>,
  haigo: readonly HaigoTanniJoho[],
): { keikaku: MaybeDec[]; shiji: MaybeDec[] } {
  const keikaku = emptyColumns(RETSU_SU);
  const shiji = emptyColumns(RETSU_SU);
  for (const h of haigo) {
    const idx = binRetsu.get(h.binNo);
    if (idx === undefined || !(retsu[idx] as TanniryoRetsuJoho).shiyo) {
      continue;
    }
    keikaku[idx] = h.tanniRyo;
    shiji[idx] = h.shijiRyo ?? h.tanniRyo;
  }
  return { keikaku, shiji };
}

/** 1 出荷分の帳票の値を計算する(RULE-007〜012)。計算はすべて Dec、丸めは四捨五入。 */
export function keisan(nyuryoku: TanniryoNyuryoku): TanniryoKekka {
  const { header, bins, dokaju } = nyuryoku;
  const taio = getBinRetsu(
    bins,
    nyuryoku.haigoTanni.filter((h) => h.tanniRyo !== null).map((h) => h.binNo),
    dokaju.filter(hasAtai).map((d) => d.binNo),
  );
  const binRetsu = taio.retsu;
  const retsu = makeRetsu(bins, binRetsu);
  const shiyoBun = dokaju.filter((d) => binRetsu.has(d.binNo));
  const batchNos = [...new Set(dokaju.map((d) => d.batchNo))].sort((a, b) => a - b);
  const batches = (selector: (d: DokajuJoho) => MaybeDec): readonly TanniryoBatchGyo[] =>
    makeBatchGyo(dokaju, shiyoBun, batchNos, binRetsu, selector);

  const hyomensui = batches((d) =>
    isKotsuzai((retsu[colOf(binRetsu, d.binNo)] as TanniryoRetsuJoho).zairyoKbn) ? d.hyomensuiRitsu : null,
  );
  const settei = batches((d) => d.setteiChi);
  const keiryo = batches((d) => d.keiryoChi);

  const setteiKei = goukei(settei);
  const keiryoKei = goukei(keiryo);
  const waru = warukazu(header);
  const tanniA = tanniRyo(retsu, setteiKei, waru);
  const tanniB = tanniRyo(retsu, keiryoKei, waru);
  const { sa, kijun, gohi } = kyoyosa(retsu, tanniA, tanniB, nyuryoku.hanteiKijun, nyuryoku.gosaInjiKeta);

  const { keikaku, shiji } = haigoTanni(retsu, binRetsu, nyuryoku.haigoTanni);
  const warimashi = header.yosekiWarimashi !== null && header.yosekiWarimashi.gt(ZERO) ? header.yosekiWarimashi : null;
  const jun = junsan(retsu, shiji, hyomensui, warimashi);
  const gyaku = gyakusan(retsu, keiryo, hyomensui, warimashi);

  return {
    header,
    retsu,
    batchJikoku: batchJikoku(dokaju, batchNos),
    haigoKeikakuChi: keikaku,
    shukkaShijiChi: shiji,
    yosekiHosho: jun.yosekiHosho,
    junsanMarume: jun.marume,
    hyomensuiRitsu: hyomensui,
    hyomensuiHoseiChi: jun.hyomensuiHoseiChi,
    hyomensuiHosei: jun.hyomensuiHosei,
    yoryoHenko: jun.yoryoHenko,
    junsanSetteiChi: jun.setteiChi,
    setteiTanni: jun.setteiTanni,
    setteiChi: settei,
    tanniA,
    keiryoChi: keiryo,
    keiryoKei,
    tanniB,
    sa,
    hanteiKijun: kijun,
    gohi,
    gyakuYoryoHenko: gyaku.yoryoHenko,
    gyakuHyomensuiHoseiChi: gyaku.hyomensuiHoseiChi,
    gyakuHyomensuiHosei: gyaku.hyomensuiHosei,
    gyakuMarume: gyaku.marume,
    gyakuYosekiHosho: gyaku.yosekiHosho,
    gyakuMarume2: gyaku.marume2,
    gyakusanHaigoChi: gyaku.haigoChi,
    gosaInjiKeta: nyuryoku.gosaInjiKeta,
    keikoku: makeKeikoku(nyuryoku, taio),
  };
}
