#!/usr/bin/env python3
"""単位量計量印字記録(Tanniryo)の新旧比較の入力(開発用)を作る。決定的(乱数は固定の種)。

    python gen_tanniryo_dev_inputs.py <サンプル DB(harness の mkdb で作る)> <出力フォルダ = Report/inputs>

サンプル DB は、サンプルの伝票のキー(36 件)を読むためだけに使う(DB の内容は入力に写さない)。
"""
import json
import os
import random
import sqlite3
import sys
from decimal import Decimal, ROUND_HALF_UP, getcontext

getcontext().prec = 80

# ---- サンプルの標準(DbInitSample.cs の M_BIN と配合表単位量)。ビンを組み立てる材料 -----------------------------
BINS = [  # (番号, 区分, 名前, 桁, 記号)
    (1, 5, "砕石2005", 0, "G1"), (2, 5, "砕石1505", 0, "G2"), (3, 5, "砕石4005", 0, "G3"),
    (4, 4, "陸砂", 0, "S1"), (5, 4, "砕砂", 0, "S2"), (6, 4, "山砂", 0, "S3"),
    (7, 3, "上水道水", 1, "W1"), (8, 1, "普通ポルトランド", 0, "C1"),
    (9, 2, "フライアッシュ", 0, "F1"), (10, 2, "高炉スラグ微粉末", 0, "F2"),
    (11, 6, "AE減水剤", 2, "AE1"), (12, 6, "AE剤", 2, "AE2"), (13, 6, "高性能AE減水剤", 2, "AE3"),
]
HAIGO = {  # 配合 → {ビン番号: 単位量}
    "A04163": {8: "302", 7: "172.0", 4: "337", 5: "295", 6: "211", 1: "541", 2: "443", 11: "3.02", 12: "1.51"},
    "A05301": {8: "360", 7: "171.5", 4: "504", 6: "336", 1: "940", 11: "3.24", 12: "2.16"},
    "B02418": {8: "380", 9: "30", 7: "175.0", 4: "429", 5: "351", 2: "960", 11: "3.80"},
    "A02418": {8: "330", 7: "180.5", 4: "330", 5: "290", 6: "200", 1: "600", 3: "320", 11: "3.30", 12: "1.65"},
    "A01808": {8: "270", 7: "165.0", 5: "500", 6: "380", 2: "606", 3: "404", 11: "2.70"},
}
KIJUN_STD = {"1": "1", "2": "2", "3": "1", "4": "3", "5": "3", "6": "3"}


def bin_(no, kbn, mei, keta, kigo, shiyo=True):
    return {"binNo": no, "zairyoKbn": kbn, "zairyoMei": mei, "keiryoKeta": keta, "shiyo": shiyo, "binKigo": kigo}


def std_bins(keta=None):
    return [bin_(n, k, m, t if keta is None else keta.get(k, t), g) for (n, k, m, t, g) in BINS]


def header(seizo="4.00", warimashi="1.015", **kw):
    h = {"shukkaBi": "2026-12-01", "shukkaNo": "001-01", "sekoshaMei": "架空開発株式会社", "genbaMei": "架空中央倉庫新築工事",
         "haigoNo": "A04163", "yobikata": "普通 21-15-20 N", "shaBan": "101", "seizoRyo": seizo, "ruikeiDaisu": 1,
         "hatsuJikoku": "08:10", "yosekiWarimashi": warimashi}
    h.update(kw)
    return h


def ht(bin_no, tanni, shiji=None):
    return {"binNo": bin_no, "tanniRyo": tanni, "shijiRyo": shiji}


def dk(batch, bin_no, neri, settei, keiryo, hyo=None, jikoku=""):
    return {"batchNo": batch, "binNo": bin_no, "neriRyo": neri, "setteiChi": settei, "keiryoChi": keiryo,
            "hyomensuiRitsu": hyo, "keiryoJikoku": jikoku}


def case(cid, hd, bins, haigo, dokaju, kijun=None, gosa=0):
    return {"id": cid, "header": hd, "bins": bins, "haigoTanni": haigo, "dokaju": dokaju,
            "hanteiKijun": KIJUN_STD if kijun is None else kijun, "gosaInjiKeta": gosa}


def q(d, keta):
    return Decimal(d).quantize(Decimal(1).scaleb(-keta), rounding=ROUND_HALF_UP)


# ---- (b) Keisan の直接入力 ---------------------------------------------------------------------------------------
def typical(cid, haigo_no="A04163", neris=("2.00", "1.75"), warimashi="1.015", hyo_kotsu=("1.0", "2.5"), noise=0, gosa=0, kijun=None, keta=None):
    bins = std_bins(keta)
    keta_of = {b["binNo"]: b["keiryoKeta"] for b in bins}
    haigo = HAIGO[haigo_no]
    seizo = sum(Decimal(n) for n in neris)
    dok = []
    for bi, n in enumerate(neris, 1):
        for bn, t in haigo.items():
            kbn = next(b["zairyoKbn"] for b in bins if b["binNo"] == bn)
            hyo = hyo_kotsu[(bi + bn) % len(hyo_kotsu)] if kbn in (4, 5) else None
            base = Decimal(t) * Decimal(warimashi) * Decimal(n) * (1 + (Decimal(hyo) / 100 if hyo else 0))
            kt = keta_of[bn]
            if kt < 0 or kt > 28:
                kt = 0
            st = q(base, kt)
            kr = q(base + Decimal(noise * ((bn + bi) % 5 - 2)) * Decimal(10) ** (-kt), kt)
            dok.append(dk(bi, bn, n, format(st, "f"), format(kr, "f"), hyo, "08:%02d" % (10 + 4 * bi)))
    return case(cid, header(seizo=format(seizo, "f"), warimashi=warimashi, haigoNo=haigo_no), bins,
                [ht(b, t) for b, t in haigo.items()], dok, kijun, gosa)


def special_keisan():
    out = []
    for i, hn in enumerate(HAIGO, 1):
        out.append(typical("K%03d" % i, hn))
    out.append(typical("K006", "A04163", noise=1))
    out.append(typical("K007", "A02418", ("2.00", "1.75", "0.5"), noise=2, gosa=1))
    out.append(typical("K008", "B02418", ("3.00",), noise=3, gosa=2))
    out.append(typical("K009", "A01808", ("1.25", "1.25"), warimashi="1.000", noise=0, gosa=3))
    out.append(typical("K010", "A05301", ("1.333", "2.667"), warimashi="1.018", noise=1))
    base = typical("K011", "A04163")

    def mod(cid, f):
        c = json.loads(json.dumps(base))
        c["id"] = cid
        f(c)
        out.append(c)

    for i, w in enumerate([None, "0", "-1.015", "1", "1.0000000000000000000000000001", "0.5", "10"]):
        mod("K02%d" % i, lambda c, w=w: c["header"].update(yosekiWarimashi=w))
    for i, z in enumerate([None, "0", "-3.75", "0.0001", "99999999"]):
        mod("K03%d" % i, lambda c, z=z: c["header"].update(seizoRyo=z))
    mod("K040", lambda c: [d.update(neriRyo=None) for d in c["dokaju"]])
    mod("K041", lambda c: [d.update(neriRyo="0") for d in c["dokaju"]])
    mod("K042", lambda c: [d.update(neriRyo="-2.00") for d in c["dokaju"]])
    mod("K043", lambda c: [d.update(neriRyo=None) for d in c["dokaju"] if d["batchNo"] == 2])
    mod("K044", lambda c: [d.update(neriRyo="0") for d in c["dokaju"] if d["batchNo"] == 1])
    mod("K050", lambda c: [d.update(setteiChi=None) for d in c["dokaju"]])
    mod("K051", lambda c: [d.update(keiryoChi=None) for d in c["dokaju"]])
    mod("K052", lambda c: [d.update(setteiChi="0", keiryoChi="0") for d in c["dokaju"]])
    mod("K053", lambda c: [d.update(setteiChi="-5", keiryoChi="-7") for d in c["dokaju"] if d["binNo"] == 4])
    mod("K054", lambda c: [d.update(setteiChi="0") for d in c["dokaju"] if d["binNo"] == 8])
    mod("K055", lambda c: [d.update(keiryoChi=None) for d in c["dokaju"] if d["binNo"] == 5 and d["batchNo"] == 2])
    mod("K060", lambda c: [d.update(hyomensuiRitsu=None) for d in c["dokaju"]])
    mod("K061", lambda c: [d.update(hyomensuiRitsu="0") for d in c["dokaju"]])
    mod("K062", lambda c: [d.update(hyomensuiRitsu="-2.5") for d in c["dokaju"] if d["binNo"] in (4, 5, 6, 1, 2)])
    mod("K063", lambda c: [d.update(hyomensuiRitsu="99.9") for d in c["dokaju"] if d["binNo"] in (4, 5, 6, 1, 2)])
    mod("K064", lambda c: [d.update(hyomensuiRitsu="-100") for d in c["dokaju"] if d["binNo"] == 4])
    mod("K065", lambda c: [d.update(hyomensuiRitsu="3.7") for d in c["dokaju"] if d["binNo"] in (7, 8, 11)])
    mod("K066", lambda c: [d.update(hyomensuiRitsu="2.33333") for d in c["dokaju"]])
    mod("K067", lambda c: [d.update(hyomensuiRitsu="100") for d in c["dokaju"] if d["binNo"] == 1])
    for i, k in enumerate([
        {"1": "0", "2": "0", "3": "0", "4": "0", "5": "0", "6": "0"},
        {"1": "0.5", "2": "1.25", "3": "0.1", "4": "0.05", "5": "10", "6": "100"},
        {"1": "-1", "2": "-2", "3": "-1", "4": "-3", "5": "-3", "6": "-3"},
        {"1": "1"},
        {},
        {"1": "35", "2": "2.50", "3": "1.0000000000005", "4": "0.0000000000004", "5": "123456.789", "6": "79228162514264337593543950335"},
    ]):
        mod("K07%d" % i, lambda c, k=k: c.update(hanteiKijun=k))
    for i, g in enumerate([0, 1, 2, 3, 5, 28, 29, -1]):
        mod("K08%d" % i, lambda c, g=g: c.update(gosaInjiKeta=g))
    for i, kt in enumerate([{1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0}, {1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1}, {1: 2, 2: 2, 3: 2, 4: 3, 5: 3, 6: 3},
                            {1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4}, {1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10}, {1: 27, 2: 27, 3: 27, 4: 27, 5: 27, 6: 27},
                            {1: 28, 2: 28, 3: 28, 4: 28, 5: 28, 6: 28}, {1: -1, 2: -1, 3: -1, 4: -1, 5: -1, 6: -1}]):
        out.append(typical("K09%d" % i, "A04163", keta=kt))
    mod("K100", lambda c: [d.update(setteiChi="79228162514264337593543950335", keiryoChi="79228162514264337593543950335") for d in c["dokaju"] if d["binNo"] == 8])
    mod("K101", lambda c: [d.update(setteiChi="39614081257132168796771975168", keiryoChi="39614081257132168796771975168") for d in c["dokaju"] if d["binNo"] in (4, 5)])
    mod("K102", lambda c: c["haigoTanni"][0].update(tanniRyo="79228162514264337593543950335"))
    mod("K103", lambda c: (c["header"].update(yosekiWarimashi="79228162514264337593543950335"), c["haigoTanni"][0].update(tanniRyo="2")))
    mod("K104", lambda c: [d.update(neriRyo="79228162514264337593543950335") for d in c["dokaju"]])
    mod("K105", lambda c: c["header"].update(seizoRyo="0.0000000000000000000000000001"))
    mod("K106", lambda c: [d.update(setteiChi="1000000000000000", keiryoChi="999999999999999.99") for d in c["dokaju"] if d["binNo"] == 8])
    mod("K107", lambda c: c["haigoTanni"][0].update(tanniRyo="0.0000000000000000000000000001"))
    mod("K108", lambda c: [d.update(keiryoChi="1234567890123456789012345.6789", setteiChi="1234567890123456789012345.6789") for d in c["dokaju"] if d["binNo"] == 7])
    mod("K109", lambda c: c["header"].update(seizoRyo="4.123456789012345678901234567890123"))
    mod("K110", lambda c: [b.update(shiyo=False) for b in c["bins"] if b["binNo"] in (1, 5)])
    mod("K111", lambda c: c.update(bins=[b for b in c["bins"] if b["binNo"] != 2]))
    mod("K112", lambda c: c.update(haigoTanni=[h for h in c["haigoTanni"] if h["binNo"] != 4]))
    mod("K113", lambda c: c["haigoTanni"][2].update(tanniRyo=None))
    mod("K114", lambda c: [h.update(shijiRyo="999") for h in c["haigoTanni"] if h["binNo"] in (8, 7)])
    mod("K115", lambda c: [h.update(shijiRyo="0") for h in c["haigoTanni"]])
    mod("K116", lambda c: [h.update(shijiRyo="-10") for h in c["haigoTanni"] if h["binNo"] == 8])
    mod("K117", lambda c: c.update(haigoTanni=[]))
    mod("K118", lambda c: c.update(dokaju=[]))
    mod("K119", lambda c: c.update(bins=[]))
    mod("K120", lambda c: c["dokaju"].append(dk(1, 99, "2.00", "100", "101")))
    mod("K121", lambda c: c["dokaju"].append(dk(1, 3, "2.00", "640", "641")))
    mod("K122", lambda c: (c["bins"].append(bin_(14, 4, "細砂", 0, "S4")), c["dokaju"].append(dk(1, 14, "2.00", "100", "101"))))
    mod("K123", lambda c: (c["bins"].append(bin_(14, 4, "細砂", 0, "S4")), c["haigoTanni"].append(ht(14, "100"))))
    mod("K124", lambda c: c["bins"].append(bin_(20, 0, "区分なし", 0, "X1")))
    mod("K125", lambda c: (c["bins"].append(bin_(21, 7, "区分7", 0, "X2")), c["haigoTanni"].append(ht(21, "10")), c["dokaju"].append(dk(1, 21, "2.00", "20", "20"))))
    mod("K126", lambda c: c["dokaju"].append(dk(1, 4, "2.00", "1", "1")))
    mod("K127", lambda c: c["dokaju"].append(dk(5, 8, "1.00", "300", "301")))
    mod("K128", lambda c: c["dokaju"].append(dk(0, 8, "1.00", "300", "301")))
    mod("K129", lambda c: c["dokaju"].append(dk(-1, 8, "1.00", "300", "301")))
    mod("K130", lambda c: [d.update(keiryoJikoku="") for d in c["dokaju"] if d["batchNo"] == 1])
    mod("K131", lambda c: c["haigoTanni"].extend([ht(8, "999")]))
    mod("K132", lambda c: c["bins"].extend([bin_(8, 1, "重複ビン", 0, "C9")]))
    mod("K133", lambda c: c["header"].update(ruikeiDaisu=None))
    mod("K134", lambda c: c["header"].update(ruikeiDaisu=0, sekoshaMei="", genbaMei="", haigoNo="", yobikata="", shaBan="", hatsuJikoku=""))
    mod("K140", lambda c: (c["header"].update(seizoRyo="3.7", yosekiWarimashi="1.017"), [d.update(neriRyo="1.7") for d in c["dokaju"]]))
    mod("K141", lambda c: (c["header"].update(seizoRyo="3", yosekiWarimashi="1.003"), [d.update(neriRyo="3") for d in c["dokaju"] if d["batchNo"] == 1]))
    mod("K142", lambda c: [d.update(neriRyo="0.7", keiryoChi="1234") for d in c["dokaju"] if d["binNo"] == 8])
    mod("K143", lambda c: c["header"].update(yosekiWarimashi="1.0000000001"))
    mod("K144", lambda c: [d.update(neriRyo="0.0001", keiryoChi="789", hyomensuiRitsu="7.7") for d in c["dokaju"]])
    mod("K145", lambda c: [d.update(neriRyo="7", keiryoChi="9999999999999", setteiChi="9999999999999", hyomensuiRitsu="0.1") for d in c["dokaju"] if d["binNo"] in (4, 5, 6)])
    return out


def random_keisan(n, seed):
    rng = random.Random(seed)
    NERIS = ["2.00", "1.75", "1.5", "0.5", "1.25", "3", "2.25", "0.33", "1.333", "0.1", "4.5", "6.00"]
    WARI = ["1.015", "1.018", "1.000", "1.03", "1.0075", "1.012", "1.02"]
    out = []
    for i in range(n):
        hn = rng.choice(list(HAIGO))
        ketas = {1: rng.choice([0, 0, 0, 1, 2]), 2: rng.choice([0, 0, 1]), 3: rng.choice([1, 1, 0, 2]), 4: rng.choice([0, 0, 1, 3]),
                 5: rng.choice([0, 0, 1]), 6: rng.choice([2, 2, 1, 3, 0])}
        nb = rng.choice([1, 1, 2, 2, 3])
        neris = [rng.choice(NERIS) for _ in range(nb)]
        w = rng.choice(WARI)
        c = typical("R%03d" % i, hn, tuple(neris), w, hyo_kotsu=(rng.choice(["0.0", "1.0", "2.5", "4.3", "6.8"]), rng.choice(["0.3", "3.1", "5.5", "8.0", "0.0"])),
                    noise=rng.choice([0, 1, 2, 5, 12]), gosa=rng.choice([0, 0, 1, 2, 3]), keta=ketas,
                    kijun={str(k): rng.choice(["0", "0.5", "1", "1", "2", "3", "5", "10"]) for k in range(1, 7)})
        for _ in range(rng.choice([0, 0, 1, 1, 2, 3])):
            m = rng.randrange(14)
            dok = c["dokaju"]
            if m == 0 and dok:
                dok.pop(rng.randrange(len(dok)))
            elif m == 1 and dok:
                rng.choice(dok)["setteiChi"] = None
            elif m == 2 and dok:
                rng.choice(dok)["keiryoChi"] = None
            elif m == 3 and dok:
                rng.choice(dok)["hyomensuiRitsu"] = rng.choice([None, "0", "-1.2", "9.9"])
            elif m == 4:
                bno = rng.randint(1, nb)
                for d in [x for x in dok if x["batchNo"] == bno]:
                    d["neriRyo"] = rng.choice([None, "0", "-1"])
            elif m == 5:
                c["header"]["seizoRyo"] = rng.choice([None, "0", "-1", "12.345"])
            elif m == 6:
                c["header"]["yosekiWarimashi"] = rng.choice([None, "0", "-1", "1.1"])
            elif m == 7:
                for b in c["bins"]:
                    if rng.random() < 0.2:
                        b["shiyo"] = False
            elif m == 8:
                c["haigoTanni"] = [h for h in c["haigoTanni"] if rng.random() > 0.25]
            elif m == 9 and c["haigoTanni"]:
                rng.choice(c["haigoTanni"])["shijiRyo"] = str(rng.randint(1, 1000))
            elif m == 10:
                bn = rng.choice([3, 9, 10, 13, 99])
                dok.append(dk(1, bn, "2.00", str(rng.randint(1, 500)), str(rng.randint(1, 500))))
            elif m == 11 and dok:
                x = rng.choice(dok)
                x["setteiChi"] = format(Decimal(rng.randint(1, 999999)) / Decimal(1000), "f")
                x["keiryoChi"] = format(Decimal(rng.randint(1, 999999)) / Decimal(1000), "f")
            elif m == 12:
                c["header"]["yosekiWarimashi"] = str(Decimal(rng.randint(10001, 10999)) / Decimal(10000))
            elif m == 13:
                c["header"]["seizoRyo"] = format(q(Decimal(rng.randint(1, 99999)) / Decimal(rng.choice([100, 1000, 7])), 4), "f")
        out.append(c)
    return out


# ---- (c) Format ----------------------------------------------------------------------------------------------------
VALUES = [None, "0", "0.0", "-0", "-0.0", "0.5", "1.5", "2.5", "-0.5", "-1.5", "-2.5", "0.05", "0.005", "0.0005", "1.005", "-1.005", "1.0049999",
          "0.0004", "-0.0004", "-0.00049", "-0.0005", "0.00049999", "123456.789", "99.995", "-99.995", "9.9999", "0.9999999", "1E-10", "-1E-10",
          "0.0000000000000000000000000001", "-0.0000000000000000000000000001", "79228162514264337593543950335", "-79228162514264337593543950335",
          "12345678901234567890.12345678", "7.2500", "100", "1e5"]
KETAS = [0, 1, 2, 3, 4, 12, 28, 29, -1]


def format_cases():
    out = []
    i = 0
    for v in VALUES:
        for k in KETAS:
            for fn in ("suchi", "sa"):
                if fn == "sa" and k in (12, 28, 29) and v not in (None, "1.5", "-0.0004", "79228162514264337593543950335"):
                    continue
                i += 1
                out.append({"id": "F%04d" % i, "fn": fn, "value": v, "keta": k})
    for v in VALUES + ["35", "2.50", "1.0000000000005", "1.0000000000004999", "0.1234567890125", "0.1234567890124", "-1.0000000000005", "0.0000000000005",
                       "0.0000000000004", "123456789012.345678901234", "1.50", "10.000", "0.100000000000", "5E-13", "4.9E-13"]:
        i += 1
        out.append({"id": "F%04d" % i, "fn": "kijun", "value": v})
    for g in (True, False, None):
        i += 1
        out.append({"id": "F%04d" % i, "fn": "gohi", "value": g})
    return out


# ---- (d) GetDenpyoList / GetBinRetsu / MakeKetsugoHani ----------------------------------------------------------------
def list_cases():
    out = []
    ranges = [("2026-12-01", "2026-12-07"), ("2026-12-01", "2026-12-01"), ("2026-12-02", "2026-12-04"), ("2026-12-07", "2026-12-01"),
              ("2026-11-01", "2026-11-30"), ("2026-12-1", "2026-12-7"), ("2026-12-03", "2026-12-31"), ("2000-01-01", "2099-12-31")]
    nos = [None, "", "   ", "001", "002", "003", "004", "001-01", "001-02", "002-01", "003-02-01", "001-01-02", "9", "1", "abc", "0", "999", " 001 ",
           "002-0", "00", "000", "001-01-01", "001-01-03", "003-02"]
    i = 0
    for ra in ranges[:4]:
        for a in nos[:12]:
            for b in nos[:12]:
                i += 1
                out.append({"id": "L%04d" % i, "from": ra[0], "to": ra[1], "noFrom": a, "noTo": b})
    for ra in ranges[4:]:
        for a, b in [(None, None), ("001", "002"), ("002", None)]:
            i += 1
            out.append({"id": "L%04d" % i, "from": ra[0], "to": ra[1], "noFrom": a, "noTo": b})
    for a in nos[12:]:
        for b in (None, "003", a):
            i += 1
            out.append({"id": "L%04d" % i, "from": ranges[0][0], "to": ranges[0][1], "noFrom": a, "noTo": b})
    return out


def binretsu_cases():
    out = []

    def add(d):
        d["id"] = "B%03d" % (len(out) + 1)
        out.append(d)

    std = std_bins()
    for hn, h in HAIGO.items():
        add({"fn": "binRetsu", "bins": std, "haigo": list(h.keys())})
        add({"fn": "binRetsu", "bins": std, "haigo": list(h.keys()), "tsuika": [3, 9, 10, 13]})
    add({"fn": "binRetsu", "bins": std, "haigo": []})
    add({"fn": "binRetsu", "bins": std, "haigo": [], "tsuika": [1, 2, 3, 4, 5, 6]})
    add({"fn": "binRetsu", "bins": std, "haigo": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]})
    add({"fn": "binRetsu", "bins": std, "haigo": [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]})
    add({"fn": "binRetsu", "bins": std, "haigo": [1, 1, 2, 2, 3, 3]})
    add({"fn": "binRetsu", "bins": std, "haigo": [99, 98, 1]})
    extra = std + [bin_(14, 4, "細砂", 0, "S4"), bin_(15, 5, "粗骨材4", 0, "G4"), bin_(16, 3, "水2", 1, "W2"), bin_(17, 1, "セメント2", 0, "C2"),
                   bin_(18, 2, "混和材3", 0, "F3"), bin_(19, 6, "混和剤4", 2, "AE4")]
    add({"fn": "binRetsu", "bins": extra, "haigo": list(range(1, 20))})
    add({"fn": "binRetsu", "bins": extra, "haigo": [14, 4, 5, 6, 15, 1, 2, 3], "tsuika": [19, 16, 17]})
    unused = [dict(b, shiyo=(b["binNo"] % 2 == 0)) for b in std]
    add({"fn": "binRetsu", "bins": unused, "haigo": list(range(1, 14))})
    bad = std + [bin_(30, 0, "不明", 0, "X"), bin_(31, 7, "区分7", 0, "Y"), bin_(32, -1, "負", 0, "Z")]
    add({"fn": "binRetsu", "bins": bad, "haigo": [30, 31, 32, 1]})
    add({"fn": "binRetsu", "bins": std + [bin_(1, 4, "重複", 0, "S9")], "haigo": [1, 4]})
    add({"fn": "binRetsu", "bins": [], "haigo": [1, 2]})
    add({"fn": "retsuMei"})
    for r in (0, 7, 11, 14, 15, -1, 100):
        add({"fn": "retsuMeiAt", "retsu": r})
    for k in range(-1, 9):
        add({"fn": "binSuMax", "kbn": k})

    def rj(idx, kbn, kei=False, shiyo=True):
        return {"index": idx, "binNo": None if kei else idx, "zairyoKbn": kbn, "midashi": "m%d" % idx, "isKei": kei, "shiyo": shiyo, "keiryoKeta": 0, "binKigo": ""}

    add({"fn": "ketsugo", "retsu": []})
    add({"fn": "ketsugo", "retsu": [rj(0, 1), rj(3, 3), rj(4, 4), rj(5, 4), rj(8, 5), rj(9, 5), rj(10, 5), rj(12, 6)]})
    add({"fn": "ketsugo", "retsu": [rj(4, 4), rj(5, 4), rj(6, 4)]})
    add({"fn": "ketsugo", "retsu": [rj(8, 5)]})
    add({"fn": "ketsugo", "retsu": [rj(0, 1), rj(1, 2), rj(12, 6)]})
    add({"fn": "ketsugo", "retsu": [rj(8, 5), rj(9, 5), rj(4, 4)]})
    add({"fn": "ketsugo", "retsu": [rj(4, 4), rj(8, 5), rj(5, 4)]})
    add({"fn": "ketsugo", "retsu": [rj(7, 4, kei=True), rj(4, 4)]})
    return out


# ---- (a)(e) DB ----------------------------------------------------------------------------------------------------
def sakusei_cases(db):
    c = sqlite3.connect(db)
    rows = c.execute("select SHUKKA_BI,SHUKKA_NO,EDABAN,RUIKEI_DAISU from T_JISSEKI order by 1,2,3,4").fetchall()
    c.close()
    out = [{"id": "S%02d" % i, "key": {"shukkaBi": r[0], "shukkaNo": r[1], "edaban": r[2], "ruikeiDaisu": r[3]}} for i, r in enumerate(rows, 1)]
    out.append({"id": "S%02d" % (len(rows) + 1), "key": {"shukkaBi": "2026-12-09", "shukkaNo": 1, "edaban": 1, "ruikeiDaisu": 1}})
    return out


def K(bi, no, eda, ru):
    return {"shukkaBi": bi, "shukkaNo": no, "edaban": eda, "ruikeiDaisu": ru}


KA = K("2026-12-01", 1, 1, 1)
KB = K("2026-12-02", 3, 1, 1)
KC = K("2026-12-02", 2, 1, 1)
KD = K("2026-12-01", 2, 1, 1)
KE = K("2026-12-01", 1, 2, 1)
W_A = "SHUKKA_BI='2026-12-01' AND SHUKKA_NO=1 AND EDABAN=1 AND RUIKEI_DAISU=1"
W_B = "SHUKKA_BI='2026-12-02' AND SHUKKA_NO=3 AND EDABAN=1 AND RUIKEI_DAISU=1"
SHIJI = "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES ('2026-12-01', 1, 1, %s, %s)"
DOK14 = ("INSERT INTO T_DOKAJU (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO, NERI_RYO, SETTEI_CHI, KEIRYO_CHI) "
         "VALUES ('2026-12-01',1,1,1,1,14,'2.00','100','101')")
BIN14 = "INSERT INTO M_BIN (BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO) VALUES (14, 4, '細砂', 0, 1, 'S4')"


def sql_cases():
    out = []

    def add(sqls, key=KA):
        out.append({"id": "Q%03d" % (len(out) + 1), "sql": sqls if isinstance(sqls, list) else [sqls], "key": key})

    for b in (1, 8, 7, 11, 4):
        add("UPDATE M_BIN SET SHIYO_FLG=0 WHERE BIN_NO=%d" % b)
    add("UPDATE M_BIN SET SHIYO_FLG=0 WHERE BIN_NO=9", KB)
    add("UPDATE M_BIN SET SHIYO_FLG=0 WHERE ZAIRYO_KBN=5")
    add("UPDATE M_BIN SET SHIYO_FLG=0")
    add("DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO='A04163' AND BIN_NO=4")
    add("DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO='A04163' AND BIN_NO IN (1,2)")
    add("DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO='A04163'")
    add("UPDATE M_HAIGO_TANNI SET TANNI_RYO=NULL WHERE HAIGO_NO='A04163' AND BIN_NO=5")
    add("UPDATE M_HAIGO_TANNI SET TANNI_RYO='' WHERE HAIGO_NO='A04163' AND BIN_NO=5")
    add("UPDATE M_HAIGO_TANNI SET TANNI_RYO='0' WHERE HAIGO_NO='A04163' AND BIN_NO=8")
    add("DELETE FROM T_DOKAJU WHERE %s AND BATCH_NO=2 AND BIN_NO=4" % W_A)
    add("DELETE FROM T_DOKAJU WHERE %s AND BATCH_NO=2" % W_A)
    add("DELETE FROM T_DOKAJU WHERE %s AND BATCH_NO=1" % W_A)
    add("DELETE FROM T_DOKAJU WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET SETTEI_CHI=NULL WHERE %s AND BIN_NO=8 AND BATCH_NO=1" % W_A)
    add("UPDATE T_DOKAJU SET KEIRYO_CHI=NULL WHERE %s AND BIN_NO=7" % W_A)
    add("UPDATE T_DOKAJU SET SETTEI_CHI=NULL, KEIRYO_CHI=NULL WHERE %s AND BIN_NO=4" % W_A)
    add("UPDATE T_DOKAJU SET NERI_RYO=NULL WHERE %s AND BATCH_NO=2" % W_A)
    add("UPDATE T_DOKAJU SET NERI_RYO='0' WHERE %s AND BATCH_NO=1" % W_A)
    add("UPDATE T_DOKAJU SET NERI_RYO='-1' WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET NERI_RYO='1.3333' WHERE %s AND BATCH_NO=1" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU=NULL WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='100' WHERE %s AND BIN_NO IN (1,2,4,5,6)" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='-100' WHERE %s AND BIN_NO=4" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='0' WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='4.55' WHERE %s AND BIN_NO IN (7, 8)" % W_A)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='abc' WHERE %s AND BIN_NO=4" % W_A)
    for g in ("1", "2", "3", "-1", "abc", "", "1.5", " 2 "):
        add("UPDATE M_SETTEI SET SETTEI_CHI='%s' WHERE SETTEI_KEY='GOSA_INJI_KETA'" % g)
    add("DELETE FROM M_SETTEI WHERE SETTEI_KEY='GOSA_INJI_KETA'")
    for kbn, v in (("2", "0"), ("2", "0.5"), ("2", "abc"), ("2", ""), ("2", "-1"), ("3", "0.0001"), ("1", "35"), ("4", "0"), ("5", "1.50")):
        add("UPDATE M_SETTEI SET SETTEI_CHI='%s' WHERE SETTEI_KEY='HANTEI_KIJUN_%s'" % (v, kbn), KB)
    add("DELETE FROM M_SETTEI WHERE SETTEI_KEY='HANTEI_KIJUN_3'")
    add("DELETE FROM M_SETTEI WHERE SETTEI_KEY LIKE 'HANTEI_KIJUN_%'")
    add("UPDATE M_SETTEI SET SETTEI_CHI='0' WHERE SETTEI_KEY LIKE 'HANTEI_KIJUN_%'")
    add(["UPDATE M_SETTEI SET SETTEI_CHI='0.5' WHERE SETTEI_KEY LIKE 'HANTEI_KIJUN_%'", "UPDATE M_SETTEI SET SETTEI_CHI='2' WHERE SETTEI_KEY='GOSA_INJI_KETA'"])
    add(["UPDATE M_SETTEI SET SETTEI_CHI='0.1' WHERE SETTEI_KEY LIKE 'HANTEI_KIJUN_%'", "UPDATE M_SETTEI SET SETTEI_CHI='1' WHERE SETTEI_KEY='GOSA_INJI_KETA'"], KE)
    add("UPDATE M_BIN SET KEIRYO_KETA=0")
    add("UPDATE M_BIN SET KEIRYO_KETA=1")
    add("UPDATE M_BIN SET KEIRYO_KETA=2")
    add("UPDATE M_BIN SET KEIRYO_KETA=3 WHERE BIN_NO IN (4,5,6)")
    add("UPDATE M_BIN SET KEIRYO_KETA=3 WHERE BIN_NO=7")
    add("UPDATE M_BIN SET KEIRYO_KETA=-1 WHERE BIN_NO=7")
    add("UPDATE M_BIN SET KEIRYO_KETA=29 WHERE BIN_NO=8")
    add("UPDATE M_BIN SET KEIRYO_KETA=0 WHERE BIN_NO IN (4,5,6)", KE)
    for w in ("1.0", "0", "abc", "-1", "1.018", "1.0150", "", "10", "1.0000000000000000000000000001"):
        add("UPDATE M_HAIGO SET YOSEKI_WARIMASHI='%s' WHERE HAIGO_NO='A04163'" % w)
    add("UPDATE M_HAIGO SET YOSEKI_WARIMASHI=NULL WHERE HAIGO_NO='A04163'")
    add("UPDATE M_HAIGO SET YOBIKATA=NULL WHERE HAIGO_NO='A04163'")
    for z in ("NULL", "'0'", "'7.00'", "'-1'", "'3.7'", "'abc'", "'0.0001'", "'1000'"):
        add("UPDATE T_JISSEKI SET SEIZO_RYO=%s WHERE %s" % (z, W_A))
    add(SHIJI % (8, "'310'"))
    add(SHIJI % (11, "'3.105'"))
    add(SHIJI % (8, "''"))
    add(SHIJI % (8, "'xyz'"))
    add(SHIJI % (8, "'0'"))
    add(SHIJI % (3, "'100'"))
    add("UPDATE T_YOTEI_SHIJI SET SHIJI_RYO='-5' WHERE SHUKKA_BI='2026-12-01' AND SHUKKA_NO=1 AND EDABAN=1 AND BIN_NO=7")
    add("UPDATE T_YOTEI_SHIJI SET SHIJI_RYO='173.05' WHERE SHUKKA_BI='2026-12-01' AND SHUKKA_NO=1 AND EDABAN=1 AND BIN_NO=7")
    add("UPDATE M_BIN SET ZAIRYO_KBN=5 WHERE BIN_NO=4")
    add("UPDATE M_BIN SET ZAIRYO_KBN=5 WHERE BIN_NO=6")
    add("UPDATE M_BIN SET ZAIRYO_KBN=0 WHERE BIN_NO=5")
    add("UPDATE M_BIN SET ZAIRYO_KBN=7 WHERE BIN_NO=5")
    add("UPDATE M_BIN SET ZAIRYO_KBN=2 WHERE BIN_NO IN (8, 4)")
    add([BIN14, DOK14])
    add([BIN14, "INSERT INTO M_HAIGO_TANNI (HAIGO_NO, BIN_NO, TANNI_RYO) VALUES ('A04163', 14, '100')"])
    add("DELETE FROM M_BIN WHERE BIN_NO=2")
    add("DELETE FROM M_BIN WHERE BIN_NO IN (2, 5, 12)")
    add("DELETE FROM M_BIN")
    add("UPDATE M_BIN SET BIN_KIGO=NULL, ZAIRYO_MEI=NULL")
    add("UPDATE T_JISSEKI SET HAIGO_NO=NULL WHERE %s" % W_A)
    add("UPDATE T_JISSEKI SET HAIGO_NO='ZZZ' WHERE %s" % W_A)
    add("UPDATE T_JISSEKI SET HAIGO_NO='A05301' WHERE %s" % W_A)
    add("UPDATE T_JISSEKI SET KEIYAKU_CD='NONE' WHERE %s" % W_A)
    add("UPDATE T_JISSEKI SET KEIYAKU_CD=NULL, SHA_BAN=NULL, HATSU_JIKOKU=NULL WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET KEIRYO_JIKOKU=NULL WHERE %s AND BATCH_NO=1" % W_A)
    add("UPDATE T_DOKAJU SET KEIRYO_JIKOKU='' WHERE %s" % W_A)
    add("UPDATE T_DOKAJU SET BATCH_NO=5 WHERE %s AND BATCH_NO=2" % W_A)
    add("UPDATE T_DOKAJU SET BATCH_NO=0 WHERE %s AND BATCH_NO=1" % W_A)
    add("UPDATE T_DOKAJU SET SETTEI_CHI='123.456789', KEIRYO_CHI='123.456789' WHERE %s AND BIN_NO IN (7, 11)" % W_A)
    add("UPDATE T_DOKAJU SET SETTEI_CHI='abc' WHERE %s AND BIN_NO=8" % W_A)
    add("UPDATE T_DOKAJU SET KEIRYO_CHI='' WHERE %s AND BIN_NO=8" % W_A)
    add("DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO='B02418' AND BIN_NO=9", KB)
    add("UPDATE T_DOKAJU SET HYOMENSUI_RITSU='3.3' WHERE %s" % W_B, KB)
    add("UPDATE M_BIN SET KEIRYO_KETA=1 WHERE BIN_NO=9", KB)
    add("UPDATE M_HAIGO SET YOSEKI_WARIMASHI='1.018' WHERE HAIGO_NO='A05301'", KC)
    add("UPDATE M_BIN SET SHIYO_FLG=0 WHERE BIN_NO=11", KC)
    add("UPDATE M_BIN SET SHIYO_FLG=0 WHERE BIN_NO IN (5,6)", KD)
    add("DELETE FROM M_HAIGO_TANNI WHERE HAIGO_NO='A01808' AND BIN_NO=3", KD)
    add("UPDATE M_SETTEI SET SETTEI_CHI='2' WHERE SETTEI_KEY='GOSA_INJI_KETA'", KD)
    add("UPDATE M_SETTEI SET SETTEI_CHI='1' WHERE SETTEI_KEY='GOSA_INJI_KETA'", KE)
    return out


def main():
    db, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    files = {
        "tanniryo-sakusei.json": sakusei_cases(db),
        "tanniryo-sakusei-sql.json": sql_cases(),
        "tanniryo-keisan.json": special_keisan() + random_keisan(260, 20261209),
        "tanniryo-format.json": format_cases(),
        "tanniryo-list.json": list_cases(),
        "tanniryo-binretsu.json": binretsu_cases(),
    }
    for name, data in files.items():
        with open(os.path.join(outdir, name), "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(name, len(data))


if __name__ == "__main__":
    main()
