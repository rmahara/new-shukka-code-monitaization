// FrmHaigo register flow before the confirm dialog: checkShinkiJufuku, kakuninTorokuHaigo.
//   RULE-050 (new mix may not overwrite), RULE-043 (consistent reflect result; skip when unchanged), RULE-048 / RULE-054 (no blanking of a
//   stored tanni on a mix with results), RULE-049 / RULE-051 (header and row checks come first), RULE-111 (confirm text new vs update)
// Oracle: btnToroku_Click F:153-188, CheckShinkiJufuku F:331-341, GetTorokuMeisaiRiyu F:414-419, ToHikaku F:422-425,
// GetHaneiMachigaiRiyu FD:78-97, GetTorokuFukaRiyu FD:176-193, GetJissekiKensu FD:196-199, HaigoHanei.Hanei HH:55-129, sample data DS:150-176.
//
// How "unchanged since display" is decided (F:417, ToHikaku): the list of (binNo, ratio, quantity, tanni) parsed as DECIMALS from the rows is
// compared with the same list parsed from `hyoji`; so '101' and '101.0' are the same, '' and null are the same. Equality of the whole list
// skips the re-check (migrated mixes may disagree with Hanei). Otherwise: all rows blank in BOTH quantity and tanni -> pass; else Hanei's
// error, else any row whose tanni (decimal ==) differs from the Hanei result -> '配合表単位量に反映してから登録してください。'.
// Result fields: header errors -> that field; duplicate -> 'haigoNo'; row error -> 'meisai'; reflect / blanking errors -> 'hanei'.
import { describe, expect, it } from "vitest";
import { execute } from "@domain/Common/DbAccess";
import { checkShinkiJufuku, getMeisai, kakuninTorokuHaigo, type HaigoInput, type MeisaiRow } from "../main/index";
import {
  deleteJissekiOf, grid, hiritsuGokeiMessage, hiritsuMessage, insHaigo, insTanni, jufukuMessage, MSG, patch, sampleDb, snapshotAll,
  torokuConfirmMessage, torokuFukaMessage, valid, type Cell,
} from "./support";
import type { Db } from "@domain/Common/DbAccess";

const fail = (field: string, message: string) => ({ ok: false, error: { field, message } });
const pass = (no: string, isShinki: boolean) => ({ ok: true, confirmMessage: torokuConfirmMessage(no, isShinki) });

/** Header of an existing sample mix (A04163) as the screen shows it. */
const A04163: HaigoInput = valid({
  haigoNo: "A04163", yobikata: "普通 21-15-20 N", yobiKyodo: "21", slump: "15", saidaiSunpo: "20", saikotsuzaiRitsu: "47.0",
});

describe("checkShinkiJufuku (RULE-050; F:331-341)", () => {
  it("RULE-050 new state and the number exists -> error on haigoNo with the two-line text", () => {
    expect(checkShinkiJufuku(sampleDb(), "A04163", true)).toEqual({ field: "haigoNo", message: jufukuMessage("A04163") });
  });

  it("RULE-050 literal text (no newline other than the one between the sentences)", () => {
    expect(checkShinkiJufuku(sampleDb(), "A04163", true)?.message).toBe(
      "配合番号 A04163 はすでに登録されています。\nその配合を直すときは、一覧から選んでください。",
    );
  });

  it("RULE-050 update state (a list row is shown) never complains, even though the number exists", () => {
    expect(checkShinkiJufuku(sampleDb(), "A04163", false)).toBeNull();
  });

  it("RULE-050 new state and a free number -> null", () => {
    expect(checkShinkiJufuku(sampleDb(), "N001", true)).toBeNull();
  });

  it("RULE-050 the number is Trim-ed first: ' A04163 ' is the existing mix and the message prints it trimmed", () => {
    expect(checkShinkiJufuku(sampleDb(), " A04163 ", true)).toEqual({ field: "haigoNo", message: jufukuMessage("A04163") });
  });

  it("RULE-050 the lookup is exact and case-sensitive (SQLite '=' on TEXT): 'a04163' is a free number", () => {
    expect(checkShinkiJufuku(sampleDb(), "a04163", true)).toBeNull();
  });

  it("RULE-050 empty number is simply 'not registered' here (the required check belongs to validateHaigoHeader)", () => {
    expect(checkShinkiJufuku(sampleDb(), "", true)).toBeNull();
  });
});

describe("kakuninTorokuHaigo: confirm text and the order of checks (F:157-180)", () => {
  it("RULE-111 new mix with a blank grid -> ok, text '配合番号 N001 を追加します。よろしいですか？'", () => {
    expect(kakuninTorokuHaigo(sampleDb(), valid(), grid(), true)).toEqual(pass("N001", true));
    expect(torokuConfirmMessage("N001", true)).toBe("配合番号 N001 を追加します。よろしいですか？");
  });

  it("RULE-111 existing mix shown from the list -> ok, text '配合番号 A04163 を更新します。よろしいですか？'", () => {
    const db = sampleDb();
    expect(kakuninTorokuHaigo(db, A04163, getMeisai(db, "A04163"), false)).toEqual(pass("A04163", false));
    expect(torokuConfirmMessage("A04163", false)).toBe("配合番号 A04163 を更新します。よろしいですか？");
  });

  it("RULE-111 add / update follows the SCREEN STATE, not the DB: update state with a number nobody owns still says 更新", () => {
    expect(kakuninTorokuHaigo(sampleDb(), valid({ haigoNo: "N777" }), grid(), false)).toEqual(pass("N777", false));
  });

  it("RULE-111 the number in the text is Trim-ed", () => {
    expect(kakuninTorokuHaigo(sampleDb(), valid({ haigoNo: " N001 " }), grid(), true)).toEqual(pass("N001", true));
  });

  it("RULE-049 a header error is returned with its field (any state)", () => {
    expect(kakuninTorokuHaigo(sampleDb(), valid({ yobikata: "" }), grid(), true)).toEqual(fail("yobikata", MSG.yobikataRequired));
    expect(kakuninTorokuHaigo(sampleDb(), valid({ yosekiWarimashi: "0" }), grid(), false)).toEqual(fail("yosekiWarimashi", MSG.warimashiZero));
  });

  it("RULE-050 new state + existing number -> duplicate error on haigoNo", () => {
    expect(kakuninTorokuHaigo(sampleDb(), A04163, grid(), true)).toEqual(fail("haigoNo", jufukuMessage("A04163")));
  });

  it("RULE-050 order: header error beats duplicate (InputCheck && CheckShinkiJufuku, F:157)", () => {
    expect(kakuninTorokuHaigo(sampleDb(), { ...A04163, yobikata: "" }, grid(), true)).toEqual(fail("yobikata", MSG.yobikataRequired));
  });

  it("RULE-051 order: duplicate beats a grid row error (F:157 before F:162)", () => {
    expect(kakuninTorokuHaigo(sampleDb(), A04163, grid({ 4: { hiritsu: "0" } }), true)).toEqual(fail("haigoNo", jufukuMessage("A04163")));
  });

  it("RULE-051 a grid row error is returned with field 'meisai' and the row's message", () => {
    expect(kakuninTorokuHaigo(sampleDb(), valid(), grid({ 4: { hiritsu: "0" } }), true)).toEqual(fail("meisai", hiritsuMessage("陸砂")));
  });

  it("RULE-051 order: a grid row error beats the reflect check even when the reflect check would also fail", () => {
    const rows = grid({ 4: { hiritsu: "0" }, 8: { haigoRyo: "100", hyoji: { haigoRyo: "" } } });
    expect(kakuninTorokuHaigo(sampleDb(), valid(), rows, true)).toEqual(fail("meisai", hiritsuMessage("陸砂")));
  });

  it("RULE-043 the DB is not written by the check (snapshot identical)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    kakuninTorokuHaigo(db, valid(), grid({ 8: { haigoRyo: "100", hyoji: { haigoRyo: "" } } }), true);
    kakuninTorokuHaigo(db, valid(), grid(), true);
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("kakuninTorokuHaigo: reflect-consistency guard (RULE-043; F:414-419, FD:78-97)", () => {
  const nuevo = (rows: readonly MeisaiRow[]) => kakuninTorokuHaigo(sampleDb(), valid(), rows, true);
  /** cement entered as 100 but the shown values were blank -> the grid changed since display */
  const CHANGED_8 = { haigoRyo: "100", hyoji: { haigoRyo: "", tanniRyo: "" } };

  it("RULE-043 entered quantity changed but tanni not reflected (still blank) -> '配合表単位量に反映してから登録してください。' on 'hanei'", () => {
    expect(nuevo(grid({ 8: CHANGED_8 }))).toEqual(fail("hanei", MSG.haneiMae));
  });

  it("RULE-043 the same after reflecting (tanni 100) -> ok", () => {
    expect(nuevo(grid({ 8: { ...CHANGED_8, tanniRyo: "100" } }))).toEqual(pass("N001", true));
  });

  it("RULE-043 tanni '100.0' equals the reflect result 100 numerically -> ok", () => {
    expect(nuevo(grid({ 8: { ...CHANGED_8, tanniRyo: "100.0" } }))).toEqual(pass("N001", true));
  });

  it("RULE-043 a wrong tanni (99 instead of 100) -> reflect message", () => {
    expect(nuevo(grid({ 8: { ...CHANGED_8, tanniRyo: "99" } }))).toEqual(fail("hanei", MSG.haneiMae));
  });

  it("RULE-043 a tanni on a bin whose result is blank (ratio, no quantity anywhere in the kind) -> reflect message", () => {
    expect(nuevo(grid({ 4: { hiritsu: "50", tanniRyo: "10", hyoji: { hiritsu: "" } } }))).toEqual(fail("hanei", MSG.haneiMae));
  });

  it("RULE-043 a changed grid whose quantities AND tanni are all blank passes, even with ratios (FD:80-83; ratio-only rows)", () => {
    expect(nuevo(grid({ 4: { hiritsu: "50", hyoji: { hiritsu: "" } } }))).toEqual(pass("N001", true));
  });

  it("RULE-043 a changed grid with a quantity but no tanni is NOT all-blank -> it goes through the calculation and fails the comparison", () => {
    expect(nuevo(grid({ 1: { haigoRyo: "5", hyoji: { haigoRyo: "" } } }))).toEqual(fail("hanei", MSG.haneiMae));
  });

  it("RULE-043 the calculation's own error is returned instead of the reflect message (ratios 40 + 35 on a kind with a quantity)", () => {
    const rows = grid({ 4: { hiritsu: "40", haigoRyo: "100", tanniRyo: "40", hyoji: { haigoRyo: "" } }, 5: { hiritsu: "35", hyoji: { hiritsu: "" } } });
    expect(nuevo(rows)).toEqual(fail("hanei", hiritsuGokeiMessage("細骨材", "75")));
  });

  describe("unchanged since display: the re-check is skipped (a mix migrated from the older system may disagree with Hanei)", () => {
    // 101 split 50/50 reflects to 51 / 50; the stored (displayed) tanni is 50 / 51, i.e. 'wrong' by today's calculation.
    const MIGRATED: Record<number, Cell> = {
      4: { hiritsu: "50", haigoRyo: "101", tanniRyo: "50" },
      5: { hiritsu: "50", tanniRyo: "51" },
    };

    it("RULE-043 grid equals what was shown -> ok although Hanei would give 51 / 50", () => {
      expect(nuevo(grid(MIGRATED))).toEqual(pass("N001", true));
    });

    it("RULE-043 the SAME values but a changed shown ratio -> the grid counts as changed, the re-check runs and fails", () => {
      const rows = grid({ ...MIGRATED, 4: { ...MIGRATED[4], hyoji: { hiritsu: "60" } } });
      expect(nuevo(rows)).toEqual(fail("hanei", MSG.haneiMae));
    });

    it("RULE-043 ... or a changed shown quantity", () => {
      const rows = grid({ ...MIGRATED, 4: { ...MIGRATED[4], hyoji: { haigoRyo: "100" } } });
      expect(nuevo(rows)).toEqual(fail("hanei", MSG.haneiMae));
    });

    it("RULE-043 ... or a changed shown tanni", () => {
      const rows = grid({ ...MIGRATED, 5: { ...MIGRATED[5], hyoji: { tanniRyo: "50" } } });
      expect(nuevo(rows)).toEqual(fail("hanei", MSG.haneiMae));
    });

    it("RULE-043 'unchanged' is numeric: shown '101.0' / ' 101 ' / '50.0' equal the grid's '101' / '101' / '50' -> still skipped", () => {
      const rows = grid({ ...MIGRATED, 4: { ...MIGRATED[4], hyoji: { haigoRyo: " 101 ", hiritsu: "50.0", tanniRyo: "50.00" } } });
      expect(nuevo(rows)).toEqual(pass("N001", true));
    });

    it("RULE-043 skipping also skips Hanei's own error (stored ratios 40 with a quantity, unchanged)", () => {
      expect(nuevo(grid({ 4: { hiritsu: "40", haigoRyo: "100", tanniRyo: "40" } }))).toEqual(pass("N001", true));
    });

    it("RULE-043 the same grid after the user edits an unrelated bin changes the verdict (edit bin 8 -> everything is re-checked)", () => {
      const rows = grid({ ...MIGRATED, 8: CHANGED_8 });
      expect(nuevo(rows)).toEqual(fail("hanei", MSG.haneiMae)); // bin 8 tanni blank, and bins 4/5 disagree as well
    });
  });
});

describe("kakuninTorokuHaigo: no blanking of a stored tanni on a mix with results (RULE-048, RULE-054; FD:176-193)", () => {
  /** A04163 as displayed, then the user clears BOTH the quantity and the tanni of cement bin 8 (shown values stay '302'). */
  function clearedCement(db: Db, haigoNo: string): MeisaiRow[] {
    return patch(getMeisai(db, haigoNo), 8, { haigoRyo: "", tanniRyo: "" });
  }

  it("RULE-054 A04163 has 8 results and a stored tanni for bin 8 -> refused with the 3-line text and count 8, on 'hanei'", () => {
    const db = sampleDb();
    expect(kakuninTorokuHaigo(db, A04163, clearedCement(db, "A04163"), false)).toEqual(fail("hanei", torokuFukaMessage(8)));
  });

  it("RULE-054 literal text", () => {
    const db = sampleDb();
    const r = kakuninTorokuHaigo(db, A04163, clearedCement(db, "A04163"), false);
    expect(r).toEqual(
      fail(
        "hanei",
        "登録済みの配合表単位量を空欄にすると、その単位量は削除されます。\n" +
          "この配合は出荷実績（8 件）で使われているため、配合表単位量を削除できません。\n" +
          "（帳票の配合計画値に使います）",
      ),
    );
  });

  it("RULE-054 the count is the mix's own: A01808 has 6 results (hand count)", () => {
    const db = sampleDb();
    const header = valid({ haigoNo: "A01808", yobikata: "普通 18-8-20 N", yobiKyodo: "18", slump: "8", saidaiSunpo: "20", saikotsuzaiRitsu: "46.5" });
    expect(kakuninTorokuHaigo(db, header, clearedCement(db, "A01808"), false)).toEqual(fail("hanei", torokuFukaMessage(6)));
  });

  it("RULE-054 the mix number is Trim-ed for the lookup", () => {
    const db = sampleDb();
    expect(kakuninTorokuHaigo(db, { ...A04163, haigoNo: " A04163 " }, clearedCement(db, "A04163"), false)).toEqual(fail("hanei", torokuFukaMessage(8)));
  });

  it("RULE-048 without any result of that mix the same blanking is allowed", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "A04163");
    expect(kakuninTorokuHaigo(db, A04163, clearedCement(db, "A04163"), false)).toEqual(pass("A04163", false));
  });

  it("RULE-048 results of OTHER mixes do not matter", () => {
    const db = sampleDb();
    deleteJissekiOf(db, "A04163"); // A02418 (12), A01808 (6), ... still have results
    expect(kakuninTorokuHaigo(db, A04163, clearedCement(db, "A04163"), false)).toEqual(pass("A04163", false));
  });

  it("RULE-048 only a STORED non-null tanni counts: with TANNI_RYO NULL in the DB for bin 8 the blanking is allowed even with results", () => {
    const db = sampleDb();
    const rows = clearedCement(db, "A04163");
    execute(db, "UPDATE M_HAIGO_TANNI SET TANNI_RYO = NULL WHERE HAIGO_NO = 'A04163' AND BIN_NO = 8");
    expect(kakuninTorokuHaigo(db, A04163, rows, false)).toEqual(pass("A04163", false));
  });

  it("RULE-048 blanking a bin that has no stored row (bin 3) is allowed even with results", () => {
    const db = sampleDb();
    const rows = getMeisai(db, "A04163"); // bin 3 is already blank in the grid and in the DB
    expect(kakuninTorokuHaigo(db, A04163, rows, false)).toEqual(pass("A04163", false));
  });

  it("RULE-048 the guard looks at the DB, not at the shown values: a stale grid (shown blank) over a stored tanni still refuses", () => {
    const db = sampleDb();
    const stale = patch(getMeisai(db, "A04163"), 8, { haigoRyo: "", tanniRyo: "", hyoji: { hiritsu: "", haigoRyo: "", tanniRyo: "" } });
    // every row equals what was shown, so the re-check is skipped; the guard still reads the DB (stored 302, 8 results)
    const r = kakuninTorokuHaigo(db, A04163, stale, false);
    expect(r).toEqual(fail("hanei", torokuFukaMessage(8)));
  });

  it("RULE-043 precedence: when the reflect check fails first (quantity typed, tanni blank) its message wins over the blanking message", () => {
    const db = sampleDb();
    const rows = patch(getMeisai(db, "A04163"), 8, { haigoRyo: "302", tanniRyo: "" });
    expect(kakuninTorokuHaigo(db, A04163, rows, false)).toEqual(fail("hanei", MSG.haneiMae));
  });

  it("RULE-048 a mix without stored rows has nothing to protect: blanking cement is allowed", () => {
    const db = sampleDb();
    insHaigo(db, "N001"); // header only, no unit-quantity rows
    expect(kakuninTorokuHaigo(db, valid(), clearedCement(db, "N001"), false)).toEqual(pass("N001", false));
  });

  it("RULE-054 custom data: stored tanni at bins 8 and 4, one result; blanking bin 4 is refused with count 1 (any bin with a stored value counts)", () => {
    const db = sampleDb();
    insHaigo(db, "N001");
    insTanni(db, "N001", 8, "10", "10");
    insTanni(db, "N001", 4, "20", "20");
    execute(db, "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, HAIGO_NO) VALUES ('2099-01-01', 1, 1, 1, 'N001')");
    const rows = patch(getMeisai(db, "N001"), 4, { haigoRyo: "", tanniRyo: "" });
    expect(kakuninTorokuHaigo(db, valid(), rows, false)).toEqual(fail("hanei", torokuFukaMessage(1)));
  });
});
