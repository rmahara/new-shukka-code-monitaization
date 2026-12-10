// FrmJisseki input checks: validateJissekiInput (shaBan / seizoRyo / hatsuJikoku), checkYotei, and the order of checks.
//   RULE-059 (input validation), RULE-060 (new slip needs a plan on the date), RULE-061 (production volume > 0)
// Oracle: InputCheck F:389-395, CheckYotei F:397-410, CheckSeizoRyo F:412-424, constants F:30-34, Designer MaxLength FG:257,277,319,
// GamenUtil.CheckMojiretsu/CheckSuchi/CheckTime/CheckCombo GU:62-73,90-101,119-140, NyuryokuCheck.IsSuchi/IsTime/IsKetaNai NC:25-52,68-71.
import { describe, expect, it } from "vitest";
import {
  JISSEKI_LABELS,
  JISSEKI_MAX_LENGTH,
  JISSEKI_SEIZO_KETA,
  checkYotei,
  kakuninTorokuJisseki,
  validateJissekiInput,
} from "../main/index";
import {
  D07,
  MSG_JIKOKU_FORMAT,
  MSG_JIKOKU_REQUIRED,
  MSG_NO_YOTEI,
  MSG_SELECT_YOTEI,
  MSG_SEIZO_FORMAT,
  MSG_SEIZO_REQUIRED,
  MSG_SEIZO_ZERO,
  MSG_SHABAN_LENGTH,
  MSG_SHABAN_REQUIRED,
  Z,
  dk,
  insYotei,
  koshin,
  sampleDb,
  schemaDb,
  shinki,
  valid,
} from "./support";

describe("constants the screen reads (F:30-34, FG:257,277,319)", () => {
  it("RULE-059 MaxLength of the three editable boxes", () => {
    expect(JISSEKI_MAX_LENGTH).toEqual({ shaBan: 10, seizoRyo: 5, hatsuJikoku: 5 });
  });

  it("RULE-061 production volume digits: integer 2, decimal 2", () => {
    expect(JISSEKI_SEIZO_KETA).toEqual({ seisu: 2, shosu: 2 });
  });

  it("RULE-059 labels used in the messages", () => {
    expect(JISSEKI_LABELS).toEqual({ yotei: "予定", shaBan: "車番", seizoRyo: "製造量", hatsuJikoku: "発時刻" });
  });
});

describe("validateJissekiInput: valid input", () => {
  it("RULE-059 a fully valid input -> null", () => {
    expect(validateJissekiInput(valid())).toBeNull();
  });
});

describe("validateJissekiInput: shaBan (CheckMojiretsu required, 10 chars, GU:62-73)", () => {
  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["U+3000 only", Z],
    ["tab / CR / LF only", "\t\r\n"],
  ])("RULE-059 blank (%s) -> required message, focus shaBan", (_label, shaBan) => {
    expect(validateJissekiInput(valid({ shaBan }))).toEqual({ field: "shaBan", message: MSG_SHABAN_REQUIRED });
  });

  it.each([
    ["exactly 10 ASCII", "1234567890"],
    ["10 with outer spaces (Trim before counting)", "  1234567890  "],
    ["10 with outer U+3000", `${Z}1234567890${Z}`],
    ["10 full-width kana", "あいうえおかきくけこ"],
    ["5 surrogate-pair characters = 10 UTF-16 units", "𠮷𠮷𠮷𠮷𠮷"],
    ["any characters are allowed (no charset rule)", "A-1 あ#ＡＢ"],
    ["single char", "7"],
  ])("RULE-059 length ok (%s) -> null", (_label, shaBan) => {
    expect(validateJissekiInput(valid({ shaBan }))).toBeNull();
  });

  it.each([
    ["11 ASCII", "12345678901"],
    ["11 after Trim, outer space does not help", " 12345678901 "],
    ["11 full-width kana", "あいうえおかきくけこさ"],
    ["inner spaces count: 5 + space + 5", "12345 67890"],
    ["6 surrogate-pair characters = 12 UTF-16 units", "𠮷𠮷𠮷𠮷𠮷𠮷"],
  ])("RULE-059 too long (%s) -> length message", (_label, shaBan) => {
    expect(validateJissekiInput(valid({ shaBan }))).toEqual({ field: "shaBan", message: MSG_SHABAN_LENGTH });
  });
});

describe("validateJissekiInput: seizoRyo (CheckSuchi 2.2 digits, then > 0; F:412-424)", () => {
  it.each([
    ["empty", ""],
    ["spaces", "  "],
    ["U+3000", Z],
  ])("RULE-059 blank (%s) -> required message, focus seizoRyo", (_label, seizoRyo) => {
    expect(validateJissekiInput(valid({ seizoRyo }))).toEqual({ field: "seizoRyo", message: MSG_SEIZO_REQUIRED });
  });

  it.each([
    ["3 integer digits", "100"],
    ["3 integer digits with decimals", "100.5"],
    ["3 decimal digits", "1.234"],
    ["0.000 is a format error, not the zero error", "0.000"],
    ["letters", "abc"],
    ["unit suffix", "3.5m"],
    ["negative", "-1"],
    ["plus sign", "+1"],
    ["trailing dot", "1."],
    ["leading dot", ".5"],
    ["comma decimal", "1,5"],
    ["exponent", "1e1"],
    ["hex", "0x1"],
    ["inner space", "1 5"],
    ["full-width digits", "１２"],
    ["full-width digits with ASCII dot", "１.５"],
    ["full-width dot", "1．5"],
    ["3 digits with leading zero", "007"],
    ["two dots", "1.2.3"],
  ])("RULE-059 format error (%s: '%s') -> format message", (_label, seizoRyo) => {
    expect(validateJissekiInput(valid({ seizoRyo }))).toEqual({ field: "seizoRyo", message: MSG_SEIZO_FORMAT });
  });

  it.each([
    ["0", "0"],
    ["0.0", "0.0"],
    ["0.00", "0.00"],
    ["00", "00"],
    ["00.00", "00.00"],
    [" 0 (Trim)", " 0 "],
  ])("RULE-061 zero (%s: '%s') -> 'greater than 0' message", (_label, seizoRyo) => {
    expect(validateJissekiInput(valid({ seizoRyo }))).toEqual({ field: "seizoRyo", message: MSG_SEIZO_ZERO });
  });

  it.each([
    ["smallest positive", "0.01"],
    ["0.1", "0.1"],
    ["1", "1"],
    ["9", "9"],
    ["10", "10"],
    ["99", "99"],
    ["99.99 (max)", "99.99"],
    ["1.5", "1.5"],
    ["leading zero within 2 digits", "07"],
    ["01.50", "01.50"],
    ["00.50", "00.50"],
    ["3.75", "3.75"],
    ["Trim outer spaces", " 3.5 "],
    ["Trim outer U+3000", `${Z}3.5${Z}`],
  ])("RULE-059 / RULE-061 accepted (%s: '%s') -> null", (_label, seizoRyo) => {
    expect(validateJissekiInput(valid({ seizoRyo }))).toBeNull();
  });
});

describe("validateJissekiInput: hatsuJikoku (CheckTime HH:mm, GU:119-130, NC:19,68-71)", () => {
  it.each([
    ["empty", ""],
    ["spaces", "   "],
    ["U+3000", Z],
  ])("RULE-059 blank (%s) -> required message, focus hatsuJikoku", (_label, hatsuJikoku) => {
    expect(validateJissekiInput(valid({ hatsuJikoku }))).toEqual({ field: "hatsuJikoku", message: MSG_JIKOKU_REQUIRED });
  });

  it.each([
    ["single-digit hour", "8:30"],
    ["no colon", "0830"],
    ["one-digit minute", "08:3"],
    ["three-digit minute", "08:300"],
    ["24:00", "24:00"],
    ["25:00", "25:00"],
    ["minute 60", "23:60"],
    ["dot separator", "08.30"],
    ["full-width colon", "08：30"],
    ["full-width digits", "２３:５９"],
    ["letters", "ab:cd"],
    ["with seconds", "08:30:00"],
    ["negative", "-1:00"],
    ["inner space", "08: 30"],
    ["hour 30", "30:00"],
  ])("RULE-059 format error (%s: '%s') -> format message", (_label, hatsuJikoku) => {
    expect(validateJissekiInput(valid({ hatsuJikoku }))).toEqual({ field: "hatsuJikoku", message: MSG_JIKOKU_FORMAT });
  });

  it.each([
    ["00:00", "00:00"],
    ["08:30", "08:30"],
    ["09:59", "09:59"],
    ["12:00", "12:00"],
    ["19:59", "19:59"],
    ["20:00", "20:00"],
    ["23:59 (max)", "23:59"],
    ["Trim outer spaces", " 08:30 "],
    ["Trim outer U+3000", `${Z}08:30${Z}`],
  ])("RULE-059 accepted (%s: '%s') -> null", (_label, hatsuJikoku) => {
    expect(validateJissekiInput(valid({ hatsuJikoku }))).toBeNull();
  });
});

describe("validateJissekiInput: order shaBan -> seizoRyo -> hatsuJikoku (F:391-394, first error stops)", () => {
  it("RULE-059 all three invalid -> shaBan error", () => {
    expect(validateJissekiInput({ shaBan: "", seizoRyo: "", hatsuJikoku: "" })).toEqual({
      field: "shaBan",
      message: MSG_SHABAN_REQUIRED,
    });
  });

  it("RULE-059 seizoRyo and hatsuJikoku invalid -> seizoRyo error", () => {
    expect(validateJissekiInput(valid({ seizoRyo: "abc", hatsuJikoku: "99:99" }))).toEqual({
      field: "seizoRyo",
      message: MSG_SEIZO_FORMAT,
    });
  });

  it("RULE-059 only hatsuJikoku invalid -> hatsuJikoku error", () => {
    expect(validateJissekiInput(valid({ hatsuJikoku: "99:99" }))).toEqual({
      field: "hatsuJikoku",
      message: MSG_JIKOKU_FORMAT,
    });
  });

  it("RULE-061 zero volume is reported before a bad time", () => {
    expect(validateJissekiInput(valid({ seizoRyo: "0", hatsuJikoku: "" }))).toEqual({
      field: "seizoRyo",
      message: MSG_SEIZO_ZERO,
    });
  });

  it("RULE-059 does not change the input object", () => {
    const input = Object.freeze(valid({ shaBan: " 615 " }));
    expect(validateJissekiInput(input)).toBeNull();
    expect(input.shaBan).toBe(" 615 ");
  });
});

describe("checkYotei (F:397-410): only a NEW slip needs a plan", () => {
  it("RULE-060 new + the date has no plan at all -> 'no plan' message, focus the date picker (shukkaBi)", () => {
    // sample data has no plans on 2026-12-05
    expect(checkYotei(sampleDb(), shinki("2026-12-05", null))).toEqual({ field: "shukkaBi", message: MSG_NO_YOTEI });
  });

  it("RULE-060 new + empty DB -> 'no plan' message", () => {
    expect(checkYotei(schemaDb(), shinki(D07, null))).toEqual({ field: "shukkaBi", message: MSG_NO_YOTEI });
  });

  it("RULE-060 'no plan' wins even when a plan value is supplied (the combo would be empty)", () => {
    expect(checkYotei(sampleDb(), shinki("2026-12-05", "001-01"))).toEqual({ field: "shukkaBi", message: MSG_NO_YOTEI });
  });

  it("RULE-060 new + plans exist + nothing selected (null) -> 'select a plan', focus yoteiBangou", () => {
    expect(checkYotei(sampleDb(), shinki(D07, null))).toEqual({ field: "yoteiBangou", message: MSG_SELECT_YOTEI });
  });

  it("RULE-060 new + plans exist + empty selected value -> 'select a plan' (GU:135 ToStr == \"\")", () => {
    expect(checkYotei(sampleDb(), shinki(D07, ""))).toEqual({ field: "yoteiBangou", message: MSG_SELECT_YOTEI });
  });

  it("RULE-060 new + plan selected -> null", () => {
    expect(checkYotei(sampleDb(), shinki(D07, "001-01"))).toBeNull();
  });

  it("RULE-060 plans of OTHER dates do not count: only 12/07 plans exist, checking 12/08 -> 'no plan'", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    expect(checkYotei(db, shinki("2026-12-08", null))).toEqual({ field: "shukkaBi", message: MSG_NO_YOTEI });
  });

  it("RULE-060 update state -> null even when the date has no plan and nothing is selected (F:400-403)", () => {
    expect(checkYotei(schemaDb(), koshin(dk(D07, 1, 1, 1)))).toBeNull();
  });
});

describe("kakuninTorokuJisseki: order of all checks (F:167, 389-395)", () => {
  it("RULE-060 + RULE-059 new + no plan on the date + every field invalid -> the 'no plan' error comes first", () => {
    const r = kakuninTorokuJisseki(sampleDb(), shinki("2026-12-05", null), { shaBan: "", seizoRyo: "", hatsuJikoku: "" });
    expect(r).toEqual({ ok: false, error: { field: "shukkaBi", message: MSG_NO_YOTEI } });
  });

  it("RULE-060 + RULE-059 new + plans exist + nothing selected + invalid shaBan -> 'select a plan' first", () => {
    const r = kakuninTorokuJisseki(sampleDb(), shinki(D07, null), valid({ shaBan: "" }));
    expect(r).toEqual({ ok: false, error: { field: "yoteiBangou", message: MSG_SELECT_YOTEI } });
  });

  it("RULE-059 new + plan selected + invalid shaBan -> shaBan error", () => {
    const r = kakuninTorokuJisseki(sampleDb(), shinki(D07, "001-01"), valid({ shaBan: "" }));
    expect(r).toEqual({ ok: false, error: { field: "shaBan", message: MSG_SHABAN_REQUIRED } });
  });

  it("RULE-059 update + empty DB + invalid shaBan -> shaBan error (no plan check in update)", () => {
    const r = kakuninTorokuJisseki(schemaDb(), koshin(dk(D07, 1, 1, 1)), valid({ shaBan: "" }));
    expect(r).toEqual({ ok: false, error: { field: "shaBan", message: MSG_SHABAN_REQUIRED } });
  });

  it("RULE-061 update + zero volume -> zero message", () => {
    const r = kakuninTorokuJisseki(sampleDb(), koshin(dk(D07, 1, 1, 1)), valid({ seizoRyo: "0.00" }));
    expect(r).toEqual({ ok: false, error: { field: "seizoRyo", message: MSG_SEIZO_ZERO } });
  });
});
