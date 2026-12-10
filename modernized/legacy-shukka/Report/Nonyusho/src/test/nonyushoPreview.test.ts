// getNonyushoPreview(db, denpyoKey) and getPdfFileName(denpyoKey): the service side of FrmNonyushoPreview.
//   RULE-124 (print / PDF only when the note was built; build failure message), RULE-090 (slip must exist), RULE-182 (default PDF file name)
// Oracle: FrmNonyushoPreview_Load FP:56-70 (message "納入書の作成に失敗しました。\n" + ex.Message, any Exception),
// NonyushoPrint.GetPdfFileMei NP:67-75, NonyushoData.Yomikomi ND:143-146, DenpyoKey.Hyoji SK:314.
//
// API ASSUMED (to be created in ../main):
//   getNonyushoPreview(db, key): { ok: true; data: NonyushoData; pdfFileName: string } | { ok: false; message: string }   (never throws for build failures)
//   getPdfFileName(key): string
// The legacy shows the message in a MessageBox titled with the form text and closes the form; the screen layer does that (see README).
import { describe, expect, it } from "vitest";
import { getNonyushoData, getNonyushoPreview, getPdfFileName } from "../main/index";
import { dkey, sampleDb, snapshot, sql } from "./support";

const PREFIX = "納入書の作成に失敗しました。\n"; // FP:67

describe("RULE-124 build succeeded: data + default PDF file name", () => {
  it.each([
    [dkey("2026-12-01", 1, 1, 2), "納入書_2026-12-01_001-01_2.pdf"],
    [dkey("2026-12-02", 3, 1, 2), "納入書_2026-12-02_003-01_2.pdf"],
  ])("%j", (key, fileName) => {
    const db = sampleDb();
    const r = getNonyushoPreview(db, key);
    expect(r).toEqual({ ok: true, data: getNonyushoData(db, key), pdfFileName: fileName });
  });

  it("the service only reads: the DB is identical afterwards", () => {
    const db = sampleDb();
    const before = snapshot(db);
    getNonyushoPreview(db, dkey("2026-12-01", 1, 1, 2));
    getNonyushoPreview(db, dkey("2026-12-01", 1, 1, 9));
    expect(snapshot(db)).toBe(before);
  });
});

describe("RULE-124/090 build failed: the message is the original text, the call does not throw", () => {
  it("slip not found", () => {
    expect(getNonyushoPreview(sampleDb(), dkey("2026-12-01", 1, 1, 9))).toEqual({
      ok: false,
      message: PREFIX + "出荷日 2026-12-01 の出荷No 001-01 の伝票No 9 の出荷実績がありません。",
    });
  });

  it("the designer's empty key (FP:31-45) is a not-found too", () => {
    expect(getNonyushoPreview(sampleDb(), dkey("", 0, 0, 0))).toEqual({
      ok: false,
      message: PREFIX + "出荷日  の出荷No 000-00 の伝票No 0 の出荷実績がありません。",
    });
  });

  it("any other error (a DB error) is shown the same way: prefix + the error text (the text itself is the DB driver's, only the prefix and the table name are pinned)", () => {
    const db = sampleDb();
    sql(db, "DROP TABLE T_JISSEKI");
    const r = getNonyushoPreview(db, dkey("2026-12-01", 1, 1, 2));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.message.startsWith(PREFIX)).toBe(true);
    expect(r.message).toContain("T_JISSEKI");
  });
});

describe("RULE-182 default PDF file name: 納入書_{出荷日}_{出荷No 3桁-枝番 2桁}_{伝票No}.pdf (NP:71-75)", () => {
  it.each([
    [dkey("2026-12-01", 1, 1, 2), "納入書_2026-12-01_001-01_2.pdf"],
    [dkey("2026-12-10", 999, 99, 15), "納入書_2026-12-10_999-99_15.pdf"], // slip number: no zero padding
    [dkey("2026-12-03", 2, 2, 1), "納入書_2026-12-03_002-02_1.pdf"],
    [dkey("", 0, 0, 0), "納入書__000-00_0.pdf"], // the date text is used as it is
  ])("%j -> %s", (key, expected) => {
    expect(getPdfFileName(key)).toBe(expected);
  });
});
