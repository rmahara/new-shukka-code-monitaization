// FrmJisseki numbering: getNextRuikeiDaisu, getNextTojitsuRuikeiDaisu, changeYotei (preview), and how saveJisseki assigns the numbers.
//   RULE-001 (slip number = per-plan MAX+1; same-day cumulative count = per-date MAX+1; re-read inside the transaction)
//   RULE-135 (contract / mix are the plan's)
// Oracle: SQL_NEXT_DAISU FD:56-63, SQL_NEXT_TOJITSU FD:65-72, ChangeYotei F:337-355, InsertJisseki FD:111-130, DeleteJisseki FD:153-169.
// Sample plans / slips: Common/DbInitSample.cs:190-218 (15 plans), 244-284 (36 slips). All expected numbers were counted by hand:
//   next RUIKEI_DAISU = (number of slips of the plan, they are numbered 1..n without gaps) + 1
//   12/01: 001-01 has 2 slips, 001-02 has 3, 002-01 has 2            -> 3, 4, 3 ; the day has 7 slips (TOJITSU 1..7) -> 8
//   12/02: 001-01 3, 002-01 2, 003-01 2                              -> 4, 3, 3 ; 7 slips -> 8
//   12/03: 001-01 3, 002-01 2, 002-02 2                              -> 4, 3, 3 ; 7 slips -> 8
//   12/04: 001-01 3, 002-01 3, 003-01 2                              -> 4, 4, 3 ; 8 slips -> 9
//   12/07: 001-01 2, 002-01 3, 003-01 2                              -> 3, 4, 3 ; 7 slips -> 8
import { describe, expect, it } from "vitest";
import {
  changeYotei,
  getJissekiIchiran,
  getNextRuikeiDaisu,
  getNextTojitsuRuikeiDaisu,
  saveJisseki,
} from "../main/index";
import {
  D01,
  D02,
  D03,
  D04,
  D07,
  dk,
  insJisseki,
  insKeiyaku,
  insYotei,
  koshin,
  rawJisseki,
  sampleDb,
  schemaDb,
  shinki,
  stored,
  valid,
  yk,
} from "./support";

describe("getNextRuikeiDaisu: per plan MAX(RUIKEI_DAISU) + 1 (FD:63)", () => {
  // [date, shukkaNo, edaban, expected next]
  it.each([
    [D01, 1, 1, 3],
    [D01, 1, 2, 4],
    [D01, 2, 1, 3],
    [D02, 1, 1, 4],
    [D02, 2, 1, 3],
    [D02, 3, 1, 3],
    [D03, 1, 1, 4],
    [D03, 2, 1, 3],
    [D03, 2, 2, 3],
    [D04, 1, 1, 4],
    [D04, 2, 1, 4],
    [D04, 3, 1, 3],
    [D07, 1, 1, 3],
    [D07, 2, 1, 4],
    [D07, 3, 1, 3],
  ])("RULE-001 sample plan %s %i-%i -> next slip number %i", (bi, no, eda, expected) => {
    expect(getNextRuikeiDaisu(sampleDb(), yk(bi, no, eda))).toBe(expected);
  });

  it("RULE-001 a plan without any slip starts at 1", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    expect(getNextRuikeiDaisu(db, yk(D07, 1, 1))).toBe(1);
  });

  it("RULE-001 a plan that does not exist also gives 1 (no existence check in the read)", () => {
    expect(getNextRuikeiDaisu(sampleDb(), yk(D07, 9, 9))).toBe(1);
  });

  it("RULE-001 it is MAX + 1, not COUNT + 1: slips 1 and 5 -> 6", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    insJisseki(db, dk(D07, 1, 1, 1));
    insJisseki(db, dk(D07, 1, 1, 5));
    expect(getNextRuikeiDaisu(db, yk(D07, 1, 1))).toBe(6);
  });

  it("RULE-001 slips of the same plan number on another date, and of other plans on the same date, do not count", () => {
    const db = schemaDb();
    insJisseki(db, dk("2026-12-06", 1, 1, 4));
    insJisseki(db, dk(D07, 1, 2, 7));
    insJisseki(db, dk(D07, 2, 1, 8));
    insJisseki(db, dk(D07, 1, 1, 2));
    expect(getNextRuikeiDaisu(db, yk(D07, 1, 1))).toBe(3);
  });
});

describe("getNextTojitsuRuikeiDaisu: per date MAX(TOJITSU_RUIKEI_DAISU) + 1 (FD:72)", () => {
  it.each([
    [D01, 8],
    [D02, 8],
    [D03, 8],
    [D04, 9],
    [D07, 8],
  ])("RULE-001 sample date %s -> next same-day count %i", (bi, expected) => {
    expect(getNextTojitsuRuikeiDaisu(sampleDb(), bi)).toBe(expected);
  });

  it.each([
    ["a date with no slip (the count restarts at 1 each date)", "2026-12-05"],
    ["a date before all slips", "2026-11-30"],
  ])("RULE-001 %s -> 1", (_label, bi) => {
    expect(getNextTojitsuRuikeiDaisu(sampleDb(), bi)).toBe(1);
  });

  it("RULE-001 it is MAX + 1, not COUNT + 1: values 1 and 5 -> 6", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: 1 });
    insJisseki(db, dk(D07, 2, 1, 1), { tojitsu: 5 });
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(6);
  });

  it("RULE-001 the value is the MAX of the value, not the row of the highest slip number: 7 on slip 1, 2 on slip 2 -> 8", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: 7 });
    insJisseki(db, dk(D07, 1, 1, 2), { tojitsu: 2 });
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(8);
  });

  it("RULE-001 slips whose TOJITSU is NULL (old DB before migration) only -> IFNULL(MAX,0)+1 = 1", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: null });
    insJisseki(db, dk(D07, 1, 1, 2), { tojitsu: null });
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(1);
  });

  it("RULE-001 NULL values are ignored by MAX: NULL, 3 -> 4", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: null });
    insJisseki(db, dk(D07, 1, 1, 2), { tojitsu: 3 });
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(4);
  });

  it("RULE-001 it runs across plans of the same date (not per plan)", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: 1 });
    insJisseki(db, dk(D07, 2, 1, 1), { tojitsu: 2 });
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(3);
    expect(getNextTojitsuRuikeiDaisu(db, "2026-12-08")).toBe(1);
  });
});

describe("changeYotei: what the screen shows when a plan is picked for a new slip (F:341-355)", () => {
  it("RULE-001 + RULE-135 sample 12/07 plan 001-01 -> contract K002, mix A05301, slip No 3, same-day count 8", () => {
    expect(changeYotei(sampleDb(), D07, "001-01")).toEqual({
      keiyakuCd: "K002",
      haigoNo: "A05301",
      denpyoNo: "3",
      tojitsuRuikeiDaisu: "8",
    });
  });

  it.each([
    [D01, "001-02", "K001", "A02418", "4", "8"],
    [D01, "002-01", "K005", "A01808", "3", "8"],
    [D03, "002-02", "K003", "A01808", "3", "8"],
    [D04, "002-01", "K004", "A02418", "4", "9"],
    [D07, "002-01", "K004", "A02418", "4", "8"],
    [D07, "003-01", "K005", "A01808", "3", "8"],
  ])("RULE-001 + RULE-135 sample %s plan %s -> %s / %s, slip No %s, same-day %s", (bi, bangou, k, h, daisu, tojitsu) => {
    expect(changeYotei(sampleDb(), bi, bangou)).toEqual({ keiyakuCd: k, haigoNo: h, denpyoNo: daisu, tojitsuRuikeiDaisu: tojitsu });
  });

  it("RULE-001 + RULE-135 a plan without slips on a date without slips -> slip No 1, same-day count 1", () => {
    const db = schemaDb();
    insYotei(db, "2026-12-10", 1, 1, "K009", "H009");
    expect(changeYotei(db, "2026-12-10", "001-01")).toEqual({
      keiyakuCd: "K009",
      haigoNo: "H009",
      denpyoNo: "1",
      tojitsuRuikeiDaisu: "1",
    });
  });

  it("RULE-135 a plan whose contract / mix are NULL -> empty strings (DbAccess.ToStr)", () => {
    const db = schemaDb();
    insYotei(db, "2026-12-10", 1, 1, null, null);
    expect(changeYotei(db, "2026-12-10", "001-01")).toEqual({
      keiyakuCd: "",
      haigoNo: "",
      denpyoNo: "1",
      tojitsuRuikeiDaisu: "1",
    });
  });

  it("RULE-001 it only reads: nothing is written", () => {
    const db = sampleDb();
    changeYotei(db, D07, "001-01");
    expect(getNextRuikeiDaisu(db, yk(D07, 1, 1))).toBe(3);
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(8);
  });
});

describe("saveJisseki assigns both numbers at registration (FD:115-130)", () => {
  const PLAN_A = { shukkaBi: "2026-12-10", no: 1, eda: 1 } as const;

  function twoPlanDb() {
    const db = schemaDb();
    insKeiyaku(db, "K009", "架空施工", "架空現場");
    insYotei(db, "2026-12-10", 1, 1, "K009", "H009");
    insYotei(db, "2026-12-10", 2, 1, "K009", "H009");
    insYotei(db, "2026-12-11", 1, 1, "K009", "H009");
    return db;
  }

  it("RULE-001 first slip of an empty plan on an empty date -> slip No 1, same-day count 1", () => {
    const db = twoPlanDb();
    const r = saveJisseki(db, shinki(PLAN_A.shukkaBi, "001-01"), valid());
    expect(r).toEqual({ ok: true, key: dk("2026-12-10", 1, 1, 1), infoMessage: "登録しました（出荷No 001-01 の伝票No 1）。" });
    expect(rawJisseki(db, dk("2026-12-10", 1, 1, 1))?.TOJITSU_RUIKEI_DAISU).toBe(1);
  });

  it("RULE-001 slip No counts per plan, same-day count per date across plans, restarts on the next date", () => {
    const db = twoPlanDb();
    // order of registration: plan 1, plan 1, plan 2, plan 1, (other date) plan 1
    const keys = [
      saveJisseki(db, shinki("2026-12-10", "001-01"), valid()),
      saveJisseki(db, shinki("2026-12-10", "001-01"), valid()),
      saveJisseki(db, shinki("2026-12-10", "002-01"), valid()),
      saveJisseki(db, shinki("2026-12-10", "001-01"), valid()),
      saveJisseki(db, shinki("2026-12-11", "001-01"), valid()),
    ];
    // [slip key, expected same-day count]
    const expected: readonly (readonly [ReturnType<typeof dk>, number])[] = [
      [dk("2026-12-10", 1, 1, 1), 1],
      [dk("2026-12-10", 1, 1, 2), 2],
      [dk("2026-12-10", 2, 1, 1), 3],
      [dk("2026-12-10", 1, 1, 3), 4],
      [dk("2026-12-11", 1, 1, 1), 1],
    ];
    expect(keys.map((r) => (r.ok ? r.key : null))).toEqual(expected.map(([k]) => k));
    for (const [k, tojitsu] of expected) {
      expect(rawJisseki(db, k)?.TOJITSU_RUIKEI_DAISU).toBe(tojitsu);
    }
  });

  it("RULE-001 sample 12/07 plan 001-01 -> slip No 3, same-day count 8; then plan 002-01 -> slip No 4, count 9", () => {
    const db = sampleDb();
    const a = saveJisseki(db, shinki(D07, "001-01"), valid({ shaBan: "777", seizoRyo: "3.5", hatsuJikoku: "11:00" }));
    const b = saveJisseki(db, shinki(D07, "002-01"), valid({ shaBan: "778", seizoRyo: "2", hatsuJikoku: "11:30" }));
    expect(a).toEqual({ ok: true, key: dk(D07, 1, 1, 3), infoMessage: "登録しました（出荷No 001-01 の伝票No 3）。" });
    expect(b).toEqual({ ok: true, key: dk(D07, 2, 1, 4), infoMessage: "登録しました（出荷No 002-01 の伝票No 4）。" });
    expect(rawJisseki(db, dk(D07, 1, 1, 3))?.TOJITSU_RUIKEI_DAISU).toBe(8);
    expect(rawJisseki(db, dk(D07, 2, 1, 4))?.TOJITSU_RUIKEI_DAISU).toBe(9);
  });

  it("RULE-001 numbers follow REGISTRATION order, not departure time: a 07:00 slip registered last gets count 8 and is listed first", () => {
    const db = sampleDb();
    saveJisseki(db, shinki(D07, "001-01"), valid({ shaBan: "777", seizoRyo: "3", hatsuJikoku: "07:00" }));
    const rows = getJissekiIchiran(db, D07);
    expect(rows).toHaveLength(8);
    expect(rows[0]?.hatsuJikoku).toBe("07:00");
    expect(rows[0]?.tojitsuRuikeiDaisu).toBe("8");
    expect(rows[1]?.hatsuJikoku).toBe("08:30");
    expect(rows[1]?.tojitsuRuikeiDaisu).toBe("1");
  });

  it("RULE-001 editing the departure time later never renumbers (update keeps TOJITSU and slip No)", () => {
    const db = sampleDb();
    // slip 12/07 003-01-02 has count 7 at 10:30; move it before everything
    const r = saveJisseki(db, koshin(dk(D07, 3, 1, 2)), valid({ shaBan: "702", seizoRyo: "3.50", hatsuJikoku: "06:00" }));
    expect(r.ok).toBe(true);
    expect(rawJisseki(db, dk(D07, 3, 1, 2))?.TOJITSU_RUIKEI_DAISU).toBe(7);
    expect(getNextTojitsuRuikeiDaisu(db, D07)).toBe(8);
    expect(getJissekiIchiran(db, D07)[0]?.tojitsuRuikeiDaisu).toBe("7");
  });

  it("RULE-001 numbers are read again inside the registration: a preview of 3 / 8 is stale after another PC added a slip -> 4 / 9", () => {
    const db = sampleDb();
    const preview = changeYotei(db, D07, "001-01");
    expect(preview).toMatchObject({ denpyoNo: "3", tojitsuRuikeiDaisu: "8" });
    // another PC registers slip 3 of the same plan (same-day count 8) between the preview and our registration
    insJisseki(db, dk(D07, 1, 1, 3), { tojitsu: 8, hatsu: "11:00" });
    const r = saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(r).toEqual({ ok: true, key: dk(D07, 1, 1, 4), infoMessage: "登録しました（出荷No 001-01 の伝票No 4）。" });
    expect(rawJisseki(db, dk(D07, 1, 1, 4))?.TOJITSU_RUIKEI_DAISU).toBe(9);
  });

  it("RULE-001 the numbers of a different plan on the same date are re-read too: only the same-day count moves", () => {
    const db = sampleDb();
    insJisseki(db, dk(D07, 3, 1, 3), { tojitsu: 8, hatsu: "11:00" });
    const r = saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(r.ok && r.key).toEqual(dk(D07, 1, 1, 3));
    expect(rawJisseki(db, dk(D07, 1, 1, 3))?.TOJITSU_RUIKEI_DAISU).toBe(9);
  });

  it("RULE-001 a deleted highest number is handed out again (gap rule, FD:155-156): delete slip 3 -> the next registration is 3 / 3", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    insJisseki(db, dk(D07, 1, 1, 1), { tojitsu: 1 });
    insJisseki(db, dk(D07, 1, 1, 2), { tojitsu: 2 });
    insJisseki(db, dk(D07, 1, 1, 3), { tojitsu: 3 });
    db.prepare("DELETE FROM T_JISSEKI WHERE RUIKEI_DAISU = 3").run(); // what deleteJisseki does (see sakujo.test.ts)
    const r = saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(r.ok && r.key).toEqual(dk(D07, 1, 1, 3));
    expect(rawJisseki(db, dk(D07, 1, 1, 3))?.TOJITSU_RUIKEI_DAISU).toBe(3);
  });

  it("RULE-001 + RULE-135 the stored row of a new slip carries the plan's contract and mix", () => {
    const db = twoPlanDb();
    saveJisseki(db, shinki("2026-12-10", "001-01"), valid({ shaBan: "615", seizoRyo: "3.00", hatsuJikoku: "08:30" }));
    expect(rawJisseki(db, dk("2026-12-10", 1, 1, 1))).toEqual(
      stored(dk("2026-12-10", 1, 1, 1), { keiyaku: "K009", haigo: "H009", shaBan: "615", seizo: "3.00", hatsu: "08:30", tojitsu: 1 }),
    );
  });
});
