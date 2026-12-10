// Characterization tests for legacy Master/HaigoHanei.cs : GetKakuninGyo().   RULE-003
//
// Oracle trace (C# read by hand), for i in 0..kekka.Count-1 in order:
//   mae = hyojiTanniRyo[i]            (read first: throws ArgumentOutOfRangeException when the list is shorter)
//   ato = kekka[i].TanniRyo
//   include HaneiHenko(kekka[i].BinNo, mae, ato)  iff  mae != null && ato != mae && ato != nyuryoku[i].HaigoRyo
//   Lifted decimal? comparison: null != value is true, null != null is false; values compare numerically (3.3 == 3.30).
//   nyuryoku[i] is read only when the first two operands are true (short-circuit).
//
// Deviation: ArgumentOutOfRangeException -> RangeError.
// Legacy-faithful subtlety (flagged): a SHORT nyuryoku throws only for an index that reaches the third operand;
//   if mae == null or ato == mae at that index, C# never touches nyuryoku[i] and returns normally. Pinned both ways.
import { describe, expect, it } from "vitest";
import { getKakuninGyo } from "../main/index";
import { decOrNull, freezeAll, kk, nyu, snap, str } from "./support";
import type { HaneiHenko } from "../main/index";

const hyoji = (...v: (string | null)[]) => v.map(decOrNull);
const rows = (h: readonly HaneiHenko[]) => h.map((r) => [r.binNo, str(r.mae), str(r.ato)] as const);

describe("getKakuninGyo: which rows need confirmation (RULE-003)", () => {
  it("RULE-003 nothing changes -> []", () => {
    const n = [nyu(1, 4, 0, "50", "100"), nyu(2, 4, 0, "50", null)];
    const result = getKakuninGyo(n, hyoji("50", "50"), [kk(1, "50"), kk(2, "50")]);
    expect(result).toEqual([]);
  });

  it("RULE-003 empty kekka -> []", () => {
    expect(getKakuninGyo([], [], [])).toEqual([]);
  });

  it("RULE-003 one changed row: shown 40, result 50, typed 100 -> (binNo, 40, 50)", () => {
    // mae 40 != null ; ato 50 != 40 ; ato 50 != typed 100 -> included
    const n = [nyu(4, 4, 0, "50", "100"), nyu(5, 4, 0, "50", null)];
    const result = getKakuninGyo(n, hyoji("40", "50"), [kk(4, "50"), kk(5, "50")]);
    expect(rows(result)).toEqual([[4, "40", "50"]]);
  });

  it("RULE-003 result equal to the typed value is never listed even if the display differs", () => {
    // mae 40, ato 100, typed 100 -> ato == typed -> excluded
    const result = getKakuninGyo([nyu(1, 4, 0, "100", "100")], hyoji("40"), [kk(1, "100")]);
    expect(result).toEqual([]);
  });

  it("RULE-003 blank display (new blend) is never listed even if the result differs", () => {
    const result = getKakuninGyo([nyu(1, 4, 0, "100", "100")], hyoji(null), [kk(1, "70")]);
    expect(result).toEqual([]);
  });

  it("RULE-003 several rows: only changed ones, in index order, binNo taken from kekka", () => {
    // i0: mae 10 ato 20 typed 30 -> in ; i1: mae 5 ato 5 -> out ; i2: mae null -> out ; i3: mae 7 ato 8 typed null -> in
    // nyuryoku binNos (91..94) differ from kekka binNos (11..14): the row carries kekka's binNo
    const n = [nyu(91, 4, 0, "50", "30"), nyu(92, 4, 0, "50", "5"), nyu(93, 4, 0, "50", "9"), nyu(94, 4, 0, "50", null)];
    const k = [kk(11, "20"), kk(12, "5"), kk(13, "1"), kk(14, "8")];
    const result = getKakuninGyo(n, hyoji("10", "5", null, "7"), k);
    expect(rows(result)).toEqual([[11, "10", "20"], [14, "7", "8"]]);
  });

  it("RULE-003 numerically equal values with different text are equal ('3.30' vs '3.3', typed '3.300')", () => {
    const result = getKakuninGyo([nyu(1, 4, 2, "100", "9")], hyoji("3.30"), [kk(1, "3.3")]);
    expect(result).toEqual([]);
    const typedEqual = getKakuninGyo([nyu(1, 4, 2, "100", "3.300")], hyoji("1"), [kk(1, "3.3")]);
    expect(typedEqual).toEqual([]);
  });

  it("RULE-003 blank result with a displayed value and a typed value -> listed with ato null", () => {
    // mae 10 ; ato null != 10 ; null != typed 20 -> in
    const result = getKakuninGyo([nyu(1, 4, 0, null, "20")], hyoji("10"), [kk(1, null)]);
    expect(rows(result)).toEqual([[1, "10", null]]);
  });

  it("RULE-003 blank result and blank typed value -> NOT listed (null == null)", () => {
    const result = getKakuninGyo([nyu(1, 4, 0, null, null)], hyoji("10"), [kk(1, null)]);
    expect(result).toEqual([]);
  });

  it("RULE-003 result present but typed value blank (sample-like: 295 from a bin typed null) vs shown 300 -> listed", () => {
    // ato 295 != 300 ; ato 295 != null (non-null vs null differs) -> in
    const result = getKakuninGyo([nyu(5, 4, 0, "35", null)], hyoji("300"), [kk(5, "295")]);
    expect(rows(result)).toEqual([[5, "300", "295"]]);
  });

  it("RULE-003 ratio-less class copy never appears (result == typed)", () => {
    const result = getKakuninGyo([nyu(8, 1, 0, null, "302")], hyoji("999"), [kk(8, "302")]);
    expect(result).toEqual([]);
  });
});

describe("getKakuninGyo: list lengths (RULE-003)", () => {
  const n2 = [nyu(1, 4, 0, "50", "100"), nyu(2, 4, 0, "50", null)];
  const k2 = [kk(1, "50"), kk(2, "50")];

  it("RULE-003 hyojiTanniRyo shorter than kekka -> RangeError", () => {
    expect(() => getKakuninGyo(n2, hyoji("50"), k2)).toThrow(RangeError);
  });

  it("RULE-003 hyojiTanniRyo shorter throws even when the earlier rows are fine and the missing index is the first", () => {
    expect(() => getKakuninGyo(n2, [], k2)).toThrow(RangeError);
  });

  it("RULE-003 nyuryoku shorter and the missing index reaches the typed-value comparison -> RangeError", () => {
    // index 1: mae 40 != null, ato 50 != 40 -> nyuryoku[1] is read -> out of range
    expect(() => getKakuninGyo([n2[0]!], hyoji("50", "40"), k2)).toThrow(RangeError);
  });

  it("RULE-003 nyuryoku shorter but the missing index short-circuits (mae null / ato == mae) -> no error (legacy)", () => {
    expect(getKakuninGyo([n2[0]!], hyoji("50", null), k2)).toEqual([]);
    expect(getKakuninGyo([n2[0]!], hyoji("50", "50"), k2)).toEqual([]);
  });

  it("RULE-003 longer hyoji / nyuryoku are ignored beyond kekka.length", () => {
    const n3 = [...n2, nyu(3, 4, 0, "50", "1")];
    const result = getKakuninGyo(n3, hyoji("40", "50", "77"), k2);
    expect(rows(result)).toEqual([[1, "40", "50"]]);
  });
});

describe("getKakuninGyo: inputs not mutated (RULE-003)", () => {
  it("RULE-003 frozen inputs stay unchanged and the returned list is a new array", () => {
    const n = freezeAll([nyu(4, 4, 0, "50", "100"), nyu(5, 4, 0, "50", null)]);
    const h = Object.freeze(hyoji("40", "50"));
    const k = freezeAll([kk(4, "50"), kk(5, "50")]);
    const before = snap([n, h, k]);
    const first = getKakuninGyo(n, h, k);
    const second = getKakuninGyo(n, h, k);
    expect(snap([n, h, k])).toBe(before);
    expect(rows(first)).toEqual([[4, "40", "50"]]);
    expect(first).not.toBe(second);
    expect(first).toEqual(second);
  });
});
