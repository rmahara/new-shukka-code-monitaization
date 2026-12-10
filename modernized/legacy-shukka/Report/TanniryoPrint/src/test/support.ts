// Shared helpers for the Report/TanniryoPrint characterization tests (not a test file itself).
// Oracle = hand reading of Report/FrmTanniryoJoken.cs (J), FrmTanniryoJoken.Designer.cs (JD), TanniryoJokenCheck.cs (C),
// FrmTanniryoPreview.cs (P), FrmTanniryoPreview.Designer.cs (PD), TanniryoPrint.cs (T), TanniryoPrint.Hyo.cs (H), TanniryoLayout.cs (L),
// ChohyoHojo.cs (CH, DrawMoji). NO .NET run was used for any expected value.
// Golden data: fixtures/layoutGolden.json is written by tools/layout_reference.py (Python re-implementation of the C#, NOT a .NET run).
// A missing fixture FAILS the tests that need it (never skips).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach } from "vitest";
import { execute, openDatabase, query, type Db } from "@domain/Common/DbAccess";
import { createTables } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";
import { Dec } from "@domain/Common/Marume";
import type { DrawOp, Measure, TanniryoPage } from "../main/index";

const openDbs: Db[] = [];

afterEach(() => {
  for (const db of openDbs.splice(0)) {
    if (db.open) db.close();
  }
});

/** In-memory DB with the 9 tables and no rows. */
export function schemaDb(): Db {
  const db = openDatabase(":memory:");
  openDbs.push(db);
  createTables(db);
  return db;
}

/** Schema + sample data (13 bins, 5 mixes, 15 plans, 36 slips with T_DOKAJU, M_SETTEI KAISHA_MEI / HANTEI_KIJUN_1..6 = 1,2,1,3,3,3 / GOSA 0). */
export function sampleDb(): Db {
  const db = schemaDb();
  insertSampleData(db);
  return db;
}

export const SAMPLE_KAISHA_MEI = "架空生コンクリート株式会社";

/** Insert one T_JISSEKI row exactly as given (only for tests that need odd dates; no master is needed, ForeignKeys are OFF). */
export function insJisseki(db: Db, shukkaBi: string, shukkaNo: number, edaban: number, ruikeiDaisu: number): void {
  execute(
    db,
    "INSERT INTO T_JISSEKI (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, KEIYAKU_CD, HAIGO_NO, SHA_BAN, SEIZO_RYO, HATSU_JIKOKU, TOJITSU_RUIKEI_DAISU) " +
      "VALUES (@BI, @NO, @EDA, @R, 'K001', 'A04163', '000', '1.00', '08:00', 1)",
    { BI: shukkaBi, NO: shukkaNo, EDA: edaban, R: ruikeiDaisu },
  );
}

export function setSettei(db: Db, key: string, value: string): void {
  execute(
    db,
    "INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@K, @V) ON CONFLICT(SETTEI_KEY) DO UPDATE SET SETTEI_CHI = excluded.SETTEI_CHI",
    { K: key, V: value },
  );
}

export function getRawSettei(db: Db, key: string): string | null {
  const row = query(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @K", { K: key })[0];
  return row === undefined || row["SETTEI_CHI"] === null ? null : String(row["SETTEI_CHI"]);
}

export function snapshot(db: Db): string {
  return JSON.stringify(query(db, "SELECT * FROM M_SETTEI ORDER BY SETTEI_KEY"));
}

// ---------------------------------------------------------------------------------------------------------------
// numbers
// ---------------------------------------------------------------------------------------------------------------
/** Layout numbers are float32 in the C#; the port may use doubles. 1e-3 layout units (1/100 inch) is the tolerance. */
export const TOL = 1e-3;
export const near = (a: number, b: number, tol = TOL): boolean => Math.abs(a - b) <= tol;

// ---------------------------------------------------------------------------------------------------------------
// fake measure: full-width = size, half-width = size / 2 (half-width = ASCII 0x20-0x7E and U+FF61-U+FF9F, like L:SuiteiHaba)
// ---------------------------------------------------------------------------------------------------------------
const isHankaku = (c: string): boolean => (c >= " " && c <= "~") || (c >= "｡" && c <= "ﾟ");
export const fakeMeasure: Measure = (text, _fontName, fontSizePt) =>
  [...text].reduce((sum, c) => sum + (isHankaku(c) ? fontSizePt / 2 : fontSizePt), 0);

// ---------------------------------------------------------------------------------------------------------------
// draw ops (loose view so the port may add fields)
// ---------------------------------------------------------------------------------------------------------------
export interface OpView {
  readonly kind: "text" | "line" | "rect";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly text?: string;
  readonly fontName?: string;
  readonly fontSize?: number;
  readonly align?: "left" | "center" | "right";
  readonly bold?: boolean;
  readonly lineWidth?: number;
  readonly dash?: readonly number[] | null;
}

export const view = (ops: readonly DrawOp[]): readonly OpView[] => ops as unknown as readonly OpView[];
export const texts = (ops: readonly DrawOp[]): OpView[] => view(ops).filter((o) => o.kind === "text");
export const lines = (ops: readonly DrawOp[]): OpView[] => view(ops).filter((o) => o.kind === "line");
export const rects = (ops: readonly DrawOp[]): OpView[] => view(ops).filter((o) => o.kind === "rect");

/** The text ops whose text equals `text` (in drawing order). */
export const textOf = (ops: readonly DrawOp[], text: string): OpView[] => texts(ops).filter((o) => o.text === text);

export function expectRect(op: OpView | undefined, x: number, y: number, w: number, h: number, label: string): string | null {
  if (op === undefined) return `${label}: op missing`;
  const ok = near(op.x, x) && near(op.y, y) && near(op.w, w) && near(op.h, h);
  return ok ? null : `${label}: expected (${x}, ${y}, ${w}, ${h}) got (${op.x}, ${op.y}, ${op.w}, ${op.h})`;
}

// ---------------------------------------------------------------------------------------------------------------
// golden fixture
// ---------------------------------------------------------------------------------------------------------------
export type GoldenOp =
  | readonly ["t", number, number, number, number, string, number, "left" | "center" | "right", 0 | 1]
  | readonly ["l", number, number, number, number, number, 0 | 1]
  | readonly ["r", number, number | null, number, number | null, number, number | null];

export interface PageJson {
  readonly pageNo: number;
  readonly kekkaPage: number;
  readonly kaishaMei: string;
  readonly header: {
    readonly shukkaBi: string; readonly shukkaNo: string; readonly sekoshaMei: string; readonly genbaMei: string;
    readonly haigoNo: string; readonly yobikata: string; readonly shaBan: string; readonly seizoRyo: string | null;
    readonly ruikeiDaisu: number | null; readonly hatsuJikoku: string; readonly yosekiWarimashi: string | null;
  };
  readonly batchJikoku: readonly string[];
  readonly retsu: TanniryoPage["retsu"];
  readonly gyo: TanniryoPage["gyo"];
  readonly ketsugo: TanniryoPage["ketsugo"];
}

export interface GoldenScenario {
  readonly name: string;
  readonly note: string;
  readonly page: PageJson;
  readonly pageSu: number;
  readonly hyoPageSu: number;
  readonly shikiPage: number;
  readonly pages: readonly { kekkaPage: number; pageNo: number; ops: readonly GoldenOp[] }[];
}

export interface Golden {
  readonly shiki: readonly string[];
  readonly scenarios: readonly GoldenScenario[];
  readonly extra: Record<string, number>;
  readonly samplePages: Record<string, { rows: number; cols: number; pageSu: number; hyoBottom: number[] }>;
}

function readJson<T>(relative: string): T {
  const path = fileURLToPath(new URL(relative, import.meta.url));
  if (!existsSync(path)) {
    throw new Error(`fixture missing: ${path} (run: python -I modernized/legacy-shukka/Report/TanniryoPrint/tools/layout_reference.py)`);
  }
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

let goldenCache: Golden | null = null;
export function loadGolden(): Golden {
  goldenCache ??= readJson<Golden>("./fixtures/layoutGolden.json");
  return goldenCache;
}

export function scenarioOf(name: string): GoldenScenario {
  const s = loadGolden().scenarios.find((x) => x.name === name);
  if (s === undefined) throw new Error(`golden scenario missing: ${name}`);
  return s;
}

/** The input page of a scenario for one slip page (Dec for the two decimals). */
export function pageFromJson(p: PageJson, kekkaPage = p.kekkaPage, pageNo = p.pageNo): TanniryoPage {
  return {
    pageNo,
    kekkaPage,
    kaishaMei: p.kaishaMei,
    header: {
      ...p.header,
      seizoRyo: p.header.seizoRyo === null ? null : new Dec(p.header.seizoRyo),
      yosekiWarimashi: p.header.yosekiWarimashi === null ? null : new Dec(p.header.yosekiWarimashi),
    },
    batchJikoku: p.batchJikoku,
    retsu: p.retsu,
    gyo: p.gyo,
    ketsugo: p.ketsugo,
  };
}

/** First difference between the port's ops and the golden ops (null = identical within TOL). */
export function diffOps(actual: readonly DrawOp[], golden: readonly GoldenOp[]): string | null {
  const a = view(actual);
  if (a.length !== golden.length) return `op count: expected ${golden.length}, got ${a.length}`;
  for (let i = 0; i < golden.length; i++) {
    const g = golden[i]!;
    const o = a[i]!;
    const kind = g[0] === "t" ? "text" : g[0] === "l" ? "line" : "rect";
    const at = `op #${i} (${kind})`;
    if (o.kind !== kind) return `${at}: kind ${o.kind}`;
    if (g[0] === "r" && (g[2] === null || g[4] === null)) {
      // frame around 不合格: y / height depend on the real font height -> only x, w, line width and the vertical centre are pinned
      if (!near(o.x, g[1]) || !near(o.w, g[3]) || !near(o.lineWidth ?? NaN, g[5])) return `${at}: frame x/w/lineWidth ${JSON.stringify(o)} vs ${JSON.stringify(g)}`;
      if (!near(o.y + o.h / 2, g[6] ?? NaN)) return `${at}: frame not vertically centred in the cell (cy ${g[6]})`;
      continue;
    }
    const geo = [g[1], g[2], g[3], g[4]] as number[];
    if (![o.x, o.y, o.w, o.h].every((v, k) => near(v, geo[k]!))) return `${at}: rect (${o.x}, ${o.y}, ${o.w}, ${o.h}) vs (${geo.join(", ")})`;
    if (g[0] === "t") {
      if (o.text !== g[5]) return `${at}: text '${o.text}' vs '${g[5]}'`;
      if (!near(o.fontSize ?? NaN, g[6])) return `${at} '${g[5]}': fontSize ${o.fontSize} vs ${g[6]}`;
      if (o.align !== g[7]) return `${at} '${g[5]}': align ${o.align} vs ${g[7]}`;
      if ((o.bold ?? false) !== (g[8] === 1)) return `${at} '${g[5]}': bold ${o.bold} vs ${g[8]}`;
      if (o.fontName !== "MS Gothic") return `${at}: fontName ${o.fontName}`;
    } else {
      const lw = g[5] as number;
      if (!near(o.lineWidth ?? NaN, lw)) return `${at}: lineWidth ${o.lineWidth} vs ${lw}`;
      if (g[0] === "l") {
        const dashed = (o.dash ?? null) !== null;
        if (dashed !== (g[6] === 1)) return `${at}: dash ${JSON.stringify(o.dash)} vs ${g[6]}`;
        if (dashed && JSON.stringify(o.dash) !== "[2,2]") return `${at}: dash pattern ${JSON.stringify(o.dash)}`;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// sample fixtures of the already migrated modules (independent Python readings of DbInitSample.cs)
// ---------------------------------------------------------------------------------------------------------------
export interface CalcExpected {
  readonly header: { shukkaBi: string; shukkaNo: string; ruikeiDaisu: number | null; haigoNo: string };
  readonly retsu: readonly { index: number; zairyoKbn: number; isKei: boolean; shiyo: boolean; midashi: string; binKigo: string }[];
  readonly batchJikoku: readonly string[];
  readonly keikoku: readonly string[];
}
export interface InjiRow {
  readonly shubetsu: string; readonly daimidashi: string; readonly shomidashi: string; readonly batchNo: number | null;
  readonly atai: (string | null)[]; readonly tanni: string; readonly isKetsugo: boolean;
}
export interface SlipFx {
  readonly key: string;
  readonly shukkaBi: string;
  readonly no: number;
  readonly eda: number;
  readonly ruikei: number;
  readonly bangou: string;
  readonly calc: CalcExpected;
  readonly rows: readonly InjiRow[];
}

let slipCache: readonly SlipFx[] | null = null;
/** The 36 sample slips in the order of getDenpyoList (date, No, branch, slip number; numeric). */
export function loadSlips(): readonly SlipFx[] {
  if (slipCache !== null) return slipCache;
  const calc = readJson<{ denpyo: { key: string; expected: CalcExpected }[] }>("../../../TanniryoCalc/src/test/fixtures/tanniryoCalc.sample.expected.json");
  const inji = readJson<{ denpyo: { key: string; rows: InjiRow[] }[] }>("../../../TanniryoInji/src/test/fixtures/tanniryoInji.sample.expected.json");
  const rowsOf = new Map(inji.denpyo.map((d) => [d.key, d.rows]));
  const slips = calc.denpyo.map((d) => {
    const [bi, bangou] = d.key.split(" ") as [string, string];
    const [no, eda, ruikei] = bangou.split("-").map(Number) as [number, number, number];
    const rows = rowsOf.get(d.key);
    if (rows === undefined) throw new Error(`Inji fixture lacks ${d.key}`);
    return { key: d.key, shukkaBi: bi, no, eda, ruikei, bangou: bangou.slice(0, 6), calc: d.expected, rows };
  });
  slips.sort((a, b) => a.shukkaBi.localeCompare(b.shukkaBi) || a.no - b.no || a.eda - b.eda || a.ruikei - b.ruikei);
  slipCache = slips;
  return slips;
}

export const hyojiRetsuOf = (s: SlipFx): SlipFx["calc"]["retsu"] => s.calc.retsu.filter((r) => r.shiyo && !r.isKei);

/** Independent reading of MakeKetsugoHani: fine aggregate (kbn 4, total column 7) then coarse (kbn 5, total column 11). */
export function ketsugoOf(retsu: SlipFx["calc"]["retsu"]): { kaishi: number; su: number; keiRetsu: number }[] {
  const out: { kaishi: number; su: number; keiRetsu: number }[] = [];
  for (const [kbn, kei] of [[4, 7], [5, 11]] as const) {
    const pos = retsu.flatMap((r, i) => (r.zairyoKbn === kbn ? [i] : []));
    if (pos.length > 0) out.push({ kaishi: pos[0]!, su: pos.length, keiRetsu: kei });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// SQL recorder
// ---------------------------------------------------------------------------------------------------------------
/** Wrap db.prepare and collect every SQL text (whitespace-collapsed). Returns the live set. */
export function recordSql(db: Db): Set<string> {
  const seen = new Set<string>();
  const original = db.prepare.bind(db) as (sql: string) => unknown;
  (db as unknown as { prepare: (sql: string) => unknown }).prepare = (sql: string) => {
    seen.add(sql.replace(/\s+/g, " ").trim());
    return original(sql);
  };
  return seen;
}

/** Condition input of makeTanniryoPages / getDenpyoList for one 出荷No on one day. */
export function jokenOf(shukkaBi: string, no: string, isKijunInji = true): {
  shukkaBiFrom: string; shukkaBiTo: string; shukkaNoFrom: string; shukkaNoTo: string; isKijunInji: boolean;
} {
  return { shukkaBiFrom: shukkaBi, shukkaBiTo: shukkaBi, shukkaNoFrom: no, shukkaNoTo: no, isKijunInji };
}
