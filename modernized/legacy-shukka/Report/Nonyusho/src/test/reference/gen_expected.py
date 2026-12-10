#!/usr/bin/env python3
"""
Independent reference implementation for the Nonyusho (delivery slip) characterization tests.

Writes (next to the tests):
  ../sampleExpected.ts   expected NonyushoData of all 36 sample slips (RULE-004/005/006/023/024/178 ...)
  ../layoutCells.ts      the 75 cells of the A5 layout, from the layout formulas

Inputs are read from the LEGACY SOURCE TEXT ONLY (Common/DbInitSample.cs literals). Nothing from phase-1 / .NET is run.
Only Python is executed. Decimal arithmetic mirrors C# decimal (28 significant digits, ROUND_HALF_UP == AwayFromZero).

Usage:  python -I gen_expected.py <path to LegacyShukka source dir, the one that contains Common/DbInitSample.cs>
"""
import json
import re
import sys
from decimal import Decimal, ROUND_HALF_UP, getcontext
from pathlib import Path

getcontext().prec = 28

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent
smp = (SRC / "Common" / "DbInitSample.cs").read_text(encoding="utf-8")


def block(start_marker: str, end_marker: str) -> str:
    s = smp.index(start_marker)
    return smp[s : smp.index(end_marker, s)]


# ---------------------------------------------------------------- sample literals (parsed from the C# text)
bins = {}
for m in re.finditer(r'\((\d+), "([^"]*)", (\d+), (\d+), "([^"]*)"\)', block("private static void InsertBin", "private static void InsertKeiyaku")):
    no, mei, kbn, keta, kigo = m.groups()
    bins[int(no)] = {"kbn": int(kbn), "keta": int(keta)}
assert len(bins) == 13

keiyaku = {}
for m in re.finditer(r'\("(K\d{3})", "([^"]*)", "([^"]*)", "[^"]*", "[^"]*", "[^"]*"\)', block("private static void InsertKeiyaku", "private static void InsertHaigo")):
    keiyaku[m.group(1)] = {"sekosha": m.group(2), "genba": m.group(3)}
assert len(keiyaku) == 6

haigo = {}
for m in re.finditer(r'\("([AB]\d{5})", "([^"]*)", (\d+), (\d+), (\d+), "[^"]*", ([\d.]+)m\)', block("private static void InsertHaigo", "// 配合情報で入力した単位量")):
    no, yobikata, kyodo, slump, sunpo, ritsu = m.groups()
    haigo[no] = {"yobikata": yobikata, "kyodo": int(kyodo), "slump": int(slump), "sunpo": int(sunpo), "ritsu": Decimal(ritsu)}
assert len(haigo) == 5

tanni = {}  # haigo -> {bin: Decimal}
for m in re.finditer(r'\("([AB]\d{5})", (\d+), (?:null|[\d.]+m), ([\d.]+)m, (?:null|[\d.]+m)\)', block("var tanni = new", "foreach (var t in tanni)")):
    tanni.setdefault(m.group(1), {})[int(m.group(2))] = Decimal(m.group(3))
assert sum(len(v) for v in tanni.values()) == 9 + 7 + 7 + 9 + 7, sum(len(v) for v in tanni.values())

yotei = {}
for m in re.finditer(r'\("(2026-12-\d\d)", (\d+), (\d+), "(K\d{3})", "([AB]\d{5})", [\d.]+m, "[\d:]+", "[^"]*"\)', block("private static void InsertYotei(", "private static void InsertYoteiShiji")):
    yotei[(m.group(1), int(m.group(2)), int(m.group(3)))] = {"keiyaku": m.group(4), "haigo": m.group(5)}
assert len(yotei) == 15

jisseki = []
for m in re.finditer(r'\("(2026-12-\d\d)", "(\d{3})-(\d{2})-(\d{2})", \d+, "(\d+)", ([\d.]+)m, "([\d:]+)"\)', block("private static void InsertJisseki", "private static void InsertDokaju1")):
    bi, no, eda, ruikei, sha, seizo, jikoku = m.groups()
    jisseki.append({"bi": bi, "no": int(no), "eda": int(eda), "ruikei": int(ruikei), "sha": sha, "seizo": Decimal(seizo), "jikoku": jikoku})
assert len(jisseki) == 36, len(jisseki)

KAISHA, KOJO = "架空生コンクリート株式会社", "架空工場"
assert KAISHA in smp
assert f'KOJO_MEI_SHOKICHI = "{KOJO}"' in (SRC / "Common" / "DbInit.cs").read_text(encoding="utf-8")  # DbInit.cs:215

# ---------------------------------------------------------------- reference implementation (written from the rules, not from the C#)
KBN_COLS = {1: [0], 2: [1, 2], 3: [3], 4: [4, 5, 6], 5: [8, 9, 10], 6: [12, 13, 14]}
COL_NAME = {0: "セメント", 1: "混和材①", 2: "混和材②", 3: "水", 4: "細骨材①", 5: "細骨材②", 6: "細骨材③",
            8: "粗骨材①", 9: "粗骨材②", 10: "粗骨材③", 12: "混和剤①", 13: "混和剤②", 14: "混和剤③"}
SHOW_COLS = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14]


def rnd(v: Decimal, keta: int) -> Decimal:
    return v.quantize(Decimal(1).scaleb(-keta), rounding=ROUND_HALF_UP)


def fmt(v, keta: int) -> str:
    if v is None:
        return ""
    q = rnd(v, keta)
    if q == 0:
        q = Decimal(0).quantize(Decimal(1).scaleb(-keta))  # no "-0.00"
    return format(q, "f")


def columns(haigo_no: str):
    used = sorted(b for b in tanni[haigo_no] if b in bins and bins[b]["kbn"] in KBN_COLS)
    placed, count = {}, {}
    for b in used:
        kbn = bins[b]["kbn"]
        n = count.get(kbn, 0)
        if n < len(KBN_COLS[kbn]):
            placed[KBN_COLS[kbn][n]] = b
            count[kbn] = n + 1
    return placed  # column -> bin


def ruikei_of(bi, no, eda, ruikei):
    same = [j for j in jisseki if (j["bi"], j["no"], j["eda"]) == (bi, no, eda)]
    same.sort(key=lambda j: (j["jikoku"], j["ruikei"]))
    total = Decimal(0)
    for j in same:
        total += j["seizo"]
        if j["ruikei"] == ruikei:
            return total
    return None


def nonyusho(j):
    p = yotei[(j["bi"], j["no"], j["eda"])]
    k, h = keiyaku[p["keiyaku"]], haigo[p["haigo"]]
    placed = columns(p["haigo"])
    val = {col: tanni[p["haigo"]][b] for col, b in placed.items()}
    w, c = val.get(3), val.get(0)
    mc = rnd(w / c * 100, 1) if (w is not None and c not in (None, 0)) else None
    kon = (val.get(1) or Decimal(0)) + (val.get(2) or Decimal(0))
    mk = None
    if w is not None and kon != 0:
        waru = (c or Decimal(0)) + kon
        mk = rnd(w / waru * 100, 1) if waru != 0 else None
    words = [x for x in re.split(r"[ 　\t]+", h["yobikata"]) if x]
    y, mo, d = j["bi"].split("-")
    return {
        "denpyoNo": str(j["ruikei"]),
        "nonyuBi": f"{int(y)}年{int(mo)}月{int(d)}日",
        "atesaki": k["sekosha"] + " 殿",
        "kaishaMei": KAISHA,
        "kojoMei": KOJO,
        "nonyuBasho": k["genba"],
        "shaBan": j["sha"],
        "hatsuJikoku": j["jikoku"],
        "chakuJikoku": "",
        "nonyuYoseki": fmt(j["seizo"], 2),
        "ruikei": fmt(ruikei_of(j["bi"], j["no"], j["eda"], j["ruikei"]), 2),
        "yobikataKigo": words[0] if words else "",
        "yobiKyodo": str(h["kyodo"]),
        "slump": str(h["slump"]),
        "saidaiSunpo": str(h["sunpo"]),
        "cementKigo": words[-1] if len(words) >= 3 else "",
        "haigoRetsu": [
            {"midashi": COL_NAME[c2], "atai": fmt(val[c2], bins[placed[c2]]["keta"]) if c2 in placed else ""}
            for c2 in SHOW_COLS
        ],
        "mizuCementHi": fmt(mc, 1),
        "mizuKetsugozaiHi": fmt(mk, 1),
        "saikotsuzaiRitsu": fmt(h["ritsu"], 1),
        "sludgeKokeibunRitsu": "",
        "biko": ["配合の種別: 標準配合", ""],
    }


rows = []
for j in jisseki:
    rows.append({"key": {"shukkaBi": j["bi"], "shukkaNo": j["no"], "edaban": j["eda"], "ruikeiDaisu": j["ruikei"]}, "data": nonyusho(j)})

# hand-calculated anchors from the spec (checked here so a bug in this script is caught before the files are written)
def find(bi, no, eda, r):
    return next(x["data"] for x in rows if x["key"] == {"shukkaBi": bi, "shukkaNo": no, "edaban": eda, "ruikeiDaisu": r})

a = find("2026-12-01", 1, 1, 2)
assert (a["ruikei"], a["mizuCementHi"], a["mizuKetsugozaiHi"]) == ("7.25", "57.0", "")
b = find("2026-12-02", 3, 1, 2)
assert (b["ruikei"], b["mizuCementHi"], b["mizuKetsugozaiHi"]) == ("4.00", "46.1", "42.7")
assert find("2026-12-01", 2, 1, 1)["mizuCementHi"] == "61.1"

header = """// GENERATED FILE - DO NOT EDIT BY HAND.
// Expected NonyushoData of all 36 sample slips (Common/DbInitSample.cs: InsertJisseki, 36 rows).
// Generated by reference/gen_expected.py: an INDEPENDENT Python (Decimal) implementation of the rules
//   RULE-004 (cumulative), RULE-005 (water/cement), RULE-006 (water/binder), RULE-023, RULE-024, RULE-178
// from the legacy source text only. NO .NET / dotnet was run. Not derived from the TypeScript implementation.
// Regenerate: python -I src/test/reference/gen_expected.py <legacy>/src/LegacyShukka
// Hand anchors checked by the script (spec section 6): 12/01 001-01 No.2 -> 7.25 / 57.0 / "" ; 12/02 003-01 No.2 -> 4.00 / 46.1 / 42.7 ; 12/01 002-01 No.1 -> 61.1.

export interface ExpectedNonyusho {
  readonly denpyoNo: string;
  readonly nonyuBi: string;
  readonly atesaki: string;
  readonly kaishaMei: string;
  readonly kojoMei: string;
  readonly nonyuBasho: string;
  readonly shaBan: string;
  readonly hatsuJikoku: string;
  readonly chakuJikoku: string;
  readonly nonyuYoseki: string;
  readonly ruikei: string;
  readonly yobikataKigo: string;
  readonly yobiKyodo: string;
  readonly slump: string;
  readonly saidaiSunpo: string;
  readonly cementKigo: string;
  readonly haigoRetsu: readonly { readonly midashi: string; readonly atai: string }[];
  readonly mizuCementHi: string;
  readonly mizuKetsugozaiHi: string;
  readonly saikotsuzaiRitsu: string;
  readonly sludgeKokeibunRitsu: string;
  readonly biko: readonly string[];
}

export interface ExpectedSlip {
  readonly key: { readonly shukkaBi: string; readonly shukkaNo: number; readonly edaban: number; readonly ruikeiDaisu: number };
  readonly data: ExpectedNonyusho;
}

export const SAMPLE_EXPECTED: readonly ExpectedSlip[] = [
"""
body = "".join("  " + json.dumps(r, ensure_ascii=False) + ",\n" for r in rows)
(OUT / "sampleExpected.ts").write_text(header + body + "];\n", encoding="utf-8")

# ---------------------------------------------------------------- layout cells (A5: kami = 0,0,827,583)
KAMI_W, KAMI_H = 827.0, 583.0
L, T, R, B = 0 + 35.0, 0 + 30.0, KAMI_W - 35.0, KAMI_H - 30.0
cells = []


def cell(cid, x, y, w, h, src, shurui, align, waku):
    cells.append({"id": cid, "x": x, "y": y, "w": w, "h": h, "src": src, "shurui": shurui, "align": align, "waku": waku})


def ltrb(l, t, r, b):
    return (l, t, r - l, b - t)


lit = lambda s: {"k": "lit", "v": s}
fld = lambda f: {"k": "f", "v": f}
unit = lambda f: {"k": "unit", "v": f}

cell("T1", L, T, R - L, 36, lit("レディーミクストコンクリート納入書"), "title", "center", False)
ue_top = T + 36 + 4
ue_l = R - 90 - 170
cell("U1k", ue_l, ue_top, 90, 22, lit("No."), "komoku", "near", True)
cell("U1a", *ltrb(ue_l + 90, ue_top, R, ue_top + 22), fld("denpyoNo"), "atai", "near", True)
cell("U2k", ue_l, ue_top + 22, 90, 22, lit("納入年月日"), "komoku", "near", True)
cell("U2a", *ltrb(ue_l + 90, ue_top + 22, R, ue_top + 44), fld("nonyuBi"), "atai", "near", True)
ue_rect = (ue_l, ue_top, 260.0, 44.0)
atesaki = ltrb(L, ue_top, ue_l - 20, ue_top + 44)
cell("A1", *atesaki, fld("atesaki"), "atesaki", "near", False)

hyo_top = ue_top + 44 + 8
y = hyo_top


def komoku_atai(i, y, k, a_src):
    cell(f"R{i}k", L, y, 120, 28, lit(k), "komoku", "near", True)
    cell(f"R{i}a", *ltrb(L + 120, y, R, y + 28), a_src, "atai", "near", True)


komoku_atai(1, y, "製造会社名・工場名", {"k": "join"})
y += 28
komoku_atai(2, y, "納入場所", fld("nonyuBasho"))
y += 28
x = L
cell("R3k1", x, y, 120, 28, lit("運搬車番号"), "komoku", "near", True); x += 120
cell("R3a1", x, y, 150, 28, fld("shaBan"), "atai", "near", True); x += 150
cell("R3k2", x, y, 90, 28, lit("納入時刻"), "komoku", "near", True); x += 90
cell("R3k3", x, y, 30, 28, lit("発"), "komoku", "center", True); x += 30
cell("R3a2", x, y, 90, 28, fld("hatsuJikoku"), "atai", "center", True); x += 90
cell("R3k4", x, y, 30, 28, lit("着"), "komoku", "center", True); x += 30
cell("R3a3", *ltrb(x, y, R, y + 28), fld("chakuJikoku"), "atai", "center", True)
y += 28
x = L
cell("R4k1", x, y, 120, 28, lit("納入容積"), "komoku", "near", True); x += 120
cell("R4a1", x, y, 150, 28, unit("nonyuYoseki"), "atai", "near", True); x += 150
cell("R4k2", x, y, 90, 28, lit("累計"), "komoku", "near", True); x += 90
cell("R4a2", *ltrb(x, y, R, y + 28), unit("ruikei"), "atai", "near", True)
y += 28

# yobikata
cell("Yk", L, y, 120, 50, lit("呼び方"), "komoku", "near", True)
mid = ["コンクリートの種類による記号", "呼び強度", "スランプ(cm)", "粗骨材の最大寸法(mm)", "セメントの種類による記号"]
vals = ["yobikataKigo", "yobiKyodo", "slump", "saidaiSunpo", "cementKigo"]
wari = [150.0, 100.0, 100.0, 137.0, 150.0]
x = L + 120
for i in range(5):
    r = R if i == 4 else x + (R - L - 120) * wari[i] / sum(wari)
    cell(f"Ym{i+1}", *ltrb(x, y, r, y + 22), lit(mid[i]), "midashi", "center", True)
    cell(f"Ya{i+1}", *ltrb(x, y + 22, r, y + 50), fld(vals[i]), "atai", "center", True)
    x = r
y += 50

# haigo table
cell("Hk", L, y, 120, 50, lit("配合表(kg/m³)"), "komoku", "near", True)
haba = (R - L - 120) / 13
for i in range(13):
    x = L + 120 + haba * i
    r = R if i == 12 else L + 120 + haba * (i + 1)
    cell(f"Hm{i}", *ltrb(x, y, r, y + 22), {"k": "haigoM", "v": i}, "midashi", "center", True)
    cell(f"Ha{i}", *ltrb(x, y + 22, r, y + 50), {"k": "haigoA", "v": i}, "atai", "far", True)
y += 50

# ratios
kumi = [("水セメント比(%)", "mizuCementHi"), ("水結合材比(%)", "mizuKetsugozaiHi"), ("細骨材率(%)", "saikotsuzaiRitsu"), ("スラッジ固形分率(%)", "sludgeKokeibunRitsu")]
haba = (R - L) / 4
for i, (k, f) in enumerate(kumi):
    x = L + haba * i
    r = R if i == 3 else L + haba * (i + 1)
    cell(f"Hik{i+1}", x, y, 120, 28, lit(k), "komoku", "near", True)
    cell(f"Hia{i+1}", *ltrb(x + 120, y, r, y + 28), fld(f), "atai", "far", True)
y += 28

# biko
cell("Bk", L, y, 120, 40, lit("備考"), "komoku", "near", True)
cell("Bw", *ltrb(L + 120, y, R, y + 40), lit(""), "atai", "near", True)
for i in range(2):
    cell(f"B{i+1}", *ltrb(L + 120, y + 20 * i, R, y + 20 * (i + 1)), {"k": "biko", "v": i}, "atai", "near", False)
y += 40
hyo_rect = ltrb(L, hyo_top, R, y)

inkan_top = y + 10
for nm, left, label in (("In1", R - 220, "荷受職員認印"), ("In2", R - 110, "出荷係")):
    cell(nm + "k", left, inkan_top, 110, 18, lit(label), "komoku", "center", True)
    cell(nm + "a", left, inkan_top + 18, 110, 50, lit(""), "atai", "center", True)

assert len(cells) == 75, len(cells)
assert hyo_rect == (35.0, 122.0, 757.0, 280.0) and ue_rect == (532.0, 70.0, 260.0, 44.0)
assert atesaki == (35.0, 70.0, 477.0, 44.0)
byid = {c["id"]: c for c in cells}
assert (byid["Hik2"]["x"], byid["Hia2"]["x"], byid["Hia2"]["w"]) == (224.25, 344.25, 69.25)  # spec 4.2(e)
assert (byid["Ha12"]["x"], byid["Ha12"]["w"]) == (743.0, 49.0) and byid["In2a"]["y"] == 430.0  # spec 4.2(d)(g)

layout = {
    "cells": cells,
    "hyoRect": list(hyo_rect),
    "ueRect": list(ue_rect),
    "atesakiLine": [atesaki[0], atesaki[1] + atesaki[3], atesaki[0] + atesaki[2], atesaki[1] + atesaki[3]],
}
lh = """// GENERATED FILE - DO NOT EDIT BY HAND.
// The 75 cells of the delivery slip on A5 landscape (827 x 583, 1/100 inch), in DRAW ORDER (NonyushoLayout.Keisan NL:152-207).
// Generated by reference/gen_expected.py from the layout formulas (NL:68-110 constants), cross-checked against analysis specs/nonyusho.md 4.2.
// All numbers are exactly representable (no float rounding). "src" says where the text comes from:
//   lit = fixed text, f = a NonyushoData field, unit = field + " m³" unless empty (TsukeruTanni NL:384),
//   join = kaishaMei + U+3000 + kojoMei (JoinKaisha NL:378), haigoM / haigoA = haigoRetsu[i].midashi / .atai, biko = biko[i].
// NO .NET / dotnet was run.

export type CellSrc =
  | { readonly k: "lit"; readonly v: string }
  | { readonly k: "f"; readonly v: string }
  | { readonly k: "unit"; readonly v: string }
  | { readonly k: "join" }
  | { readonly k: "haigoM"; readonly v: number }
  | { readonly k: "haigoA"; readonly v: number }
  | { readonly k: "biko"; readonly v: number };

export interface LayoutCell {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly src: CellSrc;
  readonly shurui: "title" | "atesaki" | "komoku" | "midashi" | "atai";
  readonly align: "near" | "center" | "far";
  readonly waku: boolean;
}

"""
lb = "export const LAYOUT_CELLS: readonly LayoutCell[] = [\n" + "".join("  " + json.dumps(c, ensure_ascii=False) + ",\n" for c in cells) + "];\n\n"
lb += f"export const HYO_RECT = {json.dumps(layout['hyoRect'])} as const; // [x, y, w, h] thick 1.6\n"
lb += f"export const UE_RECT = {json.dumps(layout['ueRect'])} as const; // thick 1.6\n"
lb += f"export const ATESAKI_LINE = {json.dumps(layout['atesakiLine'])} as const; // [x1, y1, x2, y2] thin 0.7\n"
(OUT / "layoutCells.ts").write_text(lh + lb, encoding="utf-8")
print("slips", len(rows), "cells", len(cells))
