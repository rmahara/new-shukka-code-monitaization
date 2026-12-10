import { toHizuke } from "@domain/Common/GamenUtil";
import { Dec, round } from "@domain/Common/Marume";
import { formatSuchi } from "@domain/Report/TanniryoInji";
import { getBinRetsu, getRetsuMei } from "@domain/Report/TanniryoCalc";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type { BinJoho, HaigoTanniJoho } from "@domain/Report/TanniryoModel";
import type { NonyushoHaigoRetsu } from "./types";

// 納入書の計算(DB を使わない)。レガシー: NonyushoData.cs:196-324

const KETA_YOSEKI = 2;
const KETA_HI = 1;
const HYAKU = new Dec(100);
const ZERO = new Dec(0);
/** 配合表に出す列(単位量計量印字記録の列の位置。計の列 7・11 は除く) */
const HAIGO_RETSU = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14] as const;
/** 単位量計量印字記録の列の位置のうち、納入書の計算に使うもの */
const RETSU = { cement: 0, konwazai1: 1, konwazai2: 2, mizu: 3 } as const;

export interface RuikeiGyo {
  readonly ruikeiDaisu: number;
  readonly hatsuJikoku: string;
  readonly seizoRyo: Dec | null;
}

/** 小数 keta 桁の文字列。null は ""。 */
export function moji(value: Dec | null, keta: number): string {
  return formatSuchi(value, keta) ?? "";
}

export const mojiYoseki = (value: Dec | null): string => moji(value, KETA_YOSEKI);
export const mojiHi = (value: Dec | null): string => moji(value, KETA_HI);

/** 整数の文字(NULL は "")。 */
export function mojiInt(value: number | null): string {
  return value === null ? "" : String(value);
}

/**
 * 累計 = 同じ予定の伝票を発時刻順(ordinal の文字比較。同じ時刻は伝票No の小さい順)に並べて、
 * 先頭から ruikeiDaisu の伝票までの製造量の合計。その伝票がなければ null。
 */
export function keisanRuikei(gyo: readonly RuikeiGyo[], ruikeiDaisu: number): Dec | null {
  const sorted = [...gyo].sort((a, b) => compareOrdinal(a.hatsuJikoku, b.hatsuJikoku) || a.ruikeiDaisu - b.ruikeiDaisu);
  let goukei = ZERO;
  for (const g of sorted) {
    goukei = goukei.plus(g.seizoRyo ?? ZERO);
    if (g.ruikeiDaisu === ruikeiDaisu) {
      return goukei;
    }
  }
  return null;
}

function compareOrdinal(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 水セメント比(%) = 水 ÷ セメント × 100(小数 1 桁に四捨五入)。水が空欄、セメントが空欄か 0 なら null。 */
export function keisanMizuCementHi(mizu: Dec | null, cement: Dec | null): Dec | null {
  if (mizu === null || cement === null || cement.isZero()) {
    return null;
  }
  return round(mizu.div(cement).times(HYAKU), KETA_HI);
}

/**
 * 水結合材比(%) = 水 ÷(セメント + 混和材の合計)× 100(小数 1 桁に四捨五入)。
 * 混和材がない(合計が 0)、水が空欄、割る数が 0 なら null。
 */
export function keisanMizuKetsugozaiHi(mizu: Dec | null, cement: Dec | null, konwazai: readonly (Dec | null)[]): Dec | null {
  const kei = konwazai.reduce<Dec>((sum, k) => sum.plus(k ?? ZERO), ZERO);
  if (mizu === null || kei.isZero()) {
    return null;
  }
  const waru = (cement ?? ZERO).plus(kei);
  return waru.isZero() ? null : round(mizu.div(waru).times(HYAKU), KETA_HI);
}

function binRetsuOf(bins: readonly BinJoho[], haigoTanni: readonly HaigoTanniJoho[]): ReadonlyMap<number, number> {
  return getBinRetsu(
    bins,
    haigoTanni.filter((t) => t.tanniRyo !== null).map((t) => t.binNo),
  ).retsu;
}

/** 帳票の列(15 列)ごとの配合計画値。使用を外したビンと、単位量がないビンは null。 */
export function getHaigoKeikaku(bins: readonly BinJoho[], haigoTanni: readonly HaigoTanniJoho[]): readonly (Dec | null)[] {
  const binRetsu = binRetsuOf(bins, haigoTanni);
  const keikaku: (Dec | null)[] = Array.from({ length: RETSU_SU }, () => null);
  for (const t of haigoTanni) {
    const idx = binRetsu.get(t.binNo);
    if (idx !== undefined) {
      keikaku[idx] = t.tanniRyo;
    }
  }
  return keikaku;
}

/** 配合表の 13 列。見出しはビンのない列も同じ名前(値は空欄)。 */
export function makeHaigoRetsu(
  bins: readonly BinJoho[],
  haigoTanni: readonly HaigoTanniJoho[],
  keikaku: readonly (Dec | null)[],
): readonly NonyushoHaigoRetsu[] {
  const binByRetsu = new Map<number, BinJoho>();
  for (const [binNo, retsu] of binRetsuOf(bins, haigoTanni)) {
    const bin = bins.find((b) => b.binNo === binNo);
    if (bin !== undefined) {
      binByRetsu.set(retsu, bin);
    }
  }
  return HAIGO_RETSU.map((retsu) => {
    const bin = binByRetsu.get(retsu);
    return { midashi: getRetsuMei(retsu), atai: bin === undefined ? "" : moji(keikaku[retsu] ?? null, bin.keiryoKeta) };
  });
}

/** 水セメント比と水結合材比の文字。 */
export function makeHi(keikaku: readonly (Dec | null)[]): { readonly mizuCementHi: string; readonly mizuKetsugozaiHi: string } {
  const mizu = keikaku[RETSU.mizu] ?? null;
  const cement = keikaku[RETSU.cement] ?? null;
  const konwazai = [keikaku[RETSU.konwazai1] ?? null, keikaku[RETSU.konwazai2] ?? null];
  return {
    mizuCementHi: mojiHi(keisanMizuCementHi(mizu, cement)),
    mizuKetsugozaiHi: mojiHi(keisanMizuKetsugozaiHi(mizu, cement, konwazai)),
  };
}

const KUGIRI = /[ 　\t]+/;
/** 呼び方の語の数が、セメントの種類による記号を含むとみなす最小の数(例: 普通 21-15-20 N) */
const YOBIKATA_GO_SU_CEMENT_ARI = 3;

/** 呼び方(空白区切り)から [コンクリートの種類による記号(最初の語), セメントの種類による記号(最後の語)]。 */
export function splitYobikata(yobikata: string): readonly [string, string] {
  const go = yobikata.split(KUGIRI).filter((s) => s !== "");
  return [go[0] ?? "", go.length >= YOBIKATA_GO_SU_CEMENT_ARI ? (go[go.length - 1] as string) : ""];
}

const NICHI_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

/** yyyy-MM-dd を yyyy年M月d日 にする。日付でなければそのまま。 */
export function formatNonyuBi(hizuke: string): string {
  const m = NICHI_FORMAT.exec(hizuke);
  if (m === null || toHizuke(hizuke) === null) {
    return hizuke;
  }
  return `${m[1]}年${Number(m[2])}月${Number(m[3])}日`;
}
