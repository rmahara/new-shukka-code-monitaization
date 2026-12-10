// Golden master over ALL sample slips (Common/DbInitSample.cs): yomikomi and sakusei.
//   RULE-010, RULE-011, RULE-154, RULE-135, RULE-143, RULE-144 (estimated), RULE-なし(読込)
//
// The fixture is the one of Report/TanniryoCalc (src/test/fixtures/tanniryoCalc.sample.expected.json). For each of the 36 slips it holds
//   input    = the TanniryoNyuryoku that TanniryoCalc.Yomikomi would hand to Keisan
//   expected = every property of TanniryoKekka
// Both were produced by tools/extract_expected.py of TanniryoCalc: an INDEPENDENT PYTHON re-implementation reading Common/DbInitSample.cs,
// NOT the output of a .NET run. The test seeds a DB with insertSampleData, reads every slip with yomikomi and compares ALL fields with the
// fixture input (decimals as values, scale ignored), then compares sakusei with the fixture expected (divisions rounded to 20 decimal places,
// digits beyond the 28th significant digit of a decimal division are not pinned).
//
// A missing / broken fixture FAILS the tests (never skips).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseDenpyoKey, type DenpyoKey } from "@domain/Common/ShukkaKey";
import { keisan } from "@domain/Report/TanniryoCalc";
import { sakusei, yomikomi } from "../main/index";
import { diffDeep, keyText, sampleDb, snap } from "./support";

interface FxCase {
  readonly key: string;
  readonly input: unknown;
  readonly expected: unknown;
}
interface Fixture {
  readonly denpyoCount: number;
  readonly denpyo: readonly FxCase[];
}

const FIXTURE = fileURLToPath(new URL("../../../TanniryoCalc/src/test/fixtures/tanniryoCalc.sample.expected.json", import.meta.url));
const SLIP_COUNT = 36;

function loadFixture(): Fixture {
  let parsed: Fixture;
  try {
    parsed = JSON.parse(readFileSync(FIXTURE, "utf-8")) as Fixture;
  } catch (e) {
    throw new Error(`golden fixture could not be loaded (${FIXTURE}; run Report/TanniryoCalc/tools/extract_expected.py): ${String(e)}`);
  }
  if (!Array.isArray(parsed.denpyo) || parsed.denpyoCount !== SLIP_COUNT || parsed.denpyo.length !== SLIP_COUNT) {
    throw new Error("golden fixture does not hold 36 slips");
  }
  return parsed;
}

/** "2026-12-01 001-01-02" -> DenpyoKey. */
function keyOf(text: string): DenpyoKey {
  const [day, bangou] = text.split(" ");
  const k = parseDenpyoKey(day ?? "", bangou);
  if (k === null) throw new Error(`bad fixture key: ${text}`);
  return k;
}

let fixtureError: unknown = null;
let fixture: Fixture | null = null;
try {
  fixture = loadFixture();
} catch (e) {
  fixtureError = e;
}
const KEYS = fixture === null ? [] : fixture.denpyo.map((c) => [c.key] as const);

function cases(): readonly FxCase[] {
  if (fixture === null) throw fixtureError instanceof Error ? fixtureError : new Error(String(fixtureError));
  return fixture.denpyo;
}

describe("sample golden master: the fixture and the sample DB", () => {
  it("RULE-なし(読込) the fixture is present and holds 36 slips with distinct keys (5 days: 7+7+7+8+7)", () => {
    const all = cases();
    expect(all.length).toBe(36);
    expect(new Set(all.map((c) => c.key)).size).toBe(36);
    const perDay = new Map<string, number>();
    all.forEach((c) => perDay.set(c.key.slice(0, 10), (perDay.get(c.key.slice(0, 10)) ?? 0) + 1));
    expect(Array.from(perDay.entries())).toEqual([
      ["2026-12-01", 7],
      ["2026-12-02", 7],
      ["2026-12-03", 7],
      ["2026-12-04", 8],
      ["2026-12-07", 7],
    ]);
  });
});

describe("sample golden master: yomikomi equals the fixture input on every field (RULE-010 RULE-011 RULE-154 RULE-135 RULE-143 RULE-144)", () => {
  it.each(KEYS)("RULE-010 RULE-011 slip %s: header, bins, haigoTanni, dokaju, hanteiKijun, gosaInjiKeta equal the fixture input", (text) => {
    const c = cases().find((x) => x.key === text)!;
    const db = sampleDb();
    const diffs = diffDeep(yomikomi(db, keyOf(text)), c.input, "input", []);
    expect(diffs).toEqual([]);
  });

  it("RULE-010 RULE-011 sakusei equals the fixture expected on every TanniryoKekka property, and equals keisan(yomikomi); prints the case count", () => {
    const db = sampleDb();
    let executed = 0;
    for (const c of cases()) {
      const key = keyOf(c.key);
      const kekka = sakusei(db, key);
      expect(diffDeep(kekka, c.expected, `expected[${c.key}]`, []), c.key).toEqual([]);
      expect(snap(kekka), c.key).toBe(snap(keisan(yomikomi(db, key))));
      executed += 1;
    }
    expect(executed).toBe(36);
    // The count line is part of the contract of this suite: "equivalence cases executed: 36".
    process.stdout.write(`equivalence cases executed: ${executed}\n`);
  });

  it("the 36 slips read are exactly the keys of the fixture, in the same order (hand check of the order of the fixture keys)", () => {
    const keys = cases().map((c) => keyOf(c.key));
    expect(keyText(keys)).toEqual(cases().map((c) => c.key));
    expect(keys.length).toBe(36);
  });

  it("RULE-154 the instructed values appear only where the sample has T_YOTEI_SHIJI rows (the plan 2026-12-01 001-01: slips 01 and 02)", () => {
    const db = sampleDb();
    const withShiji = cases()
      .map((c) => ({ c, y: yomikomi(db, keyOf(c.key)) }))
      .filter(({ y }) => y.haigoTanni.some((h) => h.shijiRyo !== null))
      .map(({ c }) => c.key);
    expect(withShiji).toEqual(["2026-12-01 001-01-01", "2026-12-01 001-01-02"]);
  });

  it("RULE-135 every slip of the sample has a contract and a mix: no empty sekoshaMei / yobikata, and a markup of 1.015", () => {
    const db = sampleDb();
    for (const c of cases()) {
      const h = yomikomi(db, keyOf(c.key)).header;
      expect(h.sekoshaMei, c.key).not.toBe("");
      expect(h.yobikata, c.key).not.toBe("");
      expect(h.yosekiWarimashi?.toFixed(), c.key).toBe("1.015");
    }
  });
});
