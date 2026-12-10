// FrmTanniryoPreview service side: Load (preparePreview), warning text (getKeikokuMessage), page indicator / buttons (getPageHyoji,
// maeStartPage, tsugiStartPage), zoom list, print error text, and the 9 distinct SQL texts of the whole Preview flow.
//   RULE-176 (page navigation, print enabled only with pages), RULE-177 (print needs pages), RULE-095 (warning for bins not printed),
//   RULE-149 (flow), RULE-なし(プレビュー画面の文言) for texts without a card.
// Oracle: P:14-22 (zoom list), 65-82 (Load), 97-109 (GetKeikokuMessage), 141-171 (paging), 177-202 (print), PD (title, button labels),
// spec 1.9 / 2.9 (SQL, 9 distinct), TanniryoCalc.cs:226-310 (SQL text), Settei.cs:34,75, ShukkaKey.cs (key SQL).
// Not tested here (screen layer, see README): MessageBox / dialogs, PrintPreviewControl, PrintDialog, Close(), Shown timing.
import { describe, expect, it } from "vitest";
import { execute } from "@domain/Common/DbAccess";
import type { TanniryoKekka } from "@domain/Report/TanniryoModel";
import {
  BAIRITSU_LIST, PREVIEW_TITLE, getKeikokuMessage, getPageHyoji, getShokiHyoji, insatsuErrorMessage, maeStartPage, prepareTanniryoPreview,
  preparePreview, tsugiStartPage,
} from "../main/index";
import { recordSql, sampleDb } from "./support";

const MSG_KEIKOKU_HEAD =
  "動荷重に値があるのに帳票に出していないビンがあります。そのビンの値は、計・〔A〕〔B〕・判定にも入れていません。\n\n";
const key = (no: number, eda: number, ruikei: number, bi = "2026-12-01") => ({ shukkaBi: bi, shukkaNo: no, edaban: eda, ruikeiDaisu: ruikei });

/** Only the fields getKeikokuMessage reads. */
const kekkaOf = (shukkaBi: string, shukkaNo: string, ruikeiDaisu: number | null, keikoku: string[]): TanniryoKekka =>
  ({ header: { shukkaBi, shukkaNo, ruikeiDaisu }, keikoku }) as unknown as TanniryoKekka;

describe("constants (P:14-22, PD)", () => {
  it("RULE-176 zoom list: label and factor (0 = whole page), the first is the initial choice", () => {
    expect(BAIRITSU_LIST).toEqual([
      { mei: "全体表示", bairitsu: 0 }, { mei: "50%", bairitsu: 0.5 }, { mei: "75%", bairitsu: 0.75 },
      { mei: "100%", bairitsu: 1 }, { mei: "150%", bairitsu: 1.5 }, { mei: "200%", bairitsu: 2 },
    ]);
    expect(PREVIEW_TITLE).toBe("単位量計量印字記録 プレビュー");
  });
});

describe("getPageHyoji / maeStartPage / tsugiStartPage (P:141-171)", () => {
  it.each([
    // [startPage, pageSu, label, canMae, canTsugi, canInsatsu]
    [0, 0, "0 / 0", false, false, false],
    [0, 1, "1 / 1", false, false, true],
    [0, 3, "1 / 3", false, true, true],
    [1, 3, "2 / 3", true, true, true],
    [2, 3, "3 / 3", true, false, true],
    [7, 3, "3 / 3", true, false, true], // a current page beyond the last one is clamped (Min(StartPage, PageSu - 1))
    [5, 0, "0 / 0", false, false, false],
    [0, 36, "1 / 36", false, true, true],
  ])("RULE-176 startPage %i of %i pages -> '%s' mae=%s tsugi=%s insatsu=%s", (start, su, label, mae, tsugi, insatsu) => {
    expect(getPageHyoji(start, su)).toEqual({ label, canMae: mae, canTsugi: tsugi, canInsatsu: insatsu });
  });

  it.each([[0, 0], [1, 0], [2, 1], [5, 4]])("RULE-176 previous: start %i -> %i (never below 0)", (start, expected) => {
    expect(maeStartPage(start)).toBe(expected);
  });

  it.each([[0, 3, 1], [1, 3, 2], [2, 3, 2], [0, 1, 0], [0, 0, 0], [4, 3, 4]])("RULE-176 next: start %i of %i pages -> %i (only while start < pages - 1)", (start, su, expected) => {
    expect(tsugiStartPage(start, su)).toBe(expected);
  });
});

describe("getKeikokuMessage (P:97-109, RULE-095)", () => {
  it("RULE-095 no warnings -> null (also for an empty list)", () => {
    expect(getKeikokuMessage([])).toBeNull();
    expect(getKeikokuMessage([kekkaOf("2026-12-01", "001-01", 1, [])])).toBeNull();
  });

  it("RULE-095 one line per warning: '{ShukkaBi} 出荷No {ShukkaNo} の伝票No {DenpyoNo}: {msg}', joined by LF after the head and one blank line", () => {
    const msg = getKeikokuMessage([
      kekkaOf("2026-12-01", "001-01", 1, ["警告A", "警告B"]),
      kekkaOf("2026-12-01", "001-01", 2, []),
      kekkaOf("2026-12-02", "003-01", 12, ["警告C"]),
    ]);
    expect(msg).toBe(
      MSG_KEIKOKU_HEAD +
        "2026-12-01 出荷No 001-01 の伝票No 1: 警告A\n2026-12-01 出荷No 001-01 の伝票No 1: 警告B\n2026-12-02 出荷No 003-01 の伝票No 12: 警告C",
    );
  });

  it("RULE-095 a slip without a cumulative count has an empty slip number", () => {
    expect(getKeikokuMessage([kekkaOf("2026-12-01", "001-01", null, ["W"])])).toBe(MSG_KEIKOKU_HEAD + "2026-12-01 出荷No 001-01 の伝票No : W");
  });
});

describe("preparePreview (Load, P:65-82)", () => {
  const list2 = [key(1, 1, 1), key(1, 1, 2)];

  it("RULE-149 two slips -> ok, 2 pages, no warning", () => {
    const r = preparePreview(sampleDb(), list2, true);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.pages).toHaveLength(2);
      expect(r.keikokuMessage).toBeNull();
      expect(r.pages.map((p) => p.pageNo)).toEqual([1, 2]);
    }
  });

  it("RULE-159 the criteria flag decides 39 / 38 rows", () => {
    for (const [flag, rows] of [[true, 39], [false, 38]] as const) {
      const r = preparePreview(sampleDb(), list2, flag);
      expect(r.ok && r.pages.every((p) => p.gyo.length === rows)).toBe(true);
    }
  });

  it("RULE-176 an empty list -> ok with no pages (the screen then shows '0 / 0')", () => {
    expect(preparePreview(sampleDb(), [], true)).toEqual({ ok: true, pages: [], keikokuMessage: null });
  });

  it("RULE-095 a bin with values that is 'unused' in M_BIN gives the warning text for every slip that uses it, in slip order", () => {
    const db = sampleDb();
    execute(db, "UPDATE M_BIN SET SHIYO_FLG = 0 WHERE BIN_NO = 12");
    const r = preparePreview(db, list2, true);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const w = "ビン 12（混和剤）は計量ビンマスタで未使用のため、帳票に出していません。";
      expect(r.keikokuMessage).toBe(
        MSG_KEIKOKU_HEAD + `2026-12-01 出荷No 001-01 の伝票No 1: ${w}\n2026-12-01 出荷No 001-01 の伝票No 2: ${w}`,
      );
      expect(r.pages.every((p) => p.retsu.length === 8)).toBe(true); // AE2 is not a printed column any more
    }
  });

  it("RULE-なし(プレビュー画面の文言) a slip that does not exist -> '帳票の作成に失敗しました。\\n' + the calculation's message; nothing is shown at all (P:77-80)", () => {
    const r = preparePreview(sampleDb(), [key(1, 1, 1), key(9, 1, 1, "2026-12-31")], true);
    expect(r).toEqual({
      ok: false,
      message: "帳票の作成に失敗しました。\n出荷日 2026-12-31 の出荷No 009-01 の伝票No 1 の出荷実績がありません。",
    });
  });

  it("RULE-なし(プレビュー画面の文言) the failing slip may come first as well (the whole list fails)", () => {
    const r = preparePreview(sampleDb(), [key(9, 1, 1, "2026-12-31"), key(1, 1, 1)], true);
    expect(r.ok).toBe(false);
  });
});

describe("insatsuErrorMessage (P:198-201)", () => {
  it("RULE-177 print failure text: '印刷できませんでした。\\n' + detail", () => {
    expect(insatsuErrorMessage(new Error("プリンターがありません"))).toBe("印刷できませんでした。\nプリンターがありません");
  });
});

describe("the 9 distinct SQL texts of the whole Preview flow (spec 1.9 / 2.9)", () => {
  /** Whitespace-collapsed originals: J1, J2 (= P6), J3, J4, P1..P5. TanniryoCalc.cs:166-170, 227-232, 265, 273, 288, 300-301; Settei.cs:34, 75-76. */
  const NINE = [
    "SELECT MIN(SHUKKA_BI) AS BI_MIN, MAX(SHUKKA_BI) AS BI_MAX FROM T_JISSEKI",
    "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @SETTEI_KEY",
    "INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@SETTEI_KEY, @SETTEI_CHI) ON CONFLICT(SETTEI_KEY) DO UPDATE SET SETTEI_CHI = excluded.SETTEI_CHI",
    "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU FROM ( SELECT J.SHUKKA_BI, J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU, " +
      "printf('%03d-%02d-%02d', J.SHUKKA_NO, J.EDABAN, J.RUIKEI_DAISU) AS DENPYO_KEY FROM T_JISSEKI J WHERE J.SHUKKA_BI BETWEEN @BI_FROM AND @BI_TO) " +
      "WHERE (@NO_FROM IS NULL OR substr(DENPYO_KEY, 1, length(@NO_FROM)) >= @NO_FROM) AND (@NO_TO IS NULL OR substr(DENPYO_KEY, 1, length(@NO_TO)) <= @NO_TO) " +
      "ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU",
    "SELECT J.SHUKKA_BI, K.SEKOSHA_MEI, K.GENBA_MEI, J.HAIGO_NO, H.YOBIKATA, J.SHA_BAN, J.SEIZO_RYO, J.RUIKEI_DAISU, J.HATSU_JIKOKU, H.YOSEKI_WARIMASHI " +
      "FROM T_JISSEKI J LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD LEFT JOIN M_HAIGO H ON H.HAIGO_NO = J.HAIGO_NO " +
      "WHERE J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN AND J.RUIKEI_DAISU = @RUIKEI_DAISU",
    "SELECT BIN_NO, SHIJI_RYO FROM T_YOTEI_SHIJI WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN AND SHIJI_RYO IS NOT NULL",
    "SELECT BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO FROM M_BIN ORDER BY BIN_NO",
    "SELECT BIN_NO, TANNI_RYO FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO ORDER BY BIN_NO",
    "SELECT BATCH_NO, BIN_NO, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU, KEIRYO_JIKOKU FROM T_DOKAJU WHERE SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO " +
      "AND EDABAN = @EDABAN AND RUIKEI_DAISU = @RUIKEI_DAISU ORDER BY BATCH_NO, BIN_NO",
  ];

  it("RULE-148 / 149 initial display + Preview button + Load issue exactly these 9 SELECT / INSERT texts (whitespace collapsed), no others", () => {
    const db = sampleDb();
    const seen = recordSql(db);
    getShokiHyoji(db, "2026-12-09");
    const joken = prepareTanniryoPreview(db, {
      shukkaBiFrom: "2026-12-01", shukkaBiTo: "2026-12-01", shukkaNoFrom: "001-01", shukkaNoTo: "001-01",
      kijun: ["1", "2", "1", "3", "3", "3"], gosaKeta: "0", isKijunInji: true,
    });
    expect(joken.ok && joken.denpyoList.length).toBe(2);
    if (joken.ok) expect(preparePreview(db, joken.denpyoList, true).ok).toBe(true);
    const dml = [...seen].filter((s) => /^(SELECT|INSERT)/.test(s));
    expect(new Set(dml)).toEqual(new Set(NINE));
    expect(NINE).toHaveLength(9);
  });
});
