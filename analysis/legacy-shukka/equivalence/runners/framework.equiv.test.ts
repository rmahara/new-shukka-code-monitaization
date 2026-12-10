// 新旧比較(Framework): .NET の実行時の挙動の実測値(legacy/)と、新しい側(TypeScript)の同じ入力での結果を照合する。
// 実行: npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/framework.equiv.test.ts
// 差が出ても失敗にはしない(観測が目的)。new/<グループ>.json に新しい側の出力、compare/<グループ>.json に不一致の一覧を書く。
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { Dec, round } from "@domain/Common/Marume";
import * as NC from "@domain/Common/NyuryokuCheck";
import { parseInt32 } from "@domain/Common/Settei";
import { parseDecimal } from "../../../../modernized/legacy-shukka/Common/Settei/src/main/parseNumber";
import { toDecimal as dbToDecimal } from "@domain/Common/DbAccess";
import { toHizuke } from "@domain/Common/GamenUtil";
import { ZAIRYO_KBN } from "@domain/Common/ZairyoKbn";
import { formatKijun, formatSa, formatSuchi as injiFormatSuchi } from "@domain/Report/TanniryoInji";
import { tryParseGosaKeta, tryParseKijun } from "@domain/Report/TanniryoPrint";
import { RETSU_SU } from "@domain/Report/TanniryoModel";
import type { TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { formatNonyuBi, keisanMizuCementHi, keisanMizuKetsugozaiHi } from "../../../../modernized/legacy-shukka/Report/Nonyusho/src/main/calc";
import { getShokiShukkaBi } from "../../../../modernized/legacy-shukka/Shukka/FrmDokaju/src/main/hyoji";
import { kyoyosa, tanniRyo } from "../../../../modernized/legacy-shukka/Report/TanniryoCalc/src/main/hantei";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "Framework");
const read = <T>(kind: string, name: string): T => JSON.parse(readFileSync(join(ROOT, kind, `${name}.json`), "utf8")) as T;
const write = (kind: string, name: string, value: unknown): void => {
  mkdirSync(join(ROOT, kind), { recursive: true });
  writeFileSync(join(ROOT, kind, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`, "utf8");
};

type Case = { id: string; result: any };
type Json = any;
const D = (s: string): Dec => new Dec(s);
/** decimal の正規形(不変カルチャ、末尾の 0 なし、-0 は 0) */
const norm = (d: Dec | null): string | null => (d === null ? null : d.isZero() ? "0" : d.toFixed());
const thrown = <T>(f: () => T): T | { error: string } => {
  try {
    return f();
  } catch (e) {
    return { error: e instanceof Error ? e.constructor.name : "unknown" };
  }
};
const isErr = (v: unknown): boolean => typeof v === "object" && v !== null && "error" in v;
const okOf = (f: () => Dec | number | null): { ok: boolean; value: string | null } => {
  try {
    const v = f();
    return { ok: true, value: v === null ? null : typeof v === "number" ? String(v) : norm(v) };
  } catch {
    return { ok: false, value: null };
  }
};
const okNull = (v: Dec | number | null): { ok: boolean; value: string | null } =>
  v === null ? { ok: false, value: null } : { ok: true, value: typeof v === "number" ? String(v) : norm(v) };

interface Mismatch {
  id: string;
  key: string;
  legacy: Json;
  ts: Json;
}

/** legacy と ts のキーの交わりだけを比べる(ts にないキーは「対応なし」)。error 同士は型名を無視して一致とみなす */
function compare(legacy: Case[], ts: Case[]): { total: number; compared: number; mismatches: Mismatch[] } {
  const mismatches: Mismatch[] = [];
  let compared = 0;
  const byId = new Map(legacy.map((c) => [c.id, c]));
  for (const t of ts) {
    const l = byId.get(t.id);
    if (l === undefined) continue;
    const walk = (a: Json, b: Json, key: string): void => {
      if (b !== null && typeof b === "object" && !Array.isArray(b) && !isErr(b) && !isErr(a)) {
        for (const k of Object.keys(b)) {
          if (a !== null && typeof a === "object" && k in a) walk(a[k], b[k], key === "" ? k : `${key}.${k}`);
        }
        return;
      }
      compared++;
      const same = isErr(a) && isErr(b) ? true : JSON.stringify(a) === JSON.stringify(b);
      if (!same) mismatches.push({ id: t.id, key, legacy: a, ts: b });
    };
    walk(l.result, t.result, "");
  }
  return { total: ts.length, compared, mismatches };
}

function finish(name: string, legacy: Case[], ts: Case[]): void {
  write("new", name, ts);
  const c = compare(legacy, ts);
  // 比べた値の数と不一致の数を、キーごと・(掃引なら)現実的な入力/桁の多い入力ごとに数える
  const byKey: Record<string, number> = {};
  for (const m of c.mismatches) {
    const k = `${m.id.endsWith("s") && name.startsWith("sweep") ? "stress" : "real"} ${m.key}`;
    byKey[k] = (byKey[k] ?? 0) + 1;
  }
  write("compare", name, { group: name, cases: c.total, comparedValues: c.compared, mismatchCount: c.mismatches.length, mismatchesByKey: byKey, mismatches: c.mismatches.slice(0, 300) });
  console.log(`[framework] ${name}: cases=${c.total} compared=${c.compared} mismatches=${c.mismatches.length}`);
  expect(ts.length).toBe(legacy.length);
}

describe("Framework: .NET の実測 vs TypeScript", () => {
  it("1 書式の丸め", () => {
    const inp = read<{ values: string[]; ketas: number[] }>("inputs", "format");
    const legacy = read<Case[]>("legacy", "format");
    const ts: Case[] = inp.values.map((v) => {
      const d = D(v);
      const raw: Record<string, string> = {};
      for (const [f, k] of [["0", 0], ["0.0", 1], ["0.00", 2], ["0.000", 3], ["F0", 0], ["F1", 1], ["F2", 2], ["F3", 3]] as const) {
        raw[f] = (d.isZero() ? D("0") : d).toFixed(k); // 単純な移植(Dec.toFixed)
      }
      const nyu: Record<string, unknown> = {};
      const inji: Record<string, unknown> = {};
      for (const k of inp.ketas) {
        nyu[String(k)] = thrown(() => NC.formatSuchi(d, k));
        inji[String(k)] = thrown(() => injiFormatSuchi(d, k));
      }
      const sa: Record<string, unknown> = {};
      for (const k of [0, 1, 2]) sa[String(k)] = thrown(() => formatSa(d, k));
      return {
        id: v,
        result: {
          raw,
          nyuryokuFormatSuchi: nyu,
          injiFormatSuchi: inji,
          injiFormatSa: sa,
          injiFormatKijun: thrown(() => formatKijun(d)),
          shosuKeta: thrown(() => NC.getShosuKeta(d)),
          hyojiKeta1: thrown(() => NC.getHyojiKeta(d, 1)),
        },
      };
    });
    finish("format", legacy, ts);
  });

  it("2 四則と Round", () => {
    const inp = read<{ id: string; op: string; a: string; b: string; n: number }[]>("inputs", "arith");
    const legacy = read<Case[]>("legacy", "arith");
    const ts: Case[] = inp.map((c) => ({
      id: c.id,
      result: thrown(() => {
        const a = D(c.a);
        const b = c.b === "" ? D("0") : D(c.b);
        let r: Dec;
        switch (c.op) {
          case "div":
            if (b.isZero()) throw new RangeError("div0");
            r = a.div(b);
            break;
          case "mul":
            r = a.times(b);
            break;
          case "add":
            r = a.plus(b);
            break;
          case "sub":
            r = a.minus(b);
            break;
          case "div3mul3":
            r = a.div(b).times(b);
            break;
          default:
            r = round(a, c.n);
        }
        return { norm: norm(r) };
      }),
    }));
    finish("arith", legacy, ts);
  });

  it("3 文字から数への変換", () => {
    const inp = read<string[]>("inputs", "parse");
    const legacy = read<Case[]>("legacy", "parse");
    const ts: Case[] = inp.map((s) => ({
      id: s,
      result: {
        nyuryokuToDecimal: okOf(() => NC.toDecimal(s)),
        nyuryokuToInt: okOf(() => NC.toInt(s)),
        tryParseKijun: okNull(tryParseKijun(s)),
        tryParseGosaKeta: okNull(tryParseGosaKeta(s)),
        setteiGetDecimal: okNull(parseDecimal(s)),
        setteiGetInt: okNull(parseInt32(s)),
        dbToDecimal: okOf(() => dbToDecimal(s)),
        trim: NC.trimNet(s),
        isHissu: NC.isHissu(s),
        isSuchi_4_2: NC.isSuchi(s, 4, 2),
        isSeisu_3: NC.isSeisu(s, 3),
        isCode: NC.isCode(s),
      },
    }));
    finish("parse", legacy, ts);
  });

  it("4 日付と時刻", () => {
    const inp = read<string[]>("inputs", "dates");
    const legacy = read<Case[]>("legacy", "dates");
    const ts: Case[] = inp.map((s) => ({
      id: s,
      result: { toHizuke: toHizuke(s), isDate: NC.isDate(s), isTime: NC.isTime(s), formatNonyuBi: thrown(() => formatNonyuBi(s)) },
    }));
    finish("dates", legacy, ts);
  });

  it("4 DateTimePicker の範囲(RULE-163): 実績の最新日が範囲外のときの開いた日", () => {
    const dtp = read<{ clamp: { input: string; getHaniNaiHizuke: string }[] }>("legacy", "dtp");
    const legacy: Case[] = dtp.clamp.map((c) => ({ id: c.input, result: { shokiShukkaBi: c.getHaniNaiHizuke.slice(0, 10) } }));
    const db = new Database(":memory:");
    db.exec("CREATE TABLE T_JISSEKI(SHUKKA_BI TEXT)");
    const ts: Case[] = dtp.clamp.map((c) => {
      db.exec("DELETE FROM T_JISSEKI");
      db.prepare("INSERT INTO T_JISSEKI VALUES (?)").run(c.input);
      // 新しい側は範囲に収めず、DB の値をそのまま開いた日にする
      return { id: c.input, result: { shokiShukkaBi: getShokiShukkaBi(db as never, "2026-12-09") } };
    });
    db.close();
    finish("dtp", legacy, ts);
  });

  it("5 文字列の並べ替え", () => {
    const inp = read<{ id: string; items: string[] }[]>("inputs", "sort");
    const legacy = read<Case[]>("legacy", "sort");
    const db = new Database(":memory:");
    db.exec("CREATE TABLE t(s TEXT, i INTEGER)");
    const sqlite = (items: string[], collate: string): string[] => {
      db.exec("DELETE FROM t");
      const ins = db.prepare("INSERT INTO t VALUES (?, ?)");
      items.forEach((s, i) => ins.run(s, i));
      return (db.prepare(`SELECT s FROM t ORDER BY s${collate}, i`).all() as { s: string }[]).map((r) => r.s);
    };
    const ord = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
    const ts: Case[] = inp.map((l) => ({
      id: l.id,
      result: {
        ordinal: [...l.items].sort(ord),
        cultureJaJP: [...l.items].sort((a, b) => a.localeCompare(b, "ja-JP")),
        sqliteBinary: sqlite(l.items, ""),
        sqliteNocase: sqlite(l.items, " COLLATE NOCASE"),
      },
    }));
    const row = db.prepare("select sqlite_version() v").get() as { v: string };
    write("new", "env", { node: process.version, sqliteVersion: row.v });
    db.close();
    finish("sort", legacy, ts);
  });

  const sweeps: [string, (c: Json) => Json][] = [
    ["sweep-mizu-cement", (c) => ({ rounded: norm(keisanMizuCementHi(D(c.mizu), D(c.cement))), raw: norm(D(c.mizu).div(D(c.cement)).times(100)) })],
    [
      "sweep-mizu-ketsugozai",
      (c) => {
        const k = [c.k1, c.k2].map((x: string | null) => (x === null ? null : D(x)));
        const kei = k.reduce<Dec>((s, x) => s.plus(x ?? 0), D("0"));
        const waru = (c.cement === null ? D("0") : D(c.cement)).plus(kei);
        return {
          rounded: norm(keisanMizuKetsugozaiHi(D(c.mizu), c.cement === null ? null : D(c.cement), k)),
          raw: kei.isZero() || waru.isZero() ? null : norm(D(c.mizu).div(waru).times(100)),
        };
      },
    ],
    [
      "sweep-tanniryo",
      (c) => {
        const retsu: TanniryoRetsuJoho[] = [{ index: 0, binNo: 1, zairyoKbn: ZAIRYO_KBN.CEMENT, midashi: "C", isKei: false, shiyo: true, keiryoKeta: c.keta, binKigo: "" }];
        const goukei = Array.from({ length: RETSU_SU }, () => null as Dec | null);
        goukei[0] = D(c.goukei);
        const waru = D(c.seizo).times(D(c.warimashi));
        return { rounded: norm(tanniRyo(retsu, goukei, waru)[0] ?? null), raw: norm(D(c.goukei).div(waru)) };
      },
    ],
    [
      "sweep-kyoyosa",
      (c) => {
        const retsu: TanniryoRetsuJoho[] = [{ index: 0, binNo: 1, zairyoKbn: ZAIRYO_KBN.CEMENT, midashi: "C", isKei: false, shiyo: true, keiryoKeta: 3, binKigo: "" }];
        const a = Array.from({ length: RETSU_SU }, () => null as Dec | null);
        const b = Array.from({ length: RETSU_SU }, () => null as Dec | null);
        a[0] = D(c.a);
        b[0] = D(c.b);
        const r = kyoyosa(retsu, a, b, new Map([[ZAIRYO_KBN.CEMENT, D("1")]]), c.gosaKeta);
        const zero = D(c.a).isZero();
        return {
          rounded: zero ? null : norm(r.sa[0] ?? null),
          gohi: zero ? null : r.gohi[0],
          raw: zero ? null : norm(D(c.b).minus(D(c.a)).div(D(c.a)).times(100)),
        };
      },
    ],
    [
      "sweep-junsan",
      (c) => {
        const x = D(c.x), y = D(c.y), z = D(c.z);
        let raw: Dec | null;
        switch (c.kind) {
          case 0: raw = x.times(D("1").plus(y.div(100))); break;
          case 1: raw = y.isZero() || z.isZero() ? null : x.div(y).div(z); break;
          case 2: raw = x.div(D("1").plus(y.div(100))); break;
          default: raw = x.times(1).plus(y.times(2)).plus(z.times(3)).div(6);
        }
        return { rounded: raw === null ? null : norm(round(raw, c.keta)), raw: norm(raw) };
      },
    ],
  ];
  for (const [name, f] of sweeps) {
    it(`2 計算式の掃引 ${name}`, () => {
      const inp = read<Json[]>("inputs", name);
      const legacy = read<Case[]>("legacy", name);
      const ts: Case[] = inp.map((c) => ({ id: c.id, result: thrown(() => f(c)) }));
      finish(name, legacy, ts);
    });
  }
});
