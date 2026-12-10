// FrmHaigo save: saveHaigo(db, input, rows, isShinki) -> { ok: true, haigoNo } | { ok: false, error }.
//   RULE-111 (new vs update, edit-state insert), RULE-050 (no overwrite in new state), RULE-109 (unit-quantity rows per in-use bin),
//   RULE-049 / RULE-051 / RULE-043 / RULE-048 (checks re-run before writing), RULE-116 (one transaction: a refused save changes nothing)
// Oracle: TorokuJikko F:430-436, GetInputData F:392-406, SaveHaigo FD:111-142, SaveTanni FD:149-169, GetMeisaiData F:582-598,
// DbAccess.P DA:58-69 (decimal -> its own text, scale kept; null -> NULL), NyuryokuCheck.ToDecimal / ToIntOrNull NC:80-101.
//
// Storage forms read from the source (NOT "the typed text"): free text is Trim-ed and an empty box is '' (never NULL); the three integer boxes
// are INTEGER or NULL when blank; the two decimal boxes are `decimal.Parse(text.Trim())` printed back with InvariantCulture, i.e. the scale is
// kept ('1.100' stays '1.100', '50.0' stays '50.0') but leading zeros disappear ('050.5' -> '50.5', '047' -> '47'). Grid cells go the same
// way (ratio '55.0' is stored '55.0', not the sample's '55').
// Assumption (README): saveHaigo re-runs InputCheck -> CheckShinkiJufuku -> CheckMeisai -> GetTorokuMeisaiRiyu in the order of btnToroku_Click
// before it writes (the legacy SaveHaigo itself has no re-check except the duplicate test inside its transaction).
import { describe, expect, it } from "vitest";
import { getMeisai, saveHaigo, type HaigoInput } from "../main/index";
import {
  count, grid, hiritsuMessage, insHaigo, insJisseki, insTanni, jufukuMessage, MSG, patch, rawHaigo, sampleDb, setBinShiyo, snapshotAll,
  snapshotHaigoExcept, snapshotTanniExcept, tanniTuples, torokuFukaMessage, valid, type Cell,
} from "./support";

const A04163: HaigoInput = valid({
  haigoNo: "A04163", yobikata: "普通 21-15-20 N", yobiKyodo: "21", slump: "15", saidaiSunpo: "20", saikotsuzaiRitsu: "47.0",
});

describe("saveHaigo: M_HAIGO row, new mix (INSERT; FD:121-136)", () => {
  it("RULE-111 stores every field in its source-derived form and returns the trimmed number", () => {
    const db = sampleDb();
    const input = valid({
      haigoNo: " N001 ", yobikata: " 普通 27-18-20 N ", yobiKyodo: "27", slump: "18", saidaiSunpo: "020",
      cementShurui: " 普通ポルトランドセメント ", yosekiWarimashi: "1.015", biko: " メモ ", saikotsuzaiRitsu: "050.5",
    });
    expect(saveHaigo(db, input, grid(), true)).toEqual({ ok: true, haigoNo: "N001" });
    expect(rawHaigo(db, "N001")).toEqual({
      HAIGO_NO: "N001", YOBIKATA: "普通 27-18-20 N", YOBI_KYODO: 27, SLUMP: 18, SAIDAI_SUNPO: 20,
      CEMENT_SHURUI: "普通ポルトランドセメント", YOSEKI_WARIMASHI: "1.015", BIKO: "メモ", SAIKOTSUZAI_RITSU: "50.5",
    });
    expect(count(db, "M_HAIGO")).toBe(6);
  });

  it("RULE-111 blank optional boxes: integers and the decimal ratio become NULL; the two free-text boxes become '' (not NULL)", () => {
    const db = sampleDb();
    const input = valid({ yobiKyodo: "", slump: "  ", saidaiSunpo: "　", cementShurui: "   ", biko: "　", saikotsuzaiRitsu: " " });
    expect(saveHaigo(db, input, grid(), true).ok).toBe(true);
    expect(rawHaigo(db, "N001")).toEqual({
      HAIGO_NO: "N001", YOBIKATA: "普通 27-18-20 N", YOBI_KYODO: null, SLUMP: null, SAIDAI_SUNPO: null,
      CEMENT_SHURUI: "", YOSEKI_WARIMASHI: "1.015", BIKO: "", SAIKOTSUZAI_RITSU: null,
    });
  });

  it.each([
    ["1.015", "1.015"], ["1", "1"], ["1.100", "1.100"], [" 0.5 ", "0.5"], ["9.999", "9.999"], ["1.0", "1.0"], ["0.001", "0.001"],
  ])("RULE-111 yosekiWarimashi '%s' is stored as the text '%s' (scale kept)", (typed, stored) => {
    const db = sampleDb();
    expect(saveHaigo(db, valid({ yosekiWarimashi: typed }), grid(), true).ok).toBe(true);
    expect(rawHaigo(db, "N001")?.YOSEKI_WARIMASHI).toBe(stored);
  });

  it.each([
    ["47.0", "47.0"], ["047", "47"], ["050.5", "50.5"], ["0", "0"], ["0.0", "0.0"], ["100", "100"], ["100.0", "100.0"], ["  12.3 ", "12.3"],
    ["", null], ["   ", null],
  ])("RULE-111 saikotsuzaiRitsu '%s' is stored as %j (leading zeros dropped, scale kept, blank -> NULL)", (typed, stored) => {
    const db = sampleDb();
    expect(saveHaigo(db, valid({ saikotsuzaiRitsu: typed }), grid(), true).ok).toBe(true);
    expect(rawHaigo(db, "N001")?.SAIKOTSUZAI_RITSU).toBe(stored);
  });

  it.each([
    ["007", 7], ["0", 0], ["999", 999], ["000", 0], [" 12 ", 12], ["", null], ["  ", null],
  ])("RULE-111 integer boxes: '%s' is stored as the INTEGER %j", (typed, stored) => {
    const db = sampleDb();
    expect(saveHaigo(db, valid({ yobiKyodo: typed, slump: typed, saidaiSunpo: typed }), grid(), true).ok).toBe(true);
    const r = rawHaigo(db, "N001");
    expect([r?.YOBI_KYODO, r?.SLUMP, r?.SAIDAI_SUNPO]).toEqual([stored, stored, stored]);
  });

  it("RULE-111 a new mix with an all-blank grid stores no M_HAIGO_TANNI rows", () => {
    const db = sampleDb();
    saveHaigo(db, valid(), grid(), true);
    expect(tanniTuples(db, "N001")).toEqual([]);
  });
});

describe("saveHaigo: new versus update (RULE-111, RULE-050; FD:115-127)", () => {
  it("RULE-050 new state + an existing number -> { ok: false } on haigoNo and NOTHING changes (header and unit quantities)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const input = { ...A04163, yobikata: "上書きしてはいけない" };
    expect(saveHaigo(db, input, getMeisai(db, "A04163"), true)).toEqual({
      ok: false, error: { field: "haigoNo", message: jufukuMessage("A04163") },
    });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-111 update state on an existing mix -> UPDATE of every header column; other mixes and their quantities are untouched", () => {
    const db = sampleDb();
    const others = snapshotHaigoExcept(db, "A04163");
    const input = valid({
      haigoNo: "A04163", yobikata: "普通 22-15-25 N", yobiKyodo: "22", slump: "", saidaiSunpo: "25", cementShurui: "",
      yosekiWarimashi: "1.020", biko: "改訂", saikotsuzaiRitsu: "",
    });
    expect(saveHaigo(db, input, getMeisai(db, "A04163"), false)).toEqual({ ok: true, haigoNo: "A04163" });
    expect(rawHaigo(db, "A04163")).toEqual({
      HAIGO_NO: "A04163", YOBIKATA: "普通 22-15-25 N", YOBI_KYODO: 22, SLUMP: null, SAIDAI_SUNPO: 25,
      CEMENT_SHURUI: "", YOSEKI_WARIMASHI: "1.020", BIKO: "改訂", SAIKOTSUZAI_RITSU: null,
    });
    expect(snapshotHaigoExcept(db, "A04163")).toBe(others);
    expect(count(db, "M_HAIGO")).toBe(5);
  });

  it("RULE-111 update state with a number that is not registered inserts it (the state decides, not the existence)", () => {
    const db = sampleDb();
    expect(saveHaigo(db, valid({ haigoNo: "N777" }), grid(), false)).toEqual({ ok: true, haigoNo: "N777" });
    expect(rawHaigo(db, "N777")?.YOBIKATA).toBe("普通 27-18-20 N");
    expect(count(db, "M_HAIGO")).toBe(6);
  });

  it("RULE-111 update state with ' A04163 ' updates A04163 and keeps the key trimmed", () => {
    const db = sampleDb();
    expect(saveHaigo(db, { ...A04163, haigoNo: " A04163 ", biko: "x" }, getMeisai(db, "A04163"), false)).toEqual({ ok: true, haigoNo: "A04163" });
    expect(rawHaigo(db, "A04163")?.BIKO).toBe("x");
    expect(count(db, "M_HAIGO")).toBe(5);
  });
});

describe("saveHaigo: refusals change nothing (checks re-run in the order of F:157-172; RULE-116)", () => {
  it("RULE-049 invalid header (update state) -> its error, nothing written (header change and the grid are both discarded)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const r = saveHaigo(db, { ...A04163, yosekiWarimashi: "0", biko: "x" }, patch(getMeisai(db, "A04163"), 8, { haigoRyo: "999" }), false);
    expect(r).toEqual({ ok: false, error: { field: "yosekiWarimashi", message: MSG.warimashiZero } });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-050 header error beats the duplicate error", () => {
    const db = sampleDb();
    expect(saveHaigo(db, { ...A04163, yobikata: "" }, grid(), true)).toEqual({
      ok: false, error: { field: "yobikata", message: MSG.yobikataRequired },
    });
  });

  it("RULE-051 a bad grid row -> field 'meisai', the header change is not applied either", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const r = saveHaigo(db, { ...A04163, biko: "x" }, patch(getMeisai(db, "A04163"), 4, { hiritsu: "0" }), false);
    expect(r).toEqual({ ok: false, error: { field: "meisai", message: hiritsuMessage("陸砂") } });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-043 entered quantity not reflected -> 'hanei' error, nothing written", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const rows = patch(getMeisai(db, "A04163"), 8, { haigoRyo: "310" }); // tanni stays 302, shown quantity was 302
    expect(saveHaigo(db, A04163, rows, false)).toEqual({ ok: false, error: { field: "hanei", message: MSG.haneiMae } });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-048 blanking a stored tanni of a mix with results -> 'hanei' error with the count, nothing written", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const rows = patch(getMeisai(db, "A04163"), 8, { haigoRyo: "", tanniRyo: "" });
    expect(saveHaigo(db, A04163, rows, false)).toEqual({ ok: false, error: { field: "hanei", message: torokuFukaMessage(8) } });
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("saveHaigo: M_HAIGO_TANNI rows (RULE-109; SaveTanni FD:149-169)", () => {
  it("RULE-109 saving the rows exactly as displayed rewrites A04163's 9 rows; ratios gain their '.0' (grid text '55.0' is stored '55.0'); other mixes untouched", () => {
    const db = sampleDb();
    const others = snapshotTanniExcept(db, "A04163");
    expect(saveHaigo(db, A04163, getMeisai(db, "A04163"), false).ok).toBe(true);
    expect(tanniTuples(db, "A04163")).toEqual([
      [1, "984", "541", "55.0"],
      [2, null, "443", "45.0"],
      [4, "843", "337", "40.0"],
      [5, null, "295", "35.0"],
      [6, null, "211", "25.0"],
      [7, "172.0", "172.0", null],
      [8, "302", "302", null],
      [11, "3.02", "3.02", null],
      [12, "1.51", "1.51", null],
    ]);
    expect(snapshotTanniExcept(db, "A04163")).toBe(others);
  });

  it("RULE-109 rows of a bin that is no longer in use (SHIYO_FLG = 0) are deleted for THIS mix only", () => {
    const db = sampleDb();
    setBinShiyo(db, 2, 0); // A04163, B02418 and A01808 all have a row for bin 2
    expect(count(db, "M_HAIGO_TANNI")).toBe(39);
    expect(saveHaigo(db, A04163, getMeisai(db, "A04163"), false).ok).toBe(true);
    expect(tanniTuples(db, "A04163").map((t) => t[0])).toEqual([1, 4, 5, 6, 7, 8, 11, 12]);
    expect(tanniTuples(db, "B02418").map((t) => t[0])).toContain(2);
    expect(tanniTuples(db, "A01808").map((t) => t[0])).toContain(2);
    expect(count(db, "M_HAIGO_TANNI")).toBe(38);
  });

  it("RULE-109 a stored row for a bin that M_BIN does not have is NOT removed (the cleanup only looks at M_BIN rows with SHIYO_FLG = 0)", () => {
    const db = sampleDb();
    insTanni(db, "A04163", 99, "1", "1");
    expect(saveHaigo(db, A04163, getMeisai(db, "A04163"), false).ok).toBe(true);
    expect(tanniTuples(db, "A04163").map((t) => t[0])).toEqual([1, 2, 4, 5, 6, 7, 8, 11, 12, 99]);
  });

  it("RULE-109 a grid row with quantity, tanni and ratio all blank deletes the bin's stored row (no INSERT)", () => {
    const db = sampleDb();
    insHaigo(db, "X1");
    insTanni(db, "X1", 8, "10", "10");
    insTanni(db, "X1", 4, "5", "5");
    insTanni(db, "X1", 5, "7", "7");
    // bin 8 was shown with 10 / 10 and the user cleared both (no results for X1, so the blanking guard lets it pass)
    const rows = grid({ 4: { haigoRyo: "5", tanniRyo: "5" }, 5: { haigoRyo: "7", tanniRyo: "7" }, 8: { hyoji: { haigoRyo: "10", tanniRyo: "10" } } });
    expect(saveHaigo(db, valid({ haigoNo: "X1" }), rows, false).ok).toBe(true);
    expect(tanniTuples(db, "X1")).toEqual([[4, "5", "5", null], [5, "7", "7", null]]);
  });

  it("RULE-109 a ratio-only row IS stored (HAIGO_RYO and TANNI_RYO NULL, KONGO_HIRITSU = the typed text)", () => {
    const db = sampleDb();
    expect(saveHaigo(db, valid(), grid({ 4: { hiritsu: "50" } }), true).ok).toBe(true);
    expect(tanniTuples(db, "N001")).toEqual([[4, null, null, "50"]]);
  });

  it("RULE-109 the same ratio-only row when the grid changed since display (re-check passes: nothing but a ratio) is stored the same", () => {
    const db = sampleDb();
    expect(saveHaigo(db, valid(), grid({ 4: { hiritsu: "50", hyoji: { hiritsu: "" } } }), true).ok).toBe(true);
    expect(tanniTuples(db, "N001")).toEqual([[4, null, null, "50"]]);
  });

  it("RULE-109 a tanni-only row is stored (HAIGO_RYO NULL)", () => {
    const db = sampleDb();
    expect(saveHaigo(db, valid(), grid({ 4: { tanniRyo: "5" } }), true).ok).toBe(true);
    expect(tanniTuples(db, "N001")).toEqual([[4, null, "5", null]]);
  });

  it("RULE-109 an existing row is replaced by the grid's values (DELETE then INSERT per bin)", () => {
    const db = sampleDb();
    insHaigo(db, "X2");
    insTanni(db, "X2", 8, "10", "10");
    const rows = grid({ 8: { haigoRyo: "20", tanniRyo: "20", hyoji: { haigoRyo: "10", tanniRyo: "10" } } });
    expect(saveHaigo(db, valid({ haigoNo: "X2" }), rows, false).ok).toBe(true);
    expect(tanniTuples(db, "X2")).toEqual([[8, "20", "20", null]]);
  });

  it("RULE-109 grid text is stored as parsed decimals: leading zeros dropped, scale kept, spaces trimmed", () => {
    const db = sampleDb();
    const over: Record<number, Cell> = {
      4: { hiritsu: "50.0" },
      7: { haigoRyo: "0172.0", tanniRyo: "0172.0" },
      8: { haigoRyo: "00012", tanniRyo: "12.50" },
      11: { haigoRyo: "3.2", tanniRyo: "3.20" },
      12: { haigoRyo: " 1.5 ", tanniRyo: " 1.50 " },
    };
    expect(saveHaigo(db, valid(), grid(over), true).ok).toBe(true);
    expect(tanniTuples(db, "N001")).toEqual([
      [4, null, null, "50.0"],
      [7, "172.0", "172.0", null],
      [8, "12", "12.50", null],
      [11, "3.2", "3.20", null],
      [12, "1.5", "1.50", null],
    ]);
  });

  it("RULE-109 a reflected, changed grid is saved with the reflected tanni (sum-to-total split 101 -> 51 / 50)", () => {
    const db = sampleDb();
    const rows = grid({
      4: { hiritsu: "50", haigoRyo: "101", tanniRyo: "51", hyoji: { hiritsu: "", haigoRyo: "", tanniRyo: "" } },
      5: { hiritsu: "50", tanniRyo: "50", hyoji: { hiritsu: "", tanniRyo: "" } },
    });
    expect(saveHaigo(db, valid(), rows, true).ok).toBe(true);
    expect(tanniTuples(db, "N001")).toEqual([[4, "101", "51", "50"], [5, null, "50", "50"]]);
  });

  it("RULE-048 with results present, a row whose stored tanni is kept (not blanked) saves fine", () => {
    const db = sampleDb();
    insHaigo(db, "X3");
    insTanni(db, "X3", 8, "10", "10");
    insJisseki(db, "X3", 2);
    const rows = getMeisai(db, "X3");
    expect(saveHaigo(db, valid({ haigoNo: "X3", biko: "更新" }), rows, false).ok).toBe(true);
    expect(rawHaigo(db, "X3")?.BIKO).toBe("更新");
    expect(tanniTuples(db, "X3")).toEqual([[8, "10", "10", null]]);
  });

  it("RULE-116 a refused update (6-digit quantity) leaves the old unit-quantity rows exactly as they were", () => {
    const db = sampleDb();
    const before = JSON.stringify(tanniTuples(db, "A04163"));
    const rows = patch(getMeisai(db, "A04163"), 1, { haigoRyo: "123456" }); // 6 digits: refused by the row check
    expect(saveHaigo(db, A04163, rows, false).ok).toBe(false);
    expect(JSON.stringify(tanniTuples(db, "A04163"))).toBe(before);
  });
});
