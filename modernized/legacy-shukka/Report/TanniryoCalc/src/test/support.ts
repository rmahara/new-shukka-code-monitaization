// Shared helpers for the TanniryoCalc characterization tests (no implementation import: types only).
// Decimals are ALWAYS written as text and turned into Dec here; a JS number is never used for a decimal value.
import { Dec } from "@domain/Common/Marume";
import type {
  BinJoho,
  DokajuJoho,
  HaigoTanniJoho,
  TanniryoBatchGyo,
  TanniryoHeader,
  TanniryoNyuryoku,
  TanniryoRetsuJoho,
} from "@domain/Report/TanniryoModel";

export const RETSU = 15;

export function dn(text: string | null): Dec | null {
  return text === null ? null : new Dec(text);
}

/** Dec -> normalized text (scale ignored: "1.50" and "1.5" are both "1.5"; any zero, including -0, is "0"). */
export function t(value: Dec | null): string | null {
  if (value === null) {
    return null;
  }
  return value.isZero() ? "0" : value.toFixed();
}

export function ts(values: readonly (Dec | null)[]): (string | null)[] {
  return values.map(t);
}

/** 15-column expected vector: given columns hold the text, every other column is null. */
export function vec(cols: Readonly<Record<number, string>> = {}): (string | null)[] {
  const out: (string | null)[] = Array.from({ length: RETSU }, () => null);
  for (const [k, v] of Object.entries(cols)) {
    out[Number(k)] = v;
  }
  return out;
}

export function gohiVec(cols: Readonly<Record<number, boolean>> = {}): (boolean | null)[] {
  const out: (boolean | null)[] = Array.from({ length: RETSU }, () => null);
  for (const [k, v] of Object.entries(cols)) {
    out[Number(k)] = v;
  }
  return out;
}

export interface BatchText {
  readonly batchNo: number;
  readonly neriRyo: string | null;
  readonly atai: (string | null)[];
}

/** Expected batch row. */
export function row(batchNo: number, neriRyo: string | null, cols: Readonly<Record<number, string>> = {}): BatchText {
  return { batchNo, neriRyo, atai: vec(cols) };
}

export function rowsT(batches: readonly TanniryoBatchGyo[]): BatchText[] {
  return batches.map((b) => ({ batchNo: b.batchNo, neriRyo: t(b.neriRyo), atai: ts(b.atai) }));
}

export function retsuTuple(r: TanniryoRetsuJoho): readonly [number, number | null, number, string, boolean, boolean, number, string] {
  return [r.index, r.binNo, r.zairyoKbn, r.midashi, r.isKei, r.shiyo, r.keiryoKeta, r.binKigo];
}

// ---- input builders -------------------------------------------------------------------------------------------

export function bin(
  binNo: number,
  zairyoKbn: number,
  keiryoKeta = 0,
  o: { shiyo?: boolean; kigo?: string; mei?: string } = {},
): BinJoho {
  return { binNo, zairyoKbn, zairyoMei: o.mei ?? "", keiryoKeta, shiyo: o.shiyo ?? true, binKigo: o.kigo ?? "" };
}

export function hai(binNo: number, tanniRyo: string | null, shijiRyo: string | null = null): HaigoTanniJoho {
  return { binNo, tanniRyo: dn(tanniRyo), shijiRyo: dn(shijiRyo) };
}

export interface DokOpt {
  readonly neri?: string | null;
  readonly settei?: string | null;
  readonly keiryo?: string | null;
  readonly hyo?: string | null;
  readonly jikoku?: string;
}

export function dok(batchNo: number, binNo: number, o: DokOpt = {}): DokajuJoho {
  return {
    batchNo,
    binNo,
    neriRyo: dn(o.neri ?? null),
    setteiChi: dn(o.settei ?? null),
    keiryoChi: dn(o.keiryo ?? null),
    hyomensuiRitsu: dn(o.hyo ?? null),
    keiryoJikoku: o.jikoku ?? "",
  };
}

export function hdr(seizo: string | null, warimashi: string | null, over: Partial<TanniryoHeader> = {}): TanniryoHeader {
  return {
    shukkaBi: "2026-12-01",
    shukkaNo: "001-01",
    sekoshaMei: "施工者",
    genbaMei: "現場",
    haigoNo: "A00000",
    yobikata: "普通 21-15-20 N",
    shaBan: "318",
    seizoRyo: dn(seizo),
    ruikeiDaisu: 1,
    hatsuJikoku: "08:20",
    yosekiWarimashi: dn(warimashi),
    ...over,
  };
}

/** Judgement criteria of the sample data (M_SETTEI HANTEI_KIJUN_1..6 = 1,2,1,3,3,3). */
export const KIJUN_SAMPLE: Readonly<Record<number, string>> = { 1: "1", 2: "2", 3: "1", 4: "3", 5: "3", 6: "3" };

export interface NyuParts {
  readonly header?: TanniryoHeader;
  readonly bins: readonly BinJoho[];
  readonly haigo: readonly HaigoTanniJoho[];
  readonly dokaju: readonly DokajuJoho[];
  readonly kijun?: Readonly<Record<number, string>>;
  readonly gosa?: number;
}

export function nyu(p: NyuParts): TanniryoNyuryoku {
  const kijun = new Map<number, Dec>();
  for (const [k, v] of Object.entries(p.kijun ?? KIJUN_SAMPLE)) {
    kijun.set(Number(k), new Dec(v));
  }
  return {
    header: p.header ?? hdr("1", "1"),
    bins: p.bins,
    haigoTanni: p.haigo,
    dokaju: p.dokaju,
    hanteiKijun: kijun,
    gosaInjiKeta: p.gosa ?? 0,
  };
}

/** The 13 bins of the legacy sample M_BIN (bin no, kbn, keta, kigo). */
export function sampleBins(): BinJoho[] {
  return [
    bin(1, 5, 0, { kigo: "G1" }),
    bin(2, 5, 0, { kigo: "G2" }),
    bin(3, 5, 0, { kigo: "G3" }),
    bin(4, 4, 0, { kigo: "S1" }),
    bin(5, 4, 0, { kigo: "S2" }),
    bin(6, 4, 0, { kigo: "S3" }),
    bin(7, 3, 1, { kigo: "W1" }),
    bin(8, 1, 0, { kigo: "C1" }),
    bin(9, 2, 0, { kigo: "F1" }),
    bin(10, 2, 0, { kigo: "F2" }),
    bin(11, 6, 2, { kigo: "AE1" }),
    bin(12, 6, 2, { kigo: "AE2" }),
    bin(13, 6, 2, { kigo: "AE3" }),
  ];
}

// ---- immutability ---------------------------------------------------------------------------------------------

/** Freeze arrays and plain objects recursively (Dec instances are left alone). A mutation by the code under test throws. */
export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object" || value instanceof Dec || Object.isFrozen(value)) {
    return value;
  }
  if (value instanceof Map) {
    value.forEach((v) => deepFreeze(v));
    return value;
  }
  Object.values(value as object).forEach((v) => deepFreeze(v));
  return Object.freeze(value);
}

/** Text snapshot of any structure holding Dec / Map (used to prove the input did not change). */
export function snap(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => (v instanceof Map ? { map: Array.from(v.entries()) } : v));
}

/** Entries of a Map sorted by key (Map order is not part of the contract being pinned). */
export function sortedEntries<V>(m: ReadonlyMap<number, V>): [number, V][] {
  return Array.from(m.entries()).sort((a, b) => a[0] - b[0]);
}
