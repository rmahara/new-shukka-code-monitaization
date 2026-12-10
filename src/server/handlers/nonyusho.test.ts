import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { getNonyushoPdf, isPdf, isReady, parseDenpyoParam, readNonyusho } from "./nonyusho";

const dbs: Db[] = [];
afterEach(() => {
  for (const d of dbs.splice(0)) if (d.open) d.close();
});
function sampleDb(): Db {
  const db = openDatabase(":memory:");
  dbs.push(db);
  createTables(db);
  insertSampleData(db);
  return db;
}
const bodyOf = (r: { body: unknown }) => r.body as { error: string };

describe("納入書 API ハンドラー(RULE-090/124/182)", () => {
  it("denpyo の形: 出荷日_出荷No-枝番-伝票No。形が違えば null", () => {
    expect(parseDenpyoParam("2026-12-01_001-01-02")).toEqual({ shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1, ruikeiDaisu: 2 });
    for (const bad of [null, "", "2026-12-01", "2026-12-01_001-01", "2026-12-01_001-01-02_x", "2026-02-30_001-01-02", "x_001-01-02", "2026-12-01_a-b-c", "2026-12-01_001-01-00"]) {
      expect(parseDenpyoParam(bad)).toBeNull();
    }
  });

  it("不正なキーは 400", () => {
    const r = readNonyusho(sampleDb(), "でたらめ");
    expect(isReady(r)).toBe(false);
    expect(r).toMatchObject({ status: 400 });
  });

  it("伝票がなければ 404 で原文のメッセージ", () => {
    const r = readNonyusho(sampleDb(), "2026-12-01_001-01-09");
    expect(r).toMatchObject({ status: 404 });
    expect(bodyOf(r as { body: unknown }).error).toBe("出荷日 2026-12-01 の出荷No 001-01 の伝票No 9 の出荷実績がありません。");
  });

  it("DB の例外は 500", () => {
    const db = sampleDb();
    db.exec("DROP TABLE T_JISSEKI");
    const r = readNonyusho(db, "2026-12-01_001-01-02");
    expect(r).toMatchObject({ status: 500 });
    expect(bodyOf(r as { body: unknown }).error).toContain("T_JISSEKI");
  });

  it("読み込めた伝票は 22 項目とファイル名を返す", () => {
    const r = readNonyusho(sampleDb(), "2026-12-01_001-01-02");
    expect(isReady(r)).toBe(true);
    if (!isReady(r)) return;
    expect(r.fileName).toBe("納入書_2026-12-01_001-01_2.pdf");
    expect(r.data.ruikei).toBe("7.25");
  });

  it("PDF は Uint8Array(%PDF で始まる)", async () => {
    const r = await getNonyushoPdf(sampleDb(), "2026-12-01_001-01-02");
    expect(isPdf(r)).toBe(true);
    if (!isPdf(r)) return;
    expect(r.pdf).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(r.pdf.slice(0, 4)).toString("latin1")).toBe("%PDF");
    expect(r.fileName).toBe("納入書_2026-12-01_001-01_2.pdf");
  });

  it("フォントを指定したパスがなければ 500 のメッセージ(別のフォントにはしない)", async () => {
    const r = await getNonyushoPdf(sampleDb(), "2026-12-01_001-01-02", { fontPath: "Z:\\no-such\\font.ttc" });
    expect(r).toMatchObject({ status: 500 });
    expect(bodyOf(r as { body: unknown }).error).toContain("SHUKKA_FONT_PATH");
  });

  it("不正なキー・伝票なしは PDF を作らず、そのまま返す", async () => {
    expect(await getNonyushoPdf(sampleDb(), null)).toMatchObject({ status: 400 });
    expect(await getNonyushoPdf(sampleDb(), "2026-12-01_001-01-09")).toMatchObject({ status: 404 });
  });
});
