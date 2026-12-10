// Shared helpers for the TanniryoYomikomi characterization tests (no implementation import).
// DBs are files in a temp dir; they are closed and removed after every test (same manner as DbInitSample/src/test/support.ts).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { execute, openDatabase, runInTransaction, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { Dec } from "@domain/Common/Marume";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";

const openDbs: Db[] = [];
const tempDirs: string[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** A file DB in a temp dir with the 9 tables from createTables and NO rows (except the KOJO_MEI default of createTables). */
export function schemaDb(): Db {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tanniryoyomikomi-"));
  tempDirs.push(dir);
  const db = openDatabase(path.join(dir, "test.db"));
  openDbs.push(db);
  // Test DB only: no fsync per statement (keeps the 36-slip sample DB fast on Windows).
  db.pragma("synchronous = OFF");
  db.pragma("journal_mode = MEMORY");
  createTables(db);
  return db;
}

/** Schema + the sample data (36 slips). */
export function sampleDb(): Db {
  const db = schemaDb();
  runInTransaction(db, (d) => insertSampleData(d));
  return db;
}

export function dk(shukkaBi: string, shukkaNo: number, edaban: number, ruikeiDaisu: number): DenpyoKey {
  return { shukkaBi, shukkaNo, edaban, ruikeiDaisu };
}

export function bangouOf(k: DenpyoKey): string {
  const p = (n: number, w: number): string => String(n).padStart(w, "0");
  return `${p(k.shukkaNo, 3)}-${p(k.edaban, 2)}-${p(k.ruikeiDaisu, 2)}`;
}

/** "2026-12-01 001-01-02" style text of keys (compact literals for expected lists). */
export function keyText(keys: readonly DenpyoKey[]): string[] {
  return keys.map((k) => `${k.shukkaBi} ${bangouOf(k)}`);
}

export function dn(text: string | null): Dec | null {
  return text === null ? null : new Dec(text);
}

/** Dec -> text with scale ignored ("1.50" and "1.5" are both "1.5"). */
export function t(value: Dec | null): string | null {
  return value === null ? null : value.toFixed();
}

// ---- row inserts for hand-made DBs (decimals are TEXT; strings are stored as given) ---------------------------

export function insKeiyaku(db: Db, cd: string, sekosha: string | null, genba: string | null): void {
  execute(db, "INSERT INTO M_KEIYAKU (KEIYAKU_CD, SEKOSHA_MEI, GENBA_MEI) VALUES (@CD, @S, @G)", { CD: cd, S: sekosha, G: genba });
}

export function insHaigo(db: Db, haigoNo: string, yobikata: string | null, warimashi: string | null): void {
  execute(db, "INSERT INTO M_HAIGO (HAIGO_NO, YOBIKATA, YOSEKI_WARIMASHI) VALUES (@H, @Y, @W)", { H: haigoNo, Y: yobikata, W: warimashi });
}

export function insBin(db: Db, binNo: number, kbn: number | null, mei: string | null, keta: number | null, shiyo: number | null, kigo: string | null): void {
  execute(
    db,
    "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (@B, @K, @M, @T, @S, @G)",
    { B: binNo, K: kbn, M: mei, T: keta, S: shiyo, G: kigo },
  );
}

export function insTanni(db: Db, haigoNo: string, binNo: number, tanni: string | null): void {
  execute(db, "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, TANNI_RYO) VALUES (@H, @B, @T)", { H: haigoNo, B: binNo, T: tanni });
}

export function insYotei(db: Db, bi: string, no: number, eda: number): void {
  execute(db, "INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN) VALUES (@BI, @NO, @EDA)", { BI: bi, NO: no, EDA: eda });
}

export function insShiji(db: Db, bi: string, no: number, eda: number, binNo: number, shiji: string | null): void {
  execute(
    db,
    "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES (@BI, @NO, @EDA, @B, @S)",
    { BI: bi, NO: no, EDA: eda, B: binNo, S: shiji },
  );
}

export interface JissekiOpt {
  readonly keiyaku?: string | null;
  readonly haigo?: string | null;
  readonly shaBan?: string | null;
  readonly seizo?: string | null;
  readonly hatsu?: string | null;
}

export function insJisseki(db: Db, k: DenpyoKey, o: JissekiOpt = {}): void {
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU) " +
      "VALUES (@BI, @NO, @EDA, @RU, @K, @H, @SHA, @SEI, @HATSU)",
    {
      BI: k.shukkaBi,
      NO: k.shukkaNo,
      EDA: k.edaban,
      RU: k.ruikeiDaisu,
      K: o.keiyaku ?? null,
      H: o.haigo ?? null,
      SHA: o.shaBan ?? null,
      SEI: o.seizo ?? null,
      HATSU: o.hatsu ?? null,
    },
  );
}

export interface DokajuOpt {
  readonly neri?: string | null;
  readonly settei?: string | null;
  readonly keiryo?: string | null;
  readonly hyo?: string | null;
  readonly jikoku?: string | null;
}

export function insDokaju(db: Db, k: DenpyoKey, batchNo: number, binNo: number, o: DokajuOpt = {}): void {
  execute(
    db,
    "INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU) " +
      "VALUES (@BI, @NO, @EDA, @RU, @BA, @BIN, @J, @N, @S, @K, @H)",
    {
      BI: k.shukkaBi,
      NO: k.shukkaNo,
      EDA: k.edaban,
      RU: k.ruikeiDaisu,
      BA: batchNo,
      BIN: binNo,
      J: o.jikoku ?? null,
      N: o.neri ?? null,
      S: o.settei ?? null,
      K: o.keiryo ?? null,
      H: o.hyo ?? null,
    },
  );
}

export function setSettei(db: Db, key: string, value: string | null): void {
  execute(db, "INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V)", { K: key, V: value });
}

// ---- parallel comparison of an actual structure (Dec / Map inside) against a JSON expectation (decimals as text) ----

/**
 * Walks `actual` and `expected` together. A Dec on the actual side is compared as a decimal VALUE with the expected text
 * (scale ignored; both sides rounded to `places` decimal places, so digits beyond the 28th significant digit of a division are not pinned).
 * A Map on the actual side is compared as an object with string keys. Returns the list of differences (empty = equal).
 */
export function diffDeep(actual: unknown, expected: unknown, where: string, out: string[], places = 20): string[] {
  if (actual instanceof Dec) {
    if (typeof expected !== "string") {
      out.push(`${where}: Dec ${actual.toFixed()} vs ${JSON.stringify(expected)}`);
    } else if (!actual.toDecimalPlaces(places).equals(new Dec(expected).toDecimalPlaces(places))) {
      out.push(`${where}: ${actual.toFixed()} vs ${expected}`);
    }
    return out;
  }
  if (actual instanceof Map) {
    const asObject: Record<string, unknown> = {};
    actual.forEach((v, k) => {
      asObject[String(k)] = v;
    });
    return diffDeep(asObject, expected, where, out, places);
  }
  if (Array.isArray(actual)) {
    if (!Array.isArray(expected)) {
      out.push(`${where}: array vs ${JSON.stringify(expected)}`);
      return out;
    }
    if (actual.length !== expected.length) {
      out.push(`${where}: length ${actual.length} vs ${expected.length}`);
      return out;
    }
    actual.forEach((v, i) => diffDeep(v, expected[i], `${where}[${i}]`, out, places));
    return out;
  }
  if (actual !== null && typeof actual === "object") {
    if (expected === null || typeof expected !== "object" || Array.isArray(expected)) {
      out.push(`${where}: object vs ${JSON.stringify(expected)}`);
      return out;
    }
    const a = actual as Record<string, unknown>;
    const e = expected as Record<string, unknown>;
    const names = new Set([...Object.keys(a), ...Object.keys(e)]);
    for (const n of names) {
      if (!(n in a)) out.push(`${where}.${n}: missing in actual`);
      else if (!(n in e)) out.push(`${where}.${n}: unexpected in actual`);
      else diffDeep(a[n], e[n], `${where}.${n}`, out, places);
    }
    return out;
  }
  if (actual !== expected) {
    out.push(`${where}: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
  }
  return out;
}

/** Text snapshot of any structure holding Dec / Map (used to prove an input did not change). */
export function snap(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => (v instanceof Map ? { map: Array.from(v.entries()) } : v));
}

export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object" || value instanceof Dec || Object.isFrozen(value)) {
    return value;
  }
  Object.values(value as object).forEach((v) => deepFreeze(v));
  return Object.freeze(value);
}
