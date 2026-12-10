// FrmYotei input check: validateYotei(db, input, sentakuKey) -> { field, message } | null, constants.
//   RULE-045 (7 checks in order, first error stops), RULE-046 (duplicate, new only), RULE-047 (planned quantity), RULE-108 (checks also run on update)
// Oracle: InputCheck Y:329-338, CheckJufuku Y:343-357, CheckYoteiSuryo Y:360-371, GamenUtil.Check* GU:106-130 / 92-99 / 64-71,
// NyuryokuCheck NC:25-65 (Trim before every test), CodeComboRendo.Kakutei/GetError CR:94-141 (code resolved against the master, case-insensitive fallback).
// Max lengths: FrmYotei.Designer.cs:110,128,155,182,201,219. Sample plans: DbInitSample.cs:194-208.
import { describe, expect, it } from "vitest";
import { YOTEI_LABELS, YOTEI_MAX_LENGTH, YOTEI_SURYO_KETA, validateYotei } from "../main/index";
import { IDEOGRAPHIC_SPACE, dupMessage, key, sampleDb, schemaDb, snapshot, valid } from "./support";

const MSG_DATE_REQUIRED = "出荷日を入力してください。";
const MSG_DATE_FORMAT = "出荷日は yyyy-MM-dd の形（例: 2026-12-01）で、年は 2000～2099 で入力してください。";
const MSG_SURYO_REQUIRED = "予定数量を入力してください。";
const MSG_SURYO_FORMAT = "予定数量は整数 3 桁、小数 2 桁以内の数値で入力してください。";
const MSG_SURYO_POSITIVE = "予定数量は 0 より大きい値を入力してください。";
const MSG_TIME_REQUIRED = "開始時刻を入力してください。";
const MSG_TIME_FORMAT = "開始時刻は HH:mm の形（例: 08:30）で入力してください。";
const MSG_BIKO = "備考は 200 文字以内で入力してください。";

describe("constants (Y:17-21, Designer MaxLength)", () => {
  it("RULE-047 quantity digits are 3 integer / 2 decimal; RULE-045 text limits", () => {
    expect(YOTEI_SURYO_KETA).toEqual({ seisu: 3, shosu: 2 });
    expect(YOTEI_MAX_LENGTH).toEqual({ shukkaBi: 10, keiyakuCd: 10, haigoNo: 10, yoteiSuryo: 6, kaishiJikoku: 5, biko: 200 });
    expect(YOTEI_LABELS).toEqual({
      shukkaBi: "出荷日", keiyakuCd: "契約コード", haigoNo: "配合番号", yoteiSuryo: "予定数量", kaishiJikoku: "開始時刻", biko: "備考",
    });
  });
});

describe("validateYotei: all valid", () => {
  it("RULE-045 a fully valid new plan -> null", () => {
    expect(validateYotei(sampleDb(), valid(), null)).toBeNull();
  });

  it("RULE-045 the check never writes", () => {
    const db = sampleDb();
    const before = snapshot(db);
    validateYotei(db, valid(), null);
    validateYotei(db, valid({ yoteiSuryo: "x" }), null);
    expect(snapshot(db)).toBe(before);
  });
});

describe("stage 1: shukkaBi (GU:106-114, NC:55-65)", () => {
  it.each([["empty", ""], ["spaces", "   "], ["U+3000", IDEOGRAPHIC_SPACE], ["tab/LF", "\t\n"]])(
    "RULE-045 blank (%s) -> required message, focus shukkaBi",
    (_l, v) => {
      expect(validateYotei(sampleDb(), valid({ shukkaBi: v }), null)).toEqual({ field: "shukkaBi", message: MSG_DATE_REQUIRED });
    },
  );

  it.each([
    ["slash", "2026/12/01"], ["no separators", "20261201"], ["nonexistent day (Nov 31)", "2026-11-31"], ["Feb 30", "2026-02-30"],
    ["Feb 29 in a non-leap year", "2026-02-29"], ["month 13", "2026-13-01"], ["month 00", "2026-00-10"], ["day 00", "2026-12-00"],
    ["year 1999 (below 2000)", "1999-12-31"], ["year 2100 (above 2099)", "2100-01-01"], ["letters", "abcd-ef-gh"], ["trailing text", "2026-12-01x"],
  ])("RULE-045 %s '%s' -> format message, focus shukkaBi", (_l, v) => {
    expect(validateYotei(sampleDb(), valid({ shukkaBi: v }), null)).toEqual({ field: "shukkaBi", message: MSG_DATE_FORMAT });
  });

  it.each([["2000-01-01"], ["2099-12-31"], ["2028-02-29"], [" 2026-12-08 "], [`${IDEOGRAPHIC_SPACE}2026-12-08${IDEOGRAPHIC_SPACE}`]])(
    "RULE-045 valid date '%s' (boundary years, leap day, surrounding blanks are trimmed) -> null",
    (v) => {
      expect(validateYotei(sampleDb(), valid({ shukkaBi: v }), null)).toBeNull();
    },
  );
});

describe("stage 2: keiyakuCd (CR:94-141 Kakutei + GetError)", () => {
  it.each([["empty", ""], ["spaces", "  "], ["U+3000", IDEOGRAPHIC_SPACE]])(
    "RULE-045 blank (%s) -> 'enter or choose', focus keiyakuCd",
    (_l, v) => {
      expect(validateYotei(sampleDb(), valid({ keiyakuCd: v }), null)).toEqual({
        field: "keiyakuCd", message: "契約コードを入力するか、一覧から選んでください。",
      });
    },
  );

  it("RULE-045 code not in M_KEIYAKU -> '未登録の契約コードです（{trimmed input}）。'", () => {
    expect(validateYotei(sampleDb(), valid({ keiyakuCd: " K999 " }), null)).toEqual({
      field: "keiyakuCd", message: "未登録の契約コードです（K999）。",
    });
  });

  it("RULE-045 the unregistered message shows the input as typed after Trim (case kept)", () => {
    expect(validateYotei(sampleDb(), valid({ keiyakuCd: "kx01" }), null)).toEqual({
      field: "keiyakuCd", message: "未登録の契約コードです（kx01）。",
    });
  });

  it.each([["k001"], ["K001 "], [`${IDEOGRAPHIC_SPACE}k001`]])(
    "RULE-045 '%s' matches K001 (trim, case-insensitive fallback) -> null",
    (v) => {
      expect(validateYotei(sampleDb(), valid({ keiyakuCd: v }), null)).toBeNull();
    },
  );

  it("RULE-045 empty master table: every code is unregistered", () => {
    expect(validateYotei(schemaDb(), valid(), null)).toEqual({ field: "keiyakuCd", message: "未登録の契約コードです（K001）。" });
  });
});

describe("stage 3: haigoNo (CR:94-141)", () => {
  it.each([["empty", ""], ["spaces", "  "]])("RULE-045 blank (%s) -> 'enter or choose', focus haigoNo", (_l, v) => {
    expect(validateYotei(sampleDb(), valid({ haigoNo: v }), null)).toEqual({
      field: "haigoNo", message: "配合番号を入力するか、一覧から選んでください。",
    });
  });

  it("RULE-045 code not in M_HAIGO -> '未登録の配合番号です（{trimmed input}）。'", () => {
    expect(validateYotei(sampleDb(), valid({ haigoNo: "Z99999" }), null)).toEqual({
      field: "haigoNo", message: "未登録の配合番号です（Z99999）。",
    });
  });

  it("RULE-045 'a04163' matches A04163 case-insensitively -> null", () => {
    expect(validateYotei(sampleDb(), valid({ haigoNo: "a04163" }), null)).toBeNull();
  });
});

describe("stage 4: duplicate (new only) (Y:343-357, RULE-046)", () => {
  it.each([
    ["2026-12-01", "K001", "A04163", "001-01"],
    ["2026-12-01", "K001", "A02418", "001-02"],
    ["2026-12-01", "K005", "A01808", "002-01"],
    ["2026-12-03", "K003", "B02418", "002-01"],
    ["2026-12-03", "K003", "A01808", "002-02"],
    ["2026-12-07", "K005", "A01808", "003-01"],
  ])("RULE-046 new %s %s %s -> message names %s, focus haigoNo (not the contract)", (bi, k, h, no) => {
    expect(validateYotei(sampleDb(), valid({ shukkaBi: bi, keiyakuCd: k, haigoNo: h }), null)).toEqual({
      field: "haigoNo", message: dupMessage(bi, no),
    });
  });

  it("RULE-046 lookup uses the trimmed date and the master spelling of the codes ('k001', 'a04163')", () => {
    expect(validateYotei(sampleDb(), valid({ shukkaBi: " 2026-12-01 ", keiyakuCd: "k001", haigoNo: "a04163" }), null)).toEqual({
      field: "haigoNo", message: dupMessage("2026-12-01", "001-01"),
    });
  });

  it.each([
    ["same day/contract, other mix", "2026-12-01", "K001", "A01808"],
    ["same day/mix, other contract", "2026-12-01", "K002", "A04163"],
    ["same contract/mix, other day", "2026-12-08", "K001", "A04163"],
  ])("RULE-046 %s -> null", (_l, bi, k, h) => {
    expect(validateYotei(sampleDb(), valid({ shukkaBi: bi, keiyakuCd: k, haigoNo: h }), null)).toBeNull();
  });

  it("RULE-046 duplicate is tested BEFORE quantity / time / remarks (first error wins)", () => {
    expect(
      validateYotei(sampleDb(), valid({ shukkaBi: "2026-12-01", yoteiSuryo: "", kaishiJikoku: "", biko: "x".repeat(201) }), null),
    ).toEqual({ field: "haigoNo", message: dupMessage("2026-12-01", "001-01") });
  });

  it("RULE-046 update state (sentakuKey set): the same three values are NOT a duplicate (check skipped, Y:345-348) -> null", () => {
    expect(validateYotei(sampleDb(), valid({ shukkaBi: "2026-12-01", haigoNo: "A04163" }), key("2026-12-01", 1, 2))).toBeNull();
  });
});

describe("stage 5: yoteiSuryo (Y:360-371, GU:92-99, RULE-047)", () => {
  it.each([["empty", ""], ["spaces", "   "], ["U+3000", IDEOGRAPHIC_SPACE]])("RULE-047 blank (%s) -> required, focus yoteiSuryo", (_l, v) => {
    expect(validateYotei(sampleDb(), valid({ yoteiSuryo: v }), null)).toEqual({ field: "yoteiSuryo", message: MSG_SURYO_REQUIRED });
  });

  it.each([
    ["letters", "abc"], ["4 integer digits", "1000"], ["3 decimals", "1.234"], ["negative", "-1"], ["trailing dot", "1."], ["leading dot", ".5"],
    ["full-width digits", "１２"], ["comma", "1,5"], ["exponent", "1e2"], ["inner space", "7 5"], ["plus sign", "+1"], ["two dots", "1.2.3"],
    ["leading zeros 4 digits", "0001"], ["negative zero", "-0"],
  ])("RULE-047 %s '%s' -> digits message, focus yoteiSuryo", (_l, v) => {
    expect(validateYotei(sampleDb(), valid({ yoteiSuryo: v }), null)).toEqual({ field: "yoteiSuryo", message: MSG_SURYO_FORMAT });
  });

  it.each([["0"], ["0.0"], ["0.00"], ["000"], ["000.00"], [" 0 "]])(
    "RULE-047 zero '%s' passes the digit test but fails 'greater than 0'",
    (v) => {
      expect(validateYotei(sampleDb(), valid({ yoteiSuryo: v }), null)).toEqual({ field: "yoteiSuryo", message: MSG_SURYO_POSITIVE });
    },
  );

  it.each([["0.01"], ["0.1"], ["1"], ["999"], ["999.99"], ["100.5"], ["007.50"], [" 7.25 "], [`${IDEOGRAPHIC_SPACE}7.25${IDEOGRAPHIC_SPACE}`], ["10.00"]])(
    "RULE-047 '%s' (boundaries 0.01 / 999.99, leading zeros, trimmed) -> null",
    (v) => {
      expect(validateYotei(sampleDb(), valid({ yoteiSuryo: v }), null)).toBeNull();
    },
  );
});

describe("stage 6: kaishiJikoku (GU:119-130, NC:19)", () => {
  it.each([["empty", ""], ["spaces", "  "]])("RULE-045 blank (%s) -> required, focus kaishiJikoku", (_l, v) => {
    expect(validateYotei(sampleDb(), valid({ kaishiJikoku: v }), null)).toEqual({ field: "kaishiJikoku", message: MSG_TIME_REQUIRED });
  });

  it.each([["24:00"], ["12:60"], ["8:30"], ["08:5"], ["0830"], ["08:30:00"], ["08-30"], ["ab:cd"], ["２３:５９"], ["-1:00"]])(
    "RULE-045 '%s' -> format message, focus kaishiJikoku",
    (v) => {
      expect(validateYotei(sampleDb(), valid({ kaishiJikoku: v }), null)).toEqual({ field: "kaishiJikoku", message: MSG_TIME_FORMAT });
    },
  );

  it.each([["00:00"], ["23:59"], ["08:30"], ["19:09"], [" 08:30 "]])("RULE-045 '%s' -> null", (v) => {
    expect(validateYotei(sampleDb(), valid({ kaishiJikoku: v }), null)).toBeNull();
  });
});

describe("stage 7: biko (GU:64-71, NC:31-34, Y:21; U-10 / U-14)", () => {
  it("RULE-045 optional: empty, spaces and U+3000-only pass", () => {
    for (const v of ["", "   ", IDEOGRAPHIC_SPACE]) {
      expect(validateYotei(sampleDb(), valid({ biko: v }), null)).toBeNull();
    }
  });

  it("RULE-045 exactly 200 characters pass; 201 fail -> message, focus biko", () => {
    expect(validateYotei(sampleDb(), valid({ biko: "あ".repeat(200) }), null)).toBeNull();
    expect(validateYotei(sampleDb(), valid({ biko: "あ".repeat(201) }), null)).toEqual({ field: "biko", message: MSG_BIKO });
  });

  it("RULE-045 the length is counted AFTER Trim: 200 chars + 5 surrounding blanks pass", () => {
    expect(validateYotei(sampleDb(), valid({ biko: `  ${"x".repeat(200)}${IDEOGRAPHIC_SPACE}  ` }), null)).toBeNull();
    expect(validateYotei(sampleDb(), valid({ biko: ` ${"x".repeat(201)} ` }), null)).toEqual({ field: "biko", message: MSG_BIKO });
  });

  it("RULE-045 length is UTF-16 code units (string.Length): 100 surrogate pairs = 200 pass, 101 = 202 fail", () => {
    expect(validateYotei(sampleDb(), valid({ biko: "𠮷".repeat(100) }), null)).toBeNull();
    expect(validateYotei(sampleDb(), valid({ biko: "𠮷".repeat(101) }), null)).toEqual({ field: "biko", message: MSG_BIKO });
  });
});

describe("order of the 7 stages: the first failing stage is reported (Y:331-337)", () => {
  const allBad = { shukkaBi: "x", keiyakuCd: "", haigoNo: "", yoteiSuryo: "x", kaishiJikoku: "x", biko: "x".repeat(201) };

  it("RULE-045 stripping one error at a time moves down the list", () => {
    const db = sampleDb();
    const fields: string[] = [];
    let input = valid({ ...allBad });
    const fix: Partial<Record<string, Partial<typeof input>>> = {
      shukkaBi: { shukkaBi: NEW() }, keiyakuCd: { keiyakuCd: "K001" }, haigoNo: { haigoNo: "A04163" },
      yoteiSuryo: { yoteiSuryo: "7.25" }, kaishiJikoku: { kaishiJikoku: "08:20" }, biko: { biko: "" },
    };
    for (let i = 0; i < 8; i++) {
      const e = validateYotei(db, input, null);
      if (e === null) break;
      fields.push(e.field);
      input = { ...input, ...fix[e.field] };
    }
    expect(fields).toEqual(["shukkaBi", "keiyakuCd", "haigoNo", "yoteiSuryo", "kaishiJikoku", "biko"]);
    expect(validateYotei(db, input, null)).toBeNull();
  });

  it("RULE-045 quantity: 'digits' test comes before 'greater than 0'; both before time", () => {
    expect(validateYotei(sampleDb(), valid({ yoteiSuryo: "1000", kaishiJikoku: "" }), null)?.message).toBe(MSG_SURYO_FORMAT);
    expect(validateYotei(sampleDb(), valid({ yoteiSuryo: "0", kaishiJikoku: "" }), null)?.message).toBe(MSG_SURYO_POSITIVE);
  });

  it("RULE-045 contract is tested before mix (both blank -> contract)", () => {
    expect(validateYotei(sampleDb(), valid({ keiyakuCd: "", haigoNo: "" }), null)?.field).toBe("keiyakuCd");
  });
});

function NEW(): string {
  return "2026-12-08";
}

describe("update state: stages 1-3 and 5-7 still run (Y:331-337 has no isShinki test except stage 4; U-4, RULE-108)", () => {
  const upd = key("2026-12-01", 1, 1);
  const own = { shukkaBi: "2026-12-01", keiyakuCd: "K001", haigoNo: "A04163", yoteiSuryo: "7.25", kaishiJikoku: "08:20", biko: "基礎" };

  it("RULE-108 an untouched sample row passes in update state", () => {
    expect(validateYotei(sampleDb(), own, upd)).toBeNull();
  });

  it.each([
    ["date out of range", { shukkaBi: "1999-12-31" }, "shukkaBi", MSG_DATE_FORMAT],
    ["date blank", { shukkaBi: "" }, "shukkaBi", MSG_DATE_REQUIRED],
    ["contract no longer in the master", { keiyakuCd: "K999" }, "keiyakuCd", "未登録の契約コードです（K999）。"],
    ["mix no longer in the master", { haigoNo: "Z1" }, "haigoNo", "未登録の配合番号です（Z1）。"],
    ["quantity zero", { yoteiSuryo: "0" }, "yoteiSuryo", MSG_SURYO_POSITIVE],
    ["time bad", { kaishiJikoku: "25:00" }, "kaishiJikoku", MSG_TIME_FORMAT],
    ["remarks too long", { biko: "x".repeat(201) }, "biko", MSG_BIKO],
  ])("RULE-108 update with %s is refused like a new entry", (_l, over, field, message) => {
    expect(validateYotei(sampleDb(), { ...own, ...over }, upd)).toEqual({ field, message });
  });

  it("RULE-108 an existing plan whose contract was removed from the master cannot be updated (U-4 fact)", () => {
    const db = sampleDb();
    db.prepare("DELETE FROM M_KEIYAKU WHERE KEIYAKU_CD = 'K001'").run();
    expect(validateYotei(db, own, upd)).toEqual({ field: "keiyakuCd", message: "未登録の契約コードです（K001）。" });
  });
});
