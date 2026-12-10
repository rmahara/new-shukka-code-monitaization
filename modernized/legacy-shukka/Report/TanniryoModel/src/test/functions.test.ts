// Characterization tests for legacy Report/TanniryoModel.cs :
//   TanniryoHeader.DenpyoNo  (line 75)   -> denpyoNoOf
//   TanniryoKekka.HyojiRetsu (line 319)  -> hyojiRetsu   Retsu.Where(r => r.Shiyo && !r.IsKei).ToList()
import { describe, expect, it } from "vitest";
import { Dec } from "@domain/Common/Marume";
import { denpyoNoOf, hyojiRetsu, GYO_SHUBETSU, RETSU_SU } from "../main/index";
import type {
  BinJoho, BinRetsuTaio, DokajuJoho, GyoShubetsu, HaigoTanniJoho, TanniryoBatchGyo, TanniryoHeader,
  TanniryoInjiGyo, TanniryoKekka, TanniryoKetsugo, TanniryoNyuryoku, TanniryoRetsuJoho,
} from "../main/index";

const header = (ruikeiDaisu: number | null): TanniryoHeader => ({
  shukkaBi: "2026-01-05", shukkaNo: "001-01", sekoshaMei: "S", genbaMei: "G", haigoNo: "H1",
  yobikata: "24-8-20", shaBan: "11", seizoRyo: new Dec("4.5"), ruikeiDaisu, hatsuJikoku: "08:30",
  yosekiWarimashi: new Dec("1.018"),
});

describe("denpyoNoOf (RULE-なし(構造): header display, ruikeiDaisu shown as slip no)", () => {
  it("RULE-なし(構造) null ruikeiDaisu -> empty string", () => {
    expect(denpyoNoOf(header(null))).toBe("");
  });
  it.each([
    [0, "0"], [1, "1"], [2, "2"], [10, "10"], [99, "99"], [100, "100"], [12345, "12345"], [-1, "-1"],
  ])("RULE-なし(構造) ruikeiDaisu %i -> %j (0 is not treated as missing)", (n, s) => {
    expect(denpyoNoOf(header(n))).toBe(s);
  });
  it("RULE-なし(構造) independent of shukkaNo (枝番 is a separate column)", () => {
    expect(denpyoNoOf({ ...header(2), shukkaNo: "007-09" })).toBe("2");
  });
  it("RULE-なし(構造) accepts a frozen header", () => {
    expect(denpyoNoOf(Object.freeze(header(3)))).toBe("3");
  });
});

// 15 columns: 0 cement, 1-2 konwazai, 3 water, 4-6 fine, 7 fine total, 8-10 coarse, 11 coarse total, 12-14 admixture.
const retsu = (index: number, shiyo: boolean, isKei: boolean): TanniryoRetsuJoho => ({
  index, binNo: isKei ? null : index + 1, zairyoKbn: isKei ? 4 : 1, midashi: `c${index}`, isKei, shiyo,
  keiryoKeta: 0, binKigo: isKei ? "" : `B${index}`,
});
const fifteen = (use: readonly number[]): TanniryoRetsuJoho[] =>
  Array.from({ length: RETSU_SU }, (_, i) => retsu(i, use.includes(i), i === 7 || i === 11));
const idx = (r: readonly TanniryoRetsuJoho[]) => r.map((x) => x.index);

describe("hyojiRetsu (RULE-007 to RULE-012: printed columns = in use and not a total)", () => {
  it("RULE-なし(構造) mixed in-use / unused / total columns keep only in-use non-total, original order", () => {
    // in use: 0,3,4,5,7(total),8,11(total),14 ; unused: the rest
    const input = fifteen([0, 3, 4, 5, 7, 8, 11, 14]);
    expect(idx(hyojiRetsu(input))).toEqual([0, 3, 4, 5, 8, 14]);
  });
  it("RULE-なし(構造) in-use total columns are excluded (the !IsKei condition)", () => {
    expect(idx(hyojiRetsu(fifteen([7, 11])))).toEqual([]);
  });
  it("RULE-なし(構造) unused non-total columns are excluded (the Shiyo condition)", () => {
    expect(idx(hyojiRetsu(fifteen([2])))).toEqual([2]);
  });
  it("RULE-なし(構造) unused total column stays excluded", () => {
    const input = fifteen([0]);
    expect(input[7]?.shiyo).toBe(false);
    expect(idx(hyojiRetsu(input))).toEqual([0]);
  });
  it("RULE-なし(構造) all 15 in use -> 13 material columns, totals dropped", () => {
    const all = fifteen(Array.from({ length: 15 }, (_, i) => i));
    expect(idx(hyojiRetsu(all))).toEqual([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14]);
  });
  it("RULE-なし(構造) all unused -> []", () => {
    expect(hyojiRetsu(fifteen([]))).toEqual([]);
  });
  it("RULE-なし(構造) empty input -> []", () => {
    expect(hyojiRetsu([])).toEqual([]);
  });
  it("RULE-なし(構造) order follows the input order, not the index value", () => {
    const input = [retsu(9, true, false), retsu(1, true, false), retsu(5, true, false)];
    expect(idx(hyojiRetsu(input))).toEqual([9, 1, 5]);
  });
  it("RULE-なし(構造) returns the same element objects (no copy of elements)", () => {
    const input = fifteen([0, 4]);
    const out = hyojiRetsu(input);
    expect(out[0]).toBe(input[0]);
    expect(out[1]).toBe(input[4]);
  });
  it("RULE-なし(構造) result is a new array, even when nothing is filtered out", () => {
    const input = [retsu(0, true, false), retsu(1, true, false)];
    const out = hyojiRetsu(input);
    expect(out).toEqual(input);
    expect(out).not.toBe(input);
  });
  it("RULE-なし(構造) frozen input (array and elements) does not throw and is unchanged", () => {
    const input = Object.freeze(fifteen([0, 7, 8]).map((r) => Object.freeze(r)));
    const before = JSON.stringify(input);
    const out = hyojiRetsu(input);
    expect(idx(out)).toEqual([0, 8]);
    expect(JSON.stringify(input)).toBe(before);
    expect(input).toHaveLength(15);
  });
  it("RULE-なし(構造) result is a fresh array on each call", () => {
    const input = fifteen([0]);
    expect(hyojiRetsu(input)).not.toBe(hyojiRetsu(input));
  });
});

describe("data type shapes (compile-time via tsc; runtime check only that literals build)", () => {
  it("RULE-007〜012 input/output types accept the legacy shapes", () => {
    const bin = { binNo: 1, zairyoKbn: 1, zairyoMei: "N", keiryoKeta: 0, shiyo: true, binKigo: "S1" } satisfies BinJoho;
    const taio = { retsu: new Map([[1, 0]]), afureBinNo: [] } satisfies BinRetsuTaio;
    const tanni = { binNo: 1, tanniRyo: null, shijiRyo: null } satisfies HaigoTanniJoho;
    const dokaju = {
      batchNo: 1, binNo: 1, neriRyo: new Dec("2"), setteiChi: null, keiryoChi: null, hyomensuiRitsu: null, keiryoJikoku: "08:31",
    } satisfies DokajuJoho;
    const batch = { batchNo: 1, neriRyo: null, atai: [null, new Dec("1.5")] } satisfies TanniryoBatchGyo;
    const ketsugo = { kaishi: 0, su: 3, keiRetsu: 7 } satisfies TanniryoKetsugo;
    const inji = {
      shubetsu: "Sa", daimidashi: "差", shomidashi: "", batchNo: null, atai: [null, "+1%"], tanni: "%", isKetsugo: true,
    } satisfies TanniryoInjiGyo;
    const nyu = {
      header: header(1), bins: [bin], haigoTanni: [tanni], dokaju: [dokaju], hanteiKijun: new Map([[1, new Dec("1")]]),
      gosaInjiKeta: 0,
    } satisfies TanniryoNyuryoku;
    expect([taio.retsu.size, ketsugo.su, inji.shubetsu, batch.atai.length, nyu.bins.length]).toEqual([1, 3, "Sa", 2, 1]);
  });

  it("RULE-なし(構造) GyoShubetsu is the union of GYO_SHUBETSU names", () => {
    const a: GyoShubetsu = "HaigoKeikakuChi";
    const b: GyoShubetsu = GYO_SHUBETSU[23];
    expect([a, b]).toEqual(["HaigoKeikakuChi", "GyakusanHaigoChi"]);
    // @ts-expect-error not a row kind
    const bad: GyoShubetsu = "NoSuchRow";
    expect(bad).toBe("NoSuchRow");
  });

  it("RULE-なし(構造) missing or extra properties are compile errors", () => {
    // @ts-expect-error binKigo is required on BinJoho (C# default "" is not modelled in TS)
    const noKigo: BinJoho = { binNo: 1, zairyoKbn: 1, zairyoMei: "N", keiryoKeta: 0, shiyo: true };
    // @ts-expect-error unknown property
    const extra: TanniryoKetsugo = { kaishi: 0, su: 1, keiRetsu: 7, oops: 1 };
    // @ts-expect-error ruikeiDaisu must be number | null, not undefined/omitted
    const noRuikei: TanniryoHeader = { ...header(1), ruikeiDaisu: undefined };
    expect([noKigo.binNo, extra.su, noRuikei.shukkaNo]).toEqual([1, 1, "001-01"]);
  });

  it("RULE-なし(構造) readonly properties cannot be assigned (compile-time)", () => {
    const r = retsu(0, true, false);
    // @ts-expect-error readonly
    r.shiyo = false;
    // runtime mutation still happens on a plain object; the check above is compile-time only
    expect(r.shiyo).toBe(false);
  });

  it("RULE-なし(構造) type names exist for the result type", () => {
    const kekka: Pick<TanniryoKekka, "retsu" | "header"> = { retsu: fifteen([0]), header: header(null) };
    expect(hyojiRetsu(kekka.retsu)).toHaveLength(1);
  });
});
