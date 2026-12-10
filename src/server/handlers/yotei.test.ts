import { afterEach, describe, expect, it } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { kakuninYotei, listYotei, localToday, sakujoCheckYotei, sakujoYotei, torokuYotei } from "./yotei";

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
const count = (db: Db, table: string) => Number(query(db, `SELECT COUNT(*) AS N FROM ${table}`)[0]?.N);
const input = { shukkaBi: "2026-12-08", keiyakuCd: "K001", haigoNo: "A04163", yoteiSuryo: "7.25", kaishiJikoku: "08:20", biko: "" };
const NEW_KEY = { shukkaBi: "2026-12-08", shukkaNo: 1, edaban: 1 };
const list = (db: Db, wanted: string | null = null, today = "2026-12-09") =>
  listYotei(db, wanted, today).body as { hizukeList: string[]; hyojiBi: string; rows: { yoteiBangou: string }[]; keiyakuList: unknown[]; haigoList: unknown[] };

describe("出荷予定 API ハンドラー(RULE-013/041/045/108/160)", () => {
  it("一覧: 初めの日(今日が無ければ最新日)、指定日、予定のない日は初めの日、コンボ付き", () => {
    const db = sampleDb();
    const first = list(db);
    expect(first.hizukeList).toEqual(["2026-12-07", "2026-12-04", "2026-12-03", "2026-12-02", "2026-12-01"]);
    expect(first.hyojiBi).toBe("2026-12-07");
    expect(first.rows).toHaveLength(3);
    expect(first.keiyakuList).toHaveLength(6);
    expect(first.haigoList).toHaveLength(5);
    expect(list(db, "2026-12-01").rows.map((r) => r.yoteiBangou)).toEqual(["001-01", "001-02", "002-01"]);
    expect(list(db, "2026-12-05").hyojiBi).toBe("2026-12-07");
    expect(list(db, null, "2026-12-03").hyojiBi).toBe("2026-12-03");
  });

  it("形が正しくない本文は 400(登録・確認)、キーの形が違う削除も 400", () => {
    const db = sampleDb();
    const bads = [
      null, 5, { input }, { input: { ...input, biko: 1 }, sentakuKey: null }, { input, sentakuKey: { shukkaBi: "2026-12-01", shukkaNo: "1", edaban: 1 } },
      { input, sentakuKey: { shukkaBi: "2026-12-01", shukkaNo: 1.5, edaban: 1 } }, { input, sentakuKey: 5 },
    ];
    for (const bad of bads) {
      expect(torokuYotei(db, bad).status).toBe(400);
      expect(kakuninYotei(db, bad).status).toBe(400);
    }
    expect(sakujoCheckYotei(db, "2026-12-01", "x", "1").status).toBe(400);
    expect(sakujoCheckYotei(db, "2026-12-01", "1", null).status).toBe(400);
    expect(sakujoYotei(db, null, "1", "1").status).toBe(400);
    expect(count(db, "T_YOTEI")).toBe(15);
  });

  it("新規: 確認 → 登録(採番)→ 同じ内容はエラー(重複)", () => {
    const db = sampleDb();
    const body = { input, sentakuKey: null };
    expect(kakuninYotei(db, body).body).toEqual({
      ok: true, confirmMessage: "出荷予定を追加します（出荷No・枝番は登録のときに自動で振ります）。よろしいですか？",
    });
    expect(torokuYotei(db, body).body).toMatchObject({ ok: true, key: NEW_KEY });
    expect(count(db, "T_YOTEI")).toBe(16);
    expect(torokuYotei(db, body).body).toMatchObject({ ok: false, error: { field: "haigoNo" } });
    expect(kakuninYotei(db, { input: { ...input, haigoNo: "A01808", yoteiSuryo: "0" }, sentakuKey: null }).body).toMatchObject({ ok: false, error: { field: "yoteiSuryo" } });
  });

  it("更新: 数量・時刻・備考だけ変わる。クライアントの出荷日・契約・配合は DB の行の値にそろえる", () => {
    const db = sampleDb();
    const key = { shukkaBi: "2026-12-01", shukkaNo: 1, edaban: 1 };
    const tampered = { ...input, shukkaBi: "1999-01-01", keiyakuCd: "K999", haigoNo: "ZZZ", yoteiSuryo: "8.5" };
    expect(kakuninYotei(db, { input: tampered, sentakuKey: key }).body).toEqual({ ok: true, confirmMessage: "出荷No 001-01 を更新します。よろしいですか？" });
    expect(torokuYotei(db, { input: tampered, sentakuKey: key }).body).toMatchObject({ ok: true, key });
    const row = query(db, "SELECT KEIYAKU_CD, HAIGO_NO, YOTEI_SURYO, SHUKKA_BI FROM T_YOTEI WHERE SHUKKA_BI = '2026-12-01' AND SHUKKA_NO = 1 AND EDABAN = 1")[0];
    expect(row).toEqual({ KEIYAKU_CD: "K001", HAIGO_NO: "A04163", YOTEI_SURYO: "8.5", SHUKKA_BI: "2026-12-01" });
  });

  it("削除: 実績のある予定はガード、未選択・存在しないキーは一覧から選ぶ、実績のない予定は指示配合値ごと削除", () => {
    const db = sampleDb();
    expect(sakujoCheckYotei(db, "2026-12-01", "1", "1").body).toMatchObject({ ok: false, error: { field: "none" } });
    expect(sakujoYotei(db, "2026-12-01", "1", "1").body).toMatchObject({ ok: false, error: { field: "none" } });
    expect(count(db, "T_YOTEI")).toBe(15);
    expect(sakujoCheckYotei(db, null, null, null).body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    expect(sakujoYotei(db, "2026-12-08", "9", "9").body).toMatchObject({ ok: false, error: { field: "ichiran" } });
    torokuYotei(db, { input, sentakuKey: null });
    execute(db, "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES ('2026-12-08', 1, 1, 7, '173.0')");
    expect(sakujoCheckYotei(db, "2026-12-08", "1", "1").body).toMatchObject({ ok: true, confirmMessage: "出荷日 2026-12-08 の出荷No 001-01 を削除します。よろしいですか？" });
    expect(sakujoYotei(db, "2026-12-08", "1", "1").body).toMatchObject({ ok: true, key: NEW_KEY });
    expect(count(db, "T_YOTEI")).toBe(15);
    expect(count(db, "T_YOTEI_SHIJI")).toBe(2);
  });

  it("DB エラーは 500(利用者向け文言 + 詳細)", () => {
    const db = sampleDb();
    db.close();
    for (const r of [
      listYotei(db, null, "2026-12-09"), torokuYotei(db, { input, sentakuKey: null }), kakuninYotei(db, { input, sentakuKey: null }),
      sakujoCheckYotei(db, "2026-12-01", "1", "1"), sakujoYotei(db, "2026-12-01", "1", "1"),
    ]) {
      expect(r.status).toBe(500);
    }
    expect((torokuYotei(db, { input, sentakuKey: null }).body as { error: string }).error).toMatch(/^登録できませんでした。\n\n詳細: /);
  });

  it("localToday は yyyy-MM-dd", () => {
    expect(localToday(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
