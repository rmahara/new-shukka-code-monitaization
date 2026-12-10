// 単位量計量印字記録(TanniryoCalc / Inji / Junsan / Model / Yomikomi)の新旧比較。新しい側(TypeScript)の実行。
// レガシー側は harness/Tanniryo(.NET)。同じ入力(<入力フォルダ>/tanniryo-*.json)を読み、同じ形式・同じキーの順で <出力フォルダ> に書く。
//   開発用: npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/tanniryo.equiv.test.ts
//   新しい入力: 上に EQUIV_INPUTS=analysis/legacy-shukka/equivalence/Report/fresh/inputs EQUIV_OUT=.../Report/fresh/new を付ける
// 出力の約束は PROTOCOL.md。出力を手で直さない。新しい側のコードは変更しない。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSetteiStore, execute, openDatabase, runInTransaction } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { Dec } from "@domain/Common/Marume";
import { denpyoBangou } from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import {
  getBinRetsu,
  getBinRetsuMei,
  getBinSuMax,
  getRetsuMei,
  keisan,
} from "@domain/Report/TanniryoCalc";
import {
  formatGohi,
  formatKijun,
  formatSa,
  formatSuchi,
  makeInjiGyo,
  makeKetsugoHani,
} from "@domain/Report/TanniryoInji";
import { RETSU_SU, denpyoNoOf, hyojiRetsu } from "@domain/Report/TanniryoModel";
import type {
  BinJoho,
  TanniryoBatchGyo,
  TanniryoHeader,
  TanniryoInjiGyo,
  TanniryoKekka,
  TanniryoKetsugo,
  TanniryoNyuryoku,
  TanniryoRetsuJoho,
} from "@domain/Report/TanniryoModel";
import { getInjiGyo } from "@domain/Report/TanniryoPrint";
import { getDenpyoList, sakusei } from "@domain/Report/TanniryoYomikomi";

void createSetteiStore;

const ROOT = path.resolve(import.meta.dirname, "..");
const IN_DIR = path.resolve(process.env["EQUIV_INPUTS"] ?? path.join(ROOT, "Report", "inputs"));
const OUT_DIR = path.resolve(process.env["EQUIV_OUT"] ?? path.join(ROOT, "Report", "new"));

type J = any; // eslint-disable-line @typescript-eslint/no-explicit-any -- 入力 JSON

// ---- 出力の形(キーの順は harness/Tanniryo/Groups.cs の Out と同じ) -----------------------------------------------
const d = (v: Dec | null): string | null => (v === null ? null : v.isZero() ? "0" : v.toFixed());
const dl = (l: readonly (Dec | null)[]): (string | null)[] => l.map(d);
const bt = (l: readonly TanniryoBatchGyo[]) => l.map((b) => ({ batchNo: b.batchNo, neriRyo: d(b.neriRyo), atai: dl(b.atai) }));

const headerOut = (h: TanniryoHeader) => ({
  shukkaBi: h.shukkaBi,
  shukkaNo: h.shukkaNo,
  sekoshaMei: h.sekoshaMei,
  genbaMei: h.genbaMei,
  haigoNo: h.haigoNo,
  yobikata: h.yobikata,
  shaBan: h.shaBan,
  seizoRyo: d(h.seizoRyo),
  ruikeiDaisu: h.ruikeiDaisu,
  hatsuJikoku: h.hatsuJikoku,
  yosekiWarimashi: d(h.yosekiWarimashi),
  denpyoNo: denpyoNoOf(h),
});
const retsuOut = (r: TanniryoRetsuJoho) => ({
  index: r.index,
  binNo: r.binNo,
  zairyoKbn: r.zairyoKbn,
  midashi: r.midashi,
  isKei: r.isKei,
  shiyo: r.shiyo,
  keiryoKeta: r.keiryoKeta,
  binKigo: r.binKigo,
});
const injiOut = (g: TanniryoInjiGyo) => ({
  shubetsu: g.shubetsu,
  daimidashi: g.daimidashi,
  shomidashi: g.shomidashi,
  batchNo: g.batchNo,
  atai: [...g.atai],
  tanni: g.tanni,
  isKetsugo: g.isKetsugo,
});
const ketsugoOut = (k: TanniryoKetsugo) => ({ kaishi: k.kaishi, su: k.su, keiRetsu: k.keiRetsu });

function kekkaOut(k: TanniryoKekka) {
  const hyoji = hyojiRetsu(k.retsu);
  return {
    header: headerOut(k.header),
    retsu: k.retsu.map(retsuOut),
    hyojiRetsu: hyoji.map((r) => r.index),
    batchJikoku: [...k.batchJikoku],
    haigoKeikakuChi: dl(k.haigoKeikakuChi),
    shukkaShijiChi: dl(k.shukkaShijiChi),
    junsanMarume: dl(k.junsanMarume),
    hyomensuiRitsu: bt(k.hyomensuiRitsu),
    junsanSetteiChi: bt(k.junsanSetteiChi),
    setteiChi: bt(k.setteiChi),
    tanniA: dl(k.tanniA),
    keiryoChi: bt(k.keiryoChi),
    keiryoKei: dl(k.keiryoKei),
    tanniB: dl(k.tanniB),
    sa: dl(k.sa),
    hanteiKijun: dl(k.hanteiKijun),
    gohi: [...k.gohi],
    gyakuMarume: bt(k.gyakuMarume),
    gyakuMarume2: bt(k.gyakuMarume2),
    gyakusanHaigoChi: dl(k.gyakusanHaigoChi),
    gosaInjiKeta: k.gosaInjiKeta,
    keikoku: [...k.keikoku],
    ketsugoHani: makeKetsugoHani(hyoji).map(ketsugoOut),
    inji: makeInjiGyo(k).map(injiOut),
    injiGyoSu: { kijunOn: getInjiGyo(k, true).length, kijunOff: getInjiGyo(k, false).length },
  };
}

const kekkaRawOut = (k: TanniryoKekka) => ({
  yosekiHosho: dl(k.yosekiHosho),
  hyomensuiHoseiChi: bt(k.hyomensuiHoseiChi),
  hyomensuiHosei: bt(k.hyomensuiHosei),
  yoryoHenko: bt(k.yoryoHenko),
  setteiTanni: bt(k.setteiTanni),
  gyakuYoryoHenko: bt(k.gyakuYoryoHenko),
  gyakuHyomensuiHoseiChi: bt(k.gyakuHyomensuiHoseiChi),
  gyakuHyomensuiHosei: bt(k.gyakuHyomensuiHosei),
  gyakuYosekiHosho: bt(k.gyakuYosekiHosho),
});

// ---- 入力 JSON の読み取り -----------------------------------------------------------------------------------------
const dec = (v: unknown): Dec | null => (v === null || v === undefined ? null : new Dec(String(v)));
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const bin = (b: J): BinJoho => ({
  binNo: b.binNo,
  zairyoKbn: b.zairyoKbn,
  zairyoMei: str(b.zairyoMei),
  keiryoKeta: b.keiryoKeta,
  shiyo: b.shiyo === true,
  binKigo: str(b.binKigo),
});
const key = (k: J): DenpyoKey => ({ shukkaBi: str(k.shukkaBi), shukkaNo: k.shukkaNo, edaban: k.edaban, ruikeiDaisu: k.ruikeiDaisu });

function nyuryoku(c: J): TanniryoNyuryoku {
  const h = c.header;
  return {
    header: {
      shukkaBi: str(h.shukkaBi),
      shukkaNo: str(h.shukkaNo),
      sekoshaMei: str(h.sekoshaMei),
      genbaMei: str(h.genbaMei),
      haigoNo: str(h.haigoNo),
      yobikata: str(h.yobikata),
      shaBan: str(h.shaBan),
      seizoRyo: dec(h.seizoRyo),
      ruikeiDaisu: h.ruikeiDaisu ?? null,
      hatsuJikoku: str(h.hatsuJikoku),
      yosekiWarimashi: dec(h.yosekiWarimashi),
    },
    bins: c.bins.map(bin),
    haigoTanni: c.haigoTanni.map((x: J) => ({ binNo: x.binNo, tanniRyo: dec(x.tanniRyo), shijiRyo: dec(x.shijiRyo) })),
    dokaju: c.dokaju.map((x: J) => ({
      batchNo: x.batchNo,
      binNo: x.binNo,
      neriRyo: dec(x.neriRyo),
      setteiChi: dec(x.setteiChi),
      keiryoChi: dec(x.keiryoChi),
      hyomensuiRitsu: dec(x.hyomensuiRitsu),
      keiryoJikoku: str(x.keiryoJikoku),
    })),
    hanteiKijun: new Map(Object.entries(c.hanteiKijun as Record<string, string>).map(([k, v]) => [Number(k), new Dec(v)])),
    gosaInjiKeta: c.gosaInjiKeta,
  };
}

// ---- DB(一時フォルダ。終わったら消す) ---------------------------------------------------------------------------
let workDir = "";
let templateDb = "";

function makeTemplate(): void {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), "tanniryo-equiv-"));
  templateDb = path.join(workDir, "template.db");
  const db = openDatabase(templateDb);
  createTables(db);
  runInTransaction(db, (tx) => insertSampleData(tx));
  db.close();
}

function withDb<T>(file: string, body: (db: Db) => T): T {
  const db = openDatabase(file);
  try {
    return body(db);
  } finally {
    db.close();
  }
}

// ---- 例外の型名(.NET の型名に対応づける。メッセージは出さない) ------------------------------------------------
function errorName(e: unknown, indexIsOutOfRange = false): string {
  // 移植側が .NET の例外の代わりに投げる例外を、メッセージで .NET の型名に対応づける(TanniryoCalc/decNull.ts、DbAccess/convert.ts の方針)
  if (e instanceof RangeError && e.message.startsWith("0 で割る")) {
    return "DivideByZeroException";
  }
  if (e instanceof RangeError && e.message.startsWith("decimal の範囲外")) {
    return "OverflowException";
  }
  if (e instanceof Error && e.message.startsWith("decimal として読めない")) {
    return "FormatException";
  }
  if (e instanceof RangeError) {
    return indexIsOutOfRange ? "IndexOutOfRangeException" : "ArgumentOutOfRangeException";
  }
  if (e instanceof Error && e.message.startsWith("出荷日 ")) {
    return "InvalidOperationException"; // TanniryoCalc.Yomikomi の「出荷実績がありません」
  }
  return e instanceof Error ? e.constructor.name : "Error";
}

type Handler = (c: J) => { result: unknown; raw?: unknown };

const kekkaPair = (k: TanniryoKekka) => ({ result: kekkaOut(k), raw: kekkaRawOut(k) });

const handlers: Record<string, Handler> = {
  "tanniryo-keisan": (c) => kekkaPair(keisan(nyuryoku(c))),
  "tanniryo-sakusei": (c) => kekkaPair(withDb(templateDb, (db) => sakusei(db, key(c.key)))),
  "tanniryo-sakusei-sql": (c) => {
    const file = path.join(workDir, `case-${Math.random().toString(36).slice(2)}.db`);
    fs.copyFileSync(templateDb, file);
    try {
      return kekkaPair(
        withDb(file, (db) => {
          for (const sql of c.sql as string[]) {
            execute(db, sql);
          }
          return sakusei(db, key(c.key));
        }),
      );
    } finally {
      fs.rmSync(file, { force: true });
    }
  },
  "tanniryo-format": (c) => {
    const v = c.fn === "gohi" ? null : dec(c.value);
    switch (c.fn) {
      case "suchi":
        return { result: formatSuchi(v, c.keta) };
      case "sa":
        return { result: formatSa(v, c.keta) };
      case "kijun":
        return { result: formatKijun(v) };
      case "gohi":
        return { result: formatGohi(c.value ?? null) };
      default:
        throw new Error(c.fn);
    }
  },
  "tanniryo-list": (c) => {
    const list = withDb(templateDb, (db) => getDenpyoList(db, c.from, c.to, c.noFrom, c.noTo));
    return { result: { count: list.length, keys: list.map((k) => `${k.shukkaBi} ${denpyoBangou(k)}`) } };
  },
  "tanniryo-binretsu": (c) => {
    switch (c.fn) {
      case "binRetsu": {
        const bins = c.bins.map(bin);
        const t = c.tsuika === undefined || c.tsuika === null ? getBinRetsu(bins, c.haigo) : getBinRetsu(bins, c.haigo, c.tsuika);
        const mei = getBinRetsuMei(bins, c.haigo);
        return {
          result: {
            retsu: [...t.retsu].sort((a, b) => a[0] - b[0]).map(([a, b]) => [a, b]),
            afure: [...t.afureBinNo],
            mei: [...mei].sort((a, b) => a[0] - b[0]).map(([a, b]) => [a, b]),
          },
        };
      }
      case "retsuMei":
        return { result: Array.from({ length: RETSU_SU }, (_, i) => getRetsuMei(i)) };
      case "retsuMeiAt":
        return { result: getRetsuMei(c.retsu) };
      case "binSuMax":
        return { result: getBinSuMax(c.kbn) };
      case "ketsugo": {
        const retsu: TanniryoRetsuJoho[] = c.retsu.map((r: J) => ({
          index: r.index,
          binNo: r.binNo ?? null,
          zairyoKbn: r.zairyoKbn,
          midashi: str(r.midashi),
          isKei: r.isKei === true,
          shiyo: r.shiyo === true,
          keiryoKeta: r.keiryoKeta,
          binKigo: str(r.binKigo),
        }));
        return { result: makeKetsugoHani(retsu).map(ketsugoOut) };
      }
      default:
        throw new Error(c.fn);
    }
  },
};
const HAS_RAW = new Set(["tanniryo-keisan", "tanniryo-sakusei", "tanniryo-sakusei-sql"]);

// 出力の約束: UTF-8、LF、インデント 2、末尾に改行 1 つ
const write = (name: string, data: unknown): void => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, name), JSON.stringify(data, null, 2) + "\n", "utf8");
};

describe("単位量計量印字記録の新旧比較(新しい側の出力)", () => {
  const files = fs.existsSync(IN_DIR)
    ? fs.readdirSync(IN_DIR).filter((f) => /^tanniryo-.*\.json$/.test(f)).sort()
    : [];

  it("入力がある", () => {
    expect(files.length).toBeGreaterThan(0);
    makeTemplate();
  });

  for (const file of files) {
    const name = file.replace(/\.json$/, "");
    // 種類(ファイル名)。新しい入力(fresh)は 1 入力 1 ファイルで「種類-f01」の形
    const kind = Object.keys(handlers)
      .filter((k) => name === k || name.startsWith(`${k}-f`))
      .sort((a, b) => b.length - a.length)[0] as string;
    it(`${name} を実行して ${OUT_DIR} に書く`, () => {
      const handler = handlers[kind];
      expect(handler, `handler for ${name}`).toBeDefined();
      const cases: J[] = JSON.parse(fs.readFileSync(path.join(IN_DIR, file), "utf8"));
      const main: unknown[] = [];
      const raw: unknown[] = [];
      for (const c of cases) {
        try {
          const r = (handler as Handler)(c);
          main.push({ id: c.id, result: r.result });
          raw.push({ id: c.id, result: r.raw ?? null });
        } catch (e) {
          const err = { id: c.id, error: errorName(e, c.fn === "retsuMeiAt") };
          main.push(err);
          raw.push(err);
        }
      }
      write(`${name}.json`, main);
      if (HAS_RAW.has(kind)) {
        write(`${name}-raw.json`, raw);
      }
    });
  }

  it("使い捨ての DB を消す", () => {
    if (workDir !== "") {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
    expect(fs.existsSync(workDir)).toBe(false);
  });
});
