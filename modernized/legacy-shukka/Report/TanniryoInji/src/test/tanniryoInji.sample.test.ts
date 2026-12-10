// Golden master over ALL 36 sample slips (Common/DbInitSample.cs): the print rows of makeInjiGyo.
// Rule id: RULE-なし(印字) (related display digits: RULE-007, RULE-008, RULE-009, RULE-010, RULE-011, RULE-012)
//
// Input: the Keisan RESULT of each slip, read from the Calc golden fixture (TanniryoCalc/src/test/fixtures, "expected" part; the Calc TS
// implementation is NOT used). It is assembled into a TanniryoKekka here and passed to makeInjiGyo.
// Expected: fixtures/tanniryoInji.sample.expected.json, written by tools/extract_expected.py (independent Python re-implementation of
// TanniryoCalc.MakeInjiGyo; the script also cross-checks the Keisan result against its own parse of DbInitSample.cs).
//
// HONEST LIMIT: the expected rows are "the C# read and re-implemented in Python", NOT a .NET run.
// A missing fixture (either one) FAILS these tests, never skips.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Dec } from "@domain/Common/Marume";
import type { GyoShubetsu, TanniryoBatchGyo, TanniryoInjiGyo, TanniryoKekka } from "@domain/Report/TanniryoModel";
import { makeInjiGyo } from "../main/index";
import { dn } from "./support";

type Txt = string | null;
interface CalcBatch {
  readonly batchNo: number;
  readonly neriRyo: Txt;
  readonly atai: Txt[];
}
interface CalcExpected {
  readonly header: Record<string, string | number | null>;
  readonly retsu: readonly { index: number; binNo: number | null; zairyoKbn: number; midashi: string; isKei: boolean; shiyo: boolean; keiryoKeta: number; binKigo: string }[];
  readonly batchJikoku: readonly string[];
  readonly gohi: readonly (boolean | null)[];
  readonly gosaInjiKeta: number;
  readonly keikoku: readonly string[];
  readonly [key: string]: unknown;
}
interface CalcFixture {
  readonly denpyoCount: number;
  readonly denpyo: readonly { key: string; expected: CalcExpected }[];
}
interface FxRow {
  readonly shubetsu: GyoShubetsu;
  readonly daimidashi: string;
  readonly shomidashi: string;
  readonly batchNo: number | null;
  readonly atai: Txt[];
  readonly tanni: string;
  readonly isKetsugo: boolean;
}
interface InjiFixture {
  readonly keisanFixtureSha256: string;
  readonly denpyoCount: number;
  readonly rowCount: number;
  readonly denpyo: readonly { key: string; rows: readonly FxRow[] }[];
}

const CALC_PATH = fileURLToPath(new URL("../../../TanniryoCalc/src/test/fixtures/tanniryoCalc.sample.expected.json", import.meta.url));
const INJI_PATH = fileURLToPath(new URL("./fixtures/tanniryoInji.sample.expected.json", import.meta.url));
const SLIP_COUNT = 36;
const ROW_COUNT = 1314;

let calcBytes: Buffer | null = null;
let calc: CalcFixture | null = null;
let inji: InjiFixture | null = null;
let loadError: unknown = null;
try {
  calcBytes = readFileSync(CALC_PATH);
  calc = JSON.parse(calcBytes.toString("utf-8")) as CalcFixture;
  inji = JSON.parse(readFileSync(INJI_PATH, "utf-8")) as InjiFixture;
} catch (e) {
  loadError = e;
}

function fixtures(): { calc: CalcFixture; inji: InjiFixture } {
  if (calc === null || inji === null) {
    throw new Error("golden fixture could not be loaded (run tools/extract_expected.py): " + String(loadError));
  }
  return { calc, inji };
}

const vec = (e: CalcExpected, name: string): (Dec | null)[] => (e[name] as Txt[]).map(dn);
const batches = (e: CalcExpected, name: string): TanniryoBatchGyo[] =>
  (e[name] as CalcBatch[]).map((b) => ({ batchNo: b.batchNo, neriRyo: dn(b.neriRyo), atai: b.atai.map(dn) }));

/** TanniryoKekka from the Calc fixture "expected" part (every property that the print rows read, and the rest as given). */
function toKekka(e: CalcExpected): TanniryoKekka {
  const h = e.header;
  return {
    header: {
      shukkaBi: String(h["shukkaBi"]),
      shukkaNo: String(h["shukkaNo"]),
      sekoshaMei: String(h["sekoshaMei"]),
      genbaMei: String(h["genbaMei"]),
      haigoNo: String(h["haigoNo"]),
      yobikata: String(h["yobikata"]),
      shaBan: String(h["shaBan"]),
      seizoRyo: dn(h["seizoRyo"] as Txt),
      ruikeiDaisu: h["ruikeiDaisu"] as number | null,
      hatsuJikoku: String(h["hatsuJikoku"]),
      yosekiWarimashi: dn(h["yosekiWarimashi"] as Txt),
    },
    retsu: e.retsu.map((r) => ({ ...r })),
    batchJikoku: e.batchJikoku,
    haigoKeikakuChi: vec(e, "haigoKeikakuChi"),
    shukkaShijiChi: vec(e, "shukkaShijiChi"),
    yosekiHosho: vec(e, "yosekiHosho"),
    junsanMarume: vec(e, "junsanMarume"),
    hyomensuiRitsu: batches(e, "hyomensuiRitsu"),
    hyomensuiHoseiChi: batches(e, "hyomensuiHoseiChi"),
    hyomensuiHosei: batches(e, "hyomensuiHosei"),
    yoryoHenko: batches(e, "yoryoHenko"),
    junsanSetteiChi: batches(e, "junsanSetteiChi"),
    setteiTanni: batches(e, "setteiTanni"),
    setteiChi: batches(e, "setteiChi"),
    tanniA: vec(e, "tanniA"),
    keiryoChi: batches(e, "keiryoChi"),
    keiryoKei: vec(e, "keiryoKei"),
    tanniB: vec(e, "tanniB"),
    sa: vec(e, "sa"),
    hanteiKijun: vec(e, "hanteiKijun"),
    gohi: e.gohi,
    gyakuYoryoHenko: batches(e, "gyakuYoryoHenko"),
    gyakuHyomensuiHoseiChi: batches(e, "gyakuHyomensuiHoseiChi"),
    gyakuHyomensuiHosei: batches(e, "gyakuHyomensuiHosei"),
    gyakuMarume: batches(e, "gyakuMarume"),
    gyakuYosekiHosho: batches(e, "gyakuYosekiHosho"),
    gyakuMarume2: batches(e, "gyakuMarume2"),
    gyakusanHaigoChi: vec(e, "gyakusanHaigoChi"),
    gosaInjiKeta: e.gosaInjiKeta,
    keikoku: e.keikoku,
  };
}

function diffRows(actual: readonly TanniryoInjiGyo[], expected: readonly FxRow[]): string[] {
  const out: string[] = [];
  if (actual.length !== expected.length) {
    out.push(`row count ${actual.length} vs ${expected.length}`);
    return out;
  }
  expected.forEach((e, i) => {
    const a = actual[i]!;
    const mine = JSON.stringify([a.shubetsu, a.daimidashi, a.shomidashi, a.batchNo, a.atai, a.tanni, a.isKetsugo]);
    const want = JSON.stringify([e.shubetsu, e.daimidashi, e.shomidashi, e.batchNo, e.atai, e.tanni, e.isKetsugo]);
    if (mine !== want) {
      out.push(`row ${i}: ${mine} vs ${want}`);
    }
  });
  return out;
}

const SLIP_KEYS = fixtures_keys();
function fixtures_keys(): (readonly [string])[] {
  return calc === null ? [] : calc.denpyo.map((c) => [c.key] as const);
}

describe("sample golden master: fixtures", () => {
  it("RULE-なし(印字) both fixtures are present, hold the same 36 slips in the same order, and the Calc fixture is the one the Inji fixture was made from", () => {
    const f = fixtures();
    expect(f.calc.denpyoCount).toBe(SLIP_COUNT);
    expect(f.inji.denpyoCount).toBe(SLIP_COUNT);
    expect(f.inji.denpyo.map((d) => d.key)).toEqual(f.calc.denpyo.map((d) => d.key));
    expect(new Set(f.inji.denpyo.map((d) => d.key)).size).toBe(SLIP_COUNT);
    expect(createHash("sha256").update(calcBytes!).digest("hex")).toBe(f.inji.keisanFixtureSha256);
  });

  it("RULE-なし(印字) the Inji fixture holds 1314 rows in total (5 dates 7+7+7+8+7 = 36 slips; 66 batches)", () => {
    const f = fixtures();
    expect(f.inji.rowCount).toBe(ROW_COUNT);
    expect(f.inji.denpyo.reduce((s, d) => s + d.rows.length, 0)).toBe(ROW_COUNT);
    expect(f.calc.denpyo.reduce((s, c) => s + (c.expected["hyomensuiRitsu"] as CalcBatch[]).length, 0)).toBe(66);
  });
});

describe("sample golden master: makeInjiGyo reproduces the print rows", () => {
  it.each(SLIP_KEYS)("RULE-なし(印字) slip %s: every print row equals the fixture", (key) => {
    const f = fixtures();
    const c = f.calc.denpyo.find((x) => x.key === key)!;
    const want = f.inji.denpyo.find((x) => x.key === key)!;
    expect(diffRows(makeInjiGyo(toKekka(c.expected)), want.rows)).toEqual([]);
  });

  it("equivalence cases executed: 36 slips, 1314 print rows compared (shubetsu, daimidashi, shomidashi, batchNo, atai, tanni, isKetsugo)", () => {
    const f = fixtures();
    let slips = 0;
    let rows = 0;
    for (const c of f.calc.denpyo) {
      const want = f.inji.denpyo.find((x) => x.key === c.key)!;
      const got = makeInjiGyo(toKekka(c.expected));
      expect(diffRows(got, want.rows), c.key).toEqual([]);
      slips += 1;
      rows += got.length;
    }
    expect(slips).toBe(36);
    expect(rows).toBe(1314);
  });
});

describe("sample golden master: hand-calculated spot checks (independent of the fixture values)", () => {
  const run = (key: string): readonly TanniryoInjiGyo[] => {
    const c = fixtures().calc.denpyo.find((x) => x.key === key)!;
    return makeInjiGyo(toKekka(c.expected));
  };

  it("RULE-なし(印字) slip 2026-12-01 001-01-01 (9 printed columns, 2 batches): 39 rows; the markup heading is 容積保証（1.015）", () => {
    const rows = run("2026-12-01 001-01-01");
    expect(rows.length).toBe(39);
    expect(rows.every((r) => r.atai.length === 9)).toBe(true);
    expect(rows[2]!.daimidashi).toBe("e 容積保証（1.015）");
  });

  it("RULE-なし(印字) slip 2026-12-01 001-01-01: water plan 172.0 vs instructed 173.0 (keta 1) in rows c and d; 173 * 1.015 = 175.595 prints as 175.5950 in e and 175.6 in f", () => {
    const rows = run("2026-12-01 001-01-01");
    expect([rows[0]!.atai[1], rows[1]!.atai[1], rows[2]!.atai[1], rows[4]!.atai[1]]).toEqual(["172.0", "173.0", "175.5950", "175.6"]);
  });

  it("RULE-なし(印字) slip 2026-12-01 001-01-01 (printed: C W S1 S2 S3 G1 G2 AE1 AE2): fine total in position 2, coarse total in position 5, others null", () => {
    const rows = run("2026-12-01 001-01-01");
    const a = rows.find((r) => r.shubetsu === "TanniA")!;
    expect(a.atai.map((s) => s !== null)).toEqual([true, true, true, false, false, true, false, true, true]);
    expect(a.isKetsugo).toBe(true);
  });

  it("RULE-なし(印字) slip 2026-12-01 001-01-01 cement: [A] 302.4, difference 0 -> 0%, criterion ±1%, 合格 (Calc fixture: A = 302.4, Sa = 0)", () => {
    const rows = run("2026-12-01 001-01-01");
    const at = (s: GyoShubetsu): Txt => rows.find((r) => r.shubetsu === s)!.atai[0] ?? null;
    expect([at("TanniA"), at("Sa"), at("HanteiKijun"), at("Hantei")]).toEqual(["302.4", "0%", "±1%", "合格"]);
  });
});
