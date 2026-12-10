// FrmHaigo "配合表単位量に反映" (reflect): haneiTekiyo(db, rows).
//   RULE-003 (distribution by ratio, only checked through this service's use of hanei), RULE-052 (confirmation text),
//   RULE-051 (row check runs first), RULE-043 (the reflected result is what registration later compares with)
// Oracle: btnHanei_Click F:124-151, KeisanHanei F:616-630, HaneiTekiyo F:636-645, GetHaneiKakuninMsg F:662-679, HyojiSuchi F:682-685,
// ShowHaigoRetsuMei F:474-490, HaigoHanei.Hanei/GetKakuninGyo HH:34-129, SetSuchiCell GU:215-220, NC:114-143, TanniryoCalc.GetBinRetsu TC:122-149.
// The calculation itself (HaigoHanei) is NOT re-tested; every distribution below is hand-computed only to check that this service passes the
// grid values, kinds and decimals in correctly and formats the answer. Rounding is half away from zero (Marume.Round).
//
// Contract assumed (README): haneiTekiyo returns the rows with only `tanniRyo` and `haigoRetsuMei` replaced; hiritsu, haigoRyo and `hyoji`
// are returned unchanged (the legacy overwrites the cell's Tag of the tanni column but _hyojiMeisai, which registration compares with, is not
// updated). It never writes to the DB. A confirmation message does not stop the result: the screen discards it when the user answers No.
import { describe, expect, it } from "vitest";
import type { Db } from "@domain/Common/DbAccess";
import { haneiTekiyo, type MeisaiRow } from "../main/index";
import {
  grid, hiritsuGokeiMessage, hiritsuMessage, insBin, mk, sampleDb, schemaDb, setBinShiyo, snapshotAll, tanniMessage,
  type Cell,
} from "./support";

/** The ok result (fails the test with the error message otherwise). */
function run(db: Db, rows: readonly MeisaiRow[]): { rows: readonly MeisaiRow[]; confirmMessage: string | null } {
  const r = haneiTekiyo(db, rows);
  if (!r.ok) throw new Error(`expected ok, got error: ${r.error.message}`);
  return r;
}

const tanni = (rows: readonly MeisaiRow[]): Record<number, string> =>
  Object.fromEntries(rows.filter((r) => r.tanniRyo !== "").map((r) => [r.binNo, r.tanniRyo]));
const retsu = (rows: readonly MeisaiRow[]): Record<number, string> =>
  Object.fromEntries(rows.filter((r) => r.haigoRetsuMei !== "").map((r) => [r.binNo, r.haigoRetsuMei]));
const confirm = (head: string, nado = ""): string => `配合表単位量が変わる行があります（${head}${nado}）。反映しますか？`;
const err = (message: string) => ({ ok: false, error: { message, field: "meisai" } });

describe("haneiTekiyo: result rows (F:636-645, HH:55-129 as used by F:616-630)", () => {
  it("RULE-003 full A04163-like input: tanni and retsu names for every filled bin, everything else untouched", () => {
    const input = grid({
      1: { hiritsu: "55", haigoRyo: "984" }, 2: { hiritsu: "45" },
      4: { hiritsu: "40", haigoRyo: "843" }, 5: { hiritsu: "35" }, 6: { hiritsu: "25" },
      7: { haigoRyo: "172" }, 8: { haigoRyo: "302" }, 11: { haigoRyo: "3.2" }, 12: { haigoRyo: "1.51" },
    });
    const out = run(sampleDb(), input);
    // 984*55/100 = 541.2 -> 541, rest 443; 843*40/100 = 337.2 -> 337, 843*35/100 = 295.05 -> 295, rest 211; water keta 1 -> 172.0; AE keta 2 -> 3.20
    const t: Record<number, string> = { 1: "541", 2: "443", 4: "337", 5: "295", 6: "211", 7: "172.0", 8: "302", 11: "3.20", 12: "1.51" };
    const n: Record<number, string> = {
      1: "粗骨材①", 2: "粗骨材②", 4: "細骨材①", 5: "細骨材②", 6: "細骨材③", 7: "水", 8: "セメント", 11: "混和剤①", 12: "混和剤②",
    };
    expect(out.rows).toEqual(input.map((r) => ({ ...r, tanniRyo: t[r.binNo] ?? "", haigoRetsuMei: n[r.binNo] ?? "" })));
    expect(out.confirmMessage).toBeNull();
  });

  it.each<[string, Record<number, Cell>, Record<number, string>]>([
    ["101 split 50/50 -> 50.5 rounds UP to 51, last bin takes the rest 50", { 4: { hiritsu: "50", haigoRyo: "101" }, 5: { hiritsu: "50" } }, { 4: "51", 5: "50" }],
    ["5 split 50/50 -> 2.5 rounds to 3 (away from zero, not banker's), last bin 2", { 4: { hiritsu: "50", haigoRyo: "5" }, 5: { hiritsu: "50" } }, { 4: "3", 5: "2" }],
    ["100 split 33.3/33.3/33.4 -> 33, 33 and the remainder 34", { 1: { hiritsu: "33.3", haigoRyo: "100" }, 2: { hiritsu: "33.3" }, 3: { hiritsu: "33.4" } }, { 1: "33", 2: "33", 3: "34" }],
    ["a single ratio bin of 100 gets the whole total", { 4: { hiritsu: "100", haigoRyo: "50" } }, { 4: "50" }],
    ["a ratio-less bin's quantity counts in the total but gets no tanni itself (total 100: 50 / 50 / blank)", { 4: { hiritsu: "50", haigoRyo: "60" }, 5: { hiritsu: "50" }, 6: { haigoRyo: "40" } }, { 4: "50", 5: "50" }],
    ["a kind without any ratio copies the entered quantities", { 1: { haigoRyo: "984" }, 2: { haigoRyo: "443" } }, { 1: "984", 2: "443" }],
    ["a zero quantity is a value, not blank: copied as '0'", { 8: { haigoRyo: "0" } }, { 8: "0" }],
    ["water keta 1: '172' -> '172.0'", { 7: { haigoRyo: "172" } }, { 7: "172.0" }],
    ["AE keta 2: '3.2' -> '3.20'", { 11: { haigoRyo: "3.2" } }, { 11: "3.20" }],
    ["a tolerated stored value keeps its extra decimals: water 172.55 (hyoji = same text) -> '172.55', not rounded", { 7: { haigoRyo: "172.55" } }, { 7: "172.55" }],
    ["every quantity blank -> every tanni blank, even when ratios or old tanni values are present (HH:57-61)", { 4: { hiritsu: "40", tanniRyo: "337" }, 5: { tanniRyo: "295" }, 8: { tanniRyo: "302" } }, {}],
    ["a kind with ratios but no quantities is blanked while another kind has quantities; its ratio sum is not looked at (HH:91-99)", { 4: { hiritsu: "40", tanniRyo: "5" }, 8: { haigoRyo: "302" } }, { 8: "302" }],
  ])("RULE-003 %s", (_label, over, expected) => {
    expect(tanni(run(sampleDb(), grid(over)).rows)).toEqual(expected);
  });

  it("RULE-003 digits come from each row's own bin: bin 1 (keta 1) and bin 2 (keta 0) in one kind, total 100.3 split 50/50 -> '50.2' and '50.1'", () => {
    // HH:114-123 comment case. 100.3*50/100 = 50.15 -> 50.2 (keta 1); the last bin is the remainder 50.1, NOT rounded to keta 0,
    // and printed with max(keta 0, real decimals 1) = 1 decimal.
    const db = schemaDb();
    insBin(db, 1, 5, "A", 1, 1, "G1");
    insBin(db, 2, 5, "B", 0, 1, "G2");
    const rows = [mk(1, { keiryoKeta: 1, hiritsu: "50", haigoRyo: "100.3" }), mk(2, { hiritsu: "50" })];
    const out = run(db, rows);
    expect(out.rows.map((r) => [r.binNo, r.tanniRyo, r.haigoRetsuMei])).toEqual([[1, "50.2", "粗骨材①"], [2, "50.1", "粗骨材②"]]);
  });

  it("RULE-003 hiritsu, haigoRyo, hyoji and the order / number of rows are returned unchanged; the input array is not mutated", () => {
    const input = grid({ 4: { hiritsu: "40", haigoRyo: "843", hyoji: { haigoRyo: "800" } }, 5: { hiritsu: "35" }, 6: { hiritsu: "25" } });
    const before = JSON.stringify(input);
    const out = run(sampleDb(), input);
    expect(JSON.stringify(input)).toBe(before);
    expect(out.rows.map((r) => r.binNo)).toEqual(input.map((r) => r.binNo));
    for (const [i, r] of out.rows.entries()) {
      expect([r.hiritsu, r.haigoRyo, r.hyoji, r.binKigo, r.zairyoMei]).toEqual([
        input[i]?.hiritsu, input[i]?.haigoRyo, input[i]?.hyoji, input[i]?.binKigo, input[i]?.zairyoMei,
      ]);
    }
  });

  it("RULE-003 an empty row list gives an empty result without error", () => {
    expect(run(sampleDb(), [])).toMatchObject({ rows: [], confirmMessage: null });
  });

  it("RULE-003 the DB is never written (M_BIN, M_HAIGO, M_HAIGO_TANNI, T_JISSEKI, T_YOTEI identical before and after)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    run(db, grid({ 4: { hiritsu: "40", haigoRyo: "843" }, 5: { hiritsu: "35" }, 6: { hiritsu: "25" } }));
    haneiTekiyo(db, grid({ 4: { hiritsu: "40", haigoRyo: "100" } })); // an error result
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("haneiTekiyo: 配合表の列 names are recomputed from M_BIN and the NEW tanni values (F:474-490, 636-645, TC:122-149)", () => {
  it("RULE-003 names that the input rows carry are ignored and replaced (stale names disappear, bins without a result get '')", () => {
    const input = grid({ 4: { haigoRyo: "10", haigoRetsuMei: "STALE" }, 5: { haigoRetsuMei: "STALE2" }, 8: { haigoRetsuMei: "STALE3" } });
    expect(retsu(run(sampleDb(), input).rows)).toEqual({ 4: "細骨材①" });
  });

  it("RULE-003 a bin with SHIYO_FLG = 0 in M_BIN takes no column: bins 4, 5(unused), 6 -> 細骨材①, '', 細骨材②", () => {
    const db = sampleDb();
    setBinShiyo(db, 5, 0);
    const out = run(db, grid({ 4: { haigoRyo: "1" }, 5: { haigoRyo: "2" }, 6: { haigoRyo: "3" } }));
    expect(tanni(out.rows)).toEqual({ 4: "1", 5: "2", 6: "3" });
    expect(retsu(out.rows)).toEqual({ 4: "細骨材①", 6: "細骨材②" });
  });

  it("RULE-003 a bin number that M_BIN does not have gets no column name but still gets its tanni", () => {
    const out = run(sampleDb(), grid({ 20: { haigoRyo: "5" } }));
    expect(tanni(out.rows)).toEqual({ 20: "5" });
    expect(retsu(out.rows)).toEqual({});
  });

  it("RULE-003 a second cement bin overflows the single cement column: 8 -> セメント, 14 -> ''", () => {
    const db = sampleDb();
    insBin(db, 14, 1, "別セメント", 0, 1, "C2");
    const out = run(db, grid({ 8: { haigoRyo: "300" }, 14: { zairyoKbn: 1, haigoRyo: "50" } }));
    expect(tanni(out.rows)).toEqual({ 8: "300", 14: "50" });
    expect(retsu(out.rows)).toEqual({ 8: "セメント" });
  });

  it("RULE-003 a row whose result is blank (ratio-only bin in a kind with a total) gets no column name", () => {
    const out = run(sampleDb(), grid({ 4: { hiritsu: "50", haigoRyo: "60" }, 5: { hiritsu: "50" }, 6: { haigoRyo: "40" } }));
    expect(retsu(out.rows)).toEqual({ 4: "細骨材①", 5: "細骨材②" });
  });
});

describe("haneiTekiyo: errors (F:520-529 via KeisanHanei F:620-629, HH:101-106) -> { ok: false, error: { message, field: 'meisai' } }", () => {
  it("RULE-051 a row error is returned as is, with the material name of that row", () => {
    expect(haneiTekiyo(sampleDb(), grid({ 4: { hiritsu: "0" } }))).toEqual(err(hiritsuMessage("陸砂")));
    expect(haneiTekiyo(sampleDb(), grid({ 7: { haigoRyo: "1.55", hyoji: { haigoRyo: "" } } }))).toEqual(err(tanniMessage("上水道水", 1)));
  });

  it("RULE-051 all rows are checked before any calculation: a bad LAST row beats a ratio-sum error of an earlier kind", () => {
    const rows = grid({ 4: { hiritsu: "40", haigoRyo: "100" }, 13: { hiritsu: "0" } });
    expect(haneiTekiyo(sampleDb(), rows)).toEqual(err(hiritsuMessage("高性能AE減水剤")));
  });

  it("RULE-051 unchanged stored values with extra decimals pass the row check on the reflect path as well", () => {
    expect(run(sampleDb(), grid({ 7: { haigoRyo: "12.345" } })).rows.find((r) => r.binNo === 7)?.tanniRyo).toBe("12.345");
  });

  it.each([
    ["40 + 35 = 75", { 4: { hiritsu: "40", haigoRyo: "100" }, 5: { hiritsu: "35" } }, "細骨材", "75"],
    ["60.5 + 40 = 100.5 (printed with '0.#')", { 4: { hiritsu: "60.5", haigoRyo: "100" }, 5: { hiritsu: "40" } }, "細骨材", "100.5"],
    ["50 + 49.9 = 99.9", { 4: { hiritsu: "50", haigoRyo: "100" }, 5: { hiritsu: "49.9" } }, "細骨材", "99.9"],
    ["a lone ratio of 40 (the kind has a quantity)", { 4: { hiritsu: "40", haigoRyo: "100" } }, "細骨材", "40"],
    ["coarse aggregate 10 -> 粗骨材", { 1: { hiritsu: "10", haigoRyo: "100" } }, "粗骨材", "10"],
    ["admixture 50 + 40 -> 混和剤", { 11: { hiritsu: "50", haigoRyo: "2" }, 12: { hiritsu: "40" } }, "混和剤", "90"],
  ])("RULE-003 ratio total is not 100: %s", (_label, over, kbnMei, gokei) => {
    expect(haneiTekiyo(sampleDb(), grid(over))).toEqual(err(hiritsuGokeiMessage(kbnMei, gokei)));
  });

  it("RULE-003 kinds are examined in ascending kind number: 細骨材(4) is reported before 粗骨材(5) although bin 1 (粗骨材) is the first row", () => {
    const rows = grid({ 1: { hiritsu: "10", haigoRyo: "100" }, 4: { hiritsu: "20", haigoRyo: "100" } });
    expect(haneiTekiyo(sampleDb(), rows)).toEqual(err(hiritsuGokeiMessage("細骨材", "20")));
  });
});

describe("haneiTekiyo: confirmation message (RULE-052; F:662-685, HH:34-48)", () => {
  // Rows are flagged when: the shown tanni is non-empty AND the result differs from it AND the result differs from the entered quantity.
  const SPLIT_101: Record<number, Cell> = {
    4: { hiritsu: "50", haigoRyo: "101", tanniRyo: "50", haigoRetsuMei: "細骨材①" },
    5: { hiritsu: "50", tanniRyo: "51", haigoRetsuMei: "細骨材②" },
  };

  it("RULE-052 two flagged rows are listed with the grid's 配合表の列 names, joined by '、'; the result is still returned", () => {
    const out = run(sampleDb(), grid(SPLIT_101)); // 101 split 50/50 -> 51 / 50, shown 50 / 51
    expect(out.confirmMessage).toBe(confirm("細骨材① 50→51、細骨材② 51→50"));
    expect(tanni(out.rows)).toEqual({ 4: "51", 5: "50" });
  });

  it("RULE-052 a row without a 配合表の列 name is listed by its material name", () => {
    const rows = grid({ 4: { ...SPLIT_101[4], haigoRetsuMei: "" }, 5: { ...SPLIT_101[5], haigoRetsuMei: "" } });
    expect(run(sampleDb(), rows).confirmMessage).toBe(confirm("陸砂 50→51、砕砂 51→50"));
  });

  it("RULE-052 the name is the one the grid shows NOW (F:673), not the one recomputed for the new result", () => {
    const rows = grid({ 4: { ...SPLIT_101[4], haigoRetsuMei: "旧名" }, 5: { ...SPLIT_101[5] } });
    expect(run(sampleDb(), rows).confirmMessage).toBe(confirm("旧名 50→51、細骨材② 51→50"));
  });

  it("RULE-052 nothing is flagged when the shown tanni already equals the result (51 / 50)", () => {
    const rows = grid({ 4: { ...SPLIT_101[4], tanniRyo: "51" }, 5: { ...SPLIT_101[5], tanniRyo: "50" } });
    expect(run(sampleDb(), rows).confirmMessage).toBeNull();
  });

  it("RULE-052 not flagged when the result equals the entered quantity even though it differs from the shown tanni (302 vs shown 300)", () => {
    const out = run(sampleDb(), grid({ 8: { haigoRyo: "302", tanniRyo: "300" } }));
    expect(out.confirmMessage).toBeNull();
    expect(tanni(out.rows)).toEqual({ 8: "302" });
  });

  it("RULE-052 not flagged when the shown tanni is blank (a new mix)", () => {
    expect(run(sampleDb(), grid({ 4: { hiritsu: "40", haigoRyo: "843" }, 5: { hiritsu: "35" }, 6: { hiritsu: "25" } })).confirmMessage).toBeNull();
  });

  it("RULE-052 numeric comparison, not text: shown '337.0' equals the result 337 -> not flagged", () => {
    const rows = grid({ 4: { hiritsu: "40", haigoRyo: "843", tanniRyo: "337.0" }, 5: { hiritsu: "35", tanniRyo: "295" }, 6: { hiritsu: "25", tanniRyo: "211" } });
    expect(run(sampleDb(), rows).confirmMessage).toBeNull();
  });

  it("RULE-052 a result that becomes blank is written '空欄' (bin 6 has a quantity but no ratio in a kind that has ratios; shown 40)", () => {
    const rows = grid({ 4: { hiritsu: "50", haigoRyo: "60" }, 5: { hiritsu: "50" }, 6: { haigoRyo: "40", tanniRyo: "40" } });
    const out = run(sampleDb(), rows);
    expect(out.confirmMessage).toBe(confirm("山砂 40→空欄"));
    expect(tanni(out.rows)).toEqual({ 4: "50", 5: "50" });
  });

  it("RULE-052 numbers use the bin's decimals (AE keta 2: 1.5 -> '1.50'), and more decimals when the shown value has them (1.505 stays '1.505')", () => {
    // 3.01 split 50/50: 3.01*50/100 = 1.505 -> 1.51 (away from zero), remainder 3.01 - 1.51 = 1.50
    const AE: Record<number, Cell> = {
      11: { hiritsu: "50", haigoRyo: "3.01", tanniRyo: "1.5", haigoRetsuMei: "混和剤①" },
      12: { hiritsu: "50", tanniRyo: "1.51", haigoRetsuMei: "混和剤②" },
    };
    const out = run(sampleDb(), grid(AE));
    expect(out.confirmMessage).toBe(confirm("混和剤① 1.50→1.51、混和剤② 1.51→1.50"));
    expect(tanni(out.rows)).toEqual({ 11: "1.51", 12: "1.50" });
    const more = grid({ ...AE, 11: { ...AE[11], tanniRyo: "1.505" } });
    expect(run(sampleDb(), more).confirmMessage).toBe(confirm("混和剤① 1.505→1.51、混和剤② 1.51→1.50"));
  });

  describe("at most 3 rows are listed; ' など' (leading space) only when there are MORE than 3 (F:648, 677)", () => {
    // 843 split 40/35/25 -> 337 / 295 / 211 (bins 4, 5, 6); 984 split 55/45 -> 541 / 443 (bins 1, 2). Rows are flagged in grid (bin) order.
    const S = (m1: string, m2: string, m3: string): Record<number, Cell> => ({
      4: { hiritsu: "40", haigoRyo: "843", tanniRyo: m1, haigoRetsuMei: "細骨材①" },
      5: { hiritsu: "35", tanniRyo: m2, haigoRetsuMei: "細骨材②" },
      6: { hiritsu: "25", tanniRyo: m3, haigoRetsuMei: "細骨材③" },
    });
    const G = (m1: string, m2: string): Record<number, Cell> => ({
      1: { hiritsu: "55", haigoRyo: "984", tanniRyo: m1, haigoRetsuMei: "粗骨材①" },
      2: { hiritsu: "45", tanniRyo: m2, haigoRetsuMei: "粗骨材②" },
    });

    it("RULE-052 exactly 3 flagged rows -> no 'など'", () => {
      const out = run(sampleDb(), grid({ ...G("541", "443"), ...S("1", "2", "3") }));
      expect(out.confirmMessage).toBe(confirm("細骨材① 1→337、細骨材② 2→295、細骨材③ 3→211"));
    });

    it("RULE-052 4 flagged rows -> the first 3 in row order plus ' など'", () => {
      const out = run(sampleDb(), grid({ ...G("4", "443"), ...S("1", "2", "3") }));
      expect(out.confirmMessage).toBe(confirm("粗骨材① 4→541、細骨材① 1→337、細骨材② 2→295", " など"));
    });

    it("RULE-052 5 flagged rows -> still the first 3 plus ' など'", () => {
      const out = run(sampleDb(), grid({ ...G("4", "5"), ...S("1", "2", "3") }));
      expect(out.confirmMessage).toBe(confirm("粗骨材① 4→541、粗骨材② 5→443、細骨材① 1→337", " など"));
    });
  });

  it("RULE-052 the whole text, once: '配合表単位量が変わる行があります（…）。反映しますか？' with full-width parentheses and '？'", () => {
    const out = run(sampleDb(), grid(SPLIT_101));
    expect(out.confirmMessage?.startsWith("配合表単位量が変わる行があります（")).toBe(true);
    expect(out.confirmMessage?.endsWith("）。反映しますか？")).toBe(true);
    expect(out.confirmMessage).not.toContain("\n");
  });
});
