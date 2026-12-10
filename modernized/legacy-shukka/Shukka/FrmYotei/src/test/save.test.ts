// FrmYotei register flow: kakuninTorokuYotei (message before the dialog) and saveYotei (INSERT / UPDATE).
//   RULE-045 (checks first, nothing written on error), RULE-046, RULE-013, RULE-108 (registered plan: only quantity / time / remarks change)
// Oracle: btnToroku_Click Y:113-134, GetTorokuKakunin Y:485-490, GetInputData Y:376-388, SaveYotei Y:498-524, UpdateYotei Y:527-541,
// DbAccess.P DA:58-69 (decimal -> InvariantCulture text, scale kept), NC:80-83 (ToDecimal = decimal.Parse(text.Trim())), RunInTransaction DA:167-181.
//
// Stored quantity: `decimal.Parse("007.50")` is 7.50m (scale 2), printed "7.50"; leading zeros vanish, the typed scale stays ("7" -> "7", "7.5" -> "7.5").
// Free text: Trim-ed, and an empty remark is stored as '' (never NULL).
import { describe, expect, it } from "vitest";
import { execute } from "@domain/Common/DbAccess";
import { kakuninTorokuYotei, saveYotei } from "../main/index";
import { IDEOGRAPHIC_SPACE, NEW_DAY, count, countFor, dupMessage, insYotei, key, rawYotei, sampleDb, schemaDb, snapshot, valid } from "./support";

const MSG_ADD = "出荷予定を追加します（出荷No・枝番は登録のときに自動で振ります）。よろしいですか？";

describe("kakuninTorokuYotei (Y:117-122, 485-490)", () => {
  it("RULE-045 new + valid -> add message WITHOUT a number (Y:481-484)", () => {
    expect(kakuninTorokuYotei(sampleDb(), valid(), null)).toEqual({ ok: true, confirmMessage: MSG_ADD });
  });

  it.each([
    [key("2026-12-03", 2, 2), "出荷No 002-02 を更新します。よろしいですか？"],
    [key("2026-12-01", 1, 1), "出荷No 001-01 を更新します。よろしいですか？"],
    [key("2026-12-08", 12, 5), "出荷No 012-05 を更新します。よろしいですか？"],
  ])("RULE-108 update of %o -> '%s' (number only, no date)", (k, msg) => {
    expect(kakuninTorokuYotei(sampleDb(), valid(), k)).toEqual({ ok: true, confirmMessage: msg });
  });

  it("RULE-045 an invalid input returns the first error instead of a message (stage order is pinned in validateYotei.test.ts)", () => {
    expect(kakuninTorokuYotei(sampleDb(), valid({ shukkaBi: "" }), null)).toEqual({
      ok: false, error: { field: "shukkaBi", message: "出荷日を入力してください。" },
    });
  });

  it("RULE-046 a duplicate returns the duplicate error (focus haigoNo)", () => {
    expect(kakuninTorokuYotei(sampleDb(), valid({ shukkaBi: "2026-12-01" }), null)).toEqual({
      ok: false, error: { field: "haigoNo", message: dupMessage("2026-12-01", "001-01") },
    });
  });

  it("RULE-045 never writes", () => {
    const db = sampleDb();
    const before = snapshot(db);
    kakuninTorokuYotei(db, valid(), null);
    expect(snapshot(db)).toBe(before);
  });
});

describe("saveYotei: INSERT (Y:506-523)", () => {
  it("RULE-013 stores one row with every column in its source-derived form and returns the key and the info text (Y:128)", () => {
    const db = sampleDb();
    const r = saveYotei(db, valid({ biko: "基礎" }), null);
    expect(r).toEqual({
      ok: true, key: key(NEW_DAY, 1, 1), infoMessage: `登録しました（出荷日 2026-12-08${IDEOGRAPHIC_SPACE}出荷No 001-01）。`,
    });
    expect(rawYotei(db, key(NEW_DAY, 1, 1))).toEqual({
      SHUKKA_BI: NEW_DAY, SHUKKA_NO: 1, EDABAN: 1, KEIYAKU_CD: "K001", HAIGO_NO: "A04163", YOTEI_SURYO: "7.25", KAISHI_JIKOKU: "08:20", BIKO: "基礎",
    });
    expect(count(db, "T_YOTEI")).toBe(16);
  });

  it("RULE-013 the info text carries the assigned number (K002 on 12/01 is a NEW contract that day: Nos 1,2 are used -> 003-01)", () => {
    const r = saveYotei(sampleDb(), valid({ shukkaBi: "2026-12-01", keiyakuCd: "K002", haigoNo: "A05301" }), null);
    expect(r).toMatchObject({ ok: true, infoMessage: `登録しました（出荷日 2026-12-01${IDEOGRAPHIC_SPACE}出荷No 003-01）。` });
  });

  it("RULE-045 date, time and remarks are trimmed; contract and mix are stored in the MASTER spelling", () => {
    const db = sampleDb();
    const r = saveYotei(
      db,
      valid({ shukkaBi: ` ${NEW_DAY}${IDEOGRAPHIC_SPACE}`, keiyakuCd: " k001 ", haigoNo: "a04163", kaishiJikoku: " 08:20 ", biko: `${IDEOGRAPHIC_SPACE} 打設 ` }),
      null,
    );
    expect(r.ok).toBe(true);
    expect(rawYotei(db, key(NEW_DAY, 1, 1))).toEqual({
      SHUKKA_BI: NEW_DAY, SHUKKA_NO: 1, EDABAN: 1, KEIYAKU_CD: "K001", HAIGO_NO: "A04163", YOTEI_SURYO: "7.25", KAISHI_JIKOKU: "08:20", BIKO: "打設",
    });
  });

  it.each([["", ""], ["   ", ""], [IDEOGRAPHIC_SPACE, ""]])("RULE-045 remarks '%s' is stored as '' (not NULL)", (typed, stored) => {
    const db = sampleDb();
    saveYotei(db, valid({ biko: typed }), null);
    expect(rawYotei(db, key(NEW_DAY, 1, 1))?.BIKO).toBe(stored);
  });

  it("RULE-045 remarks of exactly 200 characters are stored whole", () => {
    const db = sampleDb();
    const biko = "あ".repeat(200);
    saveYotei(db, valid({ biko }), null);
    expect(rawYotei(db, key(NEW_DAY, 1, 1))?.BIKO).toBe(biko);
  });

  it.each([
    ["7.25", "7.25"], ["7", "7"], ["7.5", "7.5"], ["7.50", "7.50"], ["007.50", "7.50"], ["010", "10"], ["0.10", "0.10"], ["0.01", "0.01"],
    ["999.99", "999.99"], ["999", "999"], ["100", "100"], ["12.0", "12.0"], [" 7.25 ", "7.25"], [`${IDEOGRAPHIC_SPACE}8${IDEOGRAPHIC_SPACE}`, "8"],
  ])("RULE-047 quantity '%s' is stored as the TEXT '%s' (scale kept, leading zeros dropped)", (typed, stored) => {
    const db = sampleDb();
    saveYotei(db, valid({ yoteiSuryo: typed }), null);
    expect(rawYotei(db, key(NEW_DAY, 1, 1))?.YOTEI_SURYO).toBe(stored);
  });

  it("RULE-046 a duplicate is refused as {ok:false}; nothing is written", () => {
    const db = sampleDb();
    const before = snapshot(db);
    expect(saveYotei(db, valid({ shukkaBi: "2026-12-03", keiyakuCd: "K003", haigoNo: "A01808" }), null)).toEqual({
      ok: false, error: { field: "haigoNo", message: dupMessage("2026-12-03", "002-02") },
    });
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-045 every check is re-run inside saveYotei (the same first error as the confirm step); nothing is written", () => {
    const db = sampleDb();
    const before = snapshot(db);
    expect(saveYotei(db, valid({ yoteiSuryo: "0" }), null)).toEqual({
      ok: false, error: { field: "yoteiSuryo", message: "予定数量は 0 より大きい値を入力してください。" },
    });
    expect(saveYotei(db, valid({ kaishiJikoku: "9:00" }), null)).toMatchObject({ ok: false, error: { field: "kaishiJikoku" } });
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-046 registering the same input twice: the second is a duplicate naming 001-01", () => {
    const db = sampleDb();
    expect(saveYotei(db, valid(), null).ok).toBe(true);
    expect(saveYotei(db, valid(), null)).toEqual({ ok: false, error: { field: "haigoNo", message: dupMessage(NEW_DAY, "001-01") } });
    expect(count(db, "T_YOTEI")).toBe(16);
  });

  it("RULE-045 only T_YOTEI gets a row: T_YOTEI_SHIJI / T_JISSEKI / T_DOKAJU are untouched", () => {
    const db = sampleDb();
    const q = (t: "T_YOTEI_SHIJI" | "T_JISSEKI" | "T_DOKAJU") => count(db, t);
    const [s, j, d] = [q("T_YOTEI_SHIJI"), q("T_JISSEKI"), q("T_DOKAJU")];
    saveYotei(db, valid(), null);
    expect([q("T_YOTEI_SHIJI"), q("T_JISSEKI"), q("T_DOKAJU")]).toEqual([s, j, d]);
    expect([s, j]).toEqual([2, 36]);
  });

  it("RULE-116 an INSERT failure inside the transaction surfaces as an exception (not {ok:false}) and leaves no row", () => {
    const db = sampleDb();
    execute(db, "CREATE TRIGGER trg_block_ins BEFORE INSERT ON T_YOTEI BEGIN SELECT RAISE(ABORT, 'boom'); END");
    const before = snapshot(db);
    expect(() => saveYotei(db, valid(), null)).toThrow(/boom/);
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-045 works on a DB whose masters were added by hand (no sample data)", () => {
    const db = schemaDb();
    execute(db, "INSERT INTO M_KEIYAKU (KEIYAKU_CD, GENBA_MEI) VALUES ('K001', 'テスト現場')");
    execute(db, "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA) VALUES ('A04163', 'テスト配合')");
    expect(saveYotei(db, valid(), null)).toMatchObject({ ok: true, key: key(NEW_DAY, 1, 1) });
  });
});

describe("saveYotei: UPDATE (Y:500-503, 527-541, RULE-108)", () => {
  const upd = key("2026-12-01", 1, 1);
  /** The screen shows the row's own values in the read-only key fields. */
  const own = { shukkaBi: "2026-12-01", keiyakuCd: "K001", haigoNo: "A04163", yoteiSuryo: "7.25", kaishiJikoku: "08:20", biko: "基礎" };

  it("RULE-108 changes only quantity, time and remarks of the row; returns the same key; no new row", () => {
    const db = sampleDb();
    const r = saveYotei(db, { ...own, yoteiSuryo: "8.5", kaishiJikoku: "09:15", biko: "  変更後 " }, upd);
    expect(r).toEqual({
      ok: true, key: upd, infoMessage: `登録しました（出荷日 2026-12-01${IDEOGRAPHIC_SPACE}出荷No 001-01）。`,
    });
    expect(rawYotei(db, upd)).toEqual({
      SHUKKA_BI: "2026-12-01", SHUKKA_NO: 1, EDABAN: 1, KEIYAKU_CD: "K001", HAIGO_NO: "A04163", YOTEI_SURYO: "8.5", KAISHI_JIKOKU: "09:15", BIKO: "変更後",
    });
    expect(count(db, "T_YOTEI")).toBe(15);
  });

  it("RULE-108 other plans, slips and instruction values are untouched", () => {
    const db = sampleDb();
    const rowsOf = () => JSON.stringify(db.prepare("SELECT * FROM T_YOTEI WHERE NOT (SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1) ORDER BY 1,2,3").all());
    const other = rowsOf();
    const jisseki = count(db, "T_JISSEKI");
    saveYotei(db, { ...own, yoteiSuryo: "1" }, upd);
    expect(rowsOf()).toBe(other);
    expect(count(db, "T_JISSEKI")).toBe(jisseki);
    expect(countFor(db, "T_YOTEI_SHIJI", upd)).toBe(2);
  });

  it("RULE-047 quantity text of an update is stored in the same form as an insert ('007.50' -> '7.50', '7' -> '7')", () => {
    const db = sampleDb();
    saveYotei(db, { ...own, yoteiSuryo: "007.50" }, upd);
    expect(rawYotei(db, upd)?.YOTEI_SURYO).toBe("7.50");
    saveYotei(db, { ...own, yoteiSuryo: "7" }, upd);
    expect(rawYotei(db, upd)?.YOTEI_SURYO).toBe("7");
  });

  it("RULE-108 remarks can be cleared: stored as ''", () => {
    const db = sampleDb();
    saveYotei(db, { ...own, biko: "" }, upd);
    expect(rawYotei(db, upd)?.BIKO).toBe("");
  });

  it("RULE-108 the WHERE is the KEY, not the typed values: typed date/contract/mix that differ are ignored (stored key columns unchanged)", () => {
    const db = sampleDb();
    const r = saveYotei(db, { ...own, shukkaBi: "2026-12-08", keiyakuCd: "K002", haigoNo: "A05301", yoteiSuryo: "3" }, upd);
    expect(r).toMatchObject({ ok: true, key: upd });
    expect(rawYotei(db, upd)).toMatchObject({ SHUKKA_BI: "2026-12-01", KEIYAKU_CD: "K001", HAIGO_NO: "A04163", YOTEI_SURYO: "3" });
    expect(count(db, "T_YOTEI")).toBe(15);
  });

  it("RULE-108 U-4 fact: the checks run on update; a refused update changes nothing", () => {
    const db = sampleDb();
    const before = snapshot(db);
    expect(saveYotei(db, { ...own, yoteiSuryo: "0" }, upd)).toEqual({
      ok: false, error: { field: "yoteiSuryo", message: "予定数量は 0 より大きい値を入力してください。" },
    });
    expect(saveYotei(db, { ...own, keiyakuCd: "K999" }, upd)).toEqual({
      ok: false, error: { field: "keiyakuCd", message: "未登録の契約コードです（K999）。" },
    });
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-046 update state skips the duplicate check: key 001-02 may be saved with the typed values of 001-01 (no error, only its own 3 columns change)", () => {
    const db = sampleDb();
    const k2 = key("2026-12-01", 1, 2);
    const r = saveYotei(db, { ...own, yoteiSuryo: "5" }, k2);
    expect(r).toMatchObject({ ok: true, key: k2 });
    expect(rawYotei(db, k2)).toMatchObject({ KEIYAKU_CD: "K001", HAIGO_NO: "A02418", YOTEI_SURYO: "5" });
  });

  it("RULE-108 the row vanished (deleted elsewhere): exception with the original text, key date and 3-digit No", () => {
    const db = sampleDb();
    const gone = key("2026-12-09", 5, 1);
    expect(() => saveYotei(db, valid({ shukkaBi: "2026-12-09" }), gone)).toThrow(
      new Error("出荷日 2026-12-09 の出荷No 005-01 の予定がありません（ほかの PC で削除されたかもしれません）。"),
    );
    expect(count(db, "T_YOTEI")).toBe(15);
  });

  it("RULE-108 the vanished-row message uses the KEY's date, not the typed date", () => {
    expect(() => saveYotei(sampleDb(), valid({ shukkaBi: "2026-12-08" }), key("2026-12-10", 2, 3))).toThrow(
      new Error("出荷日 2026-12-10 の出荷No 002-03 の予定がありません（ほかの PC で削除されたかもしれません）。"),
    );
  });

  it("RULE-116 an UPDATE failure surfaces as an exception and leaves the row as it was", () => {
    const db = sampleDb();
    execute(db, "CREATE TRIGGER trg_block_upd BEFORE UPDATE ON T_YOTEI BEGIN SELECT RAISE(ABORT, 'boom'); END");
    const before = snapshot(db);
    expect(() => saveYotei(db, { ...own, yoteiSuryo: "1" }, upd)).toThrow(/boom/);
    expect(snapshot(db)).toBe(before);
  });

  it("RULE-108 a plan inserted by hand with NULL columns can be updated (UPDATE does not read the old values)", () => {
    const db = sampleDb();
    const k = key(NEW_DAY, 4, 1);
    insYotei(db, k, null, null, null, null, null);
    expect(saveYotei(db, valid(), k).ok).toBe(true);
    expect(rawYotei(db, k)).toMatchObject({ KEIYAKU_CD: null, HAIGO_NO: null, YOTEI_SURYO: "7.25", KAISHI_JIKOKU: "08:20", BIKO: "" });
  });
});
