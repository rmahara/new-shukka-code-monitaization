// Characterization tests for legacy Report/TanniryoCalc.cs GetDenpyoList(string, string, string?, string?)  (lines 155-180)
//   RULE-098: the Shipping No condition compares the PREFIX of the slip key text (the report SQL; the RULE text says
//             "002" matches 002-xx-xx, "002-01" matches 002-01-xx); trimmed; blank / null = no condition
//   RULE-063: the key text is printf('%03d-%02d-%02d', SHUKKA_NO, EDABAN, RUIKEI_DAISU) (001-01-02)
//   RULE-なし(読込): date range (BETWEEN, both ends included), ordering, empty result.
// The DateTime overload (lines 182-192) is NOT ported and not tested.
//
// Oracle: the C# SQL read by hand (the .NET SDK was NOT run). Expected key lists are literals counted by hand from the
// sample data of Common/DbInitSample.cs (36 slips; the day / No / branch / slip structure is the one of the golden fixture):
//   2026-12-01  001-01 x2, 001-02 x3, 002-01 x2                       = 7
//   2026-12-02  001-01 x3, 002-01 x2, 003-01 x2                       = 7
//   2026-12-03  001-01 x3, 002-01 x2, 002-02 x2                       = 7
//   2026-12-04  001-01 x3, 002-01 x3, 003-01 x2                       = 8
//   2026-12-07  001-01 x2, 002-01 x3, 003-01 x2                       = 7      (no data on 12-05, 12-06)
// Totals by No prefix: 001 = 5+3+3+3+2 = 16, 002 = 2+2+4+3+3 = 14, 003 = 2+2+2 = 6 (16+14+6 = 36).
import { describe, expect, it } from "vitest";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { getDenpyoList } from "../main/index";
import { dk, insJisseki, keyText, sampleDb, schemaDb } from "./support";

const SLIPS_BY_DAY: Readonly<Record<string, readonly string[]>> = {
  "2026-12-01": ["001-01-01", "001-01-02", "001-02-01", "001-02-02", "001-02-03", "002-01-01", "002-01-02"],
  "2026-12-02": ["001-01-01", "001-01-02", "001-01-03", "002-01-01", "002-01-02", "003-01-01", "003-01-02"],
  "2026-12-03": ["001-01-01", "001-01-02", "001-01-03", "002-01-01", "002-01-02", "002-02-01", "002-02-02"],
  "2026-12-04": ["001-01-01", "001-01-02", "001-01-03", "002-01-01", "002-01-02", "002-01-03", "003-01-01", "003-01-02"],
  "2026-12-07": ["001-01-01", "001-01-02", "002-01-01", "002-01-02", "002-01-03", "003-01-01", "003-01-02"],
};

/** "2026-12-01 001-01-02" texts of the given days, optionally only the slips accepted by `pick`. */
function expectedKeys(days: readonly string[], pick: (bangou: string) => boolean = () => true): string[] {
  return days.flatMap((d) => (SLIPS_BY_DAY[d] ?? []).filter(pick).map((b) => `${d} ${b}`));
}

const ALL_DAYS = Object.keys(SLIPS_BY_DAY);

function list(from: string, to: string, noFrom?: string | null, noTo?: string | null): string[] {
  return keyText(getDenpyoList(sampleDb(), from, to, noFrom, noTo));
}

describe("getDenpyoList on the sample data: date range (RULE-なし(読込))", () => {
  it("whole period 2026-12-01..2026-12-07 without a No condition: all 36 slips in key order", () => {
    const got = list("2026-12-01", "2026-12-07");
    expect(got.length).toBe(36);
    expect(got).toEqual(expectedKeys(ALL_DAYS));
    expect(got.slice(0, 3)).toEqual(["2026-12-01 001-01-01", "2026-12-01 001-01-02", "2026-12-01 001-02-01"]);
    expect(got.slice(-2)).toEqual(["2026-12-07 003-01-01", "2026-12-07 003-01-02"]);
  });

  it("the keys are plain objects {shukkaBi, shukkaNo, edaban, ruikeiDaisu} with numbers", () => {
    const got = getDenpyoList(sampleDb(), "2026-12-01", "2026-12-01", null, null);
    expect(got[5]).toEqual({ shukkaBi: "2026-12-01", shukkaNo: 2, edaban: 1, ruikeiDaisu: 1 });
    expect(got[4]).toEqual({ shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 2, ruikeiDaisu: 3 });
  });

  it.each([
    ["2026-12-01", 7],
    ["2026-12-02", 7],
    ["2026-12-03", 7],
    ["2026-12-04", 8],
    ["2026-12-07", 7],
  ])("a single day %s (from = to, both ends included) gives its %i slips", (day, n) => {
    const got = list(day, day);
    expect(got.length).toBe(n);
    expect(got).toEqual(expectedKeys([day]));
  });

  it("both ends are included and the day between is too: 12-02..12-04 = 7+7+8 = 22", () => {
    const got = list("2026-12-02", "2026-12-04");
    expect(got.length).toBe(22);
    expect(got).toEqual(expectedKeys(["2026-12-02", "2026-12-03", "2026-12-04"]));
  });

  it("the start end is included: 12-03..12-07 = 7+8+7 = 22 (12-05 and 12-06 have no slips)", () => {
    expect(list("2026-12-03", "2026-12-07").length).toBe(22);
  });

  it("the end is included: 12-01..12-03 = 21 (12-04 is not)", () => {
    const got = list("2026-12-01", "2026-12-03");
    expect(got.length).toBe(21);
    expect(got.every((k) => k < "2026-12-04")).toBe(true);
  });

  it("days without slips give an empty list (12-05..12-06)", () => {
    expect(list("2026-12-05", "2026-12-06")).toEqual([]);
  });

  it("a period outside the data gives an empty list (before and after)", () => {
    expect(list("2026-11-01", "2026-11-30")).toEqual([]);
    expect(list("2026-12-08", "2026-12-31")).toEqual([]);
  });

  it("from later than to gives an empty list (BETWEEN with reversed bounds)", () => {
    expect(list("2026-12-07", "2026-12-01")).toEqual([]);
  });
});

describe("getDenpyoList on the sample data: Shipping No prefix condition (RULE-098, RULE-063)", () => {
  const ALL = ["2026-12-01", "2026-12-07"] as const;
  const run = (noFrom?: string | null, noTo?: string | null): string[] => list(ALL[0], ALL[1], noFrom, noTo);
  const starts = (prefix: string) => (b: string) => b.startsWith(prefix);

  it("from '002' and to '002': every slip of Shipping No 002 (14 slips: 002-xx-xx, 003 and 001 are out)", () => {
    const got = run("002", "002");
    expect(got.length).toBe(14);
    expect(got).toEqual(expectedKeys(ALL_DAYS, starts("002-")));
  });

  it("from '001' and to '001': 16 slips", () => {
    expect(run("001", "001").length).toBe(16);
    expect(run("001", "001")).toEqual(expectedKeys(ALL_DAYS, starts("001-")));
  });

  it("from '003' and to '003': 6 slips (12-02, 12-04, 12-07 x2)", () => {
    expect(run("003", "003")).toEqual([
      "2026-12-02 003-01-01",
      "2026-12-02 003-01-02",
      "2026-12-04 003-01-01",
      "2026-12-04 003-01-02",
      "2026-12-07 003-01-01",
      "2026-12-07 003-01-02",
    ]);
  });

  it("from only '002' (to blank): 002 and 003 = 20 slips", () => {
    const got = run("002", null);
    expect(got.length).toBe(20);
    expect(got).toEqual(expectedKeys(ALL_DAYS, (b) => !b.startsWith("001-")));
  });

  it("to only '001' (from blank): 16 slips", () => {
    expect(run(null, "001").length).toBe(16);
  });

  it("to only '002': 001 and 002 = 30 slips", () => {
    expect(run(null, "002").length).toBe(30);
  });

  it("from '002-01' and to '002-01': only 002-01-xx = 2+2+2+3+3 = 12 slips (002-02-xx of 12-03 is out)", () => {
    const got = run("002-01", "002-01");
    expect(got.length).toBe(12);
    expect(got).toEqual(expectedKeys(ALL_DAYS, starts("002-01-")));
  });

  it("from '002-02' and to '002-02': only 12-03 002-02-01 and 002-02-02", () => {
    expect(run("002-02", "002-02")).toEqual(["2026-12-03 002-02-01", "2026-12-03 002-02-02"]);
  });

  it("from '001-02' and to '001-02': only 12-01 001-02-01..03", () => {
    expect(run("001-02", "001-02")).toEqual(["2026-12-01 001-02-01", "2026-12-01 001-02-02", "2026-12-01 001-02-03"]);
  });

  it("from '001-02' only: everything except 001-01-xx (36 - 13 = 23 slips)", () => {
    expect(run("001-02", null).length).toBe(23);
  });

  it("different lengths: from '002-01' to '003' over 12-04..12-07 = 5 + 5 = 10 slips", () => {
    const got = keyText(getDenpyoList(sampleDb(), "2026-12-04", "2026-12-07", "002-01", "003"));
    expect(got).toEqual([
      "2026-12-04 002-01-01",
      "2026-12-04 002-01-02",
      "2026-12-04 002-01-03",
      "2026-12-04 003-01-01",
      "2026-12-04 003-01-02",
      "2026-12-07 002-01-01",
      "2026-12-07 002-01-02",
      "2026-12-07 002-01-03",
      "2026-12-07 003-01-01",
      "2026-12-07 003-01-02",
    ]);
  });

  it("a full slip key '001-01-02' as both ends: exactly one slip per day (5 over the whole period)", () => {
    const got = run("001-01-02", "001-01-02");
    expect(got).toEqual([
      "2026-12-01 001-01-02",
      "2026-12-02 001-01-02",
      "2026-12-03 001-01-02",
      "2026-12-04 001-01-02",
      "2026-12-07 001-01-02",
    ]);
  });

  it("a full slip key as both ends together with a single day: one slip", () => {
    expect(list("2026-12-02", "2026-12-02", "001-01-02", "001-01-02")).toEqual(["2026-12-02 001-01-02"]);
  });

  it("from '001-01-02' to '002-01': a range across lengths (12-02: 001-01-02, 001-01-03, 002-01-01, 002-01-02)", () => {
    expect(list("2026-12-02", "2026-12-02", "001-01-02", "002-01")).toEqual([
      "2026-12-02 001-01-02",
      "2026-12-02 001-01-03",
      "2026-12-02 002-01-01",
      "2026-12-02 002-01-02",
    ]);
  });

  it("from > to by prefix ('002' to '001') gives an empty list", () => {
    expect(run("002", "001")).toEqual([]);
  });

  it("a condition longer than the key: from '001-01-02-9' on 12-02 excludes 001-01-01 and 001-01-02 (a shorter prefix sorts before) and keeps 001-01-03 on", () => {
    expect(list("2026-12-02", "2026-12-02", "001-01-02-9", null)).toEqual([
      "2026-12-02 001-01-03",
      "2026-12-02 002-01-01",
      "2026-12-02 002-01-02",
      "2026-12-02 003-01-01",
      "2026-12-02 003-01-02",
    ]);
  });

  it("the comparison is a character-code string comparison, not numeric: from '2' gives nothing ('0' < '2'), to '1' gives everything", () => {
    expect(run("2", null)).toEqual([]);
    expect(run(null, "1").length).toBe(36);
  });

  it("letters sort after digits: to 'abc' gives everything, from 'abc' gives nothing", () => {
    expect(run(null, "abc").length).toBe(36);
    expect(run("abc", null)).toEqual([]);
  });
});

describe("getDenpyoList: trimming and blank conditions (RULE-098)", () => {
  it("surrounding spaces are trimmed: ' 002 ' to ' 002 ' = the 14 slips of Shipping No 002", () => {
    expect(list("2026-12-01", "2026-12-07", " 002 ", " 002 ").length).toBe(14);
  });

  it("tabs and newlines around the value are trimmed too ('\\t002-01\\n')", () => {
    expect(list("2026-12-01", "2026-12-07", "\t002-01\n", "\t002-01\n").length).toBe(12);
  });

  it("without the trim the text would not match: the same result as the unpadded condition", () => {
    const padded = list("2026-12-01", "2026-12-07", "  001-02  ", "  001-02  ");
    const plain = list("2026-12-01", "2026-12-07", "001-02", "001-02");
    expect(padded).toEqual(plain);
    expect(padded.length).toBe(3);
  });

  it("an empty string means no condition (36 slips)", () => {
    expect(list("2026-12-01", "2026-12-07", "", "").length).toBe(36);
  });

  it("a whitespace-only string means no condition (36 slips)", () => {
    expect(list("2026-12-01", "2026-12-07", "   ", " \t ").length).toBe(36);
  });

  it("null means no condition (36 slips), and so does an omitted argument", () => {
    expect(list("2026-12-01", "2026-12-07", null, null).length).toBe(36);
    expect(list("2026-12-01", "2026-12-07").length).toBe(36);
    expect(list("2026-12-01", "2026-12-07", undefined, undefined).length).toBe(36);
  });

  it("blank on one side only: from blank and to '001-01' gives the 13 slips 001-01-xx (the to side still works)", () => {
    expect(list("2026-12-01", "2026-12-07", "  ", "001-01").length).toBe(13);
    expect(list("2026-12-01", "2026-12-07", "003", "").length).toBe(6);
  });
});

describe("getDenpyoList: order and types on a hand-made DB (RULE-なし(読込), RULE-063)", () => {
  /** Rows are inserted in a scrambled order on purpose. */
  function scrambled() {
    const db = schemaDb();
    const keys: DenpyoKey[] = [
      dk("2026-12-02", 1, 1, 1),
      dk("2026-12-01", 100, 1, 1),
      dk("2026-12-01", 2, 10, 1),
      dk("2026-12-01", 2, 2, 10),
      dk("2026-12-01", 2, 2, 2),
      dk("2026-12-01", 10, 1, 1),
      dk("2026-12-01", 2, 2, 1),
      dk("2026-12-01", 1, 2, 1),
      dk("2026-12-01", 2, 1, 1),
    ];
    for (const k of keys) insJisseki(db, k);
    return db;
  }

  it("ordered by date, then Shipping No, then branch, then slip number, each NUMERICALLY (2 < 10 < 100; not as text)", () => {
    expect(keyText(getDenpyoList(scrambled(), "2026-12-01", "2026-12-31", null, null))).toEqual([
      "2026-12-01 001-02-01",
      "2026-12-01 002-01-01",
      "2026-12-01 002-02-01",
      "2026-12-01 002-02-02",
      "2026-12-01 002-02-10",
      "2026-12-01 002-10-01",
      "2026-12-01 010-01-01",
      "2026-12-01 100-01-01",
      "2026-12-02 001-01-01",
    ]);
  });

  it("Shipping No is compared before branch: (1,2,1) comes before (2,1,1); branch before slip number", () => {
    const got = getDenpyoList(scrambled(), "2026-12-01", "2026-12-01", null, null);
    expect(got.slice(0, 2).map((k) => [k.shukkaNo, k.edaban, k.ruikeiDaisu])).toEqual([
      [1, 2, 1],
      [2, 1, 1],
    ]);
    const edaOrder = got.filter((k) => k.shukkaNo === 2).map((k) => [k.edaban, k.ruikeiDaisu]);
    expect(edaOrder).toEqual([
      [1, 1],
      [2, 1],
      [2, 2],
      [2, 10],
      [10, 1],
    ]);
  });

  it("the prefix condition uses the padded text: '010' matches Shipping No 10; '10' (unpadded) matches only a key text that starts with '10' = Shipping No 100", () => {
    expect(keyText(getDenpyoList(scrambled(), "2026-12-01", "2026-12-01", "010", "010"))).toEqual(["2026-12-01 010-01-01"]);
    expect(keyText(getDenpyoList(scrambled(), "2026-12-01", "2026-12-01", "10", "10"))).toEqual(["2026-12-01 100-01-01"]);
  });

  it("an overflowing Shipping No keeps its full width in the key text: No 100 is '100-01-01' and matches the prefix '100'", () => {
    expect(keyText(getDenpyoList(scrambled(), "2026-12-01", "2026-12-01", "100", "100"))).toEqual(["2026-12-01 100-01-01"]);
  });

  it("an empty T_JISSEKI gives an empty list", () => {
    expect(getDenpyoList(schemaDb(), "2026-01-01", "2026-12-31", null, null)).toEqual([]);
  });

  it("slips are listed from T_JISSEKI only (a plan without slips is not listed)", () => {
    const db = schemaDb();
    insJisseki(db, dk("2026-12-01", 1, 1, 1));
    expect(getDenpyoList(db, "2026-12-01", "2026-12-01", null, null)).toEqual([dk("2026-12-01", 1, 1, 1)]);
  });

  it("the result does not change the DB (two calls give equal lists)", () => {
    const db = scrambled();
    const a = getDenpyoList(db, "2026-12-01", "2026-12-31", null, null);
    const b = getDenpyoList(db, "2026-12-01", "2026-12-31", null, null);
    expect(b).toEqual(a);
    expect(a.length).toBe(9);
  });
});
