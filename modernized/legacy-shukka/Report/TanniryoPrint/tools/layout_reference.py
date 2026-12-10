#!/usr/bin/env python
"""Golden-master generator for Report/TanniryoPrint layout (legacy: Report/TanniryoLayout.cs, TanniryoPrint.cs, TanniryoPrint.Hyo.cs,
Report/ChohyoHojo.cs DrawMoji).

HONEST LIMIT: this is "the C# read and re-implemented in Python" (double precision, the C# uses float32), NOT a .NET run.
No .NET / dotnet is used anywhere. Tolerance in the tests: 1e-3 layout units.

What it does
  1. Reads every layout constant straight out of TanniryoLayout.cs / TanniryoPrint*.cs (so no constant is typed by hand).
  2. Re-implements TanniryoLayout.Keisan (+ MakeGyoIchi, MakeShiki, YokoBairitsu, SuiteiHaba) and TanniryoPrint.DrawPage
     (DrawTitle, DrawHeader, DrawRetsuMidashi, DrawHyo, DrawAtai, DrawKeisen, DrawShiki) as a list of draw operations.
     The text measure is the FAKE one used by the tests: full-width char = font size, half-width char = font size / 2
     (half-width = ASCII 0x20-0x7E and half-width katakana U+FF61-U+FF9F, the same classification as TanniryoLayout.IsHankaku).
  3. Builds the input pages from the two existing golden fixtures (Calc: header / columns, Inji: print rows) plus a few synthetic pages.
  4. Self-checks against numbers written in analysis/legacy-shukka/specs/tanniryo-print.md (chapter 4) and against hand counts.
  5. Writes src/test/fixtures/layoutGolden.json.

Not pinned (cannot be decided from the source): the y / height of the frame around "不合格" (it depends on Font.GetHeight(g) of the
real font). The frame op is written with y = null, h = null and cy = the vertical centre of the cell (y + h / 2 must equal cy).

Run from anywhere:  python -I modernized/legacy-shukka/Report/TanniryoPrint/tools/layout_reference.py
"""
import json
import re
import sys
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODULE = HERE.parent
REPO = MODULE.parents[3]
REPORT_CS = REPO / "legacy" / "legacy-shukka" / "src" / "LegacyShukka" / "Report"
LAYOUT_CS = REPORT_CS / "TanniryoLayout.cs"
PRINT_CS = REPORT_CS / "TanniryoPrint.cs"
HYO_CS = REPORT_CS / "TanniryoPrint.Hyo.cs"
CALC_FX = MODULE.parent / "TanniryoCalc" / "src" / "test" / "fixtures" / "tanniryoCalc.sample.expected.json"
INJI_FX = MODULE.parent / "TanniryoInji" / "src" / "test" / "fixtures" / "tanniryoInji.sample.expected.json"
OUT = MODULE / "src" / "test" / "fixtures" / "layoutGolden.json"


def fail(msg):
    sys.exit("layout_reference: " + msg)


# ------------------------------------------------------------------------------------------------------------------
# constants: parsed from the C# source
# ------------------------------------------------------------------------------------------------------------------
LAYOUT_TEXT = LAYOUT_CS.read_text(encoding="utf-8")
PRINT_TEXT = PRINT_CS.read_text(encoding="utf-8")
HYO_TEXT = HYO_CS.read_text(encoding="utf-8")


def const_of(text, name):
    m = re.search(r"const\s+(?:float|int)\s+" + name + r"\s*=\s*([0-9.]+)f?\s*;", text)
    if not m:
        fail("constant not found in C#: " + name)
    return float(m.group(1))


def lay(name):
    return const_of(LAYOUT_TEXT, name)


def lit(text, source=PRINT_TEXT):
    """A Japanese literal typed in this script must occur in the C# source (typo guard)."""
    if '"' + text + '"' not in source:
        fail("literal not in C# source: " + text)
    return text


A4_W, A4_H = lay("A4_TATE_HABA"), lay("A4_TATE_TAKASA")
YOHAKU_YOKO, YOHAKU_TATE = lay("YOHAKU_YOKO"), lay("YOHAKU_TATE")
TITLE_FS, HEADER_FS = lay("TITLE_FONT_SIZE"), lay("HEADER_FONT_SIZE")
HONBUN_FS, HONBUN_FS_MIN = lay("HONBUN_FONT_SIZE"), lay("HONBUN_FONT_SIZE_MIN")
TITLE_TAKASA, HEADER_GYO_TAKASA = lay("TITLE_TAKASA"), lay("HEADER_GYO_TAKASA")
HEADER_GYO_SU, HEADER_ATO_SUKIMA = int(lay("HEADER_GYO_SU")), lay("HEADER_ATO_SUKIMA")
MIDASHI_TAKASA, GYO_TAKASA, TATE_MIN = lay("MIDASHI_TAKASA"), lay("GYO_TAKASA"), lay("TATE_BAIRITSU_MIN")
ZAIRYO_HABA, TANNI_HABA, BATCH_HABA = lay("ZAIRYO_HABA"), lay("TANNI_HABA"), lay("BATCH_HABA")
RETSU_HABA_MAX, SERU_YOHAKU = lay("RETSU_HABA_MAX"), lay("SERU_YOHAKU")
SHIKI_FS, SHIKI_GYO, SHIKI_MIDASHI = lay("SHIKI_FONT_SIZE"), lay("SHIKI_GYO_TAKASA"), lay("SHIKI_MIDASHI_TAKASA")
SHIKI_ATO, SHIKI_RETSU = lay("SHIKI_ATO_SUKIMA"), int(lay("SHIKI_RETSU_SU"))
WAKU_HABA, SEN_HABA, TENSEN_HABA = (const_of(PRINT_TEXT, n) for n in ("WAKU_HABA", "SEN_HABA", "TENSEN_HABA"))
FUGOKAKU_SUKIMA = const_of(HYO_TEXT, "FUGOKAKU_WAKU_SUKIMA")
FUGOKAKU_HABA = const_of(HYO_TEXT, "FUGOKAKU_WAKU_HABA")
HEADER_KOMOKU_HABA = const_of(PRINT_TEXT, "HEADER_KOMOKU_HABA")
GOSA_KAIGYO = 0.01  # the two tolerances in MakeGyoIchi / MakeShiki (both 0.01f in the source)
for needle in ("const float GOSA = 0.01f;", "top + takasa <= naka.Bottom + 0.01f"):
    if needle not in LAYOUT_TEXT:
        fail("tolerance not as expected: " + needle)

TITLE = lit("単位量計量印字記録")
TSUZUKI = lit("（つづき）")
FUGOKAKU = lit("不合格", HYO_TEXT)
DASH = [2.0, 2.0]
FONT_MEI = "MS Gothic"
if re.search(r'FONT_MEI\s*=\s*"MS Gothic"', PRINT_TEXT) is None:
    fail("font name changed")

SHUBETSU_ORDER = [
    "HaigoKeikakuChi", "ShukkaShijiChi", "YosekiHosho", "Marume", "HyomensuiRitsu", "HyomensuiHoseiChi", "HyomensuiHosei",
    "YoryoHenko", "SetteiChi", "SetteiTanni", "TanniA", "KeiryoChi", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei",
    "GyakuYoryoHenko", "GyakuHyomensuiHoseiChi", "GyakuHyomensuiHosei", "GyakuMarume", "GyakuYosekiHosho", "GyakuMarume2",
    "GyakusanHaigoChi",
]


# ------------------------------------------------------------------------------------------------------------------
# fake measure + text helpers
# ------------------------------------------------------------------------------------------------------------------
def is_hankaku(c):
    return (" " <= c <= "~") or ("｡" <= c <= "ﾟ")


def fake_measure(text, size):
    return sum(size / 2 if is_hankaku(c) else size for c in text)


def suitei_haba(text, fs):
    if not text:
        return 0.0
    return sum(0.5 if is_hankaku(c) else 1.0 for c in text) * fs / 72.0 * 100.0


def format_suchi(value, keta):
    if value is None:
        return None
    q = Decimal(value).quantize(Decimal(1).scaleb(-keta), rounding=ROUND_HALF_UP)
    return format(q, "f")


def format_hizuke(text):
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", text or "")
    if m:
        try:
            date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            return "%s/%s/%s" % m.groups()
        except ValueError:
            pass
    return text


# ------------------------------------------------------------------------------------------------------------------
# TanniryoLayout.Keisan
# ------------------------------------------------------------------------------------------------------------------
def block_key(shubetsu):
    return "Sa" if shubetsu in ("HanteiKijun", "Hantei") else shubetsu


def make_block_no(gyo):
    no = []
    for i, g in enumerate(gyo):
        onaji = i > 0 and block_key(g["shubetsu"]) == block_key(gyo[i - 1]["shubetsu"])
        no.append(0 if i == 0 else (no[-1] if onaji else no[-1] + 1))
    return no


def yoko_bairitsu(moji, retsu_haba):
    haba = retsu_haba - SERU_YOHAKU * 2
    saidai = max([suitei_haba(s, HONBUN_FS) for s in moji] or [0.0])
    return 1.0 if saidai <= haba or saidai <= 0.0 else haba / saidai


def make_gyo_ichi(block_no, top, bottom, takasa):
    gyo, hyo_bottom = [], []
    y, page, i = top, 0, 0
    while i < len(block_no):
        n = 0
        while i + n < len(block_no) and block_no[i + n] == block_no[i]:
            n += 1
        if y > top and y + n * takasa > bottom + GOSA_KAIGYO:
            hyo_bottom.append(y)
            page, y = page + 1, top
        for j in range(n):
            if y > top and y + takasa > bottom + GOSA_KAIGYO:
                hyo_bottom.append(y)
                page, y = page + 1, top
            gyo.append({"gyoNo": i, "blockNo": block_no[i], "blockNaiNo": j, "pageNo": page, "top": y, "takasa": takasa})
            y += takasa
            i += 1
    if gyo:
        hyo_bottom.append(y)
    return gyo, hyo_bottom


def keisan(gyo, retsu, shiki_su):
    n = len(retsu)
    naka = {"l": YOHAKU_YOKO, "t": YOHAKU_TATE, "r": A4_W - YOHAKU_YOKO, "b": A4_H - YOHAKU_TATE}
    naka["w"] = naka["r"] - naka["l"]
    title_top = naka["t"]
    header_top = title_top + TITLE_TAKASA
    header_bottom = header_top + HEADER_GYO_TAKASA * HEADER_GYO_SU
    retsu_left = naka["l"] + ZAIRYO_HABA + TANNI_HABA + BATCH_HABA
    retsu_haba = RETSU_HABA_MAX if n == 0 else min(RETSU_HABA_MAX, (naka["r"] - retsu_left) / n)
    retsu_x = [retsu_left + retsu_haba * i for i in range(n)]
    hyo_right = retsu_left + retsu_haba * n
    m_top = header_bottom + HEADER_ATO_SUKIMA
    m_bottom = m_top + MIDASHI_TAKASA
    block_no = make_block_no(gyo)
    aki = naka["b"] - m_bottom
    hitsuyo = len(gyo) * GYO_TAKASA
    tate = 1.0 if hitsuyo <= aki else max(TATE_MIN, aki / hitsuyo)
    yoko = yoko_bairitsu([a for g in gyo for a in g["atai"]], retsu_haba)
    gyo_ichi, hyo_bottom = make_gyo_ichi(block_no, m_bottom, naka["b"], GYO_TAKASA * tate)
    hyo_page_su = max(1, len(hyo_bottom))
    saigo = m_bottom if not hyo_bottom else hyo_bottom[-1]
    shiki_page, shiki_rect = -1, None
    if shiki_su > 0:
        gyo_su = (shiki_su + SHIKI_RETSU - 1) // SHIKI_RETSU
        takasa = SHIKI_MIDASHI + gyo_su * SHIKI_GYO
        top = saigo + SHIKI_ATO
        if top + takasa <= naka["b"] + 0.01:
            shiki_page, shiki_rect = hyo_page_su - 1, (naka["l"], top, naka["w"], takasa)
        else:
            shiki_page, shiki_rect = hyo_page_su, (naka["l"], m_top, naka["w"], takasa)
    return {
        "naka": naka, "title": (naka["l"], title_top, naka["w"], TITLE_TAKASA),
        "header_top": header_top, "m_top": m_top, "m_bottom": m_bottom,
        "tanni_x": naka["l"] + ZAIRYO_HABA, "batch_x": naka["l"] + ZAIRYO_HABA + TANNI_HABA,
        "retsu_x": retsu_x, "retsu_haba": retsu_haba, "hyo_right": hyo_right,
        "retsu_midashi_fs": HONBUN_FS * yoko_bairitsu([s for r in retsu for s in (r["midashi"], r["binKigo"])], retsu_haba),
        "gyo": gyo_ichi, "page_su": max(hyo_page_su, shiki_page + 1), "hyo_page_su": hyo_page_su, "shiki_page": shiki_page,
        "shiki_rect": shiki_rect, "hyo_bottom": hyo_bottom if hyo_bottom else [m_bottom],
        "honbun_fs": max(HONBUN_FS_MIN, HONBUN_FS * min(tate, yoko)), "tate": tate, "yoko": yoko,
        "block_su": 0 if not block_no else block_no[-1] + 1,
    }


# ------------------------------------------------------------------------------------------------------------------
# TanniryoPrint.DrawPage as draw operations
# ------------------------------------------------------------------------------------------------------------------
def r5(v):
    return None if v is None else round(v, 4)


class Ops:
    def __init__(self):
        self.ops = []

    def text(self, text, size, rect, align, min_size=HONBUN_FS_MIN, bold=False):
        """ChohyoHojo.DrawMoji with the fake measure. Returns the width written (0 if nothing)."""
        x, y, w, h = rect
        if not text or w <= 0:
            return 0.0
        haba = fake_measure(text, size)
        if haba <= w:
            out_size, written = size, haba
        else:
            out_size = max(min_size, size * w / haba)
            written = min(w, fake_measure(text, out_size))
        self.ops.append(["t", r5(x), r5(y), r5(w), r5(h), text, r5(out_size), align, 1 if bold else 0])
        return written

    def line(self, x1, y1, x2, y2, width, dash=None):
        self.ops.append(["l", r5(x1), r5(y1), r5(x2 - x1), r5(y2 - y1), width, 1 if dash else 0])

    def rect(self, x, y, w, h, width):
        self.ops.append(["r", r5(x), r5(y), r5(w), r5(h), width, None])


def ltrb(l, t, r, b):
    return (l, t, r - l, b - t)


def header_komoku(page):
    h = page["header"]
    seizo = None if h["seizoRyo"] is None else format_suchi(h["seizoRyo"], 2)
    yoseki = None if h["yosekiWarimashi"] is None else format_suchi(h["yosekiWarimashi"], 3)
    denpyo = "" if h["ruikeiDaisu"] is None else str(h["ruikeiDaisu"])
    return [
        (0.0, 0.25, 0, lit("出荷日付"), format_hizuke(h["shukkaBi"])),
        (0.25, 0.75, 0, lit("施工者名"), h["sekoshaMei"]),
        (0.75, 1.0, 0, lit("配合番号"), h["haigoNo"]),
        (0.0, 0.25, 1, lit("出荷No"), h["shukkaNo"]),
        (0.25, 0.75, 1, lit("現 場 名"), h["genbaMei"]),
        (0.75, 1.0, 1, lit("呼 び 方"), h["yobikata"]),
        (0.0, 0.25, 2, lit("伝票No"), denpyo),
        (0.25, 0.5, 2, lit("車    番"), h["shaBan"]),
        (0.5, 0.75, 2, lit("製 造 量"), seizo),
        (0.75, 1.0, 2, lit("容積割増"), yoseki),
        (0.25, 0.5, 3, lit("発 時 刻"), h["hatsuJikoku"]),
        (0.5, 1.0, 3, lit("時    刻"), "  ".join(page["batchJikoku"])),
    ]


def draw_page(page, shiki, measure_unused=None):
    lo = keisan(page["gyo"], page["retsu"], len(shiki))
    kp = page["kekkaPage"]
    o = Ops()
    naka = lo["naka"]
    fs_h = lo["honbun_fs"]
    # DrawTitle
    tx, ty, tw, th = lo["title"]
    o.text(TITLE + (TSUZUKI if kp > 0 else ""), TITLE_FS, lo["title"], "center")
    han = th / 2
    o.text("P. %d" % page["pageNo"], HEADER_FS, (tx, ty, tw, han), "right")
    o.text(page["kaishaMei"], HEADER_FS, (tx, ty + han, tw, han), "right")
    # DrawHeader
    for hidari, migi, gyo, mei, atai in header_komoku(page):
        left = naka["l"] + naka["w"] * hidari
        right = naka["l"] + naka["w"] * migi
        r = (left, lo["header_top"] + HEADER_GYO_TAKASA * gyo, right - left, HEADER_GYO_TAKASA)
        mei_rect = (r[0], r[1], HEADER_KOMOKU_HABA, r[3])
        atai_rect = ltrb(mei_rect[0] + mei_rect[2], r[1], r[0] + r[2] - SERU_YOHAKU, r[1] + r[3])
        o.text(mei, HEADER_FS, mei_rect, "left")
        o.text(atai, HEADER_FS, atai_rect, "left")
    if kp < lo["hyo_page_su"]:
        draw_midashi(o, lo, page)
        draw_hyo(o, lo, page, fs_h)
        draw_keisen(o, lo, page)
    if kp == lo["shiki_page"]:
        draw_shiki(o, lo, shiki)
    return o.ops, lo


def draw_midashi(o, lo, page):
    mt, mb = lo["m_top"], lo["m_bottom"]
    fs_h = lo["honbun_fs"]
    left = lo["naka"]["l"]
    o.text(lit("材料"), fs_h, ltrb(left, mt, lo["tanni_x"], mb), "center")
    o.text(lit("単位"), fs_h, ltrb(lo["tanni_x"], mt, lo["batch_x"], mb), "center", 0.0)
    first = lo["retsu_x"][0] if lo["retsu_x"] else lo["hyo_right"]
    o.text(lit("ﾊﾞｯﾁ"), fs_h, ltrb(lo["batch_x"], mt, first, mb), "center", 0.0)
    takasa = (mb - mt) / 2
    for i, r in enumerate(page["retsu"]):
        if i >= len(lo["retsu_x"]):
            break
        x = lo["retsu_x"][i] + SERU_YOHAKU
        w = lo["retsu_haba"] - SERU_YOHAKU * 2
        o.text(r["midashi"], lo["retsu_midashi_fs"], (x, mt, w, takasa), "center", 0.0)
        o.text(r["binKigo"], lo["retsu_midashi_fs"], (x, mt + takasa, w, takasa), "center", 0.0)


def draw_hyo(o, lo, page, fs_h):
    kp = page["kekkaPage"]
    rows = [i for i in lo["gyo"] if i["pageNo"] == kp]
    gyo = page["gyo"]
    left = lo["naka"]["l"]
    for n, ichi in enumerate(rows):
        g1 = gyo[ichi["gyoNo"]]
        zairyo = (left + SERU_YOHAKU, ichi["top"], ZAIRYO_HABA - SERU_YOHAKU * 2, ichi["takasa"])
        if n == 0 or gyo[rows[n - 1]["gyoNo"]]["daimidashi"] != g1["daimidashi"] or ichi["blockNaiNo"] == 0:
            o.text(g1["daimidashi"], fs_h, zairyo, "left")
        o.text(g1["shomidashi"], fs_h, zairyo, "right")
        o.text(g1["tanni"], fs_h, (lo["tanni_x"] + SERU_YOHAKU / 2, ichi["top"], TANNI_HABA - SERU_YOHAKU, ichi["takasa"]), "center", 0.0)
        batch = None if g1["batchNo"] is None else str(g1["batchNo"])
        o.text(batch, fs_h, (lo["batch_x"] + SERU_YOHAKU / 2, ichi["top"], BATCH_HABA - SERU_YOHAKU, ichi["takasa"]), "right")
        draw_atai(o, lo, page, g1, ichi, fs_h)


def draw_atai(o, lo, page, g1, ichi, fs_h):
    for i in range(min(len(g1["atai"]), len(lo["retsu_x"]))):
        k = None
        if g1["isKetsugo"]:
            k = next((x for x in page["ketsugo"] if x["kaishi"] <= i < x["kaishi"] + x["su"]), None)
        if k is not None and k["kaishi"] != i:
            continue
        if k is not None:
            seru = (lo["retsu_x"][k["kaishi"]] + SERU_YOHAKU, ichi["top"], lo["retsu_haba"] * k["su"] - SERU_YOHAKU * 2, ichi["takasa"])
        else:
            seru = (lo["retsu_x"][i] + SERU_YOHAKU, ichi["top"], lo["retsu_haba"] - SERU_YOHAKU * 2, ichi["takasa"])
        align = "center" if k is not None else "right"
        atai = g1["atai"][i]
        if g1["shubetsu"] != "Hantei" or atai != FUGOKAKU:
            o.text(atai, fs_h, seru, align)
            continue
        haba = o.text(atai, fs_h, seru, align, bold=True)
        s = FUGOKAKU_SUKIMA
        x = seru[0] + (seru[2] - haba) / 2 - s if align == "center" else seru[0] + seru[2] - haba - s
        o.ops.append(["r", r5(x), None, r5(haba + s * 2), None, FUGOKAKU_HABA, r5(seru[1] + seru[3] / 2)])


def draw_keisen(o, lo, page):
    kp = page["kekkaPage"]
    gyo = page["gyo"]
    left, right, top = lo["naka"]["l"], lo["hyo_right"], lo["m_top"]
    bottom = lo["hyo_bottom"][min(kp, len(lo["hyo_bottom"]) - 1)]
    rows = [i for i in lo["gyo"] if i["pageNo"] == kp]
    for n in range(len(rows) - 1):
        tsugi = gyo[rows[n + 1]["gyoNo"]]["shubetsu"]
        is_kugiri = tsugi in ("TanniA", "GyakuYoryoHenko") and gyo[rows[n]["gyoNo"]]["shubetsu"] != tsugi
        is_sakai = rows[n + 1]["blockNo"] != rows[n]["blockNo"]
        yb = rows[n]["top"] + rows[n]["takasa"]
        if is_kugiri:
            o.line(left, yb, right, yb, WAKU_HABA)
        elif is_sakai:
            o.line(left, yb, right, yb, SEN_HABA)
        else:
            o.line(left, yb, right, yb, TENSEN_HABA, DASH)
    first = lo["retsu_x"][0] if lo["retsu_x"] else right
    for x in (lo["tanni_x"], lo["batch_x"], first):
        o.line(x, top, x, bottom, SEN_HABA)
    for i in range(1, len(lo["retsu_x"])):
        x = lo["retsu_x"][i]
        o.line(x, top, x, lo["m_bottom"], SEN_HABA)
        for ichi in rows:
            naka_k = gyo[ichi["gyoNo"]]["isKetsugo"] and any(
                k["kaishi"] < i < k["kaishi"] + k["su"] for k in page["ketsugo"])
            if not naka_k:
                o.line(x, ichi["top"], x, ichi["top"] + ichi["takasa"], SEN_HABA)
    o.line(left, lo["m_bottom"], right, lo["m_bottom"], WAKU_HABA)
    o.rect(left, top, right - left, bottom - top, WAKU_HABA)


def draw_shiki(o, lo, shiki):
    x0, y0, w0, _ = lo["shiki_rect"]
    o.text(lit("計算式", PRINT_TEXT), SHIKI_FS, (x0, y0, w0, SHIKI_MIDASHI), "left")
    gyo_su = (len(shiki) + SHIKI_RETSU - 1) // SHIKI_RETSU
    haba = w0 / SHIKI_RETSU
    for i, s in enumerate(shiki):
        x = x0 + haba * (i // gyo_su) + SERU_YOHAKU
        y = y0 + SHIKI_MIDASHI + SHIKI_GYO * (i % gyo_su)
        o.text(s, SHIKI_FS, (x, y, haba - SERU_YOHAKU * 2, SHIKI_GYO), "left")


# ------------------------------------------------------------------------------------------------------------------
# pages
# ------------------------------------------------------------------------------------------------------------------
def load_fixtures():
    calc = json.loads(CALC_FX.read_text(encoding="utf-8"))
    inji = json.loads(INJI_FX.read_text(encoding="utf-8"))
    return {c["key"]: c["expected"] for c in calc["denpyo"]}, {c["key"]: c["rows"] for c in inji["denpyo"]}


def make_ketsugo(retsu):
    out = []
    for kbn, kei in ((4, 7), (5, 11)):
        pos = [i for i, r in enumerate(retsu) if r["zairyoKbn"] == kbn]
        if pos:
            out.append({"kaishi": pos[0], "su": len(pos), "keiRetsu": kei})
    return out


KAISHA = "架空生コンクリート株式会社"


def sample_page(calc, inji, key, kijun_inji=True):
    e = calc[key]
    retsu = [r for r in e["retsu"] if r["shiyo"] and not r["isKei"]]
    gyo = [g for g in inji[key] if kijun_inji or g["shubetsu"] != "HanteiKijun"]
    h = e["header"]
    return {
        "pageNo": 1, "kekkaPage": 0, "kaishaMei": KAISHA,
        "header": {k: h[k] for k in ("shukkaBi", "shukkaNo", "sekoshaMei", "genbaMei", "haigoNo", "yobikata", "shaBan", "seizoRyo",
                                     "ruikeiDaisu", "hatsuJikoku", "yosekiWarimashi")},
        "batchJikoku": e["batchJikoku"],
        "retsu": [{k: r[k] for k in ("index", "binNo", "zairyoKbn", "midashi", "isKei", "shiyo", "keiryoKeta", "binKigo")} for r in retsu],
        "gyo": [{k: g[k] for k in ("shubetsu", "daimidashi", "shomidashi", "batchNo", "atai", "tanni", "isKetsugo")} for g in gyo],
        "ketsugo": make_ketsugo(retsu),
    }


def with_batches(page, n_batch):
    """Same slip with n_batch batches: batch 3.. are copies of batch 2 (rows only repeat; the layout does not care about values)."""
    rows = []
    done = set()
    for g in page["gyo"]:
        if g["batchNo"] is None:
            rows.append(g)
            continue
        if g["shubetsu"] in done:
            continue
        done.add(g["shubetsu"])
        same = [x for x in page["gyo"] if x["shubetsu"] == g["shubetsu"]]
        for b in range(1, n_batch + 1):
            src = same[min(b, len(same)) - 1]
            rows.append({**src, "batchNo": b})
    return {**page, "gyo": rows}


def generic_retsu(n_each):
    """13 printed columns: C(1) F(2) W(1) S(3) G(3) AE(3) -> as (kbn, name, bin kigo)."""
    spec = [(1, "セメント", "C1"), (2, "混和材①", "F1"), (2, "混和材②", "F2"), (3, "水", "W1"), (4, "細骨材①", "S1"), (4, "細骨材②", "S2"),
            (4, "細骨材③", "S3"), (5, "粗骨材①", "G1"), (5, "粗骨材②", "G2"), (5, "粗骨材③", "G3"), (6, "混和剤①", "AE1"),
            (6, "混和剤②", "AE2"), (6, "混和剤③", "AE3")]
    return [{"index": i, "binNo": i + 1, "zairyoKbn": k, "midashi": m, "isKei": False, "shiyo": True, "keiryoKeta": 0, "binKigo": b}
            for i, (k, m, b) in enumerate(spec[:n_each])]


def synthetic_rows(shubetsu_list, n_col, ketsugo_cols):
    """Rows with filler text 'r{row}c{col}' (4-7 chars). Ketsugo rows put the value on the first column of each aggregate only."""
    rows = []
    for ri, (sh, batch, tanni, ketsugo, dai, sho) in enumerate(shubetsu_list):
        atai = ["r%dc%d" % (ri, c) for c in range(n_col)]
        if ketsugo:
            atai = [None if c in ketsugo_cols else a for c, a in enumerate(atai)]
        rows.append({"shubetsu": sh, "daimidashi": dai, "shomidashi": sho, "batchNo": batch, "atai": atai, "tanni": tanni,
                     "isKetsugo": ketsugo})
    return rows


def base_header():
    return {"shukkaBi": "2026-12-01", "shukkaNo": "001-01", "sekoshaMei": "試験施工株式会社", "genbaMei": "試験現場ビル新築工事",
            "haigoNo": "A04163", "yobikata": "普通 21-15-20 N", "shaBan": "318", "seizoRyo": "3.75", "ruikeiDaisu": 1,
            "hatsuJikoku": "08:20", "yosekiWarimashi": "1.015"}


def shubetsu_full(n_batch, kijun=True):
    """The 24-kind structure of a slip, as (shubetsu, batchNo, tanni, ketsugo, daimidashi, shomidashi) tuples."""
    kg3, kg, none = "kg/m3", "kg", ""
    spec = [
        ("HaigoKeikakuChi", False, kg3, False, "c 配合計画値〔単位量〕"), ("ShukkaShijiChi", False, kg3, False, "d 出荷指示配合値"),
        ("YosekiHosho", True, kg3, False, "e 容積保証（1.015）"), ("Marume", True, kg3, False, "f 丸め"),
        ("HyomensuiRitsu", True, "%", False, "g 表面水補正（%）"), ("HyomensuiHoseiChi", True, kg3, False, "h 表面水補正値"),
        ("HyomensuiHosei", True, kg3, False, "i 表面水補正"), ("YoryoHenko", True, kg, False, "j 容量変更"),
        ("SetteiChi", True, kg, False, "k 設定値"), ("SetteiTanni", True, kg3, False, "m 設定値単位量"),
        ("TanniA", False, kg3, True, "設定値の単位量〔A〕"), ("KeiryoChi", True, kg, False, "n 計量値"),
        ("KeiryoKei", False, kg, False, "p 運搬車1台分計量値計"), ("TanniB", False, kg3, True, "運搬車1台平均単位量〔B〕"),
        ("Sa", False, none, True, "差（B－A）÷A×100"), ("HanteiKijun", False, none, True, "合否判定基準"),
        ("Hantei", False, none, True, "合否判定"), ("GyakuYoryoHenko", True, kg3, False, "q 容量変更"),
        ("GyakuHyomensuiHoseiChi", True, kg3, False, "r 表面水補正値"), ("GyakuHyomensuiHosei", True, kg3, False, "s 表面水補正"),
        ("GyakuMarume", True, kg3, False, "t 丸め"), ("GyakuYosekiHosho", True, kg3, False, "u 容積保証（1.015）"),
        ("GyakuMarume2", True, kg3, False, "v 丸め"), ("GyakusanHaigoChi", False, kg3, False, "w 逆算した配合値〔単位量〕"),
    ]
    out = []
    for sh, is_b, tanni, ket, dai in spec:
        if sh == "HanteiKijun" and not kijun:
            continue
        if is_b:
            for b in range(1, n_batch + 1):
                sho = ""
                if sh in ("YoryoHenko", "GyakuYoryoHenko"):  # source: both AddBatch calls pass isNeri = true (spec 3.10 wrongly says "-" for q)
                    sho = "(2.00m3)" if b == 1 else "(1.75m3)"
                out.append((sh, b, tanni, ket, dai, sho))
        else:
            out.append((sh, None, tanni, ket, dai, ""))
    return out


def full_page(n_batch, n_col=9, kijun=True, kp=0, kaisha=KAISHA, header=None, batch_jikoku=None):
    retsu = generic_retsu(13)
    if n_col == 9:  # same layout as the spec example: C, W, S1-3, G1-2, AE1-2
        pick = [0, 3, 4, 5, 6, 7, 8, 10, 11]
        retsu = [{**retsu[p], "index": i} for i, p in enumerate(pick)]
    else:
        retsu = retsu[:n_col]
    kot = {}
    cols = []
    for kbn in (4, 5):
        pos = [i for i, r in enumerate(retsu) if r["zairyoKbn"] == kbn]
        if pos:
            cols += pos[1:]
    return {
        "pageNo": kp + 1, "kekkaPage": kp, "kaishaMei": kaisha, "header": header or base_header(),
        "batchJikoku": batch_jikoku if batch_jikoku is not None else ["08:12", "08:16"][:max(1, min(n_batch, 2))],
        "retsu": retsu,
        "gyo": synthetic_rows(shubetsu_full(n_batch, kijun), len(retsu), set(cols)),
        "ketsugo": make_ketsugo(retsu),
    }, kot


def scenario(name, page, shiki, note):
    ops_pages = []
    lo0 = keisan(page["gyo"], page["retsu"], len(shiki))
    for kp in range(lo0["page_su"]):
        p = {**page, "kekkaPage": kp, "pageNo": 1 + kp}
        ops, lo = draw_page(p, shiki)
        ops_pages.append({"kekkaPage": kp, "pageNo": 1 + kp, "ops": ops})
    return {"name": name, "note": note, "page": page, "pageSu": lo0["page_su"], "hyoPageSu": lo0["hyo_page_su"],
            "shikiPage": lo0["shiki_page"], "pages": ops_pages}


def count(ops, kind):
    return sum(1 for o in ops if o[0] == kind[0])


def main():
    calc, inji = load_fixtures()
    shiki_src = (MODULE.parent / "TanniryoInji" / "src" / "main" / "keisanShiki.ts").read_text(encoding="utf-8")
    shiki = re.findall(r'^\s+"(.*)",$', shiki_src, re.M)
    if len(shiki) != 22:
        fail("expected 22 KEISAN_SHIKI literals, got %d" % len(shiki))
    cs_text = (REPORT_CS / "TanniryoCalc.Inji.cs").read_text(encoding="utf-8")
    for s in shiki:  # the 22 sentences must be in the C# source
        if s not in cs_text:
            fail("KEISAN_SHIKI literal not in C#: " + s)

    out = []

    # --- 1: spec example (analysis spec chapter 4): synthetic full page, 9 columns, 2 batches, 39 rows, every cell filled
    page, _ = full_page(2)
    sc = scenario("spec_full_9col_39rows", page, shiki, "all cells non-empty; spec 4.2 / 4.3")
    ops = sc["pages"][0]["ops"]
    lo = keisan(page["gyo"], page["retsu"], 22)
    assert len(page["gyo"]) == 39 and lo["block_su"] == 22 and sc["pageSu"] == 1
    assert abs(lo["hyo_bottom"][0] - 697.5) < 1e-9 and abs(lo["retsu_haba"] - 535 / 9) < 1e-9
    assert tuple(round(v, 6) for v in lo["shiki_rect"]) == (40, 705.5, 747, 135)
    assert (count(ops, "text"), count(ops, "line"), count(ops, "rect")) == (501, 347, 1), (count(ops, "text"), count(ops, "line"), count(ops, "rect"))
    assert abs(lo["gyo"][38]["top"] + lo["gyo"][38]["takasa"] - 697.5) < 1e-9
    out.append(sc)

    # --- 2: same without the criteria row (38 rows)
    page, _ = full_page(2, kijun=False)
    sc = scenario("spec_full_9col_38rows_kijun_off", page, shiki, "HanteiKijun row removed")
    lo = keisan(page["gyo"], page["retsu"], 22)
    assert len(page["gyo"]) == 38 and lo["block_su"] == 22 and abs(lo["hyo_bottom"][0] - (171 + 38 * 13.5)) < 1e-9
    out.append(sc)

    # --- 3-6: real sample slips (Calc + Inji fixtures)
    key = "2026-12-01 001-01-01"
    out.append(scenario("sample_2026-12-01_001-01-01", sample_page(calc, inji, key), shiki, "real slip, 9 columns, empty cells skipped"))
    out.append(scenario("sample_2026-12-01_001-01-01_kijun_off", sample_page(calc, inji, key, False), shiki, "same, criteria row removed"))
    out.append(scenario("sample_2026-12-01_002-01-01_7col", sample_page(calc, inji, "2026-12-01 002-01-01"), shiki,
                        "7 columns: RetsuHaba capped at 72"))
    out.append(scenario("sample_2026-12-01_001-02-03_1batch", sample_page(calc, inji, "2026-12-01 001-02-03"), shiki, "1 batch: 24 rows"))
    fp = sample_page(calc, inji, "2026-12-03 001-01-02")
    assert any(a == FUGOKAKU for g in fp["gyo"] if g["shubetsu"] == "Hantei" for a in g["atai"])
    out.append(scenario("sample_2026-12-03_001-01-02_fugokaku_right", fp, shiki, "FUGOKAKU in a non-aggregated (right aligned) cell"))

    # --- 7: FUGOKAKU in an aggregated (centered) cell
    fc = sample_page(calc, inji, key)
    fc["gyo"] = [({**g, "atai": [FUGOKAKU if (i == 2) else a for i, a in enumerate(g["atai"])]} if g["shubetsu"] == "Hantei" else g)
                 for g in fc["gyo"]]
    out.append(scenario("sample_001-01-01_fugokaku_center", fc, shiki, "FUGOKAKU in the fine aggregate cell (centered)"))

    # --- 8: 13 columns, long values -> yoko shrink, shrunk column headers
    p13, _ = full_page(2, n_col=13)
    p13["gyo"] = [{**g, "atai": [(None if a is None else "1234.5678") for a in g["atai"]]} for g in p13["gyo"]]
    out.append(scenario("cols13_yoko_shrink", p13, shiki, "13 columns (RetsuHaba 41.15), 9 char values -> HonbunFontSize < 8"))

    # --- 9/10: no columns, no rows
    p0, _ = full_page(1, n_col=1)
    p0["retsu"], p0["ketsugo"] = [], []
    p0["gyo"] = [{**g, "atai": []} for g in synthetic_rows(shubetsu_full(1)[:6], 0, set())]
    out.append(scenario("no_columns", p0, shiki, "retsu = []: RetsuHaba 72, HyoRight 252, no ketsugo"))
    pr, _ = full_page(2, n_col=3)
    pr["gyo"], pr["ketsugo"] = [], make_ketsugo(pr["retsu"])
    out.append(scenario("no_rows", pr, shiki, "gyo = []: HyoBottom = [MidashiRect.Bottom]"))

    # --- 11: 6 batches (99 rows): vertical shrink 0.8 + page split; 3 columns keep the file small
    p6c, _ = full_page(6, n_col=9)
    lo6 = keisan(p6c["gyo"], p6c["retsu"], 22)
    p6, _ = full_page(6, n_col=3)
    lo6b = keisan(p6["gyo"], p6["retsu"], 22)
    assert lo6["page_su"] == lo6b["page_su"] and len(p6["gyo"]) == 99
    out.append(scenario("batches6_99rows_3col", p6, shiki, "tate 0.8, blocks pushed to next page"))
    p6k, _ = full_page(6, n_col=9, kijun=False)
    lo6k = keisan(p6k["gyo"], p6k["retsu"], 22)
    out_extra = {"batches6_9col_pageSu": lo6["page_su"], "batches6_kijun_off_9col_pageSu": lo6k["page_su"],
                 "batches6_9col_rows": len(p6c["gyo"]), "batches6_9col_hyoPageSu": lo6["hyo_page_su"],
                 "batches6_9col_shikiPage": lo6["shiki_page"]}

    # --- 12: a block larger than a page (95 rows of one kind) -> split inside the block
    big = [("HaigoKeikakuChi", None, "kg/m3", False, "c 配合計画値〔単位量〕", "")] + \
          [("Marume", b, "kg/m3", False, "f 丸め", "") for b in range(1, 96)] + \
          [("GyakusanHaigoChi", None, "kg/m3", False, "w 逆算した配合値〔単位量〕", "")]
    pb, _ = full_page(1, n_col=1)
    pb["retsu"] = generic_retsu(1)
    pb["ketsugo"] = []
    pb["gyo"] = synthetic_rows(big, 1, set())
    sc = scenario("oversize_block_97rows", pb, shiki, "95-row block: moved to page 2, then continues on page 3")
    out.append(sc)

    # --- 13: the formula block does not fit under the table -> goes to its own page
    pn, _ = full_page(1, n_col=2)
    seq = [("HaigoKeikakuChi", None, "kg/m3", False, "c 配合計画値〔単位量〕", ""), ("ShukkaShijiChi", None, "kg/m3", False, "d 出荷指示配合値", "")] + \
          [("Marume", b, "kg/m3", False, "f 丸め", "") for b in range(1, 64)]
    pn["gyo"] = synthetic_rows(seq, 2, set())
    pn["ketsugo"] = []
    sc = scenario("shiki_on_next_page_65rows", pn, shiki, "65 rows * 13.5 -> bottom 1048.5; formulas (135) do not fit -> page 2")
    assert sc["pageSu"] == 2 and sc["hyoPageSu"] == 1 and sc["shikiPage"] == 1
    out.append(sc)

    # --- 14: long texts everywhere: font shrink (min 5 / min 0), batch times joined
    hd = base_header()
    hd.update({"sekoshaMei": "あ" * 40, "genbaMei": "い" * 30, "haigoNo": "A" * 40, "yobikata": "う" * 20, "shaBan": "9" * 40,
               "hatsuJikoku": "12:34", "shukkaNo": "001-01", "shukkaBi": "2026-02-30"})
    pl, _ = full_page(2, n_col=13, header=hd, kaisha="会" * 60, batch_jikoku=["08:12"] * 12)
    pl["retsu"] = [{**r, "midashi": "超長い材料見出し" + r["midashi"], "binKigo": "BIN-" + r["binKigo"] * 3} for r in pl["retsu"]]
    pl["gyo"][0]["daimidashi"] = "長" * 30
    pl["gyo"][2]["tanni"] = "kg/m3/長い単位"
    pl["gyo"][2]["batchNo"] = 1234567
    out.append(scenario("long_texts_shrink", pl, shiki, "min size 5 vs 0, header / title / midashi shrink"))

    # --- 15: date formats in the header and missing numbers
    hd2 = base_header()
    hd2.update({"shukkaBi": "2026-12-09", "seizoRyo": None, "yosekiWarimashi": None, "ruikeiDaisu": None, "hatsuJikoku": ""})
    pd, _ = full_page(1, n_col=2, header=hd2, kaisha="")
    out.append(scenario("header_nulls_and_empty_kaisha", pd, shiki, "null decimals / empty company: those texts are not drawn"))
    hd3 = {**base_header(), "seizoRyo": "3.755", "yosekiWarimashi": "1.0155", "ruikeiDaisu": 12}
    ph, _ = full_page(1, n_col=2, header=hd3)
    out.append(scenario("header_rounding", ph, shiki, "FormatSuchi 2 / 3 digits round half away from zero"))

    # --- the exhaustive check: every sample slip, kijun on / off, page counts from the reference
    all_keys = sorted(calc, key=lambda k: (k.split(" ")[0], tuple(int(x) for x in k.split(" ")[1].split("-"))))
    slip_pages = {}
    for k in all_keys:
        for kj in (True, False):
            pg = sample_page(calc, inji, k, kj)
            lo_k = keisan(pg["gyo"], pg["retsu"], 22)
            slip_pages["%s|%s" % (k, "on" if kj else "off")] = {
                "rows": len(pg["gyo"]), "cols": len(pg["retsu"]), "pageSu": lo_k["page_su"], "hyoBottom": lo_k["hyo_bottom"]}
            assert lo_k["page_su"] == 1
    result = {
        "source": "TanniryoLayout.cs / TanniryoPrint*.cs / ChohyoHojo.cs read and re-implemented in Python (NOT a .NET run); fake measure: "
                  "full-width = size, half-width = size / 2",
        "shikiCount": len(shiki), "shiki": shiki, "scenarios": out, "extra": out_extra, "samplePages": slip_pages, "opFormat": "t: [t,x,y,w,h,text,fontSize,align,bold01] l: [l,x,y,w,h,lineWidth,dashed01 (dash=[2,2])] r: [r,x,y,w,h,lineWidth,cyOrNull]",
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n_ops = sum(len(p["ops"]) for s in out for p in s["pages"])
    print("wrote %s: %d scenarios, %d ops, extra=%s" % (OUT, len(out), n_ops, out_extra))
    for s in out:
        print("  %-42s pageSu=%d hyo=%d shikiPage=%d ops=%s" % (s["name"], s["pageSu"], s["hyoPageSu"], s["shikiPage"],
                                                              [len(p["ops"]) for p in s["pages"]]))


if __name__ == "__main__":
    main()
