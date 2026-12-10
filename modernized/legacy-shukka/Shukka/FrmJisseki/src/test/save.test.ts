// FrmJisseki register flow: kakuninTorokuJisseki (confirm text) and saveJisseki (INSERT ... SELECT / UPDATE).
//   RULE-114 (new vs update decided by screen state + confirm text), RULE-129 (update touches only vehicle, volume, time),
//   RULE-135 (slip copies contract / mix from the plan), RULE-059 / 060 / 061 (checks run first), RULE-001 (numbers: numbering.test.ts)
// Oracle: btnToroku_Click F:163-190, GetInputData F:429-439, SaveJisseki FD:86-109, InsertJisseki FD:115-130, DenpyoKey.Hyoji SK:97,
// DbAccess.P (decimal -> ToString(InvariantCulture), keeps the scale: 01.50 -> "1.50") DA:58-69.
import { describe, expect, it } from "vitest";
import { kakuninTorokuJisseki, saveJisseki } from "../main/index";
import {
  D01,
  D07,
  MSG_NO_YOTEI,
  MSG_SELECT_YOTEI,
  MSG_SEIZO_ZERO,
  MSG_SHABAN_REQUIRED,
  Z,
  count,
  dk,
  insJisseki,
  insKeiyaku,
  insYotei,
  koshin,
  rawJisseki,
  sampleDb,
  schemaDb,
  shinki,
  snapshotAll,
  snapshotJissekiExcept,
  stored,
  thrownMessage,
  valid,
} from "./support";

describe("kakuninTorokuJisseki: confirm text (F:173-175)", () => {
  it("RULE-114 new + plan 001-01 -> '予定 001-01 の伝票を追加します。よろしいですか？'", () => {
    expect(kakuninTorokuJisseki(sampleDb(), shinki(D07, "001-01"), valid())).toEqual({
      ok: true,
      confirmMessage: "予定 001-01 の伝票を追加します。よろしいですか？",
    });
  });

  it("RULE-114 new + plan 003-01 -> the plan number of the selection is in the text", () => {
    expect(kakuninTorokuJisseki(sampleDb(), shinki(D07, "003-01"), valid())).toEqual({
      ok: true,
      confirmMessage: "予定 003-01 の伝票を追加します。よろしいですか？",
    });
  });

  it("RULE-114 update slip 001-01 No 2 -> '出荷No 001-01 の伝票No 2 を更新します。よろしいですか？'", () => {
    expect(kakuninTorokuJisseki(sampleDb(), koshin(dk(D07, 1, 1, 2)), valid())).toEqual({
      ok: true,
      confirmMessage: "出荷No 001-01 の伝票No 2 を更新します。よろしいですか？",
    });
  });

  it("RULE-114 update text pads the plan number: shukkaNo 12 edaban 3 slip 10 -> '出荷No 012-03 の伝票No 10'", () => {
    expect(kakuninTorokuJisseki(schemaDb(), koshin(dk(D07, 12, 3, 10)), valid())).toEqual({
      ok: true,
      confirmMessage: "出荷No 012-03 の伝票No 10 を更新します。よろしいですか？",
    });
  });

  it("RULE-114 update + slip NOT in the DB -> still the confirm text (existence is only tested when saving)", () => {
    expect(kakuninTorokuJisseki(sampleDb(), koshin(dk(D07, 1, 1, 9)), valid())).toEqual({
      ok: true,
      confirmMessage: "出荷No 001-01 の伝票No 9 を更新します。よろしいですか？",
    });
  });

  it("RULE-114 new + selected plan not in the DB (stale combo) -> still the confirm text (the plan is tested when saving)", () => {
    expect(kakuninTorokuJisseki(sampleDb(), shinki(D07, "009-01"), valid())).toEqual({
      ok: true,
      confirmMessage: "予定 009-01 の伝票を追加します。よろしいですか？",
    });
  });

  it("RULE-114 check errors are returned instead of a confirm text", () => {
    expect(kakuninTorokuJisseki(sampleDb(), shinki(D07, "001-01"), valid({ seizoRyo: "0" }))).toEqual({
      ok: false,
      error: { field: "seizoRyo", message: MSG_SEIZO_ZERO },
    });
  });

  it("RULE-114 it does not write anything", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    kakuninTorokuJisseki(db, shinki(D07, "001-01"), valid());
    kakuninTorokuJisseki(db, koshin(dk(D07, 1, 1, 1)), valid());
    expect(snapshotAll(db)).toBe(before);
  });
});

describe("saveJisseki: new slip (INSERT ... SELECT FROM T_YOTEI, FD:115-130)", () => {
  it("RULE-135 + RULE-114 sample 12/07 plan 001-01 -> row copies K002 / A05301 from the plan, values trimmed, one row added", () => {
    const db = sampleDb();
    const r = saveJisseki(db, shinki(D07, "001-01"), { shaBan: "  777 ", seizoRyo: "3.5", hatsuJikoku: " 11:00 " });
    expect(r).toEqual({ ok: true, key: dk(D07, 1, 1, 3), infoMessage: "登録しました（出荷No 001-01 の伝票No 3）。" });
    expect(count(db, "T_JISSEKI")).toBe(37);
    expect(rawJisseki(db, dk(D07, 1, 1, 3))).toEqual(
      stored(dk(D07, 1, 1, 3), { keiyaku: "K002", haigo: "A05301", shaBan: "777", seizo: "3.5", hatsu: "11:00", tojitsu: 8 }),
    );
  });

  it("RULE-135 the plan's contract / mix are copied, NOT any value of the input; another plan gives another contract", () => {
    const db = sampleDb();
    saveJisseki(db, shinki(D07, "002-01"), valid());
    expect(rawJisseki(db, dk(D07, 2, 1, 4))).toMatchObject({ KEIYAKU_CD: "K004", HAIGO_NO: "A02418" });
  });

  it("RULE-135 a plan with NULL contract / mix gives NULL columns (not empty strings)", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, null, null);
    saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ KEIYAKU_CD: null, HAIGO_NO: null });
  });

  it("RULE-135 a contract that is not in M_KEIYAKU is copied as is (no master check)", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "X999", "H999");
    saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ KEIYAKU_CD: "X999", HAIGO_NO: "H999" });
  });

  it("RULE-135 a later change of the plan does not reach the slip; a NEW slip copies the changed plan", () => {
    const db = schemaDb();
    insKeiyaku(db, "K001", "甲", "甲現場");
    insKeiyaku(db, "K002", "乙", "乙現場");
    insYotei(db, D07, 1, 1, "K001", "H001");
    saveJisseki(db, shinki(D07, "001-01"), valid());
    db.prepare("UPDATE T_YOTEI SET KEIYAKU_CD = 'K002', HAIGO_NO = 'H002'").run();
    saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ KEIYAKU_CD: "K001", HAIGO_NO: "H001" });
    expect(rawJisseki(db, dk(D07, 1, 1, 2))).toMatchObject({ KEIYAKU_CD: "K002", HAIGO_NO: "H002" });
  });

  it("RULE-114 the plan's quantity and start time are not read: no column of the slip equals them", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001"); // plan has YOTEI_SURYO '5.00', KAISHI_JIKOKU '08:00'
    saveJisseki(db, shinki(D07, "001-01"), valid({ seizoRyo: "3.25", hatsuJikoku: "09:15" }));
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ SEIZO_RYO: "3.25", HATSU_JIKOKU: "09:15" });
  });

  it("RULE-114 new state inserts even when the same slip number was typed elsewhere: the number is assigned, never taken from input", () => {
    const db = sampleDb();
    const r = saveJisseki(db, shinki(D07, "001-01"), valid());
    expect(r.ok && r.key.ruikeiDaisu).toBe(3);
  });

  it("RULE-114 values with inner spaces are kept as typed; only both ends are trimmed (GetInputData F:435-437)", () => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    saveJisseki(db, shinki(D07, "001-01"), valid({ shaBan: `${Z}品川 5${Z}` }));
    expect(rawJisseki(db, dk(D07, 1, 1, 1))?.SHA_BAN).toBe("品川 5");
  });

  // decimal.Parse(Trim(text)) -> DbAccess.P -> decimal.ToString(InvariantCulture): the scale of the typed digits is kept, leading zeros vanish.
  it.each([
    ["1.5", "1.5"],
    ["01.50", "1.50"],
    ["3", "3"],
    ["3.00", "3.00"],
    ["07", "7"],
    ["0.5", "0.5"],
    ["00.10", "0.10"],
    ["0.01", "0.01"],
    ["10", "10"],
    ["1.0", "1.0"],
    ["99.99", "99.99"],
    [" 2.25 ", "2.25"],
  ])("RULE-114 volume typed '%s' is stored as the TEXT '%s' (scale kept)", (typed, expected) => {
    const db = schemaDb();
    insYotei(db, D07, 1, 1, "K001", "H001");
    saveJisseki(db, shinki(D07, "001-01"), valid({ seizoRyo: typed }));
    expect(rawJisseki(db, dk(D07, 1, 1, 1))?.SEIZO_RYO).toBe(expected);
  });

  it("RULE-060 new + the date has no plan -> error result (not an exception), nothing written", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    expect(saveJisseki(db, shinki("2026-12-05", null), valid())).toEqual({
      ok: false,
      error: { field: "shukkaBi", message: MSG_NO_YOTEI },
    });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-060 new + plan not selected -> error result, nothing written", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    expect(saveJisseki(db, shinki(D07, null), valid())).toEqual({
      ok: false,
      error: { field: "yoteiBangou", message: MSG_SELECT_YOTEI },
    });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-059 invalid input -> error result and nothing written (the checks are re-run before writing)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    expect(saveJisseki(db, shinki(D07, "001-01"), valid({ shaBan: " " }))).toEqual({
      ok: false,
      error: { field: "shaBan", message: MSG_SHABAN_REQUIRED },
    });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-114 the plan selected disappeared before registering -> exception '出荷日 … の予定 … がありません。', nothing written (FD:117-120)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const msg = thrownMessage(() => saveJisseki(db, shinki(D07, "009-01"), valid()));
    expect(msg).toBe("出荷日 2026-12-07 の予定 009-01 がありません。");
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-114 a plan of ANOTHER date with the same number is not the plan: 12/07 has no 001-02 -> exception", () => {
    const db = sampleDb(); // 001-02 exists on 12/01 only
    const msg = thrownMessage(() => saveJisseki(db, shinki(D07, "001-02"), valid()));
    expect(msg).toBe("出荷日 2026-12-07 の予定 001-02 がありません。");
    expect(count(db, "T_JISSEKI")).toBe(36);
  });

  it("RULE-114 does not change the input object", () => {
    const input = Object.freeze(valid({ shaBan: " 615 " }));
    const target = Object.freeze(shinki(D07, "001-01"));
    expect(saveJisseki(sampleDb(), target, input).ok).toBe(true);
    expect(input.shaBan).toBe(" 615 ");
  });
});

describe("saveJisseki: update (UPDATE, FD:95-105)", () => {
  it("RULE-129 sample slip 12/07 001-01 No 1 -> only SHA_BAN / SEIZO_RYO / HATSU_JIKOKU change; key, contract, mix and same-day count stay", () => {
    const db = sampleDb();
    const k = dk(D07, 1, 1, 1);
    expect(rawJisseki(db, k)).toEqual(
      stored(k, { keiyaku: "K002", haigo: "A05301", shaBan: "615", seizo: "3.00", hatsu: "08:30", tojitsu: 1 }),
    );

    const r = saveJisseki(db, koshin(k), { shaBan: " 999 ", seizoRyo: "01.50", hatsuJikoku: "08:31" });

    expect(r).toEqual({ ok: true, key: k, infoMessage: "登録しました（出荷No 001-01 の伝票No 1）。" });
    expect(rawJisseki(db, k)).toEqual(
      stored(k, { keiyaku: "K002", haigo: "A05301", shaBan: "999", seizo: "1.50", hatsu: "08:31", tojitsu: 1 }),
    );
    expect(count(db, "T_JISSEKI")).toBe(36);
  });

  it("RULE-129 every other slip, every plan and every dynamic-load row is untouched", () => {
    const db = sampleDb();
    const k = dk(D07, 1, 1, 1);
    const otherSlips = snapshotJissekiExcept(db, k);
    const yoteiAndDokaju = JSON.stringify([
      db.prepare("SELECT * FROM T_YOTEI ORDER BY rowid").all(),
      db.prepare("SELECT * FROM T_DOKAJU ORDER BY rowid").all(),
    ]);

    saveJisseki(db, koshin(k), valid({ shaBan: "999" }));

    expect(snapshotJissekiExcept(db, k)).toBe(otherSlips);
    expect(
      JSON.stringify([
        db.prepare("SELECT * FROM T_YOTEI ORDER BY rowid").all(),
        db.prepare("SELECT * FROM T_DOKAJU ORDER BY rowid").all(),
      ]),
    ).toBe(yoteiAndDokaju);
  });

  it("RULE-129 update keeps the slip's own contract even if the plan changed since (no refresh from the plan)", () => {
    const db = sampleDb();
    db.prepare("UPDATE T_YOTEI SET KEIYAKU_CD = 'K006', HAIGO_NO = 'B02418' WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 1").run();
    saveJisseki(db, koshin(dk(D07, 1, 1, 1)), valid({ shaBan: "999" }));
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toMatchObject({ KEIYAKU_CD: "K002", HAIGO_NO: "A05301" });
  });

  it("RULE-129 update needs no plan: the plan was deleted (no foreign key) and the slip can still be edited", () => {
    const db = schemaDb();
    insJisseki(db, dk(D07, 1, 1, 1), { keiyaku: "K001", haigo: "H001", shaBan: "100", seizo: "1.00", hatsu: "08:00", tojitsu: 1 });
    expect(count(db, "T_YOTEI")).toBe(0);
    const r = saveJisseki(db, koshin(dk(D07, 1, 1, 1)), valid({ shaBan: "200" }));
    expect(r.ok).toBe(true);
    expect(rawJisseki(db, dk(D07, 1, 1, 1))?.SHA_BAN).toBe("200");
  });

  it("RULE-129 a value typed equal to the stored one still succeeds (UPDATE counts matched rows)", () => {
    const db = sampleDb();
    const r = saveJisseki(db, koshin(dk(D07, 1, 1, 1)), { shaBan: "615", seizoRyo: "3.00", hatsuJikoku: "08:30" });
    expect(r.ok).toBe(true);
  });

  it("RULE-129 update + slip not in the DB -> exception '{Hyoji}（出荷日 {yyyy-MM-dd}）の伝票がありません。', nothing written (FD:100-103)", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    const msg = thrownMessage(() => saveJisseki(db, koshin(dk(D07, 1, 1, 9)), valid()));
    expect(msg).toBe("出荷No 001-01 の伝票No 9（出荷日 2026-12-07）の伝票がありません。");
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-129 the date is part of the key: slip 001-01 No 1 exists on 12/07 and 12/01 separately; editing 12/01 leaves 12/07 alone", () => {
    const db = sampleDb();
    const other = rawJisseki(db, dk(D07, 1, 1, 1));
    saveJisseki(db, koshin(dk(D01, 1, 1, 1)), valid({ shaBan: "999", hatsuJikoku: "07:00" }));
    expect(rawJisseki(db, dk(D01, 1, 1, 1))).toMatchObject({ SHA_BAN: "999", HATSU_JIKOKU: "07:00" });
    expect(rawJisseki(db, dk(D07, 1, 1, 1))).toEqual(other);
  });

  it("RULE-059 update with invalid input -> error result, nothing written", () => {
    const db = sampleDb();
    const before = snapshotAll(db);
    expect(saveJisseki(db, koshin(dk(D07, 1, 1, 1)), valid({ seizoRyo: "0" }))).toEqual({
      ok: false,
      error: { field: "seizoRyo", message: MSG_SEIZO_ZERO },
    });
    expect(snapshotAll(db)).toBe(before);
  });

  it("RULE-114 the returned key of an update is the key that was passed (no renumbering)", () => {
    const r = saveJisseki(sampleDb(), koshin(dk(D07, 3, 1, 2)), valid());
    expect(r.ok && r.key).toEqual(dk(D07, 3, 1, 2));
  });
});
