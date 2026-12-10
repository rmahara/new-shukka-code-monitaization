// FrmJisseki reads: getJissekiIchiran (grid), getYoteiList (plan combo), getSaishinShukkaBi / getShokiShukkaBi (date on open).
//   RULE-163 (default date on open), RULE-135 (contract / mix shown are the slip's / plan's), RULE-001 (numbers as shown)
// Oracle: GetYoteiList FD:20-30, GetIchiran FD:37-48, GetSaishinShukkaBi FD:51-54, ShokiHyoji F:234-239, ShowSentakuGyo F:366-384 (FormatSuchi 2 digits),
// GamenUtil.ToHizuke GU:243-252. Sample data: Common/DbInitSample.cs:104-113 (contracts), 190-218 (plans), 244-284 (slips).
// '　' in the combo text is U+3000 (FD:24, checked by code point); the text is  {No-枝番}U+3000{契約}' '{現場名}U+3000{配合}.
import { describe, expect, it } from "vitest";
import { getJissekiIchiran, getSaishinShukkaBi, getShokiShukkaBi, getYoteiList } from "../main/index";
import { D01, D02, D03, D04, D07, Z, dk, insJisseki, insKeiyaku, insYotei, sampleDb, schemaDb } from "./support";

const CONTRACTS: Record<string, readonly [string, string]> = {
  K001: ["架空開発株式会社", "架空中央倉庫新築工事"],
  K002: ["見本工務店", "見本橋梁補修工事"],
  K003: ["試験土木株式会社", "試験川護岸工事"],
  K004: ["架空建設株式会社", "架空小学校体育館改築工事"],
  K005: ["見本ハウス株式会社", "見本町集合住宅新築工事"],
  K006: ["試験設備工業株式会社", "試験市浄水場機械基礎工事"],
};

/** Expected grid row of a sample slip, from the literal slip data (contract / mix come from its plan). */
function row(
  bi: string,
  no: number,
  eda: number,
  ruikei: number,
  tojitsu: number,
  keiyaku: string,
  haigo: string,
  shaBan: string,
  seizo: string,
  hatsu: string,
) {
  const [sekosha, genba] = CONTRACTS[keiyaku] ?? ["", ""];
  return {
    key: dk(bi, no, eda, ruikei),
    yoteiBangou: `${String(no).padStart(3, "0")}-${String(eda).padStart(2, "0")}`,
    denpyoNo: String(ruikei),
    tojitsuRuikeiDaisu: String(tojitsu),
    keiyakuCd: keiyaku,
    sekoshaMei: sekosha,
    genbaMei: genba,
    haigoNo: haigo,
    shaBan,
    seizoRyo: seizo,
    seizoRyoHyoji: seizo,
    hatsuJikoku: hatsu,
  };
}

describe("getJissekiIchiran: sample 12/07 (the date the screen opens on)", () => {
  it("RULE-001 + RULE-135 7 slips in departure-time order with contract names from M_KEIYAKU (spec table, DS:277-283)", () => {
    expect(getJissekiIchiran(sampleDb(), D07)).toEqual([
      row(D07, 1, 1, 1, 1, "K002", "A05301", "615", "3.00", "08:30"),
      row(D07, 2, 1, 1, 2, "K004", "A02418", "208", "4.00", "09:00"),
      row(D07, 1, 1, 2, 3, "K002", "A05301", "889", "3.00", "09:10"),
      row(D07, 2, 1, 2, 4, "K004", "A02418", "263", "3.75", "09:30"),
      row(D07, 3, 1, 1, 5, "K005", "A01808", "157", "4.00", "10:00"),
      row(D07, 2, 1, 3, 6, "K004", "A02418", "540", "2.00", "10:15"),
      row(D07, 3, 1, 2, 7, "K005", "A01808", "702", "3.50", "10:30"),
    ]);
  });

  it("RULE-001 12/07 literal first row: 08:30 / 001-01 / No 1 / 615 / 見本工務店 / 見本橋梁補修工事 / A05301 / 3.00 / count 1", () => {
    const first = getJissekiIchiran(sampleDb(), D07)[0];
    expect(first).toMatchObject({
      hatsuJikoku: "08:30",
      yoteiBangou: "001-01",
      denpyoNo: "1",
      shaBan: "615",
      sekoshaMei: "見本工務店",
      genbaMei: "見本橋梁補修工事",
      haigoNo: "A05301",
      seizoRyoHyoji: "3.00",
      tojitsuRuikeiDaisu: "1",
    });
  });
});

describe("getJissekiIchiran: every sample date (hatsu yoteiBangou-No tCount; counts 1..n in the order shown)", () => {
  const project = (db: ReturnType<typeof sampleDb>, bi: string) =>
    getJissekiIchiran(db, bi).map((r) => `${r.hatsuJikoku} ${r.yoteiBangou}-${r.denpyoNo} t${r.tojitsuRuikeiDaisu}`);

  it.each([
    [D01, ["08:20 001-01-1 t1", "08:42 001-01-2 t2", "09:00 001-02-1 t3", "09:30 001-02-2 t4", "09:45 002-01-1 t5", "10:00 001-02-3 t6", "10:15 002-01-2 t7"]],
    [D02, ["08:00 001-01-1 t1", "08:30 001-01-2 t2", "09:10 002-01-1 t3", "09:22 001-01-3 t4", "09:40 002-01-2 t5", "10:05 003-01-1 t6", "10:35 003-01-2 t7"]],
    [D03, ["08:00 001-01-1 t1", "08:30 002-01-1 t2", "08:45 001-01-2 t3", "09:05 002-01-2 t4", "09:20 001-01-3 t5", "13:00 002-02-1 t6", "13:30 002-02-2 t7"]],
    [D04, ["08:00 001-01-1 t1", "08:25 001-01-2 t2", "08:50 001-01-3 t3", "09:30 002-01-1 t4", "09:55 002-01-2 t5", "10:20 002-01-3 t6", "13:00 003-01-1 t7", "13:25 003-01-2 t8"]],
  ])("RULE-001 sample %s", (bi, expected) => {
    expect(project(sampleDb(), bi)).toEqual(expected);
  });

  it("RULE-001 12/01 contracts and mixes: 001-01 K001/A04163, 001-02 K001/A02418, 002-01 K005/A01808 (copied from the plans)", () => {
    const rows = getJissekiIchiran(sampleDb(), D01);
    expect(rows.map((r) => `${r.yoteiBangou} ${r.keiyakuCd} ${r.haigoNo}`)).toEqual([
      "001-01 K001 A04163",
      "001-01 K001 A04163",
      "001-02 K001 A02418",
      "001-02 K001 A02418",
      "002-01 K005 A01808",
      "001-02 K001 A02418",
      "002-01 K005 A01808",
    ]);
  });

  it("RULE-001 a date without slips -> empty list; only the asked date is returned", () => {
    const db = sampleDb();
    expect(getJissekiIchiran(db, "2026-12-05")).toEqual([]);
    expect(getJissekiIchiran(db, D04)).toHaveLength(8);
  });
});

describe("getJissekiIchiran: ordering and formats on custom data (FD:46)", () => {
  it("RULE-001 same time -> shukkaNo, then edaban, then slip number ascending (numeric)", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 10, 1, 1), { hatsu: "09:00" });
    insJisseki(db, dk(D07, 2, 1, 1), { hatsu: "09:00" });
    insJisseki(db, dk(D07, 1, 2, 1), { hatsu: "09:00" });
    insJisseki(db, dk(D07, 1, 1, 10), { hatsu: "09:00" });
    insJisseki(db, dk(D07, 1, 1, 2), { hatsu: "09:00" });
    expect(getJissekiIchiran(db, D07).map((r) => `${r.yoteiBangou}-${r.denpyoNo}`)).toEqual([
      "001-01-2",
      "001-01-10",
      "001-02-1",
      "002-01-1",
      "010-01-1",
    ]);
  });

  it("RULE-001 times sort as text: 09:59 < 10:00; an unset (NULL) time sorts first", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { hatsu: "10:00" });
    insJisseki(db, dk(D07, 1, 1, 2), { hatsu: "09:59" });
    insJisseki(db, dk(D07, 1, 1, 3), { hatsu: null });
    expect(getJissekiIchiran(db, D07).map((r) => r.denpyoNo)).toEqual(["3", "2", "1"]);
  });

  it("RULE-135 a contract missing from M_KEIYAKU -> contract code kept, names empty (LEFT JOIN)", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { keiyaku: "X999" });
    expect(getJissekiIchiran(db, D07)[0]).toMatchObject({ keiyakuCd: "X999", sekoshaMei: "", genbaMei: "" });
  });

  it("RULE-135 NULL contract / mix / vehicle / time / count -> empty strings (DbAccess.ToStr)", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { keiyaku: null, haigo: null, shaBan: null, seizo: null, hatsu: null, tojitsu: null });
    expect(getJissekiIchiran(db, D07)[0]).toEqual({
      key: dk(D07, 1, 1, 1),
      yoteiBangou: "001-01",
      denpyoNo: "1",
      tojitsuRuikeiDaisu: "",
      keiyakuCd: "",
      sekoshaMei: "",
      genbaMei: "",
      haigoNo: "",
      shaBan: "",
      seizoRyo: "",
      seizoRyoHyoji: "",
      hatsuJikoku: "",
    });
  });

  it.each([
    ["3", "3.00"],
    ["1.5", "1.50"],
    ["01.50", "1.50"],
    ["3.75", "3.75"],
    ["0.05", "0.05"],
    ["99.99", "99.99"],
  ])("RULE-001 stored volume '%s' is shown with 2 decimals as '%s' (FormatSuchi(value, 2), F:381)", (stored, shown) => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { seizo: stored });
    expect(getJissekiIchiran(db, D07)[0]?.seizoRyoHyoji).toBe(shown);
  });

  it("RULE-135 the contract name follows the master at display time (slip keeps only the code)", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "甲建設", "甲現場");
    insJisseki(db, dk(D07, 1, 1, 1), { keiyaku: "K001" });
    expect(getJissekiIchiran(db, D07)[0]).toMatchObject({ sekoshaMei: "甲建設", genbaMei: "甲現場" });
    db.prepare("UPDATE M_KEIYAKU SET SEKOSHA_MEI = '乙建設', GENBA_MEI = '乙現場'").run();
    expect(getJissekiIchiran(db, D07)[0]).toMatchObject({ keiyakuCd: "K001", sekoshaMei: "乙建設", genbaMei: "乙現場" });
  });

  it("RULE-001 a contract with NULL names -> empty names", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", null, null);
    insJisseki(db, dk(D07, 1, 1, 1), { keiyaku: "K001" });
    expect(getJissekiIchiran(db, D07)[0]).toMatchObject({ keiyakuCd: "K001", sekoshaMei: "", genbaMei: "" });
  });
});

describe("getYoteiList: plan combo of a date (FD:20-30)", () => {
  it("RULE-135 sample 12/07 -> 3 plans, text = No-枝番 U+3000 contract ' ' site U+3000 mix (spec example)", () => {
    expect(getYoteiList(sampleDb(), D07)).toEqual([
      { yoteiBangou: "001-01", hyoji: `001-01${Z}K002 見本橋梁補修工事${Z}A05301`, keiyakuCd: "K002", haigoNo: "A05301" },
      { yoteiBangou: "002-01", hyoji: `002-01${Z}K004 架空小学校体育館改築工事${Z}A02418`, keiyakuCd: "K004", haigoNo: "A02418" },
      { yoteiBangou: "003-01", hyoji: `003-01${Z}K005 見本町集合住宅新築工事${Z}A01808`, keiyakuCd: "K005", haigoNo: "A01808" },
    ]);
  });

  it("RULE-135 sample 12/01 -> 001-01, 001-02 (same contract, different mix), 002-01", () => {
    expect(getYoteiList(sampleDb(), D01).map((p) => [p.yoteiBangou, p.hyoji, p.keiyakuCd, p.haigoNo])).toEqual([
      ["001-01", `001-01${Z}K001 架空中央倉庫新築工事${Z}A04163`, "K001", "A04163"],
      ["001-02", `001-02${Z}K001 架空中央倉庫新築工事${Z}A02418`, "K001", "A02418"],
      ["002-01", `002-01${Z}K005 見本町集合住宅新築工事${Z}A01808`, "K005", "A01808"],
    ]);
  });

  it.each([
    [D02, ["001-01", "002-01", "003-01"]],
    [D03, ["001-01", "002-01", "002-02"]],
    [D04, ["001-01", "002-01", "003-01"]],
  ])("RULE-135 sample %s plan numbers in order", (bi, expected) => {
    expect(getYoteiList(sampleDb(), bi).map((p) => p.yoteiBangou)).toEqual(expected);
  });

  it("RULE-060 a date without plans -> empty list (the screen then shows the 'no plan' message)", () => {
    expect(getYoteiList(sampleDb(), "2026-12-05")).toEqual([]);
  });

  it("RULE-135 ordered by shukkaNo then edaban NUMERICALLY, formatted 3 + 2 digits: 2, 9, 10 -> 002, 009, 010; edaban 2 < 10", () => {
    const db = schemaDb();
    insYotei(db, D07, 10, 1, "K001", "H001");
    insYotei(db, D07, 2, 10, "K001", "H001");
    insYotei(db, D07, 9, 1, "K001", "H001");
    insYotei(db, D07, 2, 2, "K001", "H001");
    expect(getYoteiList(db, D07).map((p) => p.yoteiBangou)).toEqual(["002-02", "002-10", "009-01", "010-01"]);
  });

  it("RULE-135 a contract not in the master -> site name empty: '001-01' U+3000 'X999' ' ' '' U+3000 'H1'", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "X999", "H1");
    expect(getYoteiList(db, D07)).toEqual([{ yoteiBangou: "001-01", hyoji: `001-01${Z}X999 ${Z}H1`, keiyakuCd: "X999", haigoNo: "H1" }]);
  });

  it("RULE-135 NULL contract and mix -> empty parts, codes empty strings", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, null, null);
    expect(getYoteiList(db, D07)).toEqual([{ yoteiBangou: "001-01", hyoji: `001-01${Z} ${Z}`, keiyakuCd: "", haigoNo: "" }]);
  });

  it("RULE-135 a master site name that is NULL -> empty", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "甲", null);
    insYotei(db, D07, 1, 1, "K001", "H1");
    expect(getYoteiList(db, D07)[0]?.hyoji).toBe(`001-01${Z}K001 ${Z}H1`);
  });
});

describe("getSaishinShukkaBi / getShokiShukkaBi: the date shown on open (F:238, FD:51-54)", () => {
  it("RULE-163 sample -> latest slip date 2026-12-07", () => {
    expect(getSaishinShukkaBi(sampleDb())).toBe("2026-12-07");
  });

  it("RULE-163 no slip at all -> empty string", () => {
    expect(getSaishinShukkaBi(schemaDb())).toBe("");
  });

  it("RULE-163 on open the date is the latest slip date, whatever 'today' is", () => {
    expect(getShokiShukkaBi(sampleDb(), "2026-12-09")).toBe("2026-12-07");
    expect(getShokiShukkaBi(sampleDb(), "2030-01-01")).toBe("2026-12-07");
  });

  it("RULE-163 no slip -> today (the argument)", () => {
    expect(getShokiShukkaBi(schemaDb(), "2026-12-09")).toBe("2026-12-09");
  });

  it("RULE-163 plans are NOT looked at: a plan on 12/20 does not move the date (answer to the RULE-163 question; spec U-10)", () => {
    const db = sampleDb();
    insYotei(db, "2026-12-20", 1, 1, "K001", "H001");
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-07");
  });

  it("RULE-163 plans only (no slip) -> today", () => {
    const db = schemaDb();
    insYotei(db, "2026-12-20", 1, 1, "K001", "H001");
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-09");
  });

  it("RULE-163 the max is the text max of SHUKKA_BI: a later slip moves the date", () => {
    const db = sampleDb();
    insJisseki(db, dk("2026-12-10", 1, 1, 1));
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-10");
  });

  it("RULE-163 a stored max that is not a real date ('2026-13-45') -> today (ToHizuke null, GU:243-252)", () => {
    const db = schemaDb();
    insJisseki(db, dk("2026-13-45", 1, 1, 1));
    expect(getShokiShukkaBi(db, "2026-12-09")).toBe("2026-12-09");
  });
});
