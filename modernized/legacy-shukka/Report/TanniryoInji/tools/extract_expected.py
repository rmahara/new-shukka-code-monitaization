#!/usr/bin/env python
"""Golden-master generator for Report/TanniryoInji (legacy: Report/TanniryoCalc.Inji.cs, ToInjiGyo body).

HONEST LIMIT: this is "the C# read and re-implemented in Python" (decimal, prec 28, ROUND_HALF_UP), NOT a .NET run.

What it does
  1. Parses Common/DbInitSample.cs on its own (bins, haigo, T_YOTEI, T_JISSEKI, every InsertBatch call) and derives, for each of the
     36 slips, the printed columns, batch numbers and neri that the print rows must show. It shares no code with the Calc
     extractor or with data/*.ts.
  2. Takes the Keisan RESULT of each slip (the "expected" part of the Calc golden fixture, as data only) and cross-checks it against the
     independent parse of step 1 (slip keys and order, haigo, yobikata, seizo, markup, batch numbers and neri, column layout, bin keta).
     Any disagreement aborts without writing anything.
  3. Re-implements TanniryoCalc.MakeInjiGyo (+ FormatSuchi / FormatSa / FormatKijun / FormatGohi / MakeKetsugoHani) and writes the
     expected print rows to src/test/fixtures/tanniryoInji.sample.expected.json.
  4. Verifies every Japanese heading / unit literal used here occurs in TanniryoCalc.Inji.cs (typo guard).

Run from anywhere:  python -I modernized/legacy-shukka/Report/TanniryoInji/tools/extract_expected.py
"""
import hashlib
import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal, getcontext
from pathlib import Path

getcontext().prec = 28
getcontext().rounding = ROUND_HALF_UP

HERE = Path(__file__).resolve().parent
MODULE = HERE.parent
REPO = MODULE.parents[3]
LEGACY = REPO / "legacy" / "legacy-shukka" / "src" / "LegacyShukka"
SAMPLE_CS = LEGACY / "Common" / "DbInitSample.cs"
INJI_CS = LEGACY / "Report" / "TanniryoCalc.Inji.cs"
CALC_FIXTURE = MODULE.parent / "TanniryoCalc" / "src" / "test" / "fixtures" / "tanniryoCalc.sample.expected.json"
OUT = MODULE / "src" / "test" / "fixtures" / "tanniryoInji.sample.expected.json"

TOCHU_KETA = 4
HYOMENSUI_KETA = 1
TANNI_KETA_TSUIKA = 1
SAI, SOKO = 4, 5
RETSU_SAI_KEI, RETSU_SOKO_KEI = 7, 11


def fail(msg):
    sys.exit("extract_expected: " + msg)


# ---------------------------------------------------------------------------------------------------------------
# step 4 helper: every literal used by the Inji re-implementation must exist in the C# source
# ---------------------------------------------------------------------------------------------------------------
INJI_TEXT = INJI_CS.read_text(encoding="utf-8")
USED_LITERALS = set()


def lit(s):
    USED_LITERALS.add(s)
    return s


# ---------------------------------------------------------------------------------------------------------------
# number formatting (FormatSuchi / FormatSa / FormatKijun / FormatGohi)
# ---------------------------------------------------------------------------------------------------------------
def zero_seiki(d):
    return Decimal(0) if d == 0 else d


def round_keta(d, keta):
    return d.quantize(Decimal(1).scaleb(-keta), rounding=ROUND_HALF_UP)


def format_suchi(v, keta):
    if v is None:
        return None
    q = zero_seiki(round_keta(v, keta))
    return format(q, "f") if keta > 0 else format(q.quantize(Decimal(1)), "f")


def format_sa(sa, keta):
    if sa is None:
        return None
    s = format_suchi(sa, keta)
    return "+" + s + "%" if sa > 0 else s + "%"


def format_kijun(k):
    if k is None:
        return None
    # "0.############" (12 decimals). Fixture criteria are small integers; more than 12 decimals is not pinned.
    if k.as_tuple().exponent < -12:
        fail("criterion with more than 12 decimals is not supported")
    return "±" + format(zero_seiki(k).normalize(), "f") + "%"


def format_gohi(g):
    if g is None:
        return None
    return lit("合格") if g else lit("不合格")


def dec(x):
    return None if x is None else Decimal(x)


# ---------------------------------------------------------------------------------------------------------------
# step 1: independent parse of DbInitSample.cs
# ---------------------------------------------------------------------------------------------------------------
def body(text, name):
    m = re.search(r"private static void " + name + r"\([^)]*\)\s*\{", text)
    if not m:
        fail("function not found: " + name)
    nxt = re.search(r"\n    (?:/// <summary>|private static )", text[m.end():])
    return text[m.end(): m.end() + nxt.start()] if nxt else text[m.end():]


def parse_sample():
    text = SAMPLE_CS.read_text(encoding="utf-8")
    markup = re.search(r"YOSEKI_WARIMASHI_SHOKICHI = ([\d.]+)m;", text)
    if not markup or '"@WARIMASHI", YOSEKI_WARIMASHI_SHOKICHI' not in text:
        fail("markup constant not found")
    bins = {}
    for m in re.finditer(r'\((\d+), "[^"]*", (\d), (\d), "(\w+)"\)', body(text, "InsertBin")):
        bins[int(m.group(1))] = {"kbn": int(m.group(2)), "keta": int(m.group(3)), "kigo": m.group(4)}
    if len(bins) != 13:
        fail("expected 13 bins")
    haigo = {}
    for m in re.finditer(r'\("(\w+)", "([^"]*)", \d+, \d+, \d+, "[^"]*", [\d.]+m\)', body(text, "InsertHaigo")):
        haigo[m.group(1)] = m.group(2)
    if len(haigo) != 5:
        fail("expected 5 haigo")
    bins_arr = {}
    for m in re.finditer(r"int\[\] BINS_(\w+) = \{([^}]*)\};", text):
        bins_arr[m.group(1)] = [int(x) for x in m.group(2).split(",")]
    yotei = {}
    for m in re.finditer(r'\("(\d{4}-\d\d-\d\d)", (\d+), (\d+), "K\d+", "(\w+)", [\d.]+m, "\d\d:\d\d", "[^"]*"\)', body(text, "InsertYotei")):
        yotei[(m.group(1), int(m.group(2)), int(m.group(3)))] = m.group(4)
    if len(yotei) != 15:
        fail("expected 15 yotei")
    slips = []
    for m in re.finditer(r'\("(\d{4}-\d\d-\d\d)", "(\d{3})-(\d{2})-(\d{2})", \d+, "(\d+)", ([\d.]+)m, "(\d\d:\d\d)"\)', body(text, "InsertJisseki")):
        bi, no, eda, rui = m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4))
        slips.append({"bi": bi, "no": no, "eda": eda, "rui": rui, "shaBan": m.group(5), "seizo": m.group(6), "hatsu": m.group(7),
                      "haigo": yotei[(bi, no, eda)], "batches": []})
    if len(slips) != 36:
        fail("expected 36 slips, got %d" % len(slips))
    by_key = {(s["bi"], s["no"], s["eda"], s["rui"]): s for s in slips}
    if len(by_key) != 36:
        fail("duplicate slip key")
    n_calls = len(re.findall(r'InsertBatch\(cn, tran, "', text))
    n_batch = 0
    for m in re.finditer(r'InsertBatch\(cn, tran, "(\d{4}-\d\d-\d\d)", "(\d{3})-(\d{2})-(\d{2})", (\d+), \d+, "(\d\d:\d\d)", ([\d.]+)m, BINS_(\w+),', text):
        s = by_key[(m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4)))]
        s["batches"].append({"no": int(m.group(5)), "neri": m.group(7)})
        if m.group(8) != s["haigo"]:
            fail("bin list does not match the haigo of the slip")
        n_batch += 1
    if n_batch != n_calls or n_batch != 66:
        fail("batch parse mismatch %d/%d" % (n_batch, n_calls))
    return {"markup": markup.group(1), "bins": bins, "haigo": haigo, "bins_arr": bins_arr, "slips": slips}


KBN_RETSU = {1: [0], 2: [1, 2], 3: [3], 4: [4, 5, 6], 5: [8, 9, 10], 6: [12, 13, 14]}


def expected_layout(sample, haigo_no):
    """Independent column packing: per class, the haigo's bins by bin number into that class's columns."""
    used = {}
    for kbn, cols in KBN_RETSU.items():
        members = sorted(b for b in sample["bins_arr"][haigo_no] if sample["bins"][b]["kbn"] == kbn)
        if len(members) > len(cols):
            fail("more bins than columns")
        for b, c in zip(members, cols):
            used[c] = b
    return used


# ---------------------------------------------------------------------------------------------------------------
# step 2: cross-check the Keisan result (Calc fixture, data only) with the independent parse
# ---------------------------------------------------------------------------------------------------------------
def cross_check(sample, calc):
    cases = calc["denpyo"]
    if len(cases) != 36:
        fail("Calc fixture does not hold 36 slips")
    for s, c in zip(sample["slips"], cases):
        key = "%s %03d-%02d-%02d" % (s["bi"], s["no"], s["eda"], s["rui"])
        if c["key"] != key:
            fail("slip key/order mismatch: %s vs %s" % (c["key"], key))
        e = c["expected"]
        h = e["header"]
        if h["haigoNo"] != s["haigo"] or h["yobikata"] != sample["haigo"][s["haigo"]]:
            fail("haigo mismatch in " + key)
        if Decimal(h["seizoRyo"]) != Decimal(s["seizo"]) or Decimal(h["yosekiWarimashi"]) != Decimal(sample["markup"]):
            fail("seizo/markup mismatch in " + key)
        if [b["batchNo"] for b in e["hyomensuiRitsu"]] != [b["no"] for b in s["batches"]]:
            fail("batch numbers mismatch in " + key)
        if [Decimal(b["neriRyo"]) for b in e["hyomensuiRitsu"]] != [Decimal(b["neri"]) for b in s["batches"]]:
            fail("neri mismatch in " + key)
        used = expected_layout(sample, s["haigo"])
        for r in e["retsu"]:
            i = r["index"]
            if r["isKei"]:
                kbn = SAI if i == RETSU_SAI_KEI else SOKO
                want = any(sample["bins"][b]["kbn"] == kbn for b in used.values())
                if r["shiyo"] != want or r["zairyoKbn"] != kbn:
                    fail("total column mismatch in %s col %d" % (key, i))
            elif i in used:
                b = sample["bins"][used[i]]
                got = (r["shiyo"], r["binNo"], r["zairyoKbn"], r["keiryoKeta"], r["binKigo"])
                if got != (True, used[i], b["kbn"], b["keta"], b["kigo"]):
                    fail("column mismatch in %s col %d: %r" % (key, i, got))
            elif r["shiyo"]:
                fail("unexpected used column in %s col %d" % (key, i))
        if e["gosaInjiKeta"] != 0:
            fail("GOSA_INJI_KETA of the sample is 0")


# ---------------------------------------------------------------------------------------------------------------
# step 3: MakeInjiGyo
# ---------------------------------------------------------------------------------------------------------------
def make_ketsugo_hani(hyoji):
    out = []
    for kbn, kei in ((SAI, RETSU_SAI_KEI), (SOKO, RETSU_SOKO_KEI)):
        ichi = [i for i, r in enumerate(hyoji) if r["zairyoKbn"] == kbn]
        if ichi:
            out.append((ichi[0], len(ichi), kei))
    return out


def make_inji_gyo(k):
    retsu_all = k["retsu"]
    hyoji = [r for r in retsu_all if r["shiyo"] and not r["isKei"]]
    ketsugo = make_ketsugo_hani(hyoji)
    w = dec(k["header"]["yosekiWarimashi"])
    yoseki_mei = (lit("容積保証（") + format_suchi(w, 3) + lit("）")) if w is not None else lit("容積保証")
    gyo = []

    def D(vec):
        return [dec(x) for x in vec]

    def keta_of(atai, f=None):
        return [format_suchi(atai[r["index"]], f(r) if f else r["keiryoKeta"]) for r in hyoji]

    def tochu(atai):
        return [format_suchi(atai[r["index"]], TOCHU_KETA) for r in hyoji]

    def kigo(c, m):
        return c + " " + m

    def add(shubetsu, midashi, tanni, atai, ketsugo_flag=False):
        gyo.append({"shubetsu": shubetsu, "daimidashi": midashi, "shomidashi": "", "batchNo": None, "atai": atai,
                    "tanni": tanni, "isKetsugo": ketsugo_flag})

    def of(batches, b):
        for g in batches:
            if g["batchNo"] == b["batchNo"]:
                return D(g["atai"])
        fail("batch not found")

    def add_batch(shubetsu, midashi, tanni, f, is_neri=False):
        for b in sorted(k["hyomensuiRitsu"], key=lambda x: x["batchNo"]):
            sho = ""
            if is_neri and b["neriRyo"] is not None:
                sho = "(" + format_suchi(Decimal(b["neriRyo"]), 2) + lit("m3)")
            gyo.append({"shubetsu": shubetsu, "daimidashi": midashi, "shomidashi": sho, "batchNo": b["batchNo"], "atai": f(b),
                        "tanni": tanni, "isKetsugo": False})

    def ketsugo_row(hyoji_fn):
        atai = [None if r["zairyoKbn"] in (SAI, SOKO) else hyoji_fn(r["index"]) for r in hyoji]
        for kaishi, _su, kei in ketsugo:
            atai[kaishi] = hyoji_fn(kei)
        return atai

    KG3, KG = lit("kg/m3"), lit("kg")
    # forward
    add("HaigoKeikakuChi", kigo("c", lit("配合計画値〔単位量〕")), KG3, keta_of(D(k["haigoKeikakuChi"])))
    add("ShukkaShijiChi", kigo("d", lit("出荷指示配合値")), KG3, keta_of(D(k["shukkaShijiChi"])))
    add_batch("YosekiHosho", kigo("e", yoseki_mei), KG3, lambda b: tochu(D(k["yosekiHosho"])))
    add_batch("Marume", kigo("f", lit("丸め")), KG3, lambda b: keta_of(D(k["junsanMarume"])))
    add_batch("HyomensuiRitsu", kigo("g", lit("表面水補正（%）")), "%", lambda b: keta_of(of(k["hyomensuiRitsu"], b), lambda r: HYOMENSUI_KETA))
    add_batch("HyomensuiHoseiChi", kigo("h", lit("表面水補正値")), KG3, lambda b: tochu(of(k["hyomensuiHoseiChi"], b)))
    add_batch("HyomensuiHosei", kigo("i", lit("表面水補正")), KG3, lambda b: tochu(of(k["hyomensuiHosei"], b)))
    add_batch("YoryoHenko", kigo("j", lit("容量変更")), KG, lambda b: tochu(of(k["yoryoHenko"], b)), True)
    add_batch("SetteiChi", kigo("k", lit("設定値")), KG, lambda b: keta_of(of(k["junsanSetteiChi"], b)))
    add_batch("SetteiTanni", kigo("m", lit("設定値単位量")), KG3,
              lambda b: keta_of(of(k["setteiTanni"], b), lambda r: r["keiryoKeta"] + TANNI_KETA_TSUIKA))
    # judgement
    def tanni_fn(vec):
        v = D(vec)
        return lambda i: format_suchi(v[i], k["retsu"][i]["keiryoKeta"] + TANNI_KETA_TSUIKA)

    add("TanniA", lit("設定値の単位量〔A〕"), KG3, ketsugo_row(tanni_fn(k["tanniA"])), True)
    add_batch("KeiryoChi", kigo("n", lit("計量値")), KG, lambda b: keta_of(of(k["keiryoChi"], b)))
    add("KeiryoKei", kigo("p", lit("運搬車1台分計量値計")), KG, keta_of(D(k["keiryoKei"])))
    add("TanniB", lit("運搬車1台平均単位量〔B〕"), KG3, ketsugo_row(tanni_fn(k["tanniB"])), True)
    sa = D(k["sa"])
    add("Sa", lit("差（B－A）÷A×100"), "", ketsugo_row(lambda i: format_sa(sa[i], k["gosaInjiKeta"])), True)
    kj = D(k["hanteiKijun"])
    add("HanteiKijun", lit("合否判定基準"), "", ketsugo_row(lambda i: format_kijun(kj[i])), True)
    add("Hantei", lit("合否判定"), "", ketsugo_row(lambda i: format_gohi(k["gohi"][i])), True)
    # reverse
    add_batch("GyakuYoryoHenko", kigo("q", lit("容量変更")), KG3, lambda b: tochu(of(k["gyakuYoryoHenko"], b)), True)
    add_batch("GyakuHyomensuiHoseiChi", kigo("r", lit("表面水補正値")), KG3, lambda b: tochu(of(k["gyakuHyomensuiHoseiChi"], b)))
    add_batch("GyakuHyomensuiHosei", kigo("s", lit("表面水補正")), KG3, lambda b: tochu(of(k["gyakuHyomensuiHosei"], b)))
    add_batch("GyakuMarume", kigo("t", lit("丸め")), KG3, lambda b: keta_of(of(k["gyakuMarume"], b)))
    add_batch("GyakuYosekiHosho", kigo("u", yoseki_mei), KG3, lambda b: tochu(of(k["gyakuYosekiHosho"], b)))
    add_batch("GyakuMarume2", kigo("v", lit("丸め")), KG3, lambda b: keta_of(of(k["gyakuMarume2"], b)))
    add("GyakusanHaigoChi", kigo("w", lit("逆算した配合値〔単位量〕")), KG3, keta_of(D(k["gyakusanHaigoChi"])))
    return gyo


def main():
    sample = parse_sample()
    calc_bytes = CALC_FIXTURE.read_bytes()
    calc = json.loads(calc_bytes.decode("utf-8"))
    cross_check(sample, calc)
    slips = []
    for c in calc["denpyo"]:
        slips.append({"key": c["key"], "rows": make_inji_gyo(c["expected"])})
    missing = [s for s in USED_LITERALS if s not in INJI_TEXT and s not in ("%",)]
    if missing:
        fail("literal(s) not found in TanniryoCalc.Inji.cs: %r" % missing)
    lines = ["{",
             ' "source": %s,' % json.dumps("Common/DbInitSample.cs parsed mechanically + Keisan result from the Calc golden fixture; expected = Python re-implementation of TanniryoCalc.MakeInjiGyo (NOT a .NET run)", ensure_ascii=False),
             ' "keisanFixtureSha256": "%s",' % hashlib.sha256(calc_bytes).hexdigest(),
             ' "denpyoCount": %d,' % len(slips),
             ' "rowCount": %d,' % sum(len(s["rows"]) for s in slips),
             ' "denpyo": [']
    for i, s in enumerate(slips):
        lines.append('  {"key": %s, "rows": [' % json.dumps(s["key"]))
        for j, r in enumerate(s["rows"]):
            lines.append("   " + json.dumps(r, ensure_ascii=False) + ("," if j < len(s["rows"]) - 1 else ""))
        lines.append("  ]}" + ("," if i < len(slips) - 1 else ""))
    lines += [" ]", "}"]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print("wrote %s: %d slips, %d rows" % (OUT, len(slips), sum(len(s["rows"]) for s in slips)))


if __name__ == "__main__":
    main()
