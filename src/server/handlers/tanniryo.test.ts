import { existsSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { bundledFontPath } from "@domain/Common/PdfFont";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { jokenBodyOf, kakuninTanniryo, pagesTanniryo, parseJokenInput, renderPdfTanniryo, shokiTanniryo } from "./tanniryo";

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

const body = (over: Record<string, unknown> = {}) => ({
  shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-01", shukkaNoFrom: "001-01", shukkaNoTo: "001-01",
  kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0", isKijunInji: true, ...over,
});
const toParams = (b: ReturnType<typeof body>) =>
  new URLSearchParams({
    shukkaBiFrom: b.shukkaBiFrom as string, shukkaBiTo: b.shukkaBiTo as string, shukkaNoFrom: b.shukkaNoFrom as string,
    shukkaNoTo: b.shukkaNoTo as string, gosaKeta: b.gosaKeta as string, isKijunInji: b.isKijunInji === true ? "1" : "0",
    ...Object.fromEntries((b.kijun as string[]).map((k, i) => [`kijun${i + 1}`, k])),
  });
const setteiOf = (db: Db, key: string) => query(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @K", { K: key })[0]?.["SETTEI_CHI"];

describe("単位量計量印字記録 API ハンドラー", () => {
  it("初期表示: サンプルの出荷日の範囲と合否判定基準", () => {
    const r = shokiTanniryo(sampleDb(), "2026-12-09");
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      shukkaBi: { from: "2026-12-01", to: "2026-12-07" },
      settei: { kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0" },
      errors: [],
    });
  });

  it("形が正しくない本文は 400(日付が空・実在しない・範囲外、基準が 6 つでない、型違い)", () => {
    const db = sampleDb();
    const bad = [null, [], body({ shukkaBiFrom: "" }), body({ shukkaBiTo: "2026-02-30" }), body({ shukkaBiFrom: "0001-01-01" }),
      body({ kijun: ["1"] }), body({ kijun: [1, 2, 3, 4, 5, 6] }), body({ gosaKeta: 0 }), body({ isKijunInji: "true" }), body({ shukkaNoFrom: "x".repeat(65) })];
    for (const b of bad) {
      expect(parseJokenInput(b)).toBeNull();
      expect(kakuninTanniryo(db, b).status).toBe(400);
    }
  });

  it("確認: 正常なら 2 伝票 2 ページで、設定を保存する", () => {
    const db = sampleDb();
    const r = kakuninTanniryo(db, body({ kijun: ["1.5", "2", "1", "3", "3", "3"], gosaKeta: "2" }));
    expect(r.body).toEqual({ ok: true, pageSu: 2, infoMessage: null, keikokuMessage: null });
    expect(setteiOf(db, "HANTEI_KIJUN_1")).toBe("1.5");
    expect(setteiOf(db, "GOSA_INJI_KETA")).toBe("2");
  });

  it("確認: 入力エラーは field と message を返し、何も保存しない", () => {
    const db = sampleDb();
    const r = kakuninTanniryo(db, body({ shukkaNoFrom: "1", kijun: ["9", "9", "9", "9", "9", "9"] }));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: false, error: { field: "shukkaNoFrom" } });
    expect(setteiOf(db, "HANTEI_KIJUN_1")).toBe("1");
  });

  it("確認: 検査の順序は出荷日 → 出荷No → 基準 → 差の桁(サーバーでも同じ)", () => {
    const db = sampleDb();
    const r = kakuninTanniryo(db, body({ shukkaBiFrom: "2026-12-05", shukkaBiTo: "2026-12-01", shukkaNoFrom: "x", gosaKeta: "9" }));
    expect(r.body).toEqual({ ok: false, error: { field: "shukkaBiFrom", message: "出荷日の開始が終了より後になっています。" } });
  });

  it("確認: 0 件は原文のメッセージ(設定は保存する)", () => {
    const db = sampleDb();
    const r = kakuninTanniryo(db, body({ shukkaNoFrom: "009", shukkaNoTo: "009", kijun: ["7", "7", "7", "7", "7", "7"] }));
    expect(r.body).toEqual({ ok: true, pageSu: 0, infoMessage: "条件に合う出荷実績がありません。", keikokuMessage: null });
    expect(setteiOf(db, "HANTEI_KIJUN_1")).toBe("7");
  });

  it("確認: 未使用ビンの警告を返す", () => {
    const db = sampleDb();
    execute(db, "UPDATE M_BIN SET SHIYO_FLG = 0 WHERE BIN_NO = 12");
    const r = kakuninTanniryo(db, body()).body as { keikokuMessage: string };
    expect(r.keikokuMessage).toContain("ビン 12（混和剤）は計量ビンマスタで未使用のため、帳票に出していません。");
  });

  it("確認: DB の失敗は field none の準備エラー", () => {
    const db = sampleDb();
    execute(db, "DROP TABLE T_JISSEKI");
    const r = kakuninTanniryo(db, body()).body as { ok: boolean; error: { field: string; message: string } };
    expect(r.ok).toBe(false);
    expect(r.error.field).toBe("none");
    expect(r.error.message.startsWith("プレビューの準備に失敗しました。\n")).toBe(true);
  });

  it("PDF のページ: 問い合わせ文字列の条件を検査してページにする", () => {
    const p = pagesTanniryo(sampleDb(), toParams(body()));
    expect(p.ok && p.pages.length).toBe(2);
    expect(jokenBodyOf(toParams(body()))).toEqual(body());
  });

  it("PDF のページ: 条件のエラーは 400 の JSON、0 件は 404 の JSON(原文)、形の誤りは 400", () => {
    const db = sampleDb();
    const bad = pagesTanniryo(db, toParams(body({ gosaKeta: "3" })));
    expect(!bad.ok && bad.result).toEqual({
      status: 400,
      body: { ok: false, error: { field: "gosaKeta", message: "差の小数桁は 0～2 の整数を入力してください。" } },
    });
    const none = pagesTanniryo(db, toParams(body({ shukkaNoFrom: "009", shukkaNoTo: "009" })));
    expect(!none.ok && none.result).toEqual({ status: 404, body: { ok: false, error: { field: "none", message: "条件に合う出荷実績がありません。" } } });
    const malformed = pagesTanniryo(db, new URLSearchParams({ shukkaBiFrom: "2026-12-01" }));
    expect(!malformed.ok && malformed.result.status).toBe(400);
  });

  it("PDF のページ: クライアントが確認を通さなくても、検査は必ず実行する(不正な基準は PDF にしない)", () => {
    const p = pagesTanniryo(sampleDb(), toParams(body({ kijun: ["-1", "2", "1", "3", "3", "3"] })));
    expect(p.ok).toBe(false);
  });

  it("PDF: フォントが無いときは 500 の JSON(error 文言)、あれば %PDF の 2 ページ", async () => {
    const pages = pagesTanniryo(sampleDb(), toParams(body()));
    if (!pages.ok) throw new Error("pages");
    const missing = await renderPdfTanniryo(pages.pages, { fontPath: "Z:\\no-such\\font.ttc" });
    expect(!missing.ok && missing.result.status).toBe(500);
    if (!existsSync(bundledFontPath()) && process.env["SHUKKA_FONT_PATH"] === undefined) throw new Error("同梱の日本語フォントがありません(失敗であり、スキップではない)");
    const pdf = await renderPdfTanniryo(pages.pages);
    expect(pdf.ok).toBe(true);
    if (pdf.ok) expect(Buffer.from(pdf.bytes).toString("latin1").startsWith("%PDF")).toBe(true);
  });
  it("批評 H1: PDF 用の GET(pagesTanniryo)は M_SETTEI を書き換えない。確認(POST)は保存する", () => {
    const db = sampleDb();
    const changed = body({ gosaKeta: "2", kijun: ["5", "5", "5", "5", "5", "5"] });
    expect(pagesTanniryo(db, toParams(changed)).ok).toBe(true);
    expect(setteiOf(db, "GOSA_INJI_KETA")).toBe("0"); // 変わらない
    expect(kakuninTanniryo(db, changed).status).toBe(200);
    expect(setteiOf(db, "GOSA_INJI_KETA")).toBe("2"); // 確認では保存する
  });

  it("批評 H2: 伝票が上限(500 件)を超える条件は、確認も PDF も 422/ok:false で断る", () => {
    const db = sampleDb();
    const max = 500;
    for (let i = 0; i <= max; i++) {
      execute(db, "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) VALUES ('2026-12-05', 900, 1, @N, NULL, NULL, NULL, NULL, NULL, @N)", { N: i + 1 });
    }
    const big = body({ shukkaBiFrom: "2026-12-05", shukkaBiTo: "2026-12-05", shukkaNoFrom: "900", shukkaNoTo: "900" });
    const k = kakuninTanniryo(db, big);
    expect(k.body).toMatchObject({ ok: false, error: { field: "none" } });
    const p = pagesTanniryo(db, toParams(big));
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.result.status).toBe(422);
  });
});
