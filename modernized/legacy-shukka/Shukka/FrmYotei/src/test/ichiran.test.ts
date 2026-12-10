// FrmYotei list / date pull-down: getYoteiIchiran, getShukkaBiList, getShokiHyojiBi, selectHyojiBi, and the sample plans.
//   RULE-160 (default displayed date), RULE-013 (display form of the number "001-01"), RULE-141-style sample facts counted by hand
// Oracle: GetIchiran Y:398-410, GetShukkaBiList Y:413-416, ShowHizukeList Y:190-196, GetShokiHyojiBi Y:228-232, SK:67-70 (printf('%03d-%02d')),
// ShowSentakuGyo Y:309 (FormatSuchi(.., 2)), DbAccess.ToSuchiRetsu DA:230-252 (TEXT -> decimal, blank/NULL -> NULL), NC:140-143.
// Sample data: DbInitSample.cs:108-113 (contracts), :130-134 (mixes), :194-208 (plans).
//
// getYoteiIchiran row: yoteiSuryo is the text the screen shows for the quantity: FormatSuchi(decimal, 2) = fixed 2 decimals ("7" -> "7.00").
// Only values with <= 2 decimals are pinned (the rounding of more decimals is not decided by the source, see README).
import { describe, expect, it } from "vitest";
import { getShokiHyojiBi, getShukkaBiList, getYoteiIchiran, selectHyojiBi, type YoteiRow } from "../main/index";
import { NEW_DAY, insYotei, key, sampleDb, schemaDb } from "./support";

const K001 = "架空中央倉庫新築工事";
const K002 = "見本橋梁補修工事";
const K003 = "試験川護岸工事";
const K004 = "架空小学校体育館改築工事";
const K005 = "見本町集合住宅新築工事";
const K006 = "試験市浄水場機械基礎工事";
const A04163 = "普通 21-15-20 N";
const A05301 = "普通 30-15-20 N";
const B02418 = "早強 24-12-20 H";
const A02418 = "普通 24-18-20 N";
const A01808 = "普通 18-8-20 N";

function row(bi: string, no: number, eda: number, jikoku: string, kcd: string, genba: string, hno: string, yobi: string, suryo: string, biko: string): YoteiRow {
  const b = `${String(no).padStart(3, "0")}-${String(eda).padStart(2, "0")}`;
  return {
    shukkaBi: bi, shukkaNo: no, edaban: eda, yoteiBangou: b, kaishiJikoku: jikoku, keiyakuCd: kcd, genbaMei: genba,
    haigoNo: hno, yobikata: yobi, yoteiSuryo: suryo, biko,
  };
}

const DAY_0101: readonly YoteiRow[] = [
  row("2026-12-01", 1, 1, "08:20", "K001", K001, "A04163", A04163, "7.25", "基礎"),
  row("2026-12-01", 1, 2, "09:00", "K001", K001, "A02418", A02418, "9.50", "基礎"),
  row("2026-12-01", 2, 1, "09:45", "K005", K005, "A01808", A01808, "7.00", "土間"),
];

describe("getYoteiIchiran(db, shukkaBi): one day (Y:398-410)", () => {
  it("RULE-013 12/01 -> 3 rows ordered by No, branch; number shown as 001-01; names joined from the masters; quantity with 2 decimals", () => {
    expect(getYoteiIchiran(sampleDb(), "2026-12-01")).toEqual(DAY_0101);
  });

  it("RULE-013 12/02 -> K006 / K002 / K003, an empty remark stays ''", () => {
    expect(getYoteiIchiran(sampleDb(), "2026-12-02")).toEqual([
      row("2026-12-02", 1, 1, "08:00", "K006", K006, "A02418", A02418, "11.25", "機械基礎"),
      row("2026-12-02", 2, 1, "09:00", "K002", K002, "A05301", A05301, "6.00", ""),
      row("2026-12-02", 3, 1, "10:00", "K003", K003, "B02418", B02418, "4.00", "護岸基礎"),
    ]);
  });

  it("RULE-013 12/03 -> includes the 002-02 branch", () => {
    expect(getYoteiIchiran(sampleDb(), "2026-12-03")).toEqual([
      row("2026-12-03", 1, 1, "08:00", "K001", K001, "A04163", A04163, "11.00", "1階柱"),
      row("2026-12-03", 2, 1, "08:30", "K003", K003, "B02418", B02418, "5.00", "護岸天端"),
      row("2026-12-03", 2, 2, "13:00", "K003", K003, "A01808", A01808, "7.50", "管理道路"),
    ]);
  });

  it("RULE-013 12/04 and 12/07 (quantities 10.50, 9.75, 6.50, 6.00, 7.50)", () => {
    const db = sampleDb();
    expect(getYoteiIchiran(db, "2026-12-04")).toEqual([
      row("2026-12-04", 1, 1, "08:00", "K001", K001, "A04163", A04163, "10.50", "1階床"),
      row("2026-12-04", 2, 1, "09:30", "K004", K004, "A02418", A02418, "9.75", "1階床"),
      row("2026-12-04", 3, 1, "13:00", "K006", K006, "A05301", A05301, "6.50", "ポンプ室"),
    ]);
    expect(getYoteiIchiran(db, "2026-12-07")).toEqual([
      row("2026-12-07", 1, 1, "08:30", "K002", K002, "A05301", A05301, "6.00", "床版"),
      row("2026-12-07", 2, 1, "09:00", "K004", K004, "A02418", A02418, "9.75", "1階壁"),
      row("2026-12-07", 3, 1, "10:00", "K005", K005, "A01808", A01808, "7.50", "外構"),
    ]);
  });

  it("RULE-160 a day without plans -> []; the empty string (no date selected) -> [] (WHERE SHUKKA_BI = '')", () => {
    const db = sampleDb();
    expect(getYoteiIchiran(db, "2026-12-05")).toEqual([]);
    expect(getYoteiIchiran(db, "")).toEqual([]);
    expect(getYoteiIchiran(schemaDb(), "2026-12-01")).toEqual([]);
  });

  it("RULE-013 the day is matched exactly (no trim): ' 2026-12-01' -> []", () => {
    expect(getYoteiIchiran(sampleDb(), " 2026-12-01")).toEqual([]);
  });
});

describe("getYoteiIchiran(db, null): all plans (Y:407, `@SHUKKA_BI IS NULL`)", () => {
  it("RULE-013 null -> 15 sample plans ordered by date, No, branch", () => {
    const rows = getYoteiIchiran(sampleDb(), null);
    expect(rows.map((r) => `${r.shukkaBi} ${r.yoteiBangou}`)).toEqual([
      "2026-12-01 001-01", "2026-12-01 001-02", "2026-12-01 002-01",
      "2026-12-02 001-01", "2026-12-02 002-01", "2026-12-02 003-01",
      "2026-12-03 001-01", "2026-12-03 002-01", "2026-12-03 002-02",
      "2026-12-04 001-01", "2026-12-04 002-01", "2026-12-04 003-01",
      "2026-12-07 001-01", "2026-12-07 002-01", "2026-12-07 003-01",
    ]);
    expect(rows.slice(0, 3)).toEqual(DAY_0101);
  });

  it("RULE-013 empty T_YOTEI + null -> []", () => {
    expect(getYoteiIchiran(schemaDb(), null)).toEqual([]);
  });
});

describe("getYoteiIchiran: LEFT JOIN, ordering and number types on hand-made rows", () => {
  it("RULE-013 contract / mix missing from the masters -> genbaMei / yobikata are '' (LEFT JOIN + ToStr(NULL))", () => {
    const db = sampleDb();
    insYotei(db, key(NEW_DAY, 1, 1), "K999", "Z999", "5.00", "10:00", "x");
    expect(getYoteiIchiran(db, NEW_DAY)).toEqual([row(NEW_DAY, 1, 1, "10:00", "K999", "", "Z999", "", "5.00", "x")]);
  });

  it("RULE-013 NULL columns come back as '' (codes, time, remark) and NULL quantity as '' (FormatSuchi(null) = '')", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 1, 1), null, null, null, null, null);
    expect(getYoteiIchiran(db, NEW_DAY)).toEqual([row(NEW_DAY, 1, 1, "", "", "", "", "", "", "")]);
  });

  it("RULE-013 numbers are real numbers and the order is numeric: No 2 before 10, branch 2 before 10", () => {
    const db = schemaDb();
    for (const [no, eda] of [[10, 1], [2, 10], [2, 2], [1, 1]] as const) insYotei(db, key(NEW_DAY, no, eda), "K1", "H1");
    const rows = getYoteiIchiran(db, NEW_DAY);
    expect(rows.map((r) => [r.shukkaNo, r.edaban, r.yoteiBangou])).toEqual([
      [1, 1, "001-01"], [2, 2, "002-02"], [2, 10, "002-10"], [10, 1, "010-01"],
    ]);
  });

  it.each([["7", "7.00"], ["7.5", "7.50"], ["7.50", "7.50"], ["0.01", "0.01"], ["999.99", "999.99"], ["12", "12.00"], [" 3.5 ", "3.50"]])(
    "RULE-047 stored quantity '%s' is shown as '%s' (ToSuchiRetsu then FormatSuchi(.., 2))",
    (stored, shown) => {
      const db = schemaDb();
      insYotei(db, key(NEW_DAY, 1, 1), "K1", "H1", stored);
      expect(getYoteiIchiran(db, NEW_DAY)[0]?.yoteiSuryo).toBe(shown);
    },
  );

  it("RULE-013 a blank stored quantity ('') is NULL for the grid -> ''", () => {
    const db = schemaDb();
    insYotei(db, key(NEW_DAY, 1, 1), "K1", "H1", "");
    expect(getYoteiIchiran(db, NEW_DAY)[0]?.yoteiSuryo).toBe("");
  });
});

describe("getShukkaBiList (Y:413-416)", () => {
  it("RULE-160 sample -> the 5 plan days, newest first", () => {
    expect(getShukkaBiList(sampleDb())).toEqual(["2026-12-07", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01"]);
  });

  it("RULE-160 DISTINCT: many plans on one day give one entry; empty table -> []", () => {
    const db = schemaDb();
    expect(getShukkaBiList(db)).toEqual([]);
    insYotei(db, key(NEW_DAY, 1, 1), "K1", "H1");
    insYotei(db, key(NEW_DAY, 1, 2), "K1", "H2");
    insYotei(db, key(NEW_DAY, 2, 1), "K2", "H1");
    expect(getShukkaBiList(db)).toEqual([NEW_DAY]);
  });

  it("RULE-160 a newly planned later day appears first; an earlier day sorts in place", () => {
    const db = sampleDb();
    insYotei(db, key("2026-12-09", 1, 1), "K1", "H1");
    insYotei(db, key("2026-11-30", 1, 1), "K1", "H1");
    expect(getShukkaBiList(db)).toEqual(["2026-12-09", "2026-12-07", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01", "2026-11-30"]);
  });
});

describe("getShokiHyojiBi(list, today) (Y:228-232, RULE-160)", () => {
  const LIST = ["2026-12-07", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01"];

  it.each([
    ["today is in the list (middle)", LIST, "2026-12-03", "2026-12-03"],
    ["today is the newest", LIST, "2026-12-07", "2026-12-07"],
    ["today is the oldest", LIST, "2026-12-01", "2026-12-01"],
    ["today is not in the list but between days -> first (newest)", LIST, "2026-12-05", "2026-12-07"],
    ["today is after every day -> first (newest)", LIST, "2026-12-09", "2026-12-07"],
    ["today is before every day -> first (newest), NOT the closest", LIST, "2026-11-01", "2026-12-07"],
    ["empty list -> ''", [], "2026-12-09", ""],
    ["single entry that is not today", ["2026-12-04"], "2026-12-09", "2026-12-04"],
  ])("RULE-160 %s", (_l, list, today, expected) => {
    expect(getShokiHyojiBi(list, today)).toBe(expected);
  });

  it("RULE-160 first means FIRST of the given list, not the maximum (the list is trusted to be newest first)", () => {
    expect(getShokiHyojiBi(["2026-12-01", "2026-12-07"], "2026-12-09")).toBe("2026-12-01");
  });
});

describe("selectHyojiBi(list, wanted, today) (ShowHizukeList Y:190-196: wanted if it is in the list, else the initial day)", () => {
  const LIST = ["2026-12-07", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01"];

  it.each([
    ["RULE-160 null (Load) -> initial day (today in the list)", null, "2026-12-02", "2026-12-02"],
    ["RULE-160 null (Load) -> initial day (today not in the list: newest)", null, "2026-12-09", "2026-12-07"],
    ["RULE-160 after a register: that day if present", "2026-12-03", "2026-12-09", "2026-12-03"],
    ["RULE-160 after a delete that emptied the day: wanted day is gone -> initial day", "2026-12-05", "2026-12-09", "2026-12-07"],
    ["RULE-160 wanted '' (nothing was selected) is not in the list -> initial day", "", "2026-12-04", "2026-12-04"],
    ["RULE-160 wanted is matched exactly (no trim)", " 2026-12-03", "2026-12-09", "2026-12-07"],
  ])("%s", (_l, wanted, today, expected) => {
    expect(selectHyojiBi(LIST, wanted, today)).toBe(expected);
  });

  it("RULE-160 empty list -> ''", () => {
    expect(selectHyojiBi([], "2026-12-03", "2026-12-04")).toBe("");
    expect(selectHyojiBi([], null, "2026-12-04")).toBe("");
  });
});

describe("sample plan facts counted by hand (DbInitSample.cs:194-208)", () => {
  it("RULE-013 15 plans: 3 per day on 5 days; Nos restart at 1 each day; branches only on 12/01 (K001) and 12/03 (K003)", () => {
    const db = sampleDb();
    const all = getYoteiIchiran(db, null);
    expect(all).toHaveLength(15);
    for (const day of getShukkaBiList(db)) expect(all.filter((r) => r.shukkaBi === day)).toHaveLength(3);
    expect(all.filter((r) => r.edaban > 1).map((r) => `${r.shukkaBi} ${r.yoteiBangou} ${r.keiyakuCd}`)).toEqual([
      "2026-12-01 001-02 K001", "2026-12-03 002-02 K003",
    ]);
    expect(all.filter((r) => r.shukkaNo === 1 && r.edaban === 1)).toHaveLength(5);
  });

  it("RULE-047 the 15 quantities sum to 118.50 (hand sum: 7.25+9.50+7.00+11.25+6.00+4.00+11.00+5.00+7.50+10.50+9.75+6.50+6.00+9.75+7.50)", () => {
    const cents = getYoteiIchiran(sampleDb(), null).reduce((a, r) => a + Math.round(Number(r.yoteiSuryo) * 100), 0);
    expect(cents).toBe(11850);
  });
});
