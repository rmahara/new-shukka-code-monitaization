import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { haneiHaigo, kakuninHaigo, listHaigo, meisaiHaigo, sakujoCheckHaigo, sakujoHaigo, torokuHaigo } from "./haigo";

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
const count = (db: Db, sql: string) => Number(query(db, sql)[0]?.N);
const input = { haigoNo: "T-01", yosekiWarimashi: "1.015", yobikata: "試験", yobiKyodo: "", slump: "", saidaiSunpo: "", saikotsuzaiRitsu: "", cementShurui: "", biko: "" };
const emptyRows = (db: Db) => (meisaiHaigo(db, "").body as { rows: unknown[] }).rows;

describe("配合 API ハンドラー(RULE-042/043/107)", () => {
  it("一覧は 5 配合、新規の明細は使用中ビンの空欄行", () => {
    const db = sampleDb();
    expect((listHaigo(db).body as { rows: unknown[] }).rows).toHaveLength(5);
    expect(emptyRows(db).length).toBeGreaterThan(0);
  });

  it("形が正しくない本文は 400", () => {
    const db = sampleDb();
    for (const bad of [null, { input, rows: [], isShinki: 1 }, { input: { ...input, biko: 1 }, rows: [], isShinki: true }, { input, rows: [{ binNo: "1" }], isShinki: true }]) {
      expect(torokuHaigo(db, bad).status).toBe(400);
      expect(kakuninHaigo(db, bad).status).toBe(400);
    }
    expect(haneiHaigo(db, { rows: "x" }).status).toBe(400);
    expect(meisaiHaigo(db, null).status).toBe(400);
  });

  it("新規登録: 確認 → 保存 → 重複はエラー(新規で再登録)", () => {
    const db = sampleDb();
    const body = { input, rows: emptyRows(db), isShinki: true };
    expect(kakuninHaigo(db, body).body).toEqual({ ok: true, confirmMessage: "配合番号 T-01 を追加します。よろしいですか？" });
    expect(torokuHaigo(db, body).body).toEqual({ ok: true, haigoNo: "T-01" });
    expect(count(db, "SELECT COUNT(*) AS N FROM M_HAIGO")).toBe(6);
    expect(torokuHaigo(db, body).body).toMatchObject({ ok: false, error: { field: "haigoNo" } });
  });

  it("明細の行がビン一覧と食い違う(存在しないビン・重複・不足)と 400、ビンの区分・桁はサーバーの値で上書き", () => {
    const db = sampleDb();
    const rows = emptyRows(db) as { binNo: number; zairyoKbn: number }[];
    const base = { input, isShinki: true };
    expect(torokuHaigo(db, { ...base, rows: [...rows, { ...rows[0], binNo: 99 }] }).status).toBe(400);
    expect(torokuHaigo(db, { ...base, rows: rows.slice(1) }).status).toBe(400);
    expect(torokuHaigo(db, { ...base, rows: [rows[0], ...rows.slice(0, -1)] }).status).toBe(400);
    const tampered = rows.map((r) => ({ ...r, zairyoKbn: 1 }));
    expect(torokuHaigo(db, { ...base, rows: tampered }).body).toEqual({ ok: true, haigoNo: "T-01" });
    expect(count(db, "SELECT COUNT(*) AS N FROM M_HAIGO WHERE HAIGO_NO = 'T-01'")).toBe(1);
  });

  it("反映は DB を変えない", () => {
    const db = sampleDb();
    const before = count(db, "SELECT COUNT(*) AS N FROM M_HAIGO_TANNI");
    const r = haneiHaigo(db, { rows: emptyRows(db) });
    expect(r.body).toMatchObject({ ok: true });
    expect(count(db, "SELECT COUNT(*) AS N FROM M_HAIGO_TANNI")).toBe(before);
  });

  it("削除: サンプルの配合は実績・予定で使用中のためガード、未使用の配合は単位量ごと削除", () => {
    const db = sampleDb();
    const used = (listHaigo(db).body as { rows: { haigoNo: string }[] }).rows[0]!.haigoNo;
    expect(sakujoCheckHaigo(db, used).body).toMatchObject({ ok: false, error: { field: "none" } });
    sakujoHaigo(db, used);
    expect(count(db, "SELECT COUNT(*) AS N FROM M_HAIGO")).toBe(5);
    torokuHaigo(db, { input, rows: emptyRows(db), isShinki: true });
    expect(sakujoHaigo(db, "T-01").body).toMatchObject({ ok: true, haigoNo: "T-01" });
    expect(count(db, "SELECT COUNT(*) AS N FROM M_HAIGO")).toBe(5);
    expect(sakujoHaigo(db, "T-01").body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(sakujoHaigo(db, null).status).toBe(400);
  });

  it("DB エラーは 500", () => {
    const db = sampleDb();
    const body = { input, rows: emptyRows(db), isShinki: true };
    db.close();
    const r = torokuHaigo(db, body);
    expect(r.status).toBe(500);
    expect((r.body as { error: string }).error).toMatch(/^登録できませんでした。\n\n詳細: /);
  });
});
