// FrmKeiyaku register flow: getKeiyakuIchiran, checkShinkiJufuku, kakuninTorokuKeiyaku, saveKeiyaku.
//   RULE-122 (new vs update decided by screen state + duplicate guard), RULE-084 (checks run first, values are trimmed)
// Oracle: C# read by hand: btnToroku_Click KC:90-118, CheckShinkiJufuku KC:228-238, GetInputData KC:260-271,
// GetIchiran KC:278-282, IsSonzai KC:285-289, SaveKeiyaku KC:296-319. Sample data: Common/DbInitSample.cs:104-123.
import { describe, expect, it } from "vitest";
import {
  checkShinkiJufuku,
  getKeiyakuIchiran,
  kakuninTorokuKeiyaku,
  saveKeiyaku,
  type KeiyakuInput,
  type KeiyakuRow,
} from "../main/index";
import { countKeiyaku, insKeiyaku, rawRow, sampleDb, schemaDb, snapshotKeiyaku, valid } from "./support";

const IDEOGRAPHIC_SPACE = "　";

// KC:277-282: SELECT ... ORDER BY KEIYAKU_CD. Sample rows are DbInitSample.cs:108-113 (BIKO "" is stored as "").
const SAMPLE_ROWS: readonly KeiyakuRow[] = [
  { keiyakuCd: "K001", sekoshaMei: "架空開発株式会社", genbaMei: "架空中央倉庫新築工事", genbaJusho: "架空県架空市港町5-6-7", tel: "000-777-8888", biko: "" },
  { keiyakuCd: "K002", sekoshaMei: "見本工務店", genbaMei: "見本橋梁補修工事", genbaJusho: "架空県見本町大字見本45", tel: "000-333-4444", biko: "午前のみ受入" },
  { keiyakuCd: "K003", sekoshaMei: "試験土木株式会社", genbaMei: "試験川護岸工事", genbaJusho: "架空県試験市川端7-8", tel: "000-555-6666", biko: "" },
  { keiyakuCd: "K004", sekoshaMei: "架空建設株式会社", genbaMei: "架空小学校体育館改築工事", genbaJusho: "架空県架空市緑町2-3-4", tel: "000-222-1111", biko: "ポンプ車打設" },
  { keiyakuCd: "K005", sekoshaMei: "見本ハウス株式会社", genbaMei: "見本町集合住宅新築工事", genbaJusho: "架空県見本町本郷12-1", tel: "000-444-9999", biko: "" },
  { keiyakuCd: "K006", sekoshaMei: "試験設備工業株式会社", genbaMei: "試験市浄水場機械基礎工事", genbaJusho: "架空県試験市水口3-21", tel: "000-666-2222", biko: "場内速度10km/h" },
];

const DUP_K001 = {
  field: "keiyakuCd",
  message: "契約コード K001 はすでに登録されています。\nその契約を直すときは、一覧から選んでください。",
};

describe("getKeiyakuIchiran (KC:278-282)", () => {
  it("RULE-122 sample DB -> 6 rows K001..K006 with the 6 columns as strings", () => {
    expect(getKeiyakuIchiran(sampleDb())).toEqual(SAMPLE_ROWS);
  });

  it("RULE-122 empty table -> empty list", () => {
    expect(getKeiyakuIchiran(schemaDb())).toEqual([]);
  });

  it("RULE-122 NULL columns come back as empty strings (DbAccess.ToStr, KC:203-209)", () => {
    const db = schemaDb();
    insKeiyaku(db, "N001", null, null, null, null, null);
    expect(getKeiyakuIchiran(db)).toEqual([
      { keiyakuCd: "N001", sekoshaMei: "", genbaMei: "", genbaJusho: "", tel: "", biko: "" },
    ]);
  });

  it("RULE-122 order is BINARY on the code: '-' < digits < upper < lower; 'K001' < 'K01' < 'K010' (no natural/case-insensitive sort)", () => {
    const db = schemaDb();
    // Inserted in a scrambled order on purpose.
    for (const cd of ["z", "K010", "a1", "K01", "Z", "10", "B1", "-1", "K001"]) {
      insKeiyaku(db, cd, "S", "G");
    }
    expect(getKeiyakuIchiran(db).map((r) => r.keiyakuCd)).toEqual(["-1", "10", "B1", "K001", "K01", "K010", "Z", "a1", "z"]);
  });
});

describe("checkShinkiJufuku (KC:228-238)", () => {
  it("RULE-122 new + code already registered -> 2-line message joined with LF, focus keiyakuCd", () => {
    expect(checkShinkiJufuku(sampleDb(), "K001", true)).toEqual(DUP_K001);
  });

  it("RULE-122 new + code not registered -> null", () => {
    expect(checkShinkiJufuku(sampleDb(), "K010", true)).toBeNull();
  });

  it("RULE-122 update state + code registered -> null (the guard only applies to new entry)", () => {
    expect(checkShinkiJufuku(sampleDb(), "K001", false)).toBeNull();
  });

  it("RULE-122 update state + code not registered -> null", () => {
    expect(checkShinkiJufuku(sampleDb(), "K010", false)).toBeNull();
  });

  it("RULE-122 the code is trimmed before lookup and in the message (KC:230)", () => {
    expect(checkShinkiJufuku(sampleDb(), `  K001${IDEOGRAPHIC_SPACE}`, true)).toEqual(DUP_K001);
  });

  it("RULE-122 lookup is exact BINARY match: 'k001' is not 'K001' -> null (SQLite default collation, M_KEIYAKU has no COLLATE)", () => {
    expect(checkShinkiJufuku(sampleDb(), "k001", true)).toBeNull();
  });

  it("RULE-122 empty table + new -> null", () => {
    expect(checkShinkiJufuku(schemaDb(), "K001", true)).toBeNull();
  });
});

describe("kakuninTorokuKeiyaku (KC:94-103)", () => {
  it("RULE-122 new + free code -> confirm text with 追加", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid(), true)).toEqual({
      ok: true,
      confirmMessage: "契約コード K010 を追加します。よろしいですか？",
    });
  });

  it("RULE-122 update + registered code -> confirm text with 更新", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: "K001" }), false)).toEqual({
      ok: true,
      confirmMessage: "契約コード K001 を更新します。よろしいですか？",
    });
  });

  it("RULE-122 update + code NOT in the table -> still 更新 (no existence check in update state)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: "K010" }), false)).toEqual({
      ok: true,
      confirmMessage: "契約コード K010 を更新します。よろしいですか？",
    });
  });

  it("RULE-122 new + registered code -> duplicate error (not a confirm)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: "K001" }), true)).toEqual({ ok: false, error: DUP_K001 });
  });

  it("RULE-122 confirm text uses the TRIMMED code (GetInputData KC:264)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: " K010 " }), true)).toEqual({
      ok: true,
      confirmMessage: "契約コード K010 を追加します。よろしいですか？",
    });
  });

  it("RULE-084 field check error comes back as is (InputCheck first)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ sekoshaMei: "" }), true)).toEqual({
      ok: false,
      error: { field: "sekoshaMei", message: "施工者名を入力してください。" },
    });
  });

  it("RULE-084 + RULE-122 field error AND duplicate code -> the field error wins (KC:94: InputCheck before CheckShinkiJufuku)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: "K001", genbaMei: "" }), true)).toEqual({
      ok: false,
      error: { field: "genbaMei", message: "現場名を入力してください。" },
    });
  });

  it("RULE-084 update state still checks the code format (KC:94,217: CheckCode runs in update state too)", () => {
    expect(kakuninTorokuKeiyaku(sampleDb(), valid({ keiyakuCd: "K 001" }), false)).toEqual({
      ok: false,
      error: { field: "keiyakuCd", message: "契約コードは半角英数字とハイフンで入力してください。" },
    });
  });

  it("RULE-122 does not write anything", () => {
    const db = sampleDb();
    const before = snapshotKeiyaku(db);
    kakuninTorokuKeiyaku(db, valid(), true);
    kakuninTorokuKeiyaku(db, valid({ keiyakuCd: "K001" }), false);
    expect(snapshotKeiyaku(db)).toBe(before);
  });
});

describe("saveKeiyaku: new INSERT (KC:306-317)", () => {
  it("RULE-122 new + free code -> ok with the code, one row added, all six columns stored", () => {
    const db = sampleDb();
    const input = valid({ genbaJusho: "架空県新設市中央1-2-3", tel: "000-111-2222", biko: "午前のみ" });

    const result = saveKeiyaku(db, input, true);

    expect(result).toEqual({ ok: true, keiyakuCd: "K010" });
    expect(countKeiyaku(db)).toBe(7);
    expect(rawRow(db, "K010")).toEqual({
      KEIYAKU_CD: "K010",
      SEKOSHA_MEI: "新設建設株式会社",
      GENBA_MEI: "新設庁舎改修工事",
      GENBA_JUSHO: "架空県新設市中央1-2-3",
      TEL: "000-111-2222",
      BIKO: "午前のみ",
    });
    expect(getKeiyakuIchiran(db).map((r) => r.keiyakuCd)).toEqual(["K001", "K002", "K003", "K004", "K005", "K006", "K010"]);
  });

  it("RULE-084 values are stored TRIMMED (KC:264-269) and the returned code is trimmed", () => {
    const db = schemaDb();
    const input: KeiyakuInput = {
      keiyakuCd: "  K010  ",
      sekoshaMei: ` 新設建設${IDEOGRAPHIC_SPACE}`,
      genbaMei: "\t新設工事\n",
      genbaJusho: "  架空県新設市  ",
      tel: " 000-111-2222 ",
      biko: `${IDEOGRAPHIC_SPACE}備考${IDEOGRAPHIC_SPACE}`,
    };

    const result = saveKeiyaku(db, input, true);

    expect(result).toEqual({ ok: true, keiyakuCd: "K010" });
    expect(rawRow(db, "K010")).toEqual({
      KEIYAKU_CD: "K010",
      SEKOSHA_MEI: "新設建設",
      GENBA_MEI: "新設工事",
      GENBA_JUSHO: "架空県新設市",
      TEL: "000-111-2222",
      BIKO: "備考",
    });
  });

  it("RULE-084 inner spaces are kept as typed (Trim only touches both ends)", () => {
    const db = schemaDb();
    saveKeiyaku(db, valid({ sekoshaMei: `新設 建設${IDEOGRAPHIC_SPACE}本社` }), true);
    expect(rawRow(db, "K010")?.SEKOSHA_MEI).toBe(`新設 建設${IDEOGRAPHIC_SPACE}本社`);
  });

  it("RULE-122 empty / blank optional fields are stored as the empty string, NOT NULL (DbAccess.P, spec 2.1)", () => {
    const db = schemaDb();
    saveKeiyaku(db, valid({ genbaJusho: "", tel: "   ", biko: IDEOGRAPHIC_SPACE }), true);
    // toEqual distinguishes "" from null.
    expect(rawRow(db, "K010")).toEqual({
      KEIYAKU_CD: "K010",
      SEKOSHA_MEI: "新設建設株式会社",
      GENBA_MEI: "新設庁舎改修工事",
      GENBA_JUSHO: "",
      TEL: "",
      BIKO: "",
    });
  });

  it("RULE-122 case differs -> a different code: 'k001' is inserted next to 'K001' (BINARY)", () => {
    const db = sampleDb();
    expect(saveKeiyaku(db, valid({ keiyakuCd: "k001" }), true)).toEqual({ ok: true, keiyakuCd: "k001" });
    expect(countKeiyaku(db)).toBe(7);
    expect(rawRow(db, "K001")?.SEKOSHA_MEI).toBe("架空開発株式会社");
  });

  it("RULE-122 does not change the input object", () => {
    const input = Object.freeze(valid({ keiyakuCd: " K010 " }));
    expect(saveKeiyaku(schemaDb(), input, true)).toEqual({ ok: true, keiyakuCd: "K010" });
    expect(input.keiyakuCd).toBe(" K010 ");
  });
});

describe("saveKeiyaku: UPDATE (existing code, update state)", () => {
  it("RULE-122 update + registered code -> the five non-key columns are replaced, code unchanged, row count unchanged", () => {
    const db = sampleDb();
    const input = valid({
      keiyakuCd: "K002",
      sekoshaMei: "見本工務店新社",
      genbaMei: "見本橋梁補修工事（二期）",
      genbaJusho: "架空県見本町大字見本46",
      tel: "000-333-5555",
      biko: "午後も受入",
    });

    const result = saveKeiyaku(db, input, false);

    expect(result).toEqual({ ok: true, keiyakuCd: "K002" });
    expect(countKeiyaku(db)).toBe(6);
    expect(rawRow(db, "K002")).toEqual({
      KEIYAKU_CD: "K002",
      SEKOSHA_MEI: "見本工務店新社",
      GENBA_MEI: "見本橋梁補修工事（二期）",
      GENBA_JUSHO: "架空県見本町大字見本46",
      TEL: "000-333-5555",
      BIKO: "午後も受入",
    });
  });

  it("RULE-122 update leaves every other contract untouched", () => {
    const db = sampleDb();
    saveKeiyaku(db, valid({ keiyakuCd: "K002" }), false);
    const rows = getKeiyakuIchiran(db);
    expect(rows.filter((r) => r.keiyakuCd !== "K002")).toEqual(SAMPLE_ROWS.filter((r) => r.keiyakuCd !== "K002"));
  });

  it("RULE-122 update with blank optional fields overwrites existing values with the empty string (K002 biko '午前のみ受入' -> '')", () => {
    const db = sampleDb();
    saveKeiyaku(db, valid({ keiyakuCd: "K002", genbaJusho: "", tel: "", biko: "" }), false);
    expect(rawRow(db, "K002")).toEqual({
      KEIYAKU_CD: "K002",
      SEKOSHA_MEI: "新設建設株式会社",
      GENBA_MEI: "新設庁舎改修工事",
      GENBA_JUSHO: "",
      TEL: "",
      BIKO: "",
    });
  });

  it("RULE-122 update trims the values and the code used for the lookup", () => {
    const db = sampleDb();
    const result = saveKeiyaku(db, valid({ keiyakuCd: " K003 ", sekoshaMei: "  試験土木新社  " }), false);
    expect(result).toEqual({ ok: true, keiyakuCd: "K003" });
    expect(countKeiyaku(db)).toBe(6);
    expect(rawRow(db, "K003")?.SEKOSHA_MEI).toBe("試験土木新社");
  });

  it("RULE-122 update state but the row has disappeared -> INSERT (KC:306,309), row count +1", () => {
    const db = sampleDb();
    const result = saveKeiyaku(db, valid({ keiyakuCd: "K010" }), false);
    expect(result).toEqual({ ok: true, keiyakuCd: "K010" });
    expect(countKeiyaku(db)).toBe(7);
    expect(rawRow(db, "K010")?.SEKOSHA_MEI).toBe("新設建設株式会社");
  });

  it("RULE-084 update state still runs the full check: a stored code outside the rule (e.g. 'k_01') cannot be updated (KC:94,217)", () => {
    const db = schemaDb();
    insKeiyaku(db, "k_01", "旧施工者", "旧現場");
    const before = snapshotKeiyaku(db);

    const result = saveKeiyaku(db, valid({ keiyakuCd: "k_01", sekoshaMei: "変更後" }), false);

    expect(result).toEqual({
      ok: false,
      error: { field: "keiyakuCd", message: "契約コードは半角英数字とハイフンで入力してください。" },
    });
    expect(snapshotKeiyaku(db)).toBe(before);
  });
});

describe("saveKeiyaku: rejected before writing", () => {
  it("RULE-122 new + registered code -> { ok:false, error: duplicate }, DB unchanged (K001 keeps its values)", () => {
    const db = sampleDb();
    const before = snapshotKeiyaku(db);

    const result = saveKeiyaku(db, valid({ keiyakuCd: "K001", sekoshaMei: "上書きしてはいけない" }), true);

    expect(result).toEqual({ ok: false, error: DUP_K001 });
    expect(snapshotKeiyaku(db)).toBe(before);
    expect(rawRow(db, "K001")?.SEKOSHA_MEI).toBe("架空開発株式会社");
  });

  it("RULE-122 new + registered code, padded with spaces -> still the duplicate error with the trimmed code", () => {
    const db = sampleDb();
    expect(saveKeiyaku(db, valid({ keiyakuCd: " K001 " }), true)).toEqual({ ok: false, error: DUP_K001 });
    expect(countKeiyaku(db)).toBe(6);
  });

  it.each([
    ["required name empty", { sekoshaMei: "" }, { field: "sekoshaMei", message: "施工者名を入力してください。" }],
    ["code too long", { keiyakuCd: "K0123456789" }, { field: "keiyakuCd", message: "契約コードは 10 文字以内で入力してください。" }],
    ["phone charset", { tel: "03(1)2" }, { field: "tel", message: "電話は半角数字とハイフンで入力してください。" }],
    ["remarks too long", { biko: "あ".repeat(201) }, { field: "biko", message: "備考は 200 文字以内で入力してください。" }],
  ] as const)("RULE-084 %s -> { ok:false, error }, nothing written", (_label, over, error) => {
    const db = sampleDb();
    const before = snapshotKeiyaku(db);
    expect(saveKeiyaku(db, valid(over), true)).toEqual({ ok: false, error });
    expect(snapshotKeiyaku(db)).toBe(before);
  });

  it("RULE-084 + RULE-122 field error AND duplicate code -> the field error is returned", () => {
    const db = sampleDb();
    expect(saveKeiyaku(db, valid({ keiyakuCd: "K001", genbaMei: "" }), true)).toEqual({
      ok: false,
      error: { field: "genbaMei", message: "現場名を入力してください。" },
    });
  });

  // KC:302-305 throws InvalidOperationException("契約コード K001 はすでに登録されています。") inside RunInTransaction when
  // isShinki && the row exists. With saveKeiyaku re-running the duplicate check first (task spec), that branch cannot be reached from
  // the public API (single-process, synchronous DB). Not pinned until the question "Q1" of the report is answered.
  it.todo("RULE-122 pending Q1: new + registered code INSIDE the transaction -> throws Error('契約コード K001 はすでに登録されています。'), DB unchanged");
});
