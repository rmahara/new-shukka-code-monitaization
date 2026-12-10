// Golden master over ALL sample slips (Common/DbInitSample.cs), every property of TanniryoKekka.
//   RULE-007, RULE-008, RULE-009, RULE-010, RULE-011, RULE-012, RULE-154, RULE-155, RULE-029
//
// tools/extract_expected.py parses the C# sample data mechanically, assembles the exact keisan input of each T_JISSEKI slip
// (what TanniryoCalc.Yomikomi would read from the seeded DB) and re-implements TanniryoCalc.Keisan independently in Python
// (decimal, prec 28, ROUND_HALF_UP). The result is fixtures/tanniryoCalc.sample.expected.json.
//
// HONEST LIMIT: the expected values are "the C# read and re-implemented in Python", NOT a .NET run.
// Divisions are compared after rounding both sides to 20 decimal places: digits beyond the 28th significant digit of a
// decimal division are not pinned (they may differ from .NET). Everything else is compared as exact decimal values.
//
// If the fixture is missing these tests FAIL (never skip).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import type { TanniryoBatchGyo, TanniryoHeader, TanniryoKekka, TanniryoNyuryoku } from "@domain/Report/TanniryoModel";
import { keisan } from "../main/index";
import { dn, retsuTuple, t, ts } from "./support";

type Txt = string | null;
interface FxBatch {
  readonly batchNo: number;
  readonly neriRyo: Txt;
  readonly atai: Txt[];
}
interface FxHeader {
  readonly shukkaBi: string;
  readonly shukkaNo: string;
  readonly sekoshaMei: string;
  readonly genbaMei: string;
  readonly haigoNo: string;
  readonly yobikata: string;
  readonly shaBan: string;
  readonly seizoRyo: Txt;
  readonly ruikeiDaisu: number | null;
  readonly hatsuJikoku: string;
  readonly yosekiWarimashi: Txt;
}
interface FxInput {
  readonly header: FxHeader;
  readonly bins: readonly { binNo: number; zairyoKbn: number; zairyoMei: string; keiryoKeta: number; shiyo: boolean; binKigo: string }[];
  readonly haigoTanni: readonly { binNo: number; tanniRyo: Txt; shijiRyo: Txt }[];
  readonly dokaju: readonly {
    batchNo: number;
    binNo: number;
    neriRyo: Txt;
    setteiChi: Txt;
    keiryoChi: Txt;
    hyomensuiRitsu: Txt;
    keiryoJikoku: string;
  }[];
  readonly hanteiKijun: Readonly<Record<string, string>>;
  readonly gosaInjiKeta: number;
}
type FxExpected = FxHeaderless & { readonly header: FxHeader };
interface FxHeaderless {
  readonly retsu: readonly { index: number; binNo: number | null; zairyoKbn: number; midashi: string; isKei: boolean; shiyo: boolean; keiryoKeta: number; binKigo: string }[];
  readonly batchJikoku: readonly string[];
  readonly gohi: readonly (boolean | null)[];
  readonly gosaInjiKeta: number;
  readonly keikoku: readonly string[];
  readonly [key: string]: unknown;
}
interface FxCase {
  readonly key: string;
  readonly input: FxInput;
  readonly expected: FxExpected;
}
interface Fixture {
  readonly denpyoCount: number;
  readonly denpyo: readonly FxCase[];
}

const FIXTURE = fileURLToPath(new URL("./fixtures/tanniryoCalc.sample.expected.json", import.meta.url));
const SLIP_COUNT = 36;

let fixture: Fixture | null = null;
let loadError: unknown = null;
try {
  fixture = JSON.parse(readFileSync(FIXTURE, "utf-8")) as Fixture;
} catch (e) {
  loadError = e;
}

function cases(): readonly FxCase[] {
  if (fixture === null) {
    throw new Error("golden fixture could not be loaded (run tools/extract_expected.py): " + String(loadError));
  }
  return fixture.denpyo;
}

function toNyuryoku(i: FxInput): TanniryoNyuryoku {
  const kijun = new Map<number, Dec>();
  for (const [k, v] of Object.entries(i.hanteiKijun)) {
    kijun.set(Number(k), new Dec(v));
  }
  return {
    header: toHeader(i.header),
    bins: i.bins.map((b) => ({ ...b })),
    haigoTanni: i.haigoTanni.map((h) => ({ binNo: h.binNo, tanniRyo: dn(h.tanniRyo), shijiRyo: dn(h.shijiRyo) })),
    dokaju: i.dokaju.map((d) => ({
      batchNo: d.batchNo,
      binNo: d.binNo,
      neriRyo: dn(d.neriRyo),
      setteiChi: dn(d.setteiChi),
      keiryoChi: dn(d.keiryoChi),
      hyomensuiRitsu: dn(d.hyomensuiRitsu),
      keiryoJikoku: d.keiryoJikoku,
    })),
    hanteiKijun: kijun,
    gosaInjiKeta: i.gosaInjiKeta,
  };
}

function toHeader(h: FxHeader): TanniryoHeader {
  return { ...h, seizoRyo: dn(h.seizoRyo), yosekiWarimashi: dn(h.yosekiWarimashi) };
}

/** Equal as decimal values, scale ignored; compared at 20 decimal places (digits beyond the 28th significant digit are not pinned). */
function same(actual: Dec | null | undefined, expected: Txt): boolean {
  if (actual === null || actual === undefined || expected === null) {
    return (actual ?? null) === expected;
  }
  return actual.toDecimalPlaces(20).equals(new Dec(expected).toDecimalPlaces(20));
}

function fmt(v: Dec | null | undefined): string {
  return v === null || v === undefined ? "null" : v.toFixed();
}

function diffVec(name: string, actual: readonly (Dec | null)[], expected: readonly Txt[], out: string[]): void {
  if (actual.length !== expected.length) {
    out.push(`${name}: length ${actual.length} vs ${expected.length}`);
    return;
  }
  expected.forEach((e, i) => {
    if (!same(actual[i], e)) {
      out.push(`${name}[${i}]: ${fmt(actual[i])} vs ${String(e)}`);
    }
  });
}

function diffBatches(name: string, actual: readonly TanniryoBatchGyo[], expected: readonly FxBatch[], out: string[]): void {
  if (actual.length !== expected.length) {
    out.push(`${name}: ${actual.length} batches vs ${expected.length}`);
    return;
  }
  expected.forEach((e, b) => {
    const a = actual[b]!;
    if (a.batchNo !== e.batchNo) {
      out.push(`${name}[${b}].batchNo: ${a.batchNo} vs ${e.batchNo}`);
    }
    if (!same(a.neriRyo, e.neriRyo)) {
      out.push(`${name}[${b}].neriRyo: ${fmt(a.neriRyo)} vs ${String(e.neriRyo)}`);
    }
    diffVec(`${name}[${b}].atai`, a.atai, e.atai, out);
  });
}

const VEC_PROPS = [
  "haigoKeikakuChi", "shukkaShijiChi", "yosekiHosho", "junsanMarume", "tanniA", "keiryoKei", "tanniB", "sa", "hanteiKijun", "gyakusanHaigoChi",
] as const;
const BATCH_PROPS = [
  "hyomensuiRitsu", "hyomensuiHoseiChi", "hyomensuiHosei", "yoryoHenko", "junsanSetteiChi", "setteiTanni", "setteiChi", "keiryoChi",
  "gyakuYoryoHenko", "gyakuHyomensuiHoseiChi", "gyakuHyomensuiHosei", "gyakuMarume", "gyakuYosekiHosho", "gyakuMarume2",
] as const;

/** Every property of TanniryoKekka against the fixture; returns the list of differences (empty = equal). */
function diffKekka(k: TanniryoKekka, e: FxExpected): string[] {
  const out: string[] = [];
  const h = k.header;
  const eh = e.header;
  const strFields = ["shukkaBi", "shukkaNo", "sekoshaMei", "genbaMei", "haigoNo", "yobikata", "shaBan", "hatsuJikoku"] as const;
  for (const f of strFields) {
    if (h[f] !== eh[f]) {
      out.push(`header.${f}: ${h[f]} vs ${eh[f]}`);
    }
  }
  if (!same(h.seizoRyo, eh.seizoRyo)) out.push(`header.seizoRyo: ${fmt(h.seizoRyo)} vs ${String(eh.seizoRyo)}`);
  if (!same(h.yosekiWarimashi, eh.yosekiWarimashi)) out.push(`header.yosekiWarimashi: ${fmt(h.yosekiWarimashi)} vs ${String(eh.yosekiWarimashi)}`);
  if (h.ruikeiDaisu !== eh.ruikeiDaisu) out.push(`header.ruikeiDaisu: ${String(h.ruikeiDaisu)} vs ${String(eh.ruikeiDaisu)}`);

  if (k.retsu.length !== 15) {
    out.push(`retsu: length ${k.retsu.length}`);
  } else {
    e.retsu.forEach((r, i) => {
      const exp = [r.index, r.binNo, r.zairyoKbn, r.midashi, r.isKei, r.shiyo, r.keiryoKeta, r.binKigo];
      const act = retsuTuple(k.retsu[i]!);
      if (JSON.stringify(act) !== JSON.stringify(exp)) {
        out.push(`retsu[${i}]: ${JSON.stringify(act)} vs ${JSON.stringify(exp)}`);
      }
    });
  }
  if (JSON.stringify(k.batchJikoku) !== JSON.stringify(e.batchJikoku)) out.push(`batchJikoku: ${JSON.stringify(k.batchJikoku)} vs ${JSON.stringify(e.batchJikoku)}`);
  for (const p of VEC_PROPS) {
    diffVec(p, k[p], e[p] as Txt[], out);
  }
  for (const p of BATCH_PROPS) {
    diffBatches(p, k[p], e[p] as FxBatch[], out);
  }
  if (JSON.stringify(k.gohi) !== JSON.stringify(e.gohi)) out.push(`gohi: ${JSON.stringify(k.gohi)} vs ${JSON.stringify(e.gohi)}`);
  if (k.gosaInjiKeta !== e.gosaInjiKeta) out.push(`gosaInjiKeta: ${k.gosaInjiKeta} vs ${e.gosaInjiKeta}`);
  if (JSON.stringify(k.keikoku) !== JSON.stringify(e.keikoku)) out.push(`keikoku: ${JSON.stringify(k.keikoku)} vs ${JSON.stringify(e.keikoku)}`);
  return out;
}

const SLIP_KEYS = fixture === null ? [] : fixture.denpyo.map((c) => [c.key] as const);

describe("sample golden master: fixture shape", () => {
  it("RULE-010 RULE-011 RULE-012 fixture file is present and holds exactly 36 slips, 5 dates (7+7+7+8+7), 66 batches, no warnings", () => {
    const all = cases();
    expect(fixture!.denpyoCount).toBe(SLIP_COUNT);
    expect(all.length).toBe(SLIP_COUNT);
    expect(new Set(all.map((c) => c.key)).size).toBe(SLIP_COUNT);
    const perDay = new Map<string, number>();
    all.forEach((c) => perDay.set(c.key.slice(0, 10), (perDay.get(c.key.slice(0, 10)) ?? 0) + 1));
    expect(Array.from(perDay.entries())).toEqual([
      ["2026-12-01", 7],
      ["2026-12-02", 7],
      ["2026-12-03", 7],
      ["2026-12-04", 8],
      ["2026-12-07", 7],
    ]);
    expect(all.reduce((s, c) => s + (c.expected.hyomensuiRitsu as readonly FxBatch[]).length, 0)).toBe(66);
    expect(all.every((c) => c.expected.keikoku.length === 0)).toBe(true);
  });
});

describe("sample golden master: keisan reproduces every property (RULE-007..012, RULE-154, RULE-155)", () => {
  it.each(SLIP_KEYS)("RULE-010 RULE-011 RULE-012 slip %s: all TanniryoKekka properties equal the fixture", (key) => {
    const c = cases().find((x) => x.key === key)!;
    const kekka = keisan(toNyuryoku(c.input));
    expect(diffKekka(kekka, c.expected)).toEqual([]);
  });

  it("equivalence cases executed: 36 slips compared on every TanniryoKekka property", () => {
    let executed = 0;
    for (const c of cases()) {
      const diffs = diffKekka(keisan(toNyuryoku(c.input)), c.expected);
      expect(diffs, c.key).toEqual([]);
      executed += 1;
    }
    expect(executed).toBe(36);
  });
});

describe("sample golden master: hand-calculated spot checks (independent of the fixture values)", () => {
  const run = (key: string) => keisan(toNyuryoku(cases().find((x) => x.key === key)!.input));

  it("RULE-011 RULE-012 slip 2026-12-01 001-01-01 cement: Warukazu 3.75 * 1.015 = 3.80625 ; [A] = Round(1151 / 3.80625, 1) = 302.4 ; [B] = Round(1149 / 3.80625, 1) = 301.9 ; Sa = Round(-0.165, 0) = 0", () => {
    // settings 614 + 537 = 1151 ; measured 614 + 535 = 1149
    const k = run("2026-12-01 001-01-01");
    expect([t(k.tanniA[0] ?? null), t(k.tanniB[0] ?? null), t(k.sa[0] ?? null), k.gohi[0]]).toEqual(["302.4", "301.9", "0", true]);
  });

  it("RULE-154 RULE-010 slip 2026-12-01 001-01-01 has instructed values: water 173.0 (plan 172.0), S1 335 (plan 337); 173 * 1.015 = 175.595 -> 175.6 ; 335 * 1.015 = 340.025 -> 340", () => {
    const k = run("2026-12-01 001-01-01");
    expect(t(k.haigoKeikakuChi[3] ?? null)).toBe("172");
    expect(t(k.shukkaShijiChi[3] ?? null)).toBe("173");
    expect(t(k.yosekiHosho[3] ?? null)).toBe("175.595");
    expect(t(k.junsanMarume[3] ?? null)).toBe("175.6");
    expect(t(k.haigoKeikakuChi[4] ?? null)).toBe("337");
    expect(t(k.shukkaShijiChi[4] ?? null)).toBe("335");
    expect(t(k.yosekiHosho[4] ?? null)).toBe("340.025");
    expect(t(k.junsanMarume[4] ?? null)).toBe("340");
  });

  it("RULE-012 slip 2026-12-02 002-01-01 water: A = Round(414.4 / 3.045, 2) = 136.09 ; B = Round(426.7 / 3.045, 2) = 140.13 ; Sa = Round(2.9686, 0) = 3 ; criterion 1 -> fail", () => {
    const k = run("2026-12-02 002-01-01");
    expect([t(k.tanniA[3] ?? null), t(k.tanniB[3] ?? null), t(k.sa[3] ?? null), t(k.hanteiKijun[3] ?? null), k.gohi[3]]).toEqual(["136.09", "140.13", "3", "1", false]);
  });

  it("RULE-012 slip 2026-12-03 002-02-01 cement is exactly +1 % (A = Round(1096 / 4.06, 1) = 270 ; B = Round(1107 / 4.06, 1) = 272.7 ; (272.7 - 270) / 270 * 100 = 1) -> border passes", () => {
    const k = run("2026-12-03 002-02-01");
    expect([t(k.tanniA[0] ?? null), t(k.tanniB[0] ?? null), t(k.sa[0] ?? null), t(k.hanteiKijun[0] ?? null), k.gohi[0]]).toEqual(["270", "272.7", "1", "1", true]);
  });

  it("RULE-155 slip 2026-12-01 001-01-01 columns: 9 bins -> cement 0, water 3, S1..S3 = 4,5,6, G1 G2 = 8,9, AE1 AE2 = 12,13; totals 7 and 11 in use", () => {
    const k = run("2026-12-01 001-01-01");
    expect(k.retsu.filter((r) => !r.isKei && r.binNo !== null).map((r) => [r.index, r.binNo])).toEqual([
      [0, 8], [3, 7], [4, 4], [5, 5], [6, 6], [8, 1], [9, 2], [12, 11], [13, 12],
    ]);
    expect([k.retsu[7]!.shiyo, k.retsu[11]!.shiyo]).toEqual([true, true]);
    expect(ts(k.tanniA).length).toBe(15);
  });

  it("RULE-155 slip 2026-12-02 003-01-01 (B02418: S1 S2 only, G2 only, F1): G2 is 粗骨材①, F1 is 混和材①", () => {
    const k = run("2026-12-02 003-01-01");
    expect(k.retsu.filter((r) => !r.isKei && r.binNo !== null).map((r) => [r.midashi, r.binNo])).toEqual([
      ["セメント", 8], ["混和材①", 9], ["水", 7], ["細骨材①", 4], ["細骨材②", 5], ["粗骨材①", 2], ["混和剤①", 11],
    ]);
  });
});
