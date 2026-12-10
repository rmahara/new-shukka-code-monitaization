import { afterEach, describe, expect, it } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import {
  kakuninJisseki,
  listJisseki,
  sakujoCheckJisseki,
  sakujoJisseki,
  todayText,
  torokuJisseki,
  yoteiListJisseki,
  yoteiPreviewJisseki,
} from "./jisseki";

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
const input = { shaBan: "777", seizoRyo: "3.5", hatsuJikoku: "11:00" };
const shinki = { isShinki: true, shukkaBi: "2026-12-07", yoteiBangou: "001-01" };

describe("出荷実績 API ハンドラー(RULE-001/058/101/114/129/135/163)", () => {
  it("date なしの一覧は実績のある最新日(12/07)、実績なしなら today", () => {
    const db = sampleDb();
    const r = listJisseki(db, null, "2026-12-09").body as { shukkaBi: string; rows: unknown[]; yotei: unknown[] };
    expect([r.shukkaBi, r.rows.length, r.yotei.length]).toEqual(["2026-12-07", 7, 3]);
    execute(db, "DELETE FROM T_JISSEKI");
    expect((listJisseki(db, null, "2026-12-09").body as { shukkaBi: string }).shukkaBi).toBe("2026-12-09");
    expect(todayText(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("形が正しくない日付・本文は 400", () => {
    const db = sampleDb();
    expect(listJisseki(db, "2026-13-45").status).toBe(400);
    expect(yoteiListJisseki(db, null).status).toBe(400);
    expect(yoteiPreviewJisseki(db, "2026-12-07", null).status).toBe(400);
    expect(sakujoCheckJisseki(db, "x", "001-01-01").status).toBe(400);
    expect(sakujoJisseki(db, null, null).status).toBe(400);
    const bads = [
      null,
      { target: shinki },
      { target: { ...shinki, isShinki: 1 }, input },
      { target: { ...shinki, shukkaBi: "2026-02-30" }, input },
      { target: { ...shinki, yoteiBangou: 1 }, input },
      { target: { isShinki: false, key: { shukkaBi: "2026-12-07", shukkaNo: 1, edaban: 1, ruikeiDaisu: "1" } }, input },
      { target: { isShinki: false, key: { shukkaBi: "2026-12-07", shukkaNo: 1, edaban: 1, ruikeiDaisu: 0 } }, input },
      { target: shinki, input: { ...input, shaBan: 1 } },
    ];
    for (const b of bads) {
      expect(kakuninJisseki(db, b).status).toBe(400);
      expect(torokuJisseki(db, b).status).toBe(400);
    }
  });

  it("予定コンボと見込み(K002 / A05301 / 伝票No 3 / 当日 8)", () => {
    const db = sampleDb();
    expect((yoteiListJisseki(db, "2026-12-07").body as { items: unknown[] }).items).toHaveLength(3);
    expect(yoteiPreviewJisseki(db, "2026-12-07", "001-01").body).toEqual({
      keiyakuCd: "K002",
      haigoNo: "A05301",
      denpyoNo: "3",
      tojitsuRuikeiDaisu: "8",
    });
    expect(yoteiPreviewJisseki(db, "2026-12-07", "009-01").status).toBe(500);
  });

  it("新規: 確認 → 登録(予定の契約・配合を写す)。クライアントが送った契約・配合は無視される(H1)", () => {
    const db = sampleDb();
    const body = { target: { ...shinki, keiyakuCd: "K999", haigoNo: "X" }, input: { ...input, keiyakuCd: "K999" } };
    expect(kakuninJisseki(db, body).body).toEqual({ ok: true, confirmMessage: "予定 001-01 の伝票を追加します。よろしいですか？" });
    expect(torokuJisseki(db, body).body).toMatchObject({ ok: true, infoMessage: "登録しました（出荷No 001-01 の伝票No 3）。" });
    expect(query(db, "SELECT KEIYAKU_CD AS K, HAIGO_NO AS H, TOJITSU_RUIKEI_DAISU AS T FROM T_JISSEKI WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 1 AND RUIKEI_DAISU = 3")[0]).toEqual({
      K: "K002",
      H: "A05301",
      T: 8,
    });
  });

  it("検査エラーは 200 で ok:false、存在しない予定・伝票は 500(登録できませんでした。)", () => {
    const db = sampleDb();
    expect(torokuJisseki(db, { target: shinki, input: { ...input, seizoRyo: "0" } }).body).toMatchObject({ ok: false, error: { field: "seizoRyo" } });
    const gone = torokuJisseki(db, { target: { ...shinki, yoteiBangou: "009-01" }, input });
    expect(gone.status).toBe(500);
    expect((gone.body as { error: string }).error).toContain("詳細: 出荷日 2026-12-07 の予定 009-01 がありません。");
    const key = { shukkaBi: "2026-12-07", shukkaNo: 1, edaban: 1, ruikeiDaisu: 9 };
    expect(torokuJisseki(db, { target: { isShinki: false, key }, input }).status).toBe(500);
    expect(count(db, "SELECT COUNT(*) AS N FROM T_JISSEKI")).toBe(36);
  });

  it("更新は車番・製造量・発時刻だけ(契約・配合・当日累計は不変)", () => {
    const db = sampleDb();
    const key = { shukkaBi: "2026-12-07", shukkaNo: 1, edaban: 1, ruikeiDaisu: 1 };
    expect(torokuJisseki(db, { target: { isShinki: false, key }, input: { shaBan: "999", seizoRyo: "01.50", hatsuJikoku: "08:31" } }).body).toMatchObject({ ok: true });
    expect(query(db, "SELECT KEIYAKU_CD AS K, HAIGO_NO AS H, SHA_BAN AS S, SEIZO_RYO AS Z, TOJITSU_RUIKEI_DAISU AS T FROM T_JISSEKI WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1")[0]).toEqual({ K: "K002", H: "A05301", S: "999", Z: "1.50", T: 1 });
  });

  it("削除: サンプルの伝票は動荷重ありでガード(削除されない)、動荷重を消すと削除でき、再削除は『選んでください』", () => {
    const db = sampleDb();
    expect(sakujoCheckJisseki(db, "2026-12-07", "003-01-02").body).toMatchObject({ ok: false, error: { field: "none" } });
    expect(sakujoJisseki(db, "2026-12-07", "003-01-02").body).toMatchObject({ ok: false, error: { field: "none" } });
    expect(count(db, "SELECT COUNT(*) AS N FROM T_JISSEKI")).toBe(36);
    execute(db, "DELETE FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-07' AND SHUKKA_NO = 3 AND EDABAN = 1 AND RUIKEI_DAISU = 2");
    expect(sakujoCheckJisseki(db, "2026-12-07", "003-01-02").body).toMatchObject({ ok: true, confirmMessage: "出荷No 003-01 の伝票No 2 を削除します。よろしいですか？" });
    expect(sakujoJisseki(db, "2026-12-07", "003-01-02").body).toMatchObject({ ok: true });
    expect(count(db, "SELECT COUNT(*) AS N FROM T_JISSEKI")).toBe(35);
    expect(sakujoJisseki(db, "2026-12-07", "003-01-02").body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(sakujoJisseki(db, "2026-12-07", null).body).toMatchObject({ ok: false, error: { field: "ichiran" } });
  });
});
