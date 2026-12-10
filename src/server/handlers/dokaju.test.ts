import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { batchDokaju, denpyoDokaju, kakuninDokaju, listDokaju, sakujoCheckDokaju, sakujoDokaju, shinkiDokaju, torokuDokaju } from "./dokaju";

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
const q = (params: Record<string, string>) => new URLSearchParams(params);
const count = (db: Db, sql: string) => Number(query(db, sql)[0]?.N);
const total = (db: Db) => count(db, "SELECT COUNT(*) AS N FROM T_DOKAJU");

const BI = "2026-12-01";
const input = { shukkaBi: BI, denpyoKey: "001-01-01", ruikeiBatchNo: "14", batchNo: "3", keiryoJikoku: "09:30", neriRyo: "1.50" };
type Row = { binNo: number; setteiChi: string; keiryoChi: string; hyomensuiRitsu: string };

/** 新規の画面の行(使用中のビンが空欄)。override で入力を入れる */
function newRows(db: Db, over: Record<number, Partial<Row>> = {}): Row[] {
  const view = shinkiDokaju(db, q({ shukkaBi: BI, denpyoKey: "001-01-01" })).body as { batch: { rows: Row[] } };
  return view.batch.rows.map((r) => ({ binNo: r.binNo, setteiChi: "", keiryoChi: "", hyomensuiRitsu: "", ...over[r.binNo] }));
}
const okRows = (db: Db) => newRows(db, { 4: { setteiChi: "698", keiryoChi: "693", hyomensuiRitsu: "2.6" } });

describe("動荷重 API ハンドラー(RULE-112/113/128)", () => {
  it("開いたとき: 最新の実績の日の一覧と最初のバッチ(状態 C)", () => {
    const r = listDokaju(sampleDb(), q({})).body as { shukkaBi: string; ichiran: unknown[]; batch: { isShinki: boolean } };
    expect([r.shukkaBi, r.ichiran.length, r.batch.isShinki]).toEqual(["2026-12-07", 13, false]);
  });

  it("日付やキーの形が正しくない要求は 400", () => {
    const db = sampleDb();
    expect(listDokaju(db, q({ shukkaBi: "abc" })).status).toBe(400);
    expect(batchDokaju(db, q({ shukkaBi: BI, denpyoKey: "x", batchNo: "1" })).status).toBe(400);
    expect(batchDokaju(db, q({ shukkaBi: BI, denpyoKey: "001-01-01", batchNo: "100" })).status).toBe(400);
    expect(shinkiDokaju(db, q({})).status).toBe(400);
    expect(denpyoDokaju(db, q({})).status).toBe(400);
    expect(sakujoCheckDokaju(db, q({ shukkaBi: BI })).status).toBe(400);
    expect(sakujoDokaju(db, q({ shukkaBi: BI, denpyoKey: "001-01-01" })).status).toBe(400);
  });

  it("形が正しくない本文は 400", () => {
    const db = sampleDb();
    const rows = okRows(db);
    for (const bad of [null, { input, rows, isShinki: 1 }, { input: { ...input, batchNo: 3 }, rows, isShinki: true }, { input, rows: [{ binNo: "1" }], isShinki: true }, { input: { ...input, shukkaBi: "x" }, rows, isShinki: true }]) {
      expect(torokuDokaju(db, bad).status).toBe(400);
      expect(kakuninDokaju(db, bad).status).toBe(400);
    }
  });

  it("新規登録: 確認 → 保存。保存の前に必ず確認検査を通すので、不正な入力は保存されない", () => {
    const db = sampleDb();
    const body = { input, rows: okRows(db), isShinki: true };
    expect(kakuninDokaju(db, body).body).toMatchObject({ ok: true });
    expect(torokuDokaju(db, body).body).toEqual({ ok: true, denpyoKey: "001-01-01", batchNo: 3 });
    expect(total(db)).toBe(536 + 1);
    const before = total(db);
    const bads = [
      { ...body, input: { ...input, neriRyo: "0" } },
      { ...body, input: { ...input, denpyoKey: "" } },
      { ...body, input: { ...input, batchNo: "1", ruikeiBatchNo: "15" } },
      { ...body, input: { ...input, batchNo: "4", ruikeiBatchNo: "5" } },
      { ...body, rows: newRows(db) },
      { ...body, rows: newRows(db, { 4: { setteiChi: "1.5", keiryoChi: "1" } }), input: { ...input, batchNo: "4", ruikeiBatchNo: "15" } },
    ];
    for (const bad of bads) {
      expect(torokuDokaju(db, bad).body).toMatchObject({ ok: false });
    }
    expect(total(db)).toBe(before);
  });

  it("H1: 行のビン番号・区分・桁・表示した文字はクライアントの値を信用せず DB と突き合わせる", () => {
    const db = sampleDb();
    const rows = okRows(db);
    const base = { input, isShinki: true };
    expect(torokuDokaju(db, { ...base, rows: [...rows, { ...rows[0], binNo: 99 }] }).status).toBe(400);
    expect(torokuDokaju(db, { ...base, rows: rows.slice(1) }).status).toBe(400);
    expect(torokuDokaju(db, { ...base, rows: [rows[0], ...rows.slice(0, -1)] }).status).toBe(400);
    // 区分・桁・hyoji を偽っても無視される: 小数 1 桁の設定値(ビンの桁は 0)は、偽の hyoji で通らない
    const forged = newRows(db, { 4: { setteiChi: "698.5", keiryoChi: "693" } }).map((r) => ({
      ...r, zairyoKbn: 1, keiryoKeta: 3, binKigo: "ZZ", zairyoMei: "偽", hyoji: { setteiChi: "698.5", keiryoChi: "693" },
    }));
    const r = kakuninDokaju(db, { ...base, rows: forged });
    expect(r.body).toMatchObject({ ok: false, error: { field: "meisai", row: 3, column: "setteiChi", message: "陸砂の設定値は5 桁以内の整数で入力してください。" } });
    expect(total(db)).toBe(536);
  });

  it("H1: 表面水率は骨材のビンだけ。水のビン(7)に送っても捨てられ、保存されない", () => {
    const db = sampleDb();
    const rows = newRows(db, { 4: { setteiChi: "698", keiryoChi: "693", hyomensuiRitsu: "2.6" }, 7: { setteiChi: "150", keiryoChi: "149", hyomensuiRitsu: "9.9" } });
    expect(torokuDokaju(db, { input, rows, isShinki: true }).body).toMatchObject({ ok: true });
    const saved = query(db, "SELECT BIN_NO, HYOMENSUI_RITSU AS H FROM T_DOKAJU WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1 AND BATCH_NO = 3 AND BIN_NO IN (4, 7)");
    expect(saved.find((r) => Number(r.BIN_NO) === 7)?.H ?? "").not.toBe("9.9");
    expect(saved.find((r) => Number(r.BIN_NO) === 4)?.H).toBe("2.6");
  });

  it("更新: 登録済みのバッチの行で突き合わせ、全行を置き換える。表示と同じ値の小数桁は許される", () => {
    const db = sampleDb();
    const view = batchDokaju(db, q({ shukkaBi: BI, denpyoKey: "001-01-01", batchNo: "1" })).body as { rows: Row[]; ruikeiBatchNo: string; keiryoJikoku: string; neriRyo: string };
    const rows = view.rows.map((r) => ({ ...r, ...(r.binNo === 4 ? { setteiChi: "700" } : {}) }));
    const body = { input: { ...input, batchNo: "1", ruikeiBatchNo: view.ruikeiBatchNo, keiryoJikoku: view.keiryoJikoku, neriRyo: view.neriRyo }, rows, isShinki: false };
    expect(torokuDokaju(db, body).body).toEqual({ ok: true, denpyoKey: "001-01-01", batchNo: 1 });
    expect(total(db)).toBe(536);
    expect(count(db, "SELECT COUNT(*) AS N FROM T_DOKAJU WHERE SETTEI_CHI = '700' AND BIN_NO = 4 AND BATCH_NO = 1 AND SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1 AND RUIKEI_DAISU = 1")).toBe(1);
  });

  it("削除: ガードと削除は 1 つのトランザクション。新規状態・未登録は拒否", () => {
    const db = sampleDb();
    const p = { shukkaBi: BI, denpyoKey: "001-01-01", batchNo: "1" };
    expect(sakujoCheckDokaju(db, q({ ...p, isShinki: "1" })).body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(sakujoCheckDokaju(db, q(p)).body).toMatchObject({ ok: true, batchNo: 1 });
    expect(sakujoDokaju(db, q({ ...p, isShinki: "1" })).body).toMatchObject({ ok: false });
    expect(total(db)).toBe(536);
    expect(sakujoDokaju(db, q(p)).body).toMatchObject({ ok: true, batchNo: 1 });
    expect(total(db)).toBe(536 - 9);
    expect(sakujoDokaju(db, q(p)).body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(total(db)).toBe(536 - 9);
  });

  it("新規 / 伝票の選び直し", () => {
    const db = sampleDb();
    expect(shinkiDokaju(db, q({ shukkaBi: "2026-12-05" })).body).toMatchObject({ ok: false, error: { field: "shukkaBi" } });
    expect(denpyoDokaju(db, q({ shukkaBi: BI, denpyoKey: "001-02-03", isShinki: "1" })).body).toEqual({ shukkaJoho: "配合 A02418　製造量 2.00 m³", batchNo: "2" });
  });

  it("DB エラーは 500", () => {
    const db = sampleDb();
    const body = { input, rows: okRows(db), isShinki: true };
    db.close();
    const r = torokuDokaju(db, body);
    expect(r.status).toBe(500);
    expect((r.body as { error: string }).error).toMatch(/^登録できませんでした。\n\n詳細: /);
  });
});
