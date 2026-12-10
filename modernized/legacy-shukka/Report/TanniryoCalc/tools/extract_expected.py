#!/usr/bin/env python3
"""Golden master for Report/TanniryoCalc: an INDEPENDENT Python re-implementation of the C# Keisan.

Reads  legacy/legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs  (the sample data the legacy DB is seeded
with) and for every T_JISSEKI slip (InsertJisseki rows) builds the exact input the legacy would hand to
TanniryoCalc.Keisan (what TanniryoCalc.Yomikomi assembles from the DB), then computes every property of
TanniryoKekka by re-implementing TanniryoCalc.cs / TanniryoCalc.Junsan.cs with Python's decimal module
(prec=28, ROUND_HALF_UP = away from zero for ties).

IMPORTANT: this is "the C# read and re-implemented in Python", NOT the output of a .NET run. It shares no code with the
TypeScript port or with the repository's data/*.ts. Digits beyond the 28th significant digit of a decimal division may
differ from .NET (the TS tests compare divisions rounded to 20 decimal places for that reason).

Parsing is strict: any text of the sample-data methods that is not understood makes the script exit non-zero and
nothing is written (same posture as Master/HaigoHanei/tools/extract_expected.py).

Usage:
  python -I extract_expected.py [path/to/DbInitSample.cs] [path/to/output.json]
"""
import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal, getcontext
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

REL_SOURCE = Path("legacy/legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs")
DEC = r"\d+(?:\.\d+)?"
NUM = Optional[Decimal]
Vec = List[NUM]

getcontext().prec = 28
getcontext().rounding = ROUND_HALF_UP

# ----------------------------------------------------------------------------------------------------------------
# constants copied by reading TanniryoCalc.cs:26-79 and ZairyoKbn.cs
# ----------------------------------------------------------------------------------------------------------------
RETSU_SU = 15
RETSU_SAI_KEI = 7
RETSU_SOKO_KEI = 11
TANNI_KETA_TSUIKA = 1
DEFAULT_KEIRYO_KETA = 0
KBN_RETSU: Dict[int, List[int]] = {1: [0], 2: [1, 2], 3: [3], 4: [4, 5, 6], 5: [8, 9, 10], 6: [12, 13, 14]}
KBN_MEI = {0: "", 1: "セメント", 2: "混和材", 3: "水", 4: "細骨材", 5: "粗骨材", 6: "混和剤"}
MARU = ["①", "②", "③"]
CEMENT, KONWAZAI, MIZU, SAIKOTSUZAI, SOKOTSUZAI, KONWAZAI_EKI = 1, 2, 3, 4, 5, 6


def fail(msg: str) -> None:
    sys.stderr.write("extract_expected: " + msg + "\n")
    sys.exit(1)


def kbn_mei(kbn: int) -> str:
    return KBN_MEI[kbn] if 1 <= kbn <= 6 else ""


def make_retsu_mei() -> List[str]:
    mei = [""] * RETSU_SU
    for kbn, cols in KBN_RETSU.items():
        for i, c in enumerate(cols):
            mei[c] = kbn_mei(kbn) + ("" if len(cols) == 1 else MARU[i])
    mei[RETSU_SAI_KEI] = kbn_mei(SAIKOTSUZAI) + "計"
    mei[RETSU_SOKO_KEI] = kbn_mei(SOKOTSUZAI) + "計"
    return mei


RETSU_MEI = make_retsu_mei()


def is_kotsuzai(kbn: int) -> bool:
    return kbn in (SAIKOTSUZAI, SOKOTSUZAI)


# ----------------------------------------------------------------------------------------------------------------
# nullable decimal arithmetic (C# decimal? lifted operators: any null operand gives null)
# ----------------------------------------------------------------------------------------------------------------
def rnd(v: Decimal, keta: int) -> Decimal:
    return v.quantize(Decimal(1).scaleb(-keta), rounding=ROUND_HALF_UP)


def rnd_n(v: NUM, keta: int) -> NUM:
    return None if v is None else rnd(v, keta)


def sub_n(a: NUM, b: NUM) -> NUM:
    return None if a is None or b is None else a - b


def div_n(a: NUM, b: NUM) -> NUM:
    return None if a is None or b is None else a / b


def zero_seiki(v: Decimal) -> Decimal:
    return Decimal(0) if v == 0 else v


# ----------------------------------------------------------------------------------------------------------------
# Keisan (TanniryoCalc.cs:325-389 and helpers, TanniryoCalc.Junsan.cs)
# ----------------------------------------------------------------------------------------------------------------
def get_bin_retsu(bins: List[dict], haigo_nos: List[int], tsuika_nos: List[int]) -> Tuple[Dict[int, int], List[int]]:
    """TanniryoCalc.GetBinRetsu (TanniryoCalc.cs:122-149). Dict insertion order = C# Dictionary order."""
    by_no: Dict[int, dict] = {}
    for b in bins:
        if b["shiyo"] and b["zairyoKbn"] in KBN_RETSU:
            by_no.setdefault(b["binNo"], b)  # GroupBy(...).First() over the already filtered rows
    haigo = sorted({n for n in haigo_nos if n in by_no})
    tsuika = sorted({n for n in tsuika_nos if n in by_no and n not in haigo})
    taio: Dict[int, int] = {}
    afure: List[int] = []
    tsumeta: Dict[int, int] = {}
    for bin_no in haigo + tsuika:
        kbn = by_no[bin_no]["zairyoKbn"]
        cols = KBN_RETSU[kbn]
        n = tsumeta.get(kbn, 0)
        if n >= len(cols):
            afure.append(bin_no)
            continue
        taio[bin_no] = cols[n]
        tsumeta[kbn] = n + 1
    return taio, afure


def make_retsu(bins: List[dict], bin_retsu: Dict[int, int]) -> List[dict]:
    """TanniryoCalc.MakeRetsu (449-474). NOTE: bin_by_no here is over ALL rows (no filter), first row wins."""
    by_no: Dict[int, dict] = {}
    for b in bins:
        by_no.setdefault(b["binNo"], b)
    lst: List[Optional[dict]] = [None] * RETSU_SU
    for bin_no, idx in bin_retsu.items():
        b = by_no[bin_no]
        lst[idx] = dict(index=idx, binNo=bin_no, zairyoKbn=b["zairyoKbn"], midashi=RETSU_MEI[idx], isKei=False,
                        shiyo=b["shiyo"], keiryoKeta=b["keiryoKeta"], binKigo=b["binKigo"])
    for idx in range(RETSU_SU):
        if lst[idx] is None:
            lst[idx] = dict(index=idx, binNo=None, zairyoKbn=0, midashi=RETSU_MEI[idx], isKei=False, shiyo=False,
                            keiryoKeta=DEFAULT_KEIRYO_KETA, binKigo="")

    def kei(idx: int, kbn: int) -> dict:
        first = next((r for r in lst if r is not None and not r["isKei"] and r["shiyo"] and r["zairyoKbn"] == kbn), None)
        return dict(index=idx, binNo=None, zairyoKbn=kbn, midashi=RETSU_MEI[idx], isKei=True, shiyo=first is not None,
                    keiryoKeta=first["keiryoKeta"] if first else DEFAULT_KEIRYO_KETA, binKigo="")

    lst[RETSU_SAI_KEI] = kei(RETSU_SAI_KEI, SAIKOTSUZAI)
    lst[RETSU_SOKO_KEI] = kei(RETSU_SOKO_KEI, SOKOTSUZAI)
    return [r for r in lst if r is not None]


def has_atai(d: dict) -> bool:
    return d["setteiChi"] is not None or d["keiryoChi"] is not None


def keisan_retsu(retsu: List[dict]) -> List[dict]:
    return [r for r in retsu if not r["isKei"] and r["shiyo"]]


def neri(b: dict) -> NUM:
    n = b["neriRyo"]
    return n if n is not None and n > 0 else None


def make_batch_gyo(zenbu: List[dict], shiyo: List[dict], batch_nos: List[int], bin_retsu: Dict[int, int],
                   selector: Callable[[dict], NUM]) -> List[dict]:
    gyo = []
    for bn in batch_nos:
        neri_ryo = next((d["neriRyo"] for d in zenbu if d["batchNo"] == bn and d["neriRyo"] is not None), None)
        atai: Vec = [None] * RETSU_SU
        for d in shiyo:
            if d["batchNo"] == bn:
                atai[bin_retsu[d["binNo"]]] = selector(d)
        gyo.append(dict(batchNo=bn, neriRyo=neri_ryo, atai=atai))
    return gyo


def goukei(batch_gyo: List[dict]) -> Vec:
    out: Vec = [None] * RETSU_SU
    for i in range(RETSU_SU):
        vals = [g["atai"][i] for g in batch_gyo if g["atai"][i] is not None]
        out[i] = sum(vals, Decimal(0)) if vals else None
    return out


def warukazu(header: dict) -> NUM:
    s, w = header["seizoRyo"], header["yosekiWarimashi"]
    if s is None or s <= 0:
        return None
    if w is None or w <= 0:
        return None
    return s * w


def kubun_goukei(retsu: List[dict], values: Vec, kbn: int) -> NUM:
    vals = [values[r["index"]] for r in retsu
            if not r["isKei"] and r["shiyo"] and r["zairyoKbn"] == kbn and values[r["index"]] is not None]
    return sum(vals, Decimal(0)) if vals else None


def tanni_ryo(retsu: List[dict], gk: Vec, waru: NUM) -> Vec:
    tanni: Vec = [None] * RETSU_SU
    for r in retsu:
        if r["isKei"] or not r["shiyo"]:
            continue
        k = gk[r["index"]]
        if k is not None and waru is not None:
            tanni[r["index"]] = rnd(k / waru, r["keiryoKeta"] + TANNI_KETA_TSUIKA)
    tanni[RETSU_SAI_KEI] = kubun_goukei(retsu, tanni, SAIKOTSUZAI)
    tanni[RETSU_SOKO_KEI] = kubun_goukei(retsu, tanni, SOKOTSUZAI)
    return tanni


def is_sa_keisan_retsu(r: dict) -> bool:
    if r["isKei"]:
        return True
    return r["zairyoKbn"] in (CEMENT, KONWAZAI, MIZU, KONWAZAI_EKI)


def kyoyosa(retsu: List[dict], a_: Vec, b_: Vec, kijun_map: Dict[int, Decimal], gosa_keta: int):
    sa: Vec = [None] * RETSU_SU
    kijun: Vec = [None] * RETSU_SU
    gohi: List[Optional[bool]] = [None] * RETSU_SU
    for r in retsu:
        if not (r["shiyo"] and is_sa_keisan_retsu(r)):
            continue
        a, b = a_[r["index"]], b_[r["index"]]
        if a is None or a == 0 or b is None:
            continue
        s = zero_seiki(rnd((b - a) / a * Decimal(100), gosa_keta))
        sa[r["index"]] = s
        if r["zairyoKbn"] in kijun_map:
            k = kijun_map[r["zairyoKbn"]]
            kijun[r["index"]] = k
            gohi[r["index"]] = -k <= s <= k
    return sa, kijun, gohi


def haigo_tanni_cols(retsu: List[dict], bin_retsu: Dict[int, int], haigo_tanni: List[dict]) -> Tuple[Vec, Vec]:
    keikaku: Vec = [None] * RETSU_SU
    shiji: Vec = [None] * RETSU_SU
    for h in haigo_tanni:
        idx = bin_retsu.get(h["binNo"])
        if idx is None or not retsu[idx]["shiyo"]:
            continue
        keikaku[idx] = h["tanniRyo"]
        shiji[idx] = h["shijiRyo"] if h["shijiRyo"] is not None else h["tanniRyo"]
    return keikaku, shiji


def hosei_chi(hosei: Vec, mae: Vec) -> Vec:
    return [sub_n(h, m) for h, m in zip(hosei, mae)]


def junsan(retsu: List[dict], shiji: Vec, hyomensui: List[dict], warimashi: NUM) -> dict:
    yoseki: Vec = [None] * RETSU_SU
    sosaban: Vec = [None] * RETSU_SU
    for r in keisan_retsu(retsu):
        s = shiji[r["index"]]
        if s is not None and warimashi is not None:
            yoseki[r["index"]] = s * warimashi
            sosaban[r["index"]] = rnd(s * warimashi, r["keiryoKeta"])
    out: Dict[str, Any] = dict(yosekiHosho=yoseki, marume=sosaban, hoseiChi=[], hosei=[], yoryo=[], settei=[], setteiTanni=[])
    for b in hyomensui:
        h = hyomensui_hosei(retsu, sosaban, b["atai"])
        y: Vec = [None] * RETSU_SU
        st: Vec = [None] * RETSU_SU
        tn: Vec = [None] * RETSU_SU
        for r in keisan_retsu(retsu):
            i = r["index"]
            moto = h[i] if h[i] is not None else sosaban[i]
            n = neri(b)
            if moto is None or n is None:
                continue
            y[i] = moto * n
            st[i] = rnd(moto * n, r["keiryoKeta"])
            tn[i] = div_n(st[i] / n, warimashi)
        out["hoseiChi"].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=hosei_chi(h, sosaban)))
        out["hosei"].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=h))
        out["yoryo"].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=y))
        out["settei"].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=st))
        out["setteiTanni"].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=tn))
    return out


def hyomensui_hosei(retsu: List[dict], sosaban: Vec, ritsu: List[NUM]) -> Vec:
    hosei: Vec = [None] * RETSU_SU
    kei = Decimal(0)
    for r in keisan_retsu(retsu):
        if is_kotsuzai(r["zairyoKbn"]):
            s = sosaban[r["index"]]
            if s is not None:
                h = ritsu[r["index"]] if ritsu[r["index"]] is not None else Decimal(0)
                hosei[r["index"]] = s * (Decimal(1) + h / Decimal(100))
                kei += s * h / Decimal(100)
    for r in keisan_retsu(retsu):
        if r["zairyoKbn"] == MIZU:
            s = sosaban[r["index"]]
            if s is not None:
                hosei[r["index"]] = s - kei
    return hosei


def gyaku_hyomensui_hosei(retsu: List[dict], yoryo: Vec, ritsu: List[NUM]) -> Vec:
    hosei: Vec = [None] * RETSU_SU
    modoshi = Decimal(0)
    for r in keisan_retsu(retsu):
        if is_kotsuzai(r["zairyoKbn"]):
            y = yoryo[r["index"]]
            if y is not None:
                rt = ritsu[r["index"]] if ritsu[r["index"]] is not None else Decimal(0)
                kotsu = y / (Decimal(1) + rt / Decimal(100))
                hosei[r["index"]] = kotsu
                modoshi += y - kotsu
    for r in keisan_retsu(retsu):
        if r["zairyoKbn"] == MIZU:
            y = yoryo[r["index"]]
            if y is not None:
                hosei[r["index"]] = y + modoshi
    return hosei


def gyakusan(retsu: List[dict], keiryo: List[dict], hyomensui: List[dict], warimashi: NUM) -> dict:
    out: Dict[str, Any] = dict(yoryo=[], hoseiChi=[], hosei=[], marume=[], yoseki=[], marume2=[])
    for b in keiryo:
        y: Vec = [None] * RETSU_SU
        n = neri(b)
        if n is not None:
            for r in keisan_retsu(retsu):
                y[r["index"]] = div_n(b["atai"][r["index"]], n)
        ritsu = next(g for g in hyomensui if g["batchNo"] == b["batchNo"])["atai"]
        h = gyaku_hyomensui_hosei(retsu, y, ritsu)
        m: Vec = [None] * RETSU_SU
        ys: Vec = [None] * RETSU_SU
        m2: Vec = [None] * RETSU_SU
        for r in keisan_retsu(retsu):
            i = r["index"]
            m[i] = rnd_n(h[i] if h[i] is not None else y[i], r["keiryoKeta"])
            ys[i] = div_n(m[i], warimashi)
            m2[i] = rnd_n(ys[i], r["keiryoKeta"])
        for key, vals in (("yoryo", y), ("hoseiChi", hosei_chi(h, y)), ("hosei", h), ("marume", m), ("yoseki", ys), ("marume2", m2)):
            out[key].append(dict(batchNo=b["batchNo"], neriRyo=b["neriRyo"], atai=vals))
    haigo: Vec = [None] * RETSU_SU
    for r in keisan_retsu(retsu):
        i = r["index"]
        atai = [(g["atai"][i], neri(g)) for g in out["marume2"] if g["atai"][i] is not None and neri(g) is not None]
        if atai:
            haigo[i] = rnd(sum((a * n for a, n in atai), Decimal(0)) / sum((n for _, n in atai), Decimal(0)), r["keiryoKeta"])
    out["haigo"] = haigo
    return out


def make_keikoku(nyu: dict, afure: List[int]) -> List[str]:
    bins = nyu["bins"]
    dokaju = nyu["dokaju"]

    def first_bin(no: int) -> dict:
        return next(b for b in bins if b["binNo"] == no)

    def atai_bin_no(pred: Callable[[int], bool]) -> List[int]:
        return sorted({d["binNo"] for d in dokaju if pred(d["binNo"]) and has_atai(d)})

    lst = []
    for n in afure:
        kbn = first_bin(n)["zairyoKbn"]
        mei = kbn_mei(kbn)
        lst.append("ビン %d（%s）は%sの列（%d列）に入りきらないため、帳票に出していません。" % (n, mei, mei, len(KBN_RETSU.get(kbn, []))))
    mishiyo = {b["binNo"] for b in bins if not b["shiyo"]}
    for n in atai_bin_no(lambda x: x in mishiyo):
        mei = kbn_mei(first_bin(n)["zairyoKbn"])
        lst.append("ビン %d%sは計量ビンマスタで未使用のため、帳票に出していません。" % (n, "（" + mei + "）" if mei else ""))
    aru = {b["binNo"] for b in bins}
    for n in atai_bin_no(lambda x: x not in aru):
        lst.append("ビン %d は計量ビンマスタにないため、帳票に出していません。" % n)
    return lst


def keisan(nyu: dict) -> dict:
    header = nyu["header"]
    haigo_nos = [h["binNo"] for h in nyu["haigoTanni"] if h["tanniRyo"] is not None]
    tsuika_nos = [d["binNo"] for d in nyu["dokaju"] if has_atai(d)]
    bin_retsu, afure = get_bin_retsu(nyu["bins"], haigo_nos, tsuika_nos)
    retsu = make_retsu(nyu["bins"], bin_retsu)
    dokaju = [d for d in nyu["dokaju"] if d["binNo"] in bin_retsu]
    batch_nos = sorted({d["batchNo"] for d in nyu["dokaju"]})

    hyomensui = make_batch_gyo(nyu["dokaju"], dokaju, batch_nos, bin_retsu,
                               lambda d: d["hyomensuiRitsu"] if is_kotsuzai(retsu[bin_retsu[d["binNo"]]]["zairyoKbn"]) else None)
    settei = make_batch_gyo(nyu["dokaju"], dokaju, batch_nos, bin_retsu, lambda d: d["setteiChi"])
    keiryo = make_batch_gyo(nyu["dokaju"], dokaju, batch_nos, bin_retsu, lambda d: d["keiryoChi"])

    settei_kei = goukei(settei)
    keiryo_kei = goukei(keiryo)
    waru = warukazu(header)
    tanni_a = tanni_ryo(retsu, settei_kei, waru)
    tanni_b = tanni_ryo(retsu, keiryo_kei, waru)
    sa, kijun, gohi = kyoyosa(retsu, tanni_a, tanni_b, nyu["hanteiKijun"], nyu["gosaInjiKeta"])

    keikaku, shiji = haigo_tanni_cols(retsu, bin_retsu, nyu["haigoTanni"])
    w = header["yosekiWarimashi"]
    warimashi = w if w is not None and w > 0 else None
    jun = junsan(retsu, shiji, hyomensui, warimashi)
    gyaku = gyakusan(retsu, keiryo, hyomensui, warimashi)

    jikoku = []
    for bn in batch_nos:
        js = [d["keiryoJikoku"] for d in nyu["dokaju"] if d["batchNo"] == bn and d["keiryoJikoku"] != ""]
        jikoku.append(js[0] if js else "")

    return dict(
        header=header, retsu=retsu, batchJikoku=jikoku,
        haigoKeikakuChi=keikaku, shukkaShijiChi=shiji,
        yosekiHosho=jun["yosekiHosho"], junsanMarume=jun["marume"], hyomensuiRitsu=hyomensui,
        hyomensuiHoseiChi=jun["hoseiChi"], hyomensuiHosei=jun["hosei"], yoryoHenko=jun["yoryo"],
        junsanSetteiChi=jun["settei"], setteiTanni=jun["setteiTanni"],
        setteiChi=settei, tanniA=tanni_a, keiryoChi=keiryo, keiryoKei=keiryo_kei, tanniB=tanni_b,
        sa=sa, hanteiKijun=kijun, gohi=gohi,
        gyakuYoryoHenko=gyaku["yoryo"], gyakuHyomensuiHoseiChi=gyaku["hoseiChi"], gyakuHyomensuiHosei=gyaku["hosei"],
        gyakuMarume=gyaku["marume"], gyakuYosekiHosho=gyaku["yoseki"], gyakuMarume2=gyaku["marume2"],
        gyakusanHaigoChi=gyaku["haigo"], gosaInjiKeta=nyu["gosaInjiKeta"],
        keikoku=make_keikoku(nyu, afure),
    )


# ----------------------------------------------------------------------------------------------------------------
# JSON serialisation (decimals as text, "-0" never emitted)
# ----------------------------------------------------------------------------------------------------------------
def txt(v: NUM) -> Optional[str]:
    if v is None:
        return None
    return "0" if v == 0 else format(v, "f")


def ser(v: Any) -> Any:
    if isinstance(v, Decimal):
        return txt(v)
    if isinstance(v, dict):
        return {k: ser(x) for k, x in v.items()}
    if isinstance(v, list):
        return [ser(x) for x in v]
    return v


# ----------------------------------------------------------------------------------------------------------------
# strict parsing of DbInitSample.cs
# ----------------------------------------------------------------------------------------------------------------
SETTEI_RE = re.compile(r'\(\s*"(?P<key>[A-Z_0-9]+)"\s*,\s*"(?P<chi>[^"]*)"\s*,\s*"[^"]*"\s*\)')
SETTEI_KOJO_RE = re.compile(r'\(\s*Settei\.KEY_KOJO_MEI\s*,\s*KOJO_MEI_SHOKICHI\s*,\s*"[^"]*"\s*\)')
BIN_RE = re.compile(
    r'\(\s*(?P<no>\d+)\s*,\s*"(?P<mei>[^"]*)"\s*,\s*(?P<kbn>\d+)\s*,\s*(?P<keta>\d+)\s*,\s*"(?P<kigo>[^"]*)"\s*\)')
KEIYAKU_RE = re.compile(
    r'\(\s*"(?P<cd>K\d+)"\s*,\s*"(?P<sek>[^"]*)"\s*,\s*"(?P<gen>[^"]*)"\s*,\s*"[^"]*"\s*,\s*"[^"]*"\s*,\s*"[^"]*"\s*\)')
HAIGO_RE = re.compile(
    r'\(\s*"(?P<no>[A-Z]\d+)"\s*,\s*"(?P<yobi>[^"]*)"\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*"[^"]*"\s*,\s*' + DEC + r"m\s*\)")
TANNI_RE = re.compile(
    r'\(\s*"(?P<no>[A-Z]\d+)"\s*,\s*(?P<bin>\d+)\s*,\s*(?P<haigo>null|' + DEC + r"m)\s*,\s*"
    r"(?P<ryo>" + DEC + r"m)\s*,\s*(?P<hir>null|" + DEC + r"m)\s*\)")
YOTEI_RE = re.compile(
    r'\(\s*"(?P<bi>\d{4}-\d\d-\d\d)"\s*,\s*(?P<no>\d+)\s*,\s*(?P<eda>\d+)\s*,\s*"(?P<kei>K\d+)"\s*,\s*"(?P<haigo>[A-Z]\d+)"\s*,\s*'
    + DEC + r'm\s*,\s*"[^"]*"\s*,\s*"[^"]*"\s*\)')
SHIJI_RE = re.compile(r"\(\s*(?P<bin>\d+)\s*,\s*(?P<ryo>" + DEC + r")m\s*\)")
JISSEKI_RE = re.compile(
    r'\(\s*"(?P<bi>\d{4}-\d\d-\d\d)"\s*,\s*"(?P<no>\d{3}-\d\d-\d\d)"\s*,\s*\d+\s*,\s*"(?P<sha>[^"]*)"\s*,\s*(?P<seizo>' + DEC
    + r')m\s*,\s*"(?P<jikoku>\d\d:\d\d)"\s*\)')
BINS_RE = re.compile(r"private static readonly int\[\] (?P<name>BINS_[A-Z0-9]+) = \{(?P<list>[\d,\s]+)\};")
BATCH_RE = re.compile(
    r'InsertBatch\(cn, tran,\s*"(?P<bi>[^"]+)",\s*"(?P<no>\d{3}-\d\d-\d\d)",\s*(?P<batch>\d+),\s*(?P<ruikei>\d+),\s*"(?P<jikoku>\d\d:\d\d)",\s*'
    r"(?P<neri>" + DEC + r")m,\s*(?P<bins>BINS_[A-Z0-9]+),\s*new\[\]\s*\{(?P<settei>[^}]*)\},\s*new\[\]\s*\{(?P<keiryo>[^}]*)\},\s*"
    r"new decimal\?\[\]\s*\{(?P<hyo>[^}]*)\}\);")


def array_body(text: str, anchor: str) -> str:
    start = text.find(anchor)
    if start < 0 or text.find(anchor, start + 1) >= 0:
        fail("anchor not found exactly once: " + anchor)
    open_ = text.find("{", start)
    close = text.find("\n        };", open_)
    if open_ < 0 or close < 0:
        fail("initializer braces not found after: " + anchor)
    return re.sub(r"//[^\n]*", "", text[open_ + 1 : close])


def method_body(text: str, signature: str) -> str:
    start = text.find(signature)
    if start < 0 or text.find(signature, start + 1) >= 0:
        fail("method not found exactly once: " + signature)
    open_ = text.find("\n    {\n", start)
    close = text.find("\n    }\n", open_ + 1)
    if open_ < 0 or close < 0:
        fail("method braces not found: " + signature)
    return re.sub(r"//[^\n]*", "", text[open_ + 7 : close])


def parse_all(body: str, rx: "re.Pattern[str]", what: str, ignore: Optional["re.Pattern[str]"] = None) -> list:
    matches = list(rx.finditer(body))
    rest = rx.sub("", body)
    if ignore is not None:
        rest = ignore.sub("", rest)
    if re.sub(r"[\s,]", "", rest) != "":
        fail("unparsed text in " + what + ": " + rest.strip()[:100])
    if not matches:
        fail("no rows in " + what)
    return matches


def dec(s: str) -> Decimal:
    return Decimal(s[:-1] if s.endswith("m") else s)


def dec_opt(s: str) -> NUM:
    return None if s == "null" else dec(s)


def dec_list(s: str, allow_null: bool, what: str) -> List[NUM]:
    out: List[NUM] = []
    for item in [x.strip() for x in s.split(",") if x.strip() != ""]:
        if item == "null":
            if not allow_null:
                fail("null in non-nullable array: " + what)
            out.append(None)
        elif re.fullmatch(DEC + "m", item):
            out.append(dec(item))
        else:
            fail("cannot parse array item '" + item + "' in " + what)
    return out


def require_snippets(text: str, snippets: List[str]) -> None:
    """Guards that the SQL parameter mapping we assume (which tuple field feeds which column) is really in the source."""
    for s in snippets:
        if text.count(s) != 1:
            fail("expected source snippet exactly once: " + s)


def parse_sample(text: str) -> List[dict]:
    require_snippets(text, [
        "public const decimal YOSEKI_WARIMASHI_SHOKICHI = 1.015m;",
        'DbAccess.P("@WARIMASHI", YOSEKI_WARIMASHI_SHOKICHI)',
        "VALUES (@BIN_NO, @ZAIRYO_KBN, @ZAIRYO_MEI, @KEIRYO_KETA, 1, @BIN_KIGO)",
        'DbAccess.P("@KEIRYO_KETA", r.KeiryoKeta), DbAccess.P("@BIN_KIGO", r.Kigo)',
        'DbAccess.P("@RYO", t.Ryo)',
        'DbAccess.P("@HAIGO_RYO", t.HaigoRyo)',
        'DbAccess.P("@SHABAN", r.ShaBan), DbAccess.P("@SEIZO", r.Seizo), DbAccess.P("@JIKOKU", r.Jikoku)',
        'DbAccess.P("@KEIYAKU", r.Keiyaku), DbAccess.P("@HAIGO", r.Haigo)',
        'DbAccess.P("@NERI", neriRyo), DbAccess.P("@SETTEI", settei[i])',
        'DbAccess.P("@KEIRYO", keiryo[i]), DbAccess.P("@HYOMENSUI", hyomensui[i])',
        'DbAccess.P("@JIKOKU", keiryoJikoku)',
    ])
    calls = re.findall(r"^\s{8}(Insert\w+)\(cn, tran\);", method_body(text, "private static void InsertSampleData(SqliteConnection cn, SqliteTransaction tran)"), re.M)
    expect_calls = ["InsertSettei", "InsertBin", "InsertKeiyaku", "InsertHaigo", "InsertYotei", "InsertYoteiShiji",
                    "InsertJisseki", "InsertDokaju1", "InsertDokaju2"]
    if calls != expect_calls:
        fail("InsertSampleData calls changed: " + repr(calls))
    warimashi = Decimal("1.015")

    settei: Dict[str, str] = {}
    for m in parse_all(array_body(text, "var rows = new (string Key, string Chi, string Biko)[]"), SETTEI_RE, "M_SETTEI rows", SETTEI_KOJO_RE):
        settei[m["key"]] = m["chi"]
    hantei = {}
    for kbn in range(1, 7):
        if "HANTEI_KIJUN_%d" % kbn not in settei:
            fail("HANTEI_KIJUN_%d missing" % kbn)
        hantei[kbn] = Decimal(settei["HANTEI_KIJUN_%d" % kbn])
    if "GOSA_INJI_KETA" not in settei:
        fail("GOSA_INJI_KETA missing")
    gosa = int(settei["GOSA_INJI_KETA"])

    bins: List[dict] = []
    for m in parse_all(array_body(text, "var rows = new (int No, string Mei, int Kbn, int KeiryoKeta, string Kigo)[]"), BIN_RE, "M_BIN rows"):
        bins.append(dict(binNo=int(m["no"]), zairyoKbn=int(m["kbn"]), zairyoMei=m["mei"], keiryoKeta=int(m["keta"]),
                         shiyo=True, binKigo=m["kigo"]))  # SHIYO_FLG is the literal 1 in the INSERT
    bins.sort(key=lambda b: b["binNo"])  # SELECT ... ORDER BY BIN_NO
    if len({b["binNo"] for b in bins}) != len(bins):
        fail("duplicate M_BIN no")

    keiyaku = {}
    for m in parse_all(array_body(text, "var rows = new (string Cd, string Sekosha, string Genba, string Jusho, string Tel, string Biko)[]"), KEIYAKU_RE, "M_KEIYAKU rows"):
        keiyaku[m["cd"]] = (m["sek"], m["gen"])

    haigo_yobi = {}
    for m in parse_all(array_body(text, "var haigo = new (string No, string Yobikata, int Kyodo, int Slump, int Sunpo, string Cement, decimal SaikotsuzaiRitsu)[]"), HAIGO_RE, "M_HAIGO rows"):
        haigo_yobi[m["no"]] = m["yobi"]

    tanni: Dict[str, List[dict]] = {}
    for m in parse_all(array_body(text, "var tanni = new (string No, int Bin, decimal? HaigoRyo, decimal Ryo, decimal? Hiritsu)[]"), TANNI_RE, "M_HAIGO_TANNI rows"):
        rows = tanni.setdefault(m["no"], [])
        if any(r["binNo"] == int(m["bin"]) for r in rows):
            fail("duplicate bin in " + m["no"])
        rows.append(dict(binNo=int(m["bin"]), tanniRyo=dec(m["ryo"]), shijiRyo=None))
    for rows in tanni.values():
        rows.sort(key=lambda r: r["binNo"])  # ORDER BY BIN_NO

    yotei = {}
    for m in parse_all(array_body(text, "var rows = new (string Bi, int No, int Eda, string Keiyaku, string Haigo, decimal Suryo, string Jikoku, string Biko)[]"), YOTEI_RE, "T_YOTEI rows"):
        key = (m["bi"], int(m["no"]), int(m["eda"]))
        if key in yotei:
            fail("duplicate T_YOTEI key " + repr(key))
        yotei[key] = (m["kei"], m["haigo"])

    shiji_body = method_body(text, "private static void InsertYoteiShiji(SqliteConnection cn, SqliteTransaction tran)")
    km = re.search(r'var key = new YoteiKey\("(\d{4}-\d\d-\d\d)", (\d+), (\d+)\);', shiji_body)
    if not km or len(re.findall(r"new YoteiKey\(", shiji_body)) != 1:
        fail("YoteiShiji key not understood")
    shiji_key = (km[1], int(km[2]), int(km[3]))
    shiji = {}
    for m in parse_all(array_body(text, "var rows = new (int Bin, decimal Ryo)[]"), SHIJI_RE, "T_YOTEI_SHIJI rows"):
        shiji[int(m["bin"])] = dec(m["ryo"] + "m")

    bins_arrays = {}
    for m in BINS_RE.finditer(text):
        bins_arrays[m["name"]] = [int(x) for x in m["list"].replace("\n", " ").split(",") if x.strip()]
    if not bins_arrays:
        fail("no BINS_* arrays")

    dokaju_by_den: Dict[Tuple[str, str], List[dict]] = {}
    batch_count = 0
    for sig in ("private static void InsertDokaju1(SqliteConnection cn, SqliteTransaction tran)",
                "private static void InsertDokaju2(SqliteConnection cn, SqliteTransaction tran)"):
        body = method_body(text, sig)
        found = list(BATCH_RE.finditer(body))
        if re.sub(r"\s", "", BATCH_RE.sub("", body)) != "":
            fail("unparsed text in " + sig + ": " + BATCH_RE.sub("", body).strip()[:100])
        for m in found:
            batch_count += 1
            if m["bins"] not in bins_arrays:
                fail("unknown bins array " + m["bins"])
            bn = bins_arrays[m["bins"]]
            st = dec_list(m["settei"], False, "settei")
            kr = dec_list(m["keiryo"], False, "keiryo")
            hy = dec_list(m["hyo"], True, "hyomensui")
            if not (len(bn) == len(st) == len(kr) == len(hy)):
                fail("array length mismatch in batch %s %s %s" % (m["bi"], m["no"], m["batch"]))
            rows = dokaju_by_den.setdefault((m["bi"], m["no"]), [])
            for i, b in enumerate(bn):
                if any(r["batchNo"] == int(m["batch"]) and r["binNo"] == b for r in rows):
                    fail("duplicate T_DOKAJU row (primary key)")
                rows.append(dict(batchNo=int(m["batch"]), binNo=b, neriRyo=dec(m["neri"]), setteiChi=st[i], keiryoChi=kr[i],
                                 hyomensuiRitsu=hy[i], keiryoJikoku=m["jikoku"]))
    if text.count("InsertBatch(cn, tran,") != batch_count:
        fail("InsertBatch call count differs from parsed count")

    jisseki = parse_all(array_body(text, "var rows = new (string Bi, string No, int Tojitsu, string ShaBan, decimal Seizo, string Jikoku)[]"), JISSEKI_RE, "T_JISSEKI rows")
    out: List[dict] = []
    seen = set()
    for m in jisseki:
        shukka_no, eda, ruikei = (int(x) for x in m["no"].split("-"))
        ykey = (m["bi"], shukka_no, eda)
        if (m["bi"], m["no"]) in seen:
            fail("duplicate T_JISSEKI " + m["no"])
        seen.add((m["bi"], m["no"]))
        if ykey not in yotei:
            fail("T_JISSEKI without T_YOTEI: " + repr(ykey))
        kei_cd, haigo_no = yotei[ykey]
        if kei_cd not in keiyaku or haigo_no not in haigo_yobi or haigo_no not in tanni:
            fail("missing master for " + m["no"])
        shiji_map = shiji if ykey == shiji_key else {}
        dokaju = sorted(dokaju_by_den.get((m["bi"], m["no"]), []), key=lambda r: (r["batchNo"], r["binNo"]))  # ORDER BY BATCH_NO, BIN_NO
        nyu = dict(
            header=dict(shukkaBi=m["bi"], shukkaNo="%03d-%02d" % (shukka_no, eda), sekoshaMei=keiyaku[kei_cd][0],
                        genbaMei=keiyaku[kei_cd][1], haigoNo=haigo_no, yobikata=haigo_yobi[haigo_no], shaBan=m["sha"],
                        seizoRyo=dec(m["seizo"]), ruikeiDaisu=ruikei, hatsuJikoku=m["jikoku"], yosekiWarimashi=warimashi),
            bins=bins,
            haigoTanni=[dict(binNo=r["binNo"], tanniRyo=r["tanniRyo"], shijiRyo=shiji_map.get(r["binNo"])) for r in tanni[haigo_no]],
            dokaju=dokaju, hanteiKijun=hantei, gosaInjiKeta=gosa)
        out.append(dict(key=m["bi"] + " " + m["no"], nyu=nyu))
    unused = set(dokaju_by_den) - seen
    if unused:
        fail("T_DOKAJU rows without T_JISSEKI: " + repr(sorted(unused)))
    return out


def ser_input(nyu: dict) -> dict:
    d = ser(nyu)
    d["hanteiKijun"] = {str(k): txt(v) for k, v in nyu["hanteiKijun"].items()}
    return d


def find_repo_root() -> Path:
    here = Path(__file__).resolve()
    for p in [here.parent, *here.parents]:
        if (p / REL_SOURCE).is_file():
            return p
    fail("cannot find " + str(REL_SOURCE) + " above " + str(here))
    raise AssertionError


def main() -> None:
    root = find_repo_root()
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else root / REL_SOURCE
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "src/test/fixtures/tanniryoCalc.sample.expected.json"
    text = src.read_text(encoding="utf-8")
    slips = parse_sample(text)
    cases = []
    for s in slips:
        result = keisan(s["nyu"])
        cases.append(dict(key=s["key"], input=ser_input(s["nyu"]), expected=ser(result)))
    doc = {
        "source": "Common/DbInitSample.cs, parsed mechanically; expected = Python re-implementation of TanniryoCalc.Keisan (NOT a .NET run)",
        "denpyoCount": len(cases),
        "denpyo": cases,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    batches = sum(len(c["expected"]["hyomensuiRitsu"]) for c in cases)
    warn = sum(len(c["expected"]["keikoku"]) for c in cases)
    no_dokaju = [c["key"] for c in cases if not c["input"]["dokaju"]]
    sys.stdout.write("wrote %s: %d slips, %d batches, %d warnings, slips without T_DOKAJU: %s\n" % (out, len(cases), batches, warn, no_dokaju))


if __name__ == "__main__":
    main()
