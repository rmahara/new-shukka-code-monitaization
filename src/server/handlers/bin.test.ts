import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { kakuninBin, listBin, sakujoBin, sakujoCheckBin, torokuBin } from "./bin";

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
const count = (db: Db) => Number(query(db, "SELECT COUNT(*) AS N FROM M_BIN")[0]?.N);
const input = { binNo: "10", zairyoKbn: "6", zairyoMei: "試験混和剤", keiryoKeta: "1", binKigo: "AE9", isShiyo: true };

describe("ビン API ハンドラー(RULE-078〜083)", () => {
  it("一覧はサンプルの 13 ビンをビン番号順に返す", () => {
    const rows = (listBin(sampleDb()).body as { rows: { binNo: number }[] }).rows;
    expect(rows.map((r) => r.binNo)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it("区分の上限を超える登録は確認の段階でエラー(混和剤は 3 つまで、サンプルは満杯)", () => {
    const db = sampleDb();
    const r = kakuninBin(db, { input: { ...input, binNo: "13" }, isShinki: true });
    expect(r.body).toMatchObject({ ok: false, error: { field: "binNo" } });
  });

  it("形が正しくない本文は 400", () => {
    const db = sampleDb();
    for (const bad of [null, { input, isShinki: 1 }, { input: { ...input, isShiyo: "y" }, isShinki: true }, { input: { ...input, binNo: 10 }, isShinki: true }]) {
      expect(torokuBin(db, bad).status).toBe(400);
      expect(kakuninBin(db, bad).status).toBe(400);
    }
  });

  it("更新の確認と保存(ビン 10 の材料名を変える)", () => {
    const db = sampleDb();
    const row = (listBin(db).body as { rows: { binNo: number; zairyoKbn: number; binKigo: string; keiryoKeta: number }[] }).rows.find((r) => r.binNo === 10)!;
    const upd = { binNo: "10", zairyoKbn: String(row.zairyoKbn), zairyoMei: "変更後", keiryoKeta: String(row.keiryoKeta), binKigo: row.binKigo, isShiyo: true };
    expect(kakuninBin(db, { input: upd, isShinki: false }).body).toEqual({ ok: true, confirmMessage: "ビン番号 10 を更新します。よろしいですか？", isDefaultNo: false });
    expect(torokuBin(db, { input: upd, isShinki: false }).body).toEqual({ ok: true, binNo: 10 });
    expect(count(db)).toBe(13);
    expect(query(db, "SELECT ZAIRYO_MEI FROM M_BIN WHERE BIN_NO = 10")[0]?.ZAIRYO_MEI).toBe("変更後");
  });

  it("削除: 使用中のビンはガード、未使用の 10 は削除され、再確認で二重削除にならない", () => {
    const db = sampleDb();
    expect(sakujoCheckBin(db, "1").body).toMatchObject({ ok: false, error: { field: "none" } });
    sakujoBin(db, "1");
    expect(count(db)).toBe(13);
    expect(sakujoBin(db, "10").body).toMatchObject({ ok: true, binNo: 10 });
    expect(count(db)).toBe(12);
    expect(sakujoBin(db, "10").body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(sakujoBin(db, null).status).toBe(400);
  });

  it("DB エラーは 500", () => {
    const db = sampleDb();
    db.close();
    const r = torokuBin(db, { input, isShinki: true });
    expect(r.status).toBe(500);
    expect((r.body as { error: string }).error).toMatch(/^登録できませんでした。\n\n詳細: /);
  });
});
