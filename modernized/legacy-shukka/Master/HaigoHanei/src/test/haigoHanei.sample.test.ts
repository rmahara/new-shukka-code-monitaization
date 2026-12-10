// Golden master from the legacy sample data (Common/DbInitSample.cs), independent oracle.   RULE-003
//
// tools/extract_expected.py parses the C# tuple arrays mechanically (no shared code with the DbInitSample port) into
// fixtures/haigoHanei.sample.expected.json. The legacy author wrote TANNI_RYO as the result of "反映", so
// Hanei(HaigoRyo, Hiritsu, Keta by M_BIN) must reproduce TANNI_RYO for all 5 mixes / 39 bins.
//
// Hand verification (independent of the fixture, see the literal spot checks below):
//   A04163 class 4 (S1,S2,S3 ratios 40/35/25), total 843: 843*40/100 = 337.2 -> 337 ; 843*35/100 = 295.05 -> 295 ; last 843-337-295 = 211
//   A04163 class 5 (G1,G2 55/45), total 984: 984*55/100 = 541.2 -> 541 ; last 984 - 541 = 443
//   A05301 class 4 (60/40) total 840: 504 ; 336.   B02418 class 4 (55/45) total 780: 429 ; 351
//   A01808 class 5 (60/40) total 1010: 606 ; 404.  A02418 has no ratio at all: every value copied.
//
// If the fixture is missing these tests FAIL (readFileSync throws); they never skip.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { getKakuninGyo, hanei } from "../main/index";
import type { HaneiNyuryoku } from "../main/index";
import { decOrNull, str } from "./support";

interface SampleBin {
  readonly binNo: number;
  readonly zairyoKbn: number;
  readonly keta: number;
  readonly hiritsu: string | null;
  readonly haigoRyo: string | null;
  readonly tanniRyo: string;
}
interface SampleMix {
  readonly haigoNo: string;
  readonly bins: readonly SampleBin[];
}

const FIXTURE = fileURLToPath(new URL("./fixtures/haigoHanei.sample.expected.json", import.meta.url));

function loadMixes(): readonly SampleMix[] {
  const doc = JSON.parse(readFileSync(FIXTURE, "utf-8")) as { mixes: SampleMix[] };
  return doc.mixes;
}

function mix(haigoNo: string): SampleMix {
  const found = loadMixes().find((m) => m.haigoNo === haigoNo);
  if (!found) {
    throw new Error("mix missing from fixture: " + haigoNo);
  }
  return found;
}

function inputOf(m: SampleMix): readonly HaneiNyuryoku[] {
  return m.bins.map((b) => ({
    binNo: b.binNo,
    zairyoKbn: b.zairyoKbn,
    keta: b.keta,
    hiritsu: decOrNull(b.hiritsu),
    haigoRyo: decOrNull(b.haigoRyo),
  }));
}

const MIXES = ["A04163", "A05301", "B02418", "A02418", "A01808"] as const;
const BIN_COUNTS = [9, 7, 7, 9, 7] as const;

describe("sample data golden master: fixture shape (RULE-003)", () => {
  it("RULE-003 fixture holds exactly 5 mixes in legacy order with 39 bins in total", () => {
    const mixes = loadMixes();
    expect(mixes.map((m) => m.haigoNo)).toEqual([...MIXES]);
    expect(mixes.map((m) => m.bins.length)).toEqual([...BIN_COUNTS]);
    expect(mixes.reduce((s, m) => s + m.bins.length, 0)).toBe(39);
  });
});

describe("sample data golden master: Hanei reproduces TANNI_RYO (RULE-003)", () => {
  it.each(MIXES)("RULE-003 mix %s: every bin equals the legacy TANNI_RYO, in input order", (haigoNo) => {
    const m = mix(haigoNo);
    const result = hanei(inputOf(m));
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.kekka.map((k) => k.binNo)).toEqual(m.bins.map((b) => b.binNo));
    m.bins.forEach((b, i) => {
      const actual = result.kekka[i]!.tanniRyo;
      expect(actual !== null && actual.equals(new Dec(b.tanniRyo)), `${haigoNo} bin ${b.binNo}: ${str(actual)} vs ${b.tanniRyo}`).toBe(true);
    });
  });

  it("equivalence cases executed: 39 TANNI_RYO values compared across 5 mixes", () => {
    let executed = 0;
    for (const m of loadMixes()) {
      const result = hanei(inputOf(m));
      if (!result.ok) {
        throw new Error(m.haigoNo + ": " + result.error);
      }
      m.bins.forEach((b, i) => {
        expect(result.kekka[i]!.tanniRyo?.equals(new Dec(b.tanniRyo))).toBe(true);
        executed += 1;
      });
    }
    expect(executed).toBe(39);
  });

  it("RULE-003 hand-calculated spot checks (A04163 classes 4 and 5, A05301, B02418, A01808)", () => {
    const pick = (haigoNo: string, bins: readonly number[]) => {
      const result = hanei(inputOf(mix(haigoNo)));
      if (!result.ok) {
        throw new Error(result.error);
      }
      return bins.map((n) => str(result.kekka.find((k) => k.binNo === n)?.tanniRyo ?? null));
    };
    expect(pick("A04163", [4, 5, 6])).toEqual(["337", "295", "211"]);
    expect(pick("A04163", [1, 2])).toEqual(["541", "443"]);
    expect(pick("A05301", [4, 6])).toEqual(["504", "336"]);
    expect(pick("B02418", [4, 5])).toEqual(["429", "351"]);
    expect(pick("A01808", [2, 3])).toEqual(["606", "404"]);
    // ratio-less classes are copied: A05301 G1 940, A04163 water 172.0 -> 172, A02418 S1/S2/S3 330/290/200
    expect(pick("A05301", [1])).toEqual(["940"]);
    expect(pick("A04163", [7])).toEqual(["172"]);
    expect(pick("A02418", [4, 5, 6])).toEqual(["330", "290", "200"]);
  });
});

describe("sample data golden master: stable round trip (RULE-003)", () => {
  it.each(MIXES)("RULE-003 mix %s: displaying the expected TANNI_RYO then re-reflecting needs no confirmation", (haigoNo) => {
    const m = mix(haigoNo);
    const input = inputOf(m);
    const result = hanei(input);
    if (!result.ok) {
      throw new Error(result.error);
    }
    const shown = m.bins.map((b) => new Dec(b.tanniRyo));
    expect(getKakuninGyo(input, shown, result.kekka)).toEqual([]);
  });
});
