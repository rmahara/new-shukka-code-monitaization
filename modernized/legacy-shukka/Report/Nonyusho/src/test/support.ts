// Shared helpers for the Nonyusho characterization tests (not a test file itself).
// DBs are in-memory (openDatabase(":memory:")) and closed after every test.
// Oracle = hand reading of Report/NonyushoData.cs (ND), NonyushoLayout.cs (NL), NonyushoPrint.cs (NP), ChohyoHojo.cs (CH),
// FrmNonyushoPreview.cs (FP), Common/ShukkaKey.cs (SK), Common/DbInit.cs, Common/DbInitSample.cs (Smp).
// NO .NET run was used for any expected value.
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import type { NonyushoData } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** Schema + sample data (13 bins, K001..K006, 5 mixes, 15 plans, 36 slips). */
export function sampleDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  insertSampleData(db);
  return db;
}

export function dkey(shukkaBi: string, shukkaNo: number, edaban: number, ruikeiDaisu: number): DenpyoKey {
  return { shukkaBi, shukkaNo, edaban, ruikeiDaisu };
}

/** Run one SQL statement with named parameters (keys without @). */
export function sql(db: Db, text: string, params: Record<string, string | number | null> = {}): void {
  execute(db, text, params);
}

/** Set one TANNI_RYO text of M_HAIGO_TANNI (the row must exist, or is inserted). */
export function setTanni(db: Db, haigoNo: string, binNo: number, tanniRyo: string | null): void {
  const n = query(db, "SELECT COUNT(*) AS N FROM M_HAIGO_TANNI WHERE HAIGO_NO = @H AND BIN_NO = @B", { H: haigoNo, B: binNo })[0]?.N;
  if (Number(n) === 0) {
    sql(db, "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU) VALUES (@H, @B, NULL, @R, NULL)", {
      H: haigoNo,
      B: binNo,
      R: tanniRyo,
    });
  } else {
    sql(db, "UPDATE M_HAIGO_TANNI SET TANNI_RYO = @R WHERE HAIGO_NO = @H AND BIN_NO = @B", { H: haigoNo, B: binNo, R: tanniRyo });
  }
}

/** Insert one T_JISSEKI row exactly as given (no check, NULL allowed). */
export function insSlip(
  db: Db,
  k: DenpyoKey,
  o: { keiyaku?: string | null; haigo?: string | null; shaBan?: string | null; seizo?: string | null; jikoku?: string | null } = {},
): void {
  const pick = <T>(v: T | undefined, d: T): T => (v === undefined ? d : v);
  sql(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
      "VALUES (@BI, @NO, @EDA, @R, @K, @H, @S, @Z, @J, 1)",
    {
      BI: k.shukkaBi,
      NO: k.shukkaNo,
      EDA: k.edaban,
      R: k.ruikeiDaisu,
      K: pick(o.keiyaku, "K001"),
      H: pick(o.haigo, "A04163"),
      S: pick(o.shaBan, "000"),
      Z: pick(o.seizo, "1.00"),
      J: pick(o.jikoku, "08:00"),
    },
  );
}

/** Whole content of every table, as one string (proves "the DB was only read"). */
export function snapshot(db: Db): string {
  const tables = ["M_SETTEI", "M_BIN", "M_KEIYAKU", "M_HAIGO", "M_HAIGO_TANNI", "T_YOTEI", "T_YOTEI_SHIJI", "T_JISSEKI", "T_DOKAJU"];
  return JSON.stringify(tables.map((t) => query(db, `SELECT * FROM ${t} ORDER BY ${t === "M_SETTEI" ? "1, 2" : "1, 2, 3, 4"}`)));
}

/** The error message of a throwing call ("" fails the test when nothing was thrown). */
export function errorMessageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  throw new Error("expected the call to throw, but it returned");
}

// ---------------------------------------------------------------- layout helpers

/**
 * Deterministic fake text measurer (user decision): full-width = fontSize, half-width = fontSize / 2.
 * Half-width = c <= '~' or U+FF61..U+FF9F (same classification as NonyushoLayout.MojiHabaMitsumori NL:232-235).
 * Everything else (kana, kanji, U+00B3 "³", U+3000) is full-width.
 */
export function fakeMeasure(text: string, _fontName: string, fontSizePt: number): number {
  let sum = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) as number;
    const half = c <= 0x7e || (c >= 0xff61 && c <= 0xff9f);
    sum += half ? fontSizePt / 2 : fontSizePt;
  }
  return sum;
}

/** A complete NonyushoData (example 1 of the spec, section 6) with single-field overrides. */
export function makeData(over: Partial<NonyushoData> = {}): NonyushoData {
  const names = ["セメント", "混和材①", "混和材②", "水", "細骨材①", "細骨材②", "細骨材③", "粗骨材①", "粗骨材②", "粗骨材③", "混和剤①", "混和剤②", "混和剤③"];
  const atai = ["302", "", "", "172.0", "337", "295", "211", "541", "443", "", "3.02", "1.51", ""];
  return {
    denpyoNo: "2",
    nonyuBi: "2026年12月1日",
    atesaki: "架空開発株式会社 殿",
    kaishaMei: "架空生コンクリート株式会社",
    kojoMei: "架空工場",
    nonyuBasho: "架空中央倉庫新築工事",
    shaBan: "526",
    hatsuJikoku: "08:42",
    chakuJikoku: "",
    nonyuYoseki: "3.50",
    ruikei: "7.25",
    yobikataKigo: "普通",
    yobiKyodo: "21",
    slump: "15",
    saidaiSunpo: "20",
    cementKigo: "N",
    haigoRetsu: names.map((m, i) => ({ midashi: m, atai: atai[i] as string })),
    mizuCementHi: "57.0",
    mizuKetsugozaiHi: "",
    saikotsuzaiRitsu: "47.0",
    sludgeKokeibunRitsu: "",
    biko: ["配合の種別: 標準配合", ""],
    ...over,
  };
}
