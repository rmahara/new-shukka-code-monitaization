import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { kakuninKeiyaku, listKeiyaku, sakujoCheckKeiyaku, sakujoKeiyaku, torokuKeiyaku } from "./keiyaku";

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
const input = { keiyakuCd: "K900", sekoshaMei: "試験建設", genbaMei: "試験現場", genbaJusho: "", tel: "", biko: "" };
const count = (db: Db) => Number(query(db, "SELECT COUNT(*) AS N FROM M_KEIYAKU")[0]?.N);

describe("契約 API ハンドラー(RULE-044, RULE-084)", () => {
  it("一覧は 6 件を契約コード順に返す", () => {
    const r = listKeiyaku(sampleDb());
    expect(r.status).toBe(200);
    const rows = (r.body as { rows: { keiyakuCd: string }[] }).rows;
    expect(rows.map((x) => x.keiyakuCd)).toEqual(["K001", "K002", "K003", "K004", "K005", "K006"]);
  });

  it("登録の確認は確認文言を返し、DB は変えない", () => {
    const db = sampleDb();
    const r = kakuninKeiyaku(db, { input, isShinki: true });
    expect(r.body).toEqual({ ok: true, confirmMessage: "契約コード K900 を追加します。よろしいですか？" });
    expect(count(db)).toBe(6);
  });

  it("登録で新規の契約が追加される", () => {
    const db = sampleDb();
    const r = torokuKeiyaku(db, { input, isShinki: true });
    expect(r.body).toEqual({ ok: true, keiyakuCd: "K900" });
    expect(count(db)).toBe(7);
  });

  it("新規で既存のコードは重複エラーを返し、DB は変えない", () => {
    const db = sampleDb();
    const r = torokuKeiyaku(db, { input: { ...input, keiyakuCd: "K001" }, isShinki: true });
    expect(r.body).toMatchObject({ ok: false, error: { field: "keiyakuCd" } });
    expect(count(db)).toBe(6);
  });

  it("形が正しくない本文は 400", () => {
    const db = sampleDb();
    for (const bad of [null, "x", { input: {}, isShinki: true }, { input, isShinki: "yes" }, { input: { ...input, tel: 1 }, isShinki: true }]) {
      expect(torokuKeiyaku(db, bad).status).toBe(400);
      expect(kakuninKeiyaku(db, bad).status).toBe(400);
    }
  });

  it("削除の確認: 使用中の契約はガードのメッセージ、未使用は確認文言", () => {
    const db = sampleDb();
    expect(sakujoCheckKeiyaku(db, "K001").body).toMatchObject({
      ok: false,
      error: { message: "この契約は出荷実績（11 件）で使われているため、削除できません。" },
    });
    torokuKeiyaku(db, { input, isShinki: true });
    expect(sakujoCheckKeiyaku(db, "K900").body).toMatchObject({ ok: true, confirmMessage: "契約コード K900 を削除します。よろしいですか？" });
    expect(sakujoCheckKeiyaku(db, null).status).toBe(400);
  });

  it("削除はガードを再確認し、使用中なら削除しない", () => {
    const db = sampleDb();
    sakujoKeiyaku(db, "K001");
    expect(count(db)).toBe(6);
    torokuKeiyaku(db, { input, isShinki: true });
    expect(sakujoKeiyaku(db, "K900").body).toMatchObject({ ok: true });
    expect(count(db)).toBe(6);
    expect(sakujoKeiyaku(db, null).status).toBe(400);
  });

  it("DB エラーは 500 で、利用者向け文言と詳細を返す", () => {
    const db = sampleDb();
    db.close();
    const r = torokuKeiyaku(db, { input, isShinki: true });
    expect(r.status).toBe(500);
    expect((r.body as { error: string }).error).toMatch(/^登録できませんでした。\n\n詳細: /);
  });
});
