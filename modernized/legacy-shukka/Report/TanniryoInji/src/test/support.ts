// Shared helpers for the TanniryoInji characterization tests (types only: no implementation import).
// Decimals are ALWAYS written as text and turned into Dec here; a JS number is never used for a decimal value.
import { Dec } from "@domain/Common/Marume";
import type { TanniryoBatchGyo, TanniryoHeader, TanniryoKekka, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";

export const RETSU = 15;

export function dn(text: string | null): Dec | null {
  return text === null ? null : new Dec(text);
}

/** 15-column vector of Dec|null: given columns hold the text, every other column is null. */
export function vd(cols: Readonly<Record<number, string>> = {}): (Dec | null)[] {
  const out: (Dec | null)[] = Array.from({ length: RETSU }, () => null);
  for (const [k, v] of Object.entries(cols)) {
    out[Number(k)] = new Dec(v);
  }
  return out;
}

export function vb(cols: Readonly<Record<number, boolean>> = {}): (boolean | null)[] {
  const out: (boolean | null)[] = Array.from({ length: RETSU }, () => null);
  for (const [k, v] of Object.entries(cols)) {
    out[Number(k)] = v;
  }
  return out;
}

/** One batch row: batch number, neri (text or null) and the filled columns. */
export function bt(batchNo: number, neri: string | null, cols: Readonly<Record<number, string>> = {}): TanniryoBatchGyo {
  return { batchNo, neriRyo: dn(neri), atai: vd(cols) };
}

export interface ColSpec {
  readonly index: number;
  readonly kbn: number;
  readonly keta: number;
  /** true = in use but a total column */
  readonly kei?: boolean;
  readonly shiyo?: boolean;
}

/** The 15 column records. Columns not listed are unused (shiyo false, kbn 0, keta 0). */
export function retsu15(specs: readonly ColSpec[]): TanniryoRetsuJoho[] {
  const by = new Map(specs.map((s) => [s.index, s]));
  return Array.from({ length: RETSU }, (_v, i): TanniryoRetsuJoho => {
    const s = by.get(i);
    if (s === undefined) {
      return { index: i, binNo: null, zairyoKbn: 0, midashi: `列${i}`, isKei: false, shiyo: false, keiryoKeta: 0, binKigo: "" };
    }
    return {
      index: i,
      binNo: s.kei === true ? null : i + 100,
      zairyoKbn: s.kbn,
      midashi: `列${i}`,
      isKei: s.kei === true,
      shiyo: s.shiyo ?? true,
      keiryoKeta: s.keta,
      binKigo: s.kei === true ? "" : `B${i}`,
    };
  });
}

export function header(warimashi: string | null): TanniryoHeader {
  return {
    shukkaBi: "2026-12-01",
    shukkaNo: "001-01",
    sekoshaMei: "施工者",
    genbaMei: "現場",
    haigoNo: "A00000",
    yobikata: "普通 21-15-20 N",
    shaBan: "318",
    seizoRyo: new Dec("3.75"),
    ruikeiDaisu: 1,
    hatsuJikoku: "08:20",
    yosekiWarimashi: dn(warimashi),
  };
}

const nullVec = (): (Dec | null)[] => vd();

export interface KekkaParts extends Partial<Omit<TanniryoKekka, "header" | "retsu">> {
  readonly retsu: readonly TanniryoRetsuJoho[];
  readonly warimashi: string | null;
  /** batch numbers used to fill every batch property with all-null rows when the property is not given */
  readonly batchNos?: readonly number[];
}

/** Builds a TanniryoKekka. Every property not given is all-null (vectors) / all-null rows for each of batchNos (batch properties). */
export function kekka(p: KekkaParts): TanniryoKekka {
  const nos = p.batchNos ?? [1];
  const blank = (): TanniryoBatchGyo[] => nos.map((n) => bt(n, null));
  return {
    header: header(p.warimashi),
    retsu: p.retsu,
    batchJikoku: p.batchJikoku ?? [],
    haigoKeikakuChi: p.haigoKeikakuChi ?? nullVec(),
    shukkaShijiChi: p.shukkaShijiChi ?? nullVec(),
    yosekiHosho: p.yosekiHosho ?? nullVec(),
    junsanMarume: p.junsanMarume ?? nullVec(),
    hyomensuiRitsu: p.hyomensuiRitsu ?? blank(),
    hyomensuiHoseiChi: p.hyomensuiHoseiChi ?? blank(),
    hyomensuiHosei: p.hyomensuiHosei ?? blank(),
    yoryoHenko: p.yoryoHenko ?? blank(),
    junsanSetteiChi: p.junsanSetteiChi ?? blank(),
    setteiTanni: p.setteiTanni ?? blank(),
    setteiChi: p.setteiChi ?? blank(),
    tanniA: p.tanniA ?? nullVec(),
    keiryoChi: p.keiryoChi ?? blank(),
    keiryoKei: p.keiryoKei ?? nullVec(),
    tanniB: p.tanniB ?? nullVec(),
    sa: p.sa ?? nullVec(),
    hanteiKijun: p.hanteiKijun ?? nullVec(),
    gohi: p.gohi ?? vb(),
    gyakuYoryoHenko: p.gyakuYoryoHenko ?? blank(),
    gyakuHyomensuiHoseiChi: p.gyakuHyomensuiHoseiChi ?? blank(),
    gyakuHyomensuiHosei: p.gyakuHyomensuiHosei ?? blank(),
    gyakuMarume: p.gyakuMarume ?? blank(),
    gyakuYosekiHosho: p.gyakuYosekiHosho ?? blank(),
    gyakuMarume2: p.gyakuMarume2 ?? blank(),
    gyakusanHaigoChi: p.gyakusanHaigoChi ?? nullVec(),
    gosaInjiKeta: p.gosaInjiKeta ?? 0,
    keikoku: p.keikoku ?? [],
  };
}

// ---- immutability ---------------------------------------------------------------------------------------------

/** Freeze arrays and plain objects recursively (Dec instances are left alone). A mutation by the code under test throws. */
export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object" || value instanceof Dec || Object.isFrozen(value)) {
    return value;
  }
  Object.values(value as object).forEach((v) => deepFreeze(v));
  return Object.freeze(value);
}

/** Text snapshot of any structure holding Dec (used to prove the input did not change). */
export function snap(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => (v instanceof Dec ? "Dec:" + v.toFixed() : v));
}
