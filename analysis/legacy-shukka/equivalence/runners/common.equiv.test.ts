// 新旧比較の新しい側(TypeScript)の実行: Common 領域と Master 領域(HaigoHanei)。
// 同じ inputs/(と fresh/inputs/)を読み、new/ に .NET ハーネス(harness/Common)と同じ形式で書く。
// 実行: npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/common.equiv.test.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Dec, round, roundOrNull } from "@domain/Common/Marume";
import * as NC from "@domain/Common/NyuryokuCheck";
import * as SK from "@domain/Common/ShukkaKey";
import * as ZK from "@domain/Common/ZairyoKbn";
import * as ST from "@domain/Common/Settei";
import {
  createSetteiStore,
  execute,
  openDatabase,
  query,
  runInTransaction,
  scalar,
  toDecimal as dbToDecimal,
  toInt as dbToInt,
  toStr as dbToStr,
  type Db,
} from "@domain/Common/DbAccess";
import { count, exists } from "@domain/Common/DbHojo";
import { initDatabase } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import * as GU from "@domain/Common/GamenUtil";
import { getKakuninGyo, hanei, type HaneiKekka, type HaneiNyuryoku } from "@domain/Master/HaigoHanei";

type Json = null | string | number | boolean | Json[] | { [key: string]: Json };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Case = Record<string, any>;

const EQ_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- 例外を種別名にそろえる(.NET ハーネスの ErrorKind と対応) ----
function errorKind(e: unknown): string {
  if (e instanceof RangeError) return "RangeError";
  if (e instanceof TypeError) return "ArgumentError";
  if (e instanceof Error && e.constructor === Error) return "NumberError";
  if (e instanceof Error && e.constructor.name === "SqliteError") return "DbError";
  return e instanceof Error ? e.constructor.name : "Unknown";
}

// ---- 値の補助 ----
/** Dec を正規形の文字列にする(末尾の 0 なし、-0 は 0) */
function dstr(d: Dec | null): string | null {
  if (d === null) return null;
  return d.isZero() ? "0" : d.toFixed();
}
const dec = (v: string | null): Dec | null => (v === null ? null : new Dec(v));

// ---- 単純なグループ ----
function marume(c: Case): Json {
  const v = dec(c.value);
  return v === null ? dstr(roundOrNull(v, c.keta)) : dstr(round(v, c.keta));
}

function nyuryoku(c: Case): Json {
  const t = c.text as string;
  switch (c.fn) {
    case "isHissu": return NC.isHissu(t);
    case "isKetaNai": return NC.isKetaNai(t, c.max);
    case "isSuchi": return NC.isSuchi(t, c.seisu, c.shosu);
    case "isSeisu": return NC.isSeisu(t, c.keta);
    case "isDate": return NC.isDate(t);
    case "isTime": return NC.isTime(t);
    case "isCode": return NC.isCode(t);
    case "toDecimal": return dstr(NC.toDecimal(t));
    case "toDecimalOrNull": return dstr(NC.toDecimalOrNull(t));
    case "toInt": return NC.toInt(t);
    case "toIntOrNull": return NC.toIntOrNull(t);
    case "ketaFormat": return NC.ketaFormat(c.keta);
    case "getShosuKeta": return NC.getShosuKeta(dec(c.value));
    case "getHyojiKeta": return NC.getHyojiKeta(dec(c.value), c.keta);
    case "formatSuchi": return NC.formatSuchi(dec(c.value), c.keta);
    default: throw new Error("unknown fn: " + String(c.fn));
  }
}

function yoteiShape(k: SK.YoteiKey): Json {
  return { shukkaBi: k.shukkaBi, shukkaNo: k.shukkaNo, edaban: k.edaban, bangou: SK.yoteiBangou(k) };
}
function denpyoShape(k: SK.DenpyoKey): Json {
  return {
    shukkaBi: k.shukkaBi,
    shukkaNo: k.shukkaNo,
    edaban: k.edaban,
    ruikeiDaisu: k.ruikeiDaisu,
    bangou: SK.denpyoBangou(k),
    denpyoNo: SK.denpyoNo(k),
    hyoji: SK.denpyoHyoji(k),
    yoteiBangou: SK.yoteiBangou(SK.yoteiOf(k)),
  };
}

function shukkaKey(c: Case): Json {
  switch (c.fn) {
    case "formatBangou": return SK.formatBangou(c.no, c.edaban);
    case "yoteiParse": {
      const k = SK.parseYoteiKey(c.shukkaBi, c.bangou);
      return k === null ? null : yoteiShape(k);
    }
    case "denpyoParse": {
      const k = SK.parseDenpyoKey(c.shukkaBi, c.bangou);
      return k === null ? null : denpyoShape(k);
    }
    case "denpyoMake":
      return denpyoShape(SK.denpyoKeyOf({ shukkaBi: c.shukkaBi, shukkaNo: c.no, edaban: c.edaban }, c.ruikei));
    case "sql":
      return {
        yoteiWhereConst: SK.YOTEI_WHERE,
        denpyoWhereConst: SK.DENPYO_WHERE,
        yoteiWhere: SK.yoteiWhere(c.a),
        yoteiOn: SK.yoteiOn(c.a, c.b),
        yoteiBangouSql: SK.yoteiBangouSql(c.a),
        denpyoWhere: SK.denpyoWhere(c.a),
        denpyoOn: SK.denpyoOn(c.a, c.b),
        denpyoBangouSql: SK.denpyoBangouSql(c.a),
        denpyoHyojiSql: SK.denpyoHyojiSql(c.a),
      };
    case "constants": return { shukkaNoMax: SK.SHUKKA_NO_MAX, edabanMax: SK.EDABAN_MAX };
    default: throw new Error("unknown fn: " + String(c.fn));
  }
}

function zairyoKbn(c: Case): Json {
  if (c.fn === "constants") {
    return { max: ZK.ZAIRYO_KBN_MAX, min: ZK.ZAIRYO_KBN_MIN, settMax: ZK.ZAIRYO_KBN_MAX };
  }
  return { mei: ZK.getMei(c.kbn), kigo: ZK.getKigo(c.kbn), isKotsuzai: ZK.isKotsuzai(c.kbn) };
}

function gamenUtil(c: Case): Json {
  switch (c.fn) {
    case "suchiKetaSetsumei": return GU.suchiKetaSetsumei(c.seisu, c.shosu);
    case "toHizuke": return GU.toHizuke(c.value);
    case "getKyoyoShosuKeta": return GU.getKyoyoShosuKeta(c.tag, c.text, c.keta);
    default: throw new Error("unknown fn: " + String(c.fn));
  }
}

// ---- Master/HaigoHanei ----
const toBins = (arr: Case[]): HaneiNyuryoku[] =>
  arr.map((b) => ({ binNo: b.binNo, zairyoKbn: b.kbn, keta: b.keta, hiritsu: dec(b.hiritsu), haigoRyo: dec(b.haigoRyo) }));
const kekkaOut = (kekka: readonly HaneiKekka[]): Json => kekka.map((k) => ({ binNo: k.binNo, tanniRyo: dstr(k.tanniRyo) }));
const haneiOut = (r: ReturnType<typeof hanei>): Json =>
  r.ok ? { ok: true, kekka: kekkaOut(r.kekka) } : { ok: false, message: r.error };

function haigoHanei(c: Case): Json {
  const bins = toBins(c.bins);
  switch (c.fn) {
    case "hanei": return haneiOut(hanei(bins));
    case "kakunin": {
      const kekka: HaneiKekka[] = c.kekka.map((k: Case) => ({ binNo: k.binNo, tanniRyo: dec(k.tanniRyo) }));
      const hyoji = (c.hyoji as (string | null)[]).map(dec);
      return getKakuninGyo(bins, hyoji, kekka).map((h) => ({ binNo: h.binNo, mae: dstr(h.mae), ato: dstr(h.ato) }));
    }
    case "haneiKakunin": {
      const r = hanei(bins);
      const hyoji = (c.hyoji as (string | null)[]).map(dec);
      return {
        hanei: haneiOut(r),
        kakunin: r.ok ? getKakuninGyo(bins, hyoji, r.kekka).map((h) => ({ binNo: h.binNo, mae: dstr(h.mae), ato: dstr(h.ato) })) : null,
      };
    }
    default: throw new Error("unknown fn: " + String(c.fn));
  }
}

// ---- グループ "db"(使い捨ての DB を一時フォルダに作る) ----
const TABLES = new Set(["M_SETTEI", "M_BIN", "M_KEIYAKU", "M_HAIGO", "M_HAIGO_TANNI", "T_YOTEI", "T_YOTEI_SHIJI", "T_JISSEKI", "T_DOKAJU"]);

function checkTable(t: string): void {
  if (!TABLES.has(t)) throw new Error("unknown table: " + t);
}

function cell(v: unknown): Json {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "number" && Number.isInteger(v)) return v;
  throw new Error("cell " + typeof v);
}

/** 行が 0 件でも列名を返すため、列名は別に取る */
function tableOutWithColumns(db: Db, sql: string, params: Record<string, unknown>): Json {
  const stmt = db.prepare(sql);
  const columns = stmt.columns().map((c) => c.name);
  const rows = query(db, sql, params);
  return { columns: uniqueCols(columns), rows: rows.map((r) => JSON.stringify(Object.values(r).map(cell))) };
}

/** DbAccess.query と同じ重複列名の付け方(X, X1, X2…) */
function uniqueCols(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n) => {
    let cand = n;
    for (let i = 1; used.has(cand); i++) cand = `${n}${i}`;
    used.add(cand);
    return cand;
  });
}

function spec(e: Case): unknown {
  const t = e.t as string;
  const v = e.v as string | undefined;
  switch (t) {
    case "null": return null;
    case "s": return v;
    case "i": {
      const big = BigInt(v!);
      return big >= BigInt(Number.MIN_SAFE_INTEGER) && big <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(big) : big;
    }
    case "r": return Number(v);
    case "d": return new Dec(v!);
    default: throw new Error("spec t: " + t);
  }
}

class DbSession {
  readonly dir = fs.mkdtempSync(path.join(os.tmpdir(), "equiv-ts-"));
  readonly file = path.join(this.dir, "t.db");

  withDb<T>(body: (db: Db) => T): T {
    const db = openDatabase(this.file);
    try {
      return body(db);
    } finally {
      db.close();
    }
  }

  dispose(): void {
    fs.rmSync(this.dir, { recursive: true, force: true });
  }
}

function dumpTable(db: Db, t: string): Json {
  checkTable(t);
  const pk = query(db, "SELECT name FROM pragma_table_info(@T) WHERE pk > 0 ORDER BY pk", { T: t }).map((r) => String(r.name));
  return tableOutWithColumns(db, `SELECT * FROM ${t} ORDER BY ${pk.join(", ")}`, {});
}

function setteiOp(db: Db, s: Case): Json {
  const store = createSetteiStore(db);
  switch (s.fn) {
    case "getString": return s.default === undefined ? ST.getString(store, s.key) : ST.getString(store, s.key, s.default);
    case "getDecimal": return dstr(ST.getDecimal(store, s.key, new Dec(s.default)));
    case "getInt": return ST.getInt(store, s.key, s.default);
    case "setValue": ST.setValue(store, s.key, s.value); return "ok";
    case "kaishaMei": return ST.getKaishaMei(store);
    case "kojoMei": return ST.getKojoMei(store);
    case "gosaInjiKeta": return ST.getGosaInjiKeta(store);
    case "getHanteiKijun": return dstr(ST.getHanteiKijun(store, s.kbn));
    case "setHanteiKijun": ST.setHanteiKijun(store, s.kbn, new Dec(s.kijun)); return "ok";
    case "getHanteiKijunAll": {
      const o: { [k: string]: Json } = {};
      for (const [k, v] of ST.getHanteiKijunAll(store)) o[String(k)] = dstr(v);
      return o;
    }
    default: throw new Error("unknown settei fn: " + String(s.fn));
  }
}

function convOp(db: Db, s: Case): Json {
  const v = spec(s.v);
  switch (s.fn) {
    case "toStr": return dbToStr(v);
    case "toDecimal": return dstr(dbToDecimal(v));
    case "toInt": return dbToInt(v);
    case "p": return tableOutWithColumns(db, "SELECT typeof(@v) AS t, @v AS v", { v });
    default: throw new Error("unknown conv fn: " + String(s.fn));
  }
}

function txOp(db: Db, s: Case): Json {
  try {
    runInTransaction(db, (tx) => {
      for (const sql of s.sqls as string[]) execute(tx, sql);
      count(tx, "SELECT COUNT(*) FROM sqlite_master");
      if (s.fail) throw new Error("途中で失敗");
    });
    return { completed: true };
  } catch {
    return { completed: false };
  }
}

function dbStep(session: DbSession, s: Case): Json {
  const params = (s.params ?? {}) as Record<string, unknown>;
  switch (s.op) {
    case "init": initDatabase(session.file, insertSampleData); return "ok";
    case "touch": fs.writeFileSync(session.file, Buffer.alloc(0)); return "ok";
    case "exec": return session.withDb((db) => execute(db, s.sql, params));
    case "query": return session.withDb((db) => tableOutWithColumns(db, s.sql, params));
    case "scalar":
      return session.withDb((db) => {
        const v = scalar(db, s.sql, params);
        if (v === undefined) return { kind: "none", value: null };
        if (v === null) return { kind: "null", value: null };
        return { kind: "value", value: cell(v) };
      });
    case "count": return session.withDb((db) => count(db, s.sql, params));
    case "exists": return session.withDb((db) => exists(db, s.sql, params));
    case "tx": return session.withDb((db) => txOp(db, s));
    case "dump": return session.withDb((db) => dumpTable(db, s.table));
    case "schema":
      checkTable(s.table);
      return session.withDb((db) =>
        tableOutWithColumns(db, 'SELECT CAST(cid AS TEXT) AS cid, name, type, CAST("notnull" AS TEXT) AS nn, CAST(dflt_value AS TEXT) AS dflt_value, CAST(pk AS TEXT) AS pk FROM pragma_table_info(@T) ORDER BY cid', { T: s.table }),
      );
    case "tables":
      return session.withDb((db) => query(db, "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map((r) => String(r.name)));
    case "settei": return session.withDb((db) => setteiOp(db, s));
    case "conv": return session.withDb((db) => convOp(db, s));
    default: throw new Error("unknown op: " + String(s.op));
  }
}

function dbCase(c: Case): Json {
  const session = new DbSession();
  try {
    return (c.steps as Case[]).map((s) => {
      try {
        return dbStep(session, s);
      } catch (e) {
        return { error: errorKind(e) };
      }
    });
  } finally {
    session.dispose();
  }
}

// ---- ファイル単位の実行 ----
const HANDLERS: Record<string, (c: Case) => Json> = {
  marume,
  nyuryoku,
  shukkaKey,
  zairyoKbn,
  gamenUtil,
  haigoHanei,
  db: dbCase,
};

function runFile(input: string, output: string): number {
  const doc = JSON.parse(fs.readFileSync(input, "utf-8")) as { group: string; cases: Case[] };
  const handler = HANDLERS[doc.group];
  if (handler === undefined) throw new Error("unknown group: " + doc.group);
  const results = doc.cases.map((c) => {
    try {
      return { id: c.id as string, result: handler(c) };
    } catch (e) {
      return { id: c.id as string, error: errorKind(e) };
    }
  });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(results, null, 2) + "\n", "utf-8");
  return results.length;
}

const TARGETS = [
  ["Common/inputs", "Common/new"],
  ["Master/inputs", "Master/new"],
  ["Common/fresh/inputs", "Common/fresh/new"],
  ["Master/fresh/inputs", "Master/fresh/new"],
] as const;

describe("新旧比較: Common / Master(HaigoHanei) の新しい側の出力", () => {
  for (const [inDir, outDir] of TARGETS) {
    const absIn = path.join(EQ_ROOT, inDir);
    const files = fs.existsSync(absIn) ? fs.readdirSync(absIn).filter((f) => f.endsWith(".json")).sort() : [];
    for (const f of files) {
      it(`${inDir}/${f}`, () => {
        const n = runFile(path.join(absIn, f), path.join(EQ_ROOT, outDir, f));
        expect(n).toBeGreaterThan(0);
      });
    }
  }
});
