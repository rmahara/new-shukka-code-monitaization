// 新旧比較(納入書のデータ NonyushoData)の新しい側(TypeScript)の実行。
// harness/Nonyusho/Program.cs と同じ入力(Report/inputs/nonyusho-*.json、Report/fresh/inputs/nonyusho-*.json)を読み、
// Report/new/、Report/fresh/new/ に同じ形式(PROTOCOL.md)で書く。比較は compare.py(バイト比較)。
// 例外は型名だけを出す。新しい側の例外クラスは、レガシーで対応する .NET の型名に写す(下の dotnetTypeName)。
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { execute, openDatabase, query, toDecimal } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { getNonyushoData } from "@domain/Report/Nonyusho";
import type { NonyushoData } from "@domain/Report/Nonyusho";
// 純粋関数は index から公開されていないので、ソースを直接読む(読むだけ。変更しない)
import { keisanMizuCementHi, keisanMizuKetsugozaiHi, keisanRuikei, mojiHi, mojiYoseki } from "../../../../modernized/legacy-shukka/Report/Nonyusho/src/main/calc";
import type { Dec } from "@domain/Common/Marume";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPORT = join(HERE, "..", "Report");
const GROUPS = [
  { inputs: join(REPORT, "inputs"), out: join(REPORT, "new") },
  { inputs: join(REPORT, "fresh", "inputs"), out: join(REPORT, "fresh", "new") },
];

type Json = null | boolean | string | Json[] | { [k: string]: Json };
interface Case {
  id: string;
  type: string;
  sql?: string[];
  key?: DenpyoKey;
  [k: string]: unknown;
}
interface GyoIn {
  ruikeiDaisu: number;
  hatsuJikoku: string;
  seizoRyo: string | null;
}

/** 新しい側の例外を、レガシーで対応する .NET の型名にする */
function dotnetTypeName(e: unknown): string {
  if (!(e instanceof Error)) return "Unknown";
  if (e.name === "NonyushoNotFoundError") return "InvalidOperationException";
  if (e instanceof RangeError && e.message.startsWith("keta は")) return "ArgumentOutOfRangeException";
  if (e instanceof RangeError) return "OverflowException";
  if (e.message.startsWith("decimal として読めない文字列です。")) return "FormatException";
  // 整数列の読み取りに失敗(レガシーは DbAccess.Query の DataTable への読み込みで ArgumentException)
  if (e.message.startsWith("int として読めない")) return "ArgumentException";
  if (e.name === "SqliteError") return "SqliteException";
  return e.name;
}

function makeDb(c: Case): Db {
  const db = openDatabase(":memory:");
  createTables(db);
  insertSampleData(db);
  for (const s of c.sql ?? []) execute(db, s);
  return db;
}

const dec = (s: string | null): Dec | null => (s === null ? null : toDecimal(s));
const canon = (d: Dec | null): string | null => {
  if (d === null) return null;
  const s = d.toFixed();
  return s === "-0" ? "0" : s;
};

function ok(id: string, result: Json): Json {
  return { id, result };
}
function guard(id: string, f: () => Json): Json {
  try {
    return ok(id, f());
  } catch (e) {
    return { id, error: dotnetTypeName(e) };
  }
}

function haki(n: NonyushoData): Json {
  return {
    denpyoNo: n.denpyoNo,
    nonyuBi: n.nonyuBi,
    atesaki: n.atesaki,
    kaishaMei: n.kaishaMei,
    kojoMei: n.kojoMei,
    nonyuBasho: n.nonyuBasho,
    shaBan: n.shaBan,
    hatsuJikoku: n.hatsuJikoku,
    chakuJikoku: n.chakuJikoku,
    nonyuYoseki: n.nonyuYoseki,
    ruikei: n.ruikei,
    yobikataKigo: n.yobikataKigo,
    yobiKyodo: n.yobiKyodo,
    slump: n.slump,
    saidaiSunpo: n.saidaiSunpo,
    cementKigo: n.cementKigo,
    haigoRetsu: n.haigoRetsu.map((h) => ({ midashi: h.midashi, atai: h.atai })),
    mizuCementHi: n.mizuCementHi,
    mizuKetsugozaiHi: n.mizuKetsugozaiHi,
    saikotsuzaiRitsu: n.saikotsuzaiRitsu,
    sludgeKokeibunRitsu: n.sludgeKokeibunRitsu,
    biko: [...n.biko],
  };
}

function pure(value: Dec | null, text: (v: Dec | null) => string): Json {
  return { value: canon(value), text: text(value) };
}

function runPure(c: Case): Json {
  switch (c.type) {
    case "ruikei": {
      const gyo = (c.gyo as GyoIn[]).map((g) => ({ ruikeiDaisu: g.ruikeiDaisu, hatsuJikoku: g.hatsuJikoku, seizoRyo: dec(g.seizoRyo) }));
      return pure(keisanRuikei(gyo, c.ruikeiDaisu as number), mojiYoseki);
    }
    case "mizu-cement":
      return pure(keisanMizuCementHi(dec(c.mizu as string | null), dec(c.cement as string | null)), mojiHi);
    case "mizu-ketsugo": {
      const kon = (c.konwazai as (string | null)[]).map(dec);
      return pure(keisanMizuKetsugozaiHi(dec(c.mizu as string | null), dec(c.cement as string | null), kon), mojiHi);
    }
    default:
      throw new Error("unknown type " + c.type);
  }
}

const pad = (n: number, w: number): string => String(n).padStart(w, "0");

function runCase(c: Case): Json[] {
  switch (c.type) {
    case "denpyo": {
      const db = makeDb(c);
      try {
        return [guard(c.id, () => haki(getNonyushoData(db, c.key as DenpyoKey)))];
      } finally {
        db.close();
      }
    }
    case "denpyo-all": {
      const db = makeDb(c);
      try {
        const rows = query(db, "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU FROM T_JISSEKI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU");
        return rows.map((r) => {
          const k: DenpyoKey = { shukkaBi: String(r["SHUKKA_BI"]), shukkaNo: Number(r["SHUKKA_NO"]), edaban: Number(r["EDABAN"]), ruikeiDaisu: Number(r["RUIKEI_DAISU"]) };
          return guard(`${c.id}/${k.shukkaBi}/${pad(k.shukkaNo, 3)}-${pad(k.edaban, 2)}/${k.ruikeiDaisu}`, () => haki(getNonyushoData(db, k)));
        });
      } finally {
        db.close();
      }
    }
    case "denpyo-msg": {
      const db = makeDb(c);
      try {
        try {
          getNonyushoData(db, c.key as DenpyoKey);
          return [ok(c.id, { threw: false })];
        } catch (e) {
          return [ok(c.id, { threw: true, type: dotnetTypeName(e), message: e instanceof Error ? e.message : String(e) })];
        }
      } finally {
        db.close();
      }
    }
    default:
      return [guard(c.id, () => runPure(c))];
  }
}

function runCases(cases: Case[]): Json[] {
  return cases.flatMap((c) => {
    try {
      return runCase(c);
    } catch (e) {
      return [{ id: c.id, error: dotnetTypeName(e) }];
    }
  });
}

describe("nonyusho equivalence (new side)", () => {
  for (const g of GROUPS) {
    let files: string[] = [];
    try {
      files = readdirSync(g.inputs).filter((f) => /^nonyusho-.*\.json$/.test(f));
    } catch {
      files = [];
    }
    for (const f of files) {
      it(`${g.inputs}/${f}`, () => {
        const cases = JSON.parse(readFileSync(join(g.inputs, f), "utf-8")) as Case[];
        const ids = cases.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        const results = runCases(cases);
        mkdirSync(g.out, { recursive: true });
        writeFileSync(join(g.out, f), JSON.stringify(results, null, 2) + "\n", "utf-8");
        expect(results.length).toBeGreaterThan(0);
        console.log(`equivalence cases executed: ${results.length} (${f})`);
      });
    }
  }
});
