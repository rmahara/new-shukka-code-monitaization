#!/usr/bin/env python3
"""Common / Master(HaigoHanei) の新旧比較の入力を決定的に作る。固定シードの乱数だけを使う。
使い方: python gen_common_inputs.py
出力: Common/inputs, Master/inputs(開発用)、Common/fresh/inputs, Master/fresh/inputs(新しい入力)。
"""
import json
import os
import random
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ODD = re.compile("[\u0085  ᠎ -‏ -  　﻿]")


def esc(s):
    return ODD.sub(lambda m: "\\u%04x" % ord(m.group()), s)


def write_group(rel, group, cases):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    ids = [c["id"] for c in cases]
    assert len(ids) == len(set(ids)), rel
    body = ",\n".join("  " + esc(json.dumps(c, ensure_ascii=False)) for c in cases)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write('{"group": "%s", "cases": [\n%s\n]}\n' % (group, body))
    print(rel, len(cases))


class Ids:
    def __init__(self, prefix):
        self.prefix, self.n = prefix, 0

    def __call__(self):
        self.n += 1
        return "%s%04d" % (self.prefix, self.n)


def numbered(prefix, items):
    nid = Ids(prefix)
    return [{"id": nid(), **it} for it in items]


# ======================= Marume =======================
def marume_dev():
    items = []

    def add(value, keta):
        items.append({"value": value, "keta": keta})

    heads = {0: [""], 1: ["0", "1", "4", "9"], 2: ["00", "24", "99"], 3: ["000", "123", "999"], 4: ["0000", "1234", "9999"]}
    for keta in range(5):
        for sign in ("", "-"):
            for pre in ("0", "1", "2", "12", "999"):
                for h in heads[keta]:
                    base = sign + pre + ("." + h if keta else ".")
                    add(base + "5", keta)
                    add(base + "50", keta)
                    add(base + "49999", keta)
                    add(base + "50001", keta)
    for keta in range(5):
        add(None, keta)
        for v in ("0", "0.0", "-0.0", "1", "-1", "2.50", "2.500000", "123456.789", "0.0001", "-0.0001", "0.00005", "-0.00005"):
            add(v, keta)
    add("2.25", 1)
    add("-0.5", 0)
    add("0.5", 0)
    add("1.005", 2)
    add("2.675", 2)
    add("79228162514264337593543950335", 0)
    add("-79228162514264337593543950335", 0)
    add("7922816251426433759354395033.5", 0)
    add("0.1234567890123456789012345678", 28)
    add("0.1234567890123456789012345678", 27)
    add("0.1234567890123456789012345675", 27)
    for k in (-1, -5, 29, 100):
        add("1.5", k)
    add(None, -1)
    add(None, 29)
    return numbered("M", items)


# ======================= NyuryokuCheck =======================
TEXTS = ["", " ", "   ", "\t", "\n", "　", " ", "\u0085", "﻿", "​", "0", "1", "00", "007", "9", "12", "123", "1234", "12345",
         "99999", "100000", "0.5", ".5", "5.", "5.0", "1.2", "1.23", "1.234", "123.45", "123.456", "12345.67", "0.00", "00.50",
         "-1", "-0", "-0.5", "+1", "+0.5", "1e3", "1E-2", "1,000", "1 000", "１２３", "１.２", "12 3", " 12 ", "\t12\n", "　12　", " 12 ",
         "abc", "12a", "a12", "0x10", "1.2.3", "..", ".", "-", "1_000", "²", "٣", "12\u0000", "AB-01", "日本語"]


def nyuryoku_dev():
    items = []

    def add(fn, **kw):
        items.append({"fn": fn, **kw})

    for t in TEXTS:
        add("isHissu", text=t)
    for t in TEXTS:
        for m in (0, 1, 3, 10):
            add("isKetaNai", text=t, max=m)
    for t in TEXTS:
        for s, sh in ((3, 2), (1, 0), (5, 0), (5, 1), (2, 3), (10, 4)):
            add("isSuchi", text=t, seisu=s, shosu=sh)
    for t in TEXTS[:40]:
        for k in (1, 3, 5):
            add("isSeisu", text=t, keta=k)
    dates = ["2026-12-01", "2000-01-01", "1999-12-31", "2099-12-31", "2100-01-01", "2026-02-29", "2024-02-29", "2026-02-30", "2026-13-01",
             "2026-00-10", "2026-12-00", "2026-1-1", "26-12-01", "2026/12/01", "20261201", "2026-12-01 ", " 2026-12-01", "2026-12-01T00:00",
             "２０２６-１２-０１", "0001-01-01", "9999-12-31", "2026-04-31", "2100-02-29", "2000-02-29", "1900-02-29", "2026-06-31", "2026-11-31",
             "", " ", "abc", "2026-12-1", "2026-012-01", "-2026-12-01", "2026-12-01\n", "\t2026-12-01\t", "2026-12-32", "2026-10-31", "2099-01-01", "2000-12-31"]
    for d in dates:
        add("isDate", text=d)
    times = ["00:00", "23:59", "24:00", "8:30", "08:30", "12:60", "12:5", "12:05", " 08:30 ", "08:30:00", "8:3", "--:--", "", "23:60", "19:59",
             "2:00", "02:00", "００:００", "1:00", "09:09", "20:00", "29:00", "00:00\n", "0830", "08.30", "08：30"]
    for t in times:
        add("isTime", text=t)
    codes = ["A", "AB-01", "-", "--", "ab_01", "AB 01", "ＡＢ", "日本", "a-b-c-1", "0", "A\n", "A　", "", " ", "Z9-", "-9", "AB/01", "ab.01", "A+B", "abcXYZ0189-"]
    for t in codes:
        add("isCode", text=t)
    dtexts = ["0", "1", "12.5", "0.50", "007", "123456789.123456789", " 5 ", "-1", "+1", "abc", "", "1e3", "１", "1.", "0.0000000000000000000000000001",
              "79228162514264337593543950335", "1.2.3", "5 5", "00.5", "100", "0.1", "999999999999.999999"]
    for t in dtexts:
        add("toDecimal", text=t)
        add("toDecimalOrNull", text=t)
    itexts = ["0", "1", "007", "2147483647", "2147483648", "-1", "+1", "1.0", "", "abc", " 7 ", "００", "10", "99999", "1e3", "٣", "0001"]
    for t in itexts:
        add("toInt", text=t)
        add("toIntOrNull", text=t)
    for k in range(-2, 8):
        add("ketaFormat", keta=k)
    vals = ["6.150", "3.074", "615", "0", "0.0", "-1.5", "1.50", "100", "0.001", "123456.789012", None, "-0.000001", "10.10", "0.1000", "5", "-5", "99.999"]
    for v in vals:
        add("getShosuKeta", value=v)
        for k in (0, 1, 2, 3, 5):
            add("getHyojiKeta", value=v, keta=k)
            add("formatSuchi", value=v, keta=k)
    for v, k in (("2.675", 2), ("2.5", 0), ("-2.5", 0), ("1.005", 2), ("-0.001", 2), ("0.004", 2), ("0.005", 2), ("-0.005", 2), ("9.995", 2), ("999.9", 0), ("0.5", 0), ("0.49", 0)):
        add("formatSuchi", value=v, keta=k)
    return numbered("N", items)


# ======================= ShukkaKey =======================
def shukkakey_dev():
    items = []

    def add(fn, **kw):
        items.append({"fn": fn, **kw})

    two = ["001-01", "1-1", "001-1", "01-001", " 001-01 ", "001-00", "000-01", "1-", "-1", "001-01-02", "001", "", "001--01", "０１-01",
           "001-01\n", "1000-01", "999-99", "100-100", "2147483647-1", "2147483648-1", "001-+1", "001-1.0", "a-1", "1 - 1", "001_01", "٠٠١-٠١",
           "\t001-01\t", "00000000001-01", "0", "-", "--", "1-2-3", "0-0", "12-34", "9-9"]
    for b in two:
        add("yoteiParse", shukkaBi="2026-12-01", bangou=b)
    add("yoteiParse", shukkaBi="2026-12-01", bangou=None)
    add("yoteiParse", shukkaBi="", bangou="001-01")
    three = ["001-01-02", "1-1-1", "001-01", "001-01-00", "001-01-02-03", "1-1-", "1-1-0001", " 001-01-02 ", "999-99-99", "001-01-100", "1--1", "---", "",
             "001-01-2147483647", "001-01-2147483648", "a-b-c", "001-01-0", "0-1-1", "1-0-1", "１-1-1", "001-01-02\n"]
    for b in three:
        add("denpyoParse", shukkaBi="2026-12-01", bangou=b)
    add("denpyoParse", shukkaBi="2026-12-01", bangou=None)
    for no in (0, 1, 9, 10, 99, 100, 999, 1000, 12345):
        for e in (0, 1, 2, 9, 10, 99, 100):
            add("formatBangou", no=no, edaban=e)
    for no, e, r in ((1, 1, 1), (1, 2, 3), (12, 3, 45), (999, 99, 99), (1000, 100, 100), (5, 1, 0)):
        add("denpyoMake", shukkaBi="2026-12-01", no=no, edaban=e, ruikei=r)
    for a, b in (("a", "b"), ("T", "J"), ("YOTEI", "JISSEKI"), ("", "x")):
        add("sql", a=a, b=b)
    add("constants")
    return numbered("K", items)


def zairyokbn_dev():
    items = [{"kbn": k} for k in (-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 100, 2147483647, -2147483648)]
    items.append({"fn": "constants"})
    return numbered("Z", items)


def gamenutil_dev():
    items = []
    for s in (1, 3, 5, 10):
        for sh in (0, 1, 2, 4):
            items.append({"fn": "suchiKetaSetsumei", "seisu": s, "shosu": sh})
    for v in ["2026-12-01", "2026-02-29", "2024-02-29", "0001-01-01", "9999-12-31", "0000-01-01", "2026-1-1", "", None, " 2026-12-01",
              "2026-12-01 ", "2026-12-01T", "abc", "2026-13-01", "2026/12/01", "1753-01-01", "1752-12-31", "2000-02-29", "1900-02-29", "2026-12-31"]:
        items.append({"fn": "toHizuke", "value": v})
    for tag, text, keta in ((None, "1.5", 1), ("", "1.5", 1), ("1.500", "1.500", 1), ("3.074", "3.074", 2), ("3.074", "3.07", 2), ("615", "615", 0),
                            ("6.15", "6.15", 3), ("0.0001", "0.0001", 2), ("10", "10", 0), ("1.5", "1.50", 1), ("0.5", "0.5", 0), ("12.345", "12.345", 5)):
        items.append({"fn": "getKyoyoShosuKeta", "tag": tag, "text": text, "keta": keta})
    return numbered("G", items)


# ======================= DB steps =======================
def st(op, **kw):
    return {"op": op, **kw}


def settei(fn, **kw):
    return {"op": "settei", "fn": fn, **kw}


TABLES = ["M_SETTEI", "M_BIN", "M_KEIYAKU", "M_HAIGO", "M_HAIGO_TANNI", "T_YOTEI", "T_YOTEI_SHIJI", "T_JISSEKI", "T_DOKAJU"]


def settei_dev():
    items = []

    def add(*steps):
        items.append({"steps": list(steps)})

    add(st("init"), settei("kaishaMei"), settei("kojoMei"), settei("gosaInjiKeta"), settei("getHanteiKijunAll"))
    for k in range(1, 7):
        add(st("init"), settei("getHanteiKijun", kbn=k), settei("getString", key="HANTEI_KIJUN_%d" % k, default="(なし)"))
    for k in range(1, 7):
        for v in ("0", "0.5", "1.5", "10", "100", "0.001", "-1", "25.25"):
            add(st("init"), settei("setHanteiKijun", kbn=k, kijun=v), settei("getHanteiKijun", kbn=k), settei("getString", key="HANTEI_KIJUN_%d" % k),
                settei("getHanteiKijunAll"))
    for k in (0, 7, -1, 100):
        add(st("init"), settei("getHanteiKijun", kbn=k), settei("setHanteiKijun", kbn=k, kijun="1"), settei("getHanteiKijunAll"))
    for v in ("12", "12.5", "abc", "", "  7  ", "-3", "+4", "007", "1e2", "2147483647", "2147483648", "-2147483648", "-2147483649", "0", "-0", "0.0",
              "1.50", "12abc", "１２", "7.0", "  ", "\t8\n", "99999999999999999999", "0.0000001"):
        add(st("init"), settei("setValue", key="K1", value=v), settei("getString", key="K1"), settei("getDecimal", key="K1", default="9.5"),
            settei("getInt", key="K1", default=7))
    add(st("init"), settei("getString", key="NONE"), settei("getString", key="NONE", default="既定"), settei("getDecimal", key="NONE", default="1.25"),
        settei("getInt", key="NONE", default=-4))
    add(st("init"), settei("setValue", key="K", value="a"), settei("setValue", key="K", value="b"), settei("getString", key="K"),
        st("query", sql="SELECT SETTEI_KEY, SETTEI_CHI, BIKO FROM M_SETTEI WHERE SETTEI_KEY = @K", params={"K": "K"}))
    add(st("init"), settei("setValue", key="GOSA_INJI_KETA", value="3"), settei("gosaInjiKeta"), settei("setValue", key="GOSA_INJI_KETA", value="x"),
        settei("gosaInjiKeta"), settei("setValue", key="GOSA_INJI_KETA", value="-2"), settei("gosaInjiKeta"))
    add(st("init"), settei("setValue", key="KAISHA_MEI", value="架空建材株式会社"), settei("kaishaMei"), settei("setValue", key="KOJO_MEI", value="第二'工場\""),
        settei("kojoMei"))
    add(st("init"), settei("setValue", key="", value="空キー"), settei("getString", key=""))
    add(settei("getString", key="X"), settei("setValue", key="X", value="1"))
    add(st("init"), st("exec", sql="UPDATE M_SETTEI SET SETTEI_CHI = NULL WHERE SETTEI_KEY = 'KOJO_MEI'"), settei("getString", key="KOJO_MEI", default="既定"),
        settei("kojoMei"))
    add(st("init"), st("exec", sql="UPDATE M_SETTEI SET SETTEI_CHI = 42 WHERE SETTEI_KEY = 'KOJO_MEI'"), settei("getString", key="KOJO_MEI"),
        settei("getInt", key="KOJO_MEI", default=0))
    return numbered("S", items)


def dbinit_dev():
    items = []

    def add(*steps):
        items.append({"steps": list(steps)})

    add(st("init"), st("tables"))
    for t in TABLES:
        add(st("init"), st("schema", table=t))
    for t in TABLES:
        add(st("init"), st("count", sql="SELECT COUNT(*) FROM " + t))
    add(st("init"), st("init"), st("tables"), *[st("count", sql="SELECT COUNT(*) FROM " + t) for t in TABLES])
    add(st("init"), settei("kojoMei"), st("exec", sql="UPDATE M_SETTEI SET SETTEI_CHI = '' WHERE SETTEI_KEY = 'KOJO_MEI'"), st("init"), settei("kojoMei"),
        st("query", sql="SELECT SETTEI_KEY, SETTEI_CHI, BIKO FROM M_SETTEI ORDER BY SETTEI_KEY"))
    add(st("init"), st("exec", sql="DELETE FROM M_SETTEI WHERE SETTEI_KEY = 'KOJO_MEI'"), st("init"), settei("kojoMei"))
    add(st("init"), st("exec", sql="DELETE FROM M_BIN"), st("init"), st("count", sql="SELECT COUNT(*) FROM M_BIN"))
    add(st("init"), st("exec", sql="DROP TABLE T_DOKAJU"), st("init"), st("tables"), st("count", sql="SELECT COUNT(*) FROM T_DOKAJU"))
    add(st("exec", sql="CREATE TABLE X (A TEXT)"), st("init"), st("tables"))
    add(st("init"), st("query", sql="SELECT name, type FROM sqlite_master WHERE type = 'index' ORDER BY name"))
    return numbered("I", items)


def dbinitsample_dev():
    items = []
    for t in TABLES:
        items.append({"steps": [st("init"), st("dump", table=t)]})
    items.append({"steps": [st("init")] + [st("count", sql="SELECT COUNT(*) FROM " + t) for t in TABLES]})
    items.append({"steps": [
        st("init"),
        st("query", sql="SELECT BIN_NO, TANNI_RYO, HAIGO_RYO, KONGO_HIRITSU FROM M_HAIGO_TANNI WHERE HAIGO_NO = (SELECT MIN(HAIGO_NO) FROM M_HAIGO) ORDER BY BIN_NO"),
        st("query", sql="SELECT SHUKKA_BI, COUNT(*) AS N, MIN(RUIKEI_DAISU) AS A, MAX(RUIKEI_DAISU) AS B FROM T_JISSEKI GROUP BY SHUKKA_BI ORDER BY SHUKKA_BI"),
        st("query", sql="SELECT SHUKKA_BI, MAX(RUIKEI_BATCH_NO) AS MX, COUNT(DISTINCT RUIKEI_BATCH_NO) AS CNT FROM T_DOKAJU GROUP BY SHUKKA_BI ORDER BY SHUKKA_BI"),
        st("query", sql="SELECT typeof(SETTEI_CHI) AS T, COUNT(*) AS N FROM M_SETTEI GROUP BY typeof(SETTEI_CHI) ORDER BY T"),
        st("query", sql="SELECT typeof(KEIRYO_CHI) AS T, COUNT(*) AS N FROM T_DOKAJU GROUP BY typeof(KEIRYO_CHI) ORDER BY T"),
    ]})
    return numbered("D", items)


def conv_step(fn, t, v=None):
    return {"steps": [{"op": "conv", "fn": fn, "v": {"t": t} if v is None else {"t": t, "v": v}}]}


def dbaccess_dev():
    items = []
    for fn in ("toStr", "toDecimal", "toInt"):
        items.append(conv_step(fn, "null"))
    for v in ("abc", "", " ", "3.30", "-1.5", "1e3", "12", " 12 ", "2.5", "007", "0", "-0", "2147483647", "2147483648", "abc1", "1.5e2", "+7"):
        for fn in ("toStr", "toDecimal", "toInt"):
            items.append(conv_step(fn, "s", v))
    for v in ("0", "5", "-5", "2147483647", "2147483648", "-2147483648", "9223372036854775807", "-9223372036854775808"):
        for fn in ("toStr", "toDecimal", "toInt"):
            items.append(conv_step(fn, "i", v))
    for v in ("2.5", "3.5", "-2.5", "0.5", "1.5", "0.1", "1.23456789012345678", "100", "1e10", "123456789012.345", "0.30000000000000004", "-0.0"):
        for fn in ("toStr", "toDecimal", "toInt"):
            items.append(conv_step(fn, "r", v))
    for v in ("3.3", "0", "-1.25", "123456789.123456789"):
        for fn in ("toStr", "toDecimal", "toInt"):
            items.append(conv_step(fn, "d", v))
    for t, v in (("null", None), ("s", "x"), ("s", ""), ("s", "日本語"), ("i", "5"), ("i", "-1"), ("i", "9223372036854775807"), ("d", "3.3"), ("d", "0"),
                 ("d", "-12.5"), ("d", "123456789.123456789"), ("r", "2.5")):
        items.append(conv_step("p", t, v))

    def add(*steps):
        items.append({"steps": list(steps)})

    add(st("exec", sql="CREATE TABLE T1 (A INTEGER NOT NULL PRIMARY KEY, B TEXT, C TEXT)"),
        st("exec", sql="INSERT INTO T1 VALUES (@A, @B, @C)", params={"A": 1, "B": "x", "C": None}),
        st("exec", sql="INSERT INTO T1 VALUES (@A, @B, @C)", params={"A": 2, "B": "y", "C": "3.30"}),
        st("query", sql="SELECT * FROM T1 ORDER BY A"),
        st("query", sql="SELECT B FROM T1 WHERE A = @A", params={"A": 2}),
        st("query", sql="SELECT * FROM T1 WHERE A = 99"),
        st("scalar", sql="SELECT B FROM T1 WHERE A = 1"),
        st("scalar", sql="SELECT C FROM T1 WHERE A = 1"),
        st("scalar", sql="SELECT B FROM T1 WHERE A = 99"),
        st("scalar", sql="SELECT COUNT(*) FROM T1"),
        st("exec", sql="UPDATE T1 SET B = 'z'"),
        st("exec", sql="DELETE FROM T1 WHERE A = @A", params={"A": 1}),
        st("exec", sql="DELETE FROM T1 WHERE A = 100"),
        st("count", sql="SELECT COUNT(*) FROM T1"))
    add(st("exec", sql="CREATE TABLE T2 (K1 TEXT NOT NULL, K2 INTEGER NOT NULL, V TEXT, PRIMARY KEY (K1, K2))"),
        st("exec", sql="INSERT INTO T2 VALUES ('a', 1, 'p')"), st("exec", sql="INSERT INTO T2 VALUES ('a', 2, 'q')"), st("exec", sql="INSERT INTO T2 VALUES ('b', 1, 'r')"),
        st("query", sql="SELECT K1 FROM T2 ORDER BY K1, K2"),
        st("query", sql="SELECT K1, K2 FROM T2 ORDER BY K1, K2"))
    add(st("query", sql="SELECT 1 AS X, 2 AS X, 3 AS X"), st("query", sql="SELECT 1 AS X, 2 AS X1, 3 AS X"), st("query", sql="SELECT 'a' AS A, NULL AS B, 5 AS C"))
    add(st("query", sql="SELECT @v AS V", params={"v": "文字"}), st("query", sql="SELECT @v AS V", params={"v": 12}), st("query", sql="SELECT @v AS V", params={"v": None}))
    add(st("exec", sql="CREATE TABLE T3 (A TEXT)"),
        st("tx", sqls=["INSERT INTO T3 VALUES ('1')", "INSERT INTO T3 VALUES ('2')"], fail=False), st("count", sql="SELECT COUNT(*) FROM T3"),
        st("tx", sqls=["INSERT INTO T3 VALUES ('3')", "INSERT INTO T3 VALUES ('4')"], fail=True), st("count", sql="SELECT COUNT(*) FROM T3"),
        st("tx", sqls=["INSERT INTO T3 VALUES ('5')", "INSERT INTO NOPE VALUES ('6')"], fail=False), st("count", sql="SELECT COUNT(*) FROM T3"))
    add(st("query", sql="SELECT * FROM NO_SUCH_TABLE"), st("exec", sql="INSERT INTO NO_SUCH_TABLE VALUES (1)"), st("scalar", sql="SELEC 1"))
    add(st("exec", sql="CREATE TABLE T4 (A INTEGER PRIMARY KEY)"), st("exec", sql="INSERT INTO T4 VALUES (1)"), st("exec", sql="INSERT INTO T4 VALUES (1)"),
        st("count", sql="SELECT COUNT(*) FROM T4"))
    return numbered("A", items)


def dbhojo_dev():
    items = []

    def add(*steps):
        items.append({"steps": list(steps)})

    for t in ("M_BIN", "M_KEIYAKU", "M_HAIGO", "M_HAIGO_TANNI", "T_YOTEI", "T_JISSEKI", "T_DOKAJU", "M_SETTEI"):
        add(st("init"), st("count", sql="SELECT COUNT(*) FROM " + t), st("exists", sql="SELECT COUNT(*) FROM " + t))
    add(st("init"), st("count", sql="SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @K", params={"K": 5}),
        st("count", sql="SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @K", params={"K": 99}),
        st("exists", sql="SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @K", params={"K": 5}),
        st("exists", sql="SELECT COUNT(*) FROM M_BIN WHERE ZAIRYO_KBN = @K", params={"K": 99}))
    add(st("init"), st("count", sql="SELECT COUNT(*) FROM M_SETTEI WHERE SETTEI_KEY = @K", params={"K": "KOJO_MEI"}),
        st("exists", sql="SELECT 1 FROM M_SETTEI WHERE SETTEI_KEY = @K", params={"K": "KOJO_MEI"}),
        st("count", sql="SELECT 1 WHERE 0"), st("exists", sql="SELECT 1 WHERE 0"), st("count", sql="SELECT NULL"), st("count", sql="SELECT 0"),
        st("count", sql="SELECT 7"), st("count", sql="SELECT -3"), st("exists", sql="SELECT -3"), st("count", sql="SELECT 9223372036854775807"),
        st("count", sql="SELECT MAX(BIN_NO) FROM M_BIN WHERE BIN_NO < 0"), st("count", sql="SELECT SUM(BIN_NO) FROM M_BIN"))
    add(st("count", sql="SELECT COUNT(*) FROM M_BIN"), st("exists", sql="SELECT COUNT(*) FROM M_BIN"))
    add(st("init"), st("count", sql="SELEKT"), st("exists", sql="SELECT COUNT(*) FROM NOPE"))
    add(st("init"), st("tx", sqls=["DELETE FROM M_BIN"], fail=False), st("count", sql="SELECT COUNT(*) FROM M_BIN"),
        st("tx", sqls=["DELETE FROM M_KEIYAKU"], fail=True), st("count", sql="SELECT COUNT(*) FROM M_KEIYAKU"))
    return numbered("H", items)


# ======================= HaigoHanei =======================
def B(no, kbn, keta, hiritsu, ryo):
    return {"binNo": no, "kbn": kbn, "keta": keta, "hiritsu": hiritsu, "haigoRyo": ryo}


def K(no, ryo):
    return {"binNo": no, "tanniRyo": ryo}


def H(bins, fn="hanei", **kw):
    return {"fn": fn, "bins": bins, **kw}


def hanei_dev():
    items = []

    def add(bins, fn="hanei", **kw):
        items.append(H(bins, fn, **kw))

    add([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)])
    add([B(1, 5, 1, "50", "50.1"), B(2, 5, 0, "50", "50.2")])
    for tot in ("100.3", "100", "99.9", "0.1", "1", "7", "1234.567", "0.05", "2000"):
        for hs in (("50", "50"), ("33.3", "66.7"), ("30", "70"), ("100", "0"), ("25", "75"), ("33.33", "66.67"), ("66.7", "33.3")):
            for ks in ((0, 0), (1, 0), (2, 2), (3, 1)):
                add([B(1, 5, ks[0], hs[0], tot), B(2, 5, ks[1], hs[1], None)])
    for tot in ("300", "100.1", "10", "0.7"):
        for hs in (("33.3", "33.3", "33.4"), ("20", "30", "50"), ("33.33", "33.33", "33.34"), ("10", "10", "80")):
            for ks in ((0, 0, 0), (1, 1, 1), (2, 1, 0)):
                add([B(1, 4, ks[0], hs[0], tot), B(2, 4, ks[1], hs[1], None), B(3, 4, ks[2], hs[2], None)])
    for hs in (("99.9", "0"), ("100.1", "0"), ("99.95", "0"), ("100.04", "0"), ("99.94", "0"), ("60", "60"), ("0", "0"), ("50", "49.99"), ("-0.04", "0"),
               ("-10", "110"), ("33.3", "33.3")):
        add([B(1, 5, 1, hs[0], "10"), B(2, 5, 1, hs[1], None)])
    add([B(1, 1, 0, None, "300"), B(2, 3, 0, None, "165"), B(3, 4, 1, "40", "800"), B(4, 4, 1, "60", None), B(5, 5, 1, "50", "500"), B(6, 5, 1, "50", None)])
    add([B(6, 5, 1, "50", "500"), B(5, 5, 1, "50", None), B(4, 4, 1, "60", None), B(3, 4, 1, "40", "800"), B(2, 3, 0, None, "165"), B(1, 1, 0, None, "300")])
    add([B(1, 5, 1, "50", None), B(2, 5, 1, "50", None)])
    add([B(1, 5, 1, "70", None), B(2, 5, 1, "50", None)])
    add([B(1, 5, 1, None, None), B(2, 5, 1, None, None)])
    add([B(1, 5, 1, "50", None), B(2, 5, 1, "50", None), B(3, 1, 0, None, "320")])
    add([B(1, 5, 1, "50", "10"), B(2, 5, 1, None, "5")])
    add([B(1, 5, 1, "100", "10"), B(2, 5, 1, None, "5")])
    add([B(1, 5, 1, "50", "10"), B(2, 5, 1, "50", "5"), B(3, 5, 1, None, "5")])
    add([B(1, 0, 0, "50", "1"), B(2, 0, 0, "40", None)])
    add([B(1, 9, 0, "50", "1"), B(2, 9, 0, "40", None)])
    add([B(1, 7, 1, "10", "1")])
    add([B(1, 5, 1, "100", "12.34")])
    add([B(1, 5, 2, "100", "12.345")])
    add([B(1, 1, 0, None, "320")])
    add([B(1, 1, 0, None, None)])
    add([])
    add([B(1, 5, 1, "0", "10"), B(2, 5, 1, "100", None)])
    add([B(1, 5, 1, "0", "10"), B(2, 5, 1, "0", None)])
    add([B(1, 5, 1, "50", "0"), B(2, 5, 1, "50", "0")])
    add([B(1, 5, 1, "50", "-10"), B(2, 5, 1, "50", "-5.5")])
    add([B(1, 5, 1, "50", "100"), B(2, 5, 1, "50", "-40")])
    rnd = random.Random(20261209)
    for i in range(60):
        nbin = rnd.randint(1, 8)
        bins = []
        for no in range(1, nbin + 1):
            kbn = rnd.choice((1, 2, 3, 4, 4, 5, 5, 5, 6))
            keta = rnd.randint(0, 3)
            ryo = None if rnd.random() < 0.3 else "%d.%d" % (rnd.randint(0, 2000), rnd.randint(0, 999))
            bins.append([no, kbn, keta, ryo])
        by = {}
        for b in bins:
            by.setdefault(b[1], []).append(b)
        out = []
        for kbn, lst in by.items():
            hs = [None] * len(lst)
            if rnd.random() < 0.7:
                idx = [j for j in range(len(lst)) if rnd.random() < 0.8] or [0]
                left = 1000
                for n, j in enumerate(idx):
                    h = left if n == len(idx) - 1 else rnd.randint(0, left)
                    left -= h
                    hs[j] = "%d.%d" % (h // 10, h % 10)
                if rnd.random() < 0.1:
                    hs[idx[0]] = "%d.%d" % (rnd.randint(0, 99), rnd.randint(0, 9))
            for j, b in enumerate(lst):
                out.append(B(b[0], kbn, b[2], hs[j], b[3]))
        rnd.shuffle(out)
        add(out)
        if i % 2 == 0:
            hy = []
            for b in out:
                r = rnd.random()
                hy.append(None if r < 0.25 else (b["haigoRyo"] if r < 0.55 else "%d.%d" % (rnd.randint(0, 2000), rnd.randint(0, 99))))
            add(out, "haneiKakunin", hyoji=hy)
    ins = [B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)]
    add(ins, "kakunin", hyoji=["50.2", "50.1"], kekka=[K(1, "50.2"), K(2, "50.1")])
    add(ins, "kakunin", hyoji=["50", "50.3"], kekka=[K(1, "50.2"), K(2, "50.1")])
    add(ins, "kakunin", hyoji=[None, None], kekka=[K(1, "50.2"), K(2, "50.1")])
    add(ins, "kakunin", hyoji=["50.2", None], kekka=[K(1, "50.2"), K(2, None)])
    add(ins, "kakunin", hyoji=["50.20", "50.10"], kekka=[K(1, "50.2"), K(2, "50.1")])
    add([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", "50.1")], "kakunin", hyoji=["50", "50"], kekka=[K(1, "50.2"), K(2, "50.1")])
    add([B(1, 5, 1, "50", "50.2"), B(2, 5, 0, "50", "50.1")], "kakunin", hyoji=["50", "50"], kekka=[K(1, "50.2"), K(2, "50.1")])
    add([B(1, 5, 1, None, "5")], "kakunin", hyoji=["7"], kekka=[K(1, "5")])
    add([B(1, 5, 1, "100", None)], "kakunin", hyoji=["7"], kekka=[K(1, None)])
    add([B(1, 5, 1, "100", None)], "kakunin", hyoji=[None], kekka=[K(1, None)])
    add([], "kakunin", hyoji=[], kekka=[])
    add([B(1, 5, 1, "100", "1")], "kakunin", hyoji=["0"], kekka=[K(1, "0")])
    add([B(1, 5, 1, "100", "1")], "kakunin", hyoji=["-1"], kekka=[K(1, "1")])
    return numbered("H", items)


# ======================= 新しい入力(fresh): 開発で使っていない境界値 =======================
def fresh_common():
    files = {}

    def put(name, group, cases):
        files["F%02d-%s" % (len(files) + 1, name)] = (group, cases)

    items = []
    for v in ("0.5", "-0.5", "1.5", "-1.5", "2.5", "-2.5", "0.49999999999999999999999999", "0.5000000000000000000000000001", "0.0000000000000000000000000005",
              "-0.0000000000000000000000000005", "79228162514264337593543950334.5", "7922816251426433759354395033.4", "0.99999999999999999999999999995"):
        for keta in (0, 1, 27, 28):
            items.append({"value": v, "keta": keta})
    items += [{"value": "1", "keta": 29}, {"value": "1", "keta": 28}, {"value": "0", "keta": -1}, {"value": "5", "keta": 2147483647},
              {"value": None, "keta": 2147483647}]
    put("marume-limits", "marume", numbered("FA", items))

    ws = ["\u0009", "\u000b", "\u000c", "\u000d", " ", "\u0085", " ", " ", " ", " ", " ", "​", " ", " ", " ",
          " ", "　", "᠎", "﻿", "\u001c", "\u001f"]
    items = []
    for w in ws:
        items.append({"fn": "isHissu", "text": w})
        items.append({"fn": "isHissu", "text": w + "x" + w})
        items.append({"fn": "isKetaNai", "text": w + "12" + w, "max": 2})
        items.append({"fn": "isSuchi", "text": w + "12" + w, "seisu": 2, "shosu": 0})
        items.append({"fn": "isCode", "text": w + "AB-1" + w})
        items.append({"fn": "isTime", "text": w + "09:30" + w})
        items.append({"fn": "isDate", "text": w + "2026-12-01" + w})
        items.append({"fn": "toIntOrNull", "text": w})
    put("whitespace-kinds", "nyuryoku", numbered("FB", items))

    items = []
    for t in ("0", "00", "000", "0000", "999", "1000", "9999999999", "0.0", "0.00", "0.000", "999.99", "999.999", "1000.0", ".", ".1", "1.", "-.5", "+.5", "0..1",
              "1e0", "1E5", "0,5", "１．５", "5。", "0.1　", "9" * 30, "0." + "9" * 30):
        for s, sh in ((0, 0), (1, 0), (3, 2), (28, 10), (2, 28)):
            items.append({"fn": "isSuchi", "text": t, "seisu": s, "shosu": sh})
    for s, sh in ((0, 2), (-1, 2), (1, -1), (3, -2)):
        items.append({"fn": "isSuchi", "text": "1", "seisu": s, "shosu": sh})
    items += [{"fn": "isSeisu", "text": "1", "keta": 0}, {"fn": "isSeisu", "text": "1", "keta": -3}, {"fn": "isSeisu", "text": "123", "keta": 100}]
    put("suchi-digits", "nyuryoku", numbered("FC", items))

    items = []
    for t in ("2000-01-01", "1999-12-31", "2099-12-31", "2100-01-01", "2000-02-29", "2001-02-29", "2096-02-29", "2100-02-29", "2000-12-32", "2000-04-30", "2000-04-31",
              "2000-1-01", "2000-01-1", "02000-01-01", "2000-001-01", "0000-01-01", "1752-09-14", "2026-02-28", "2027-02-29", "2028-02-29", "2000-13-01", "2000-00-01",
              "２０００-01-01", "2000-01-01　", "　2000-01-01", "2000.01.01", "2000-01-01 00:00:00", "Y2000-01-01"):
        items.append({"fn": "isDate", "text": t})
    put("date-boundaries", "nyuryoku", numbered("FD", items))

    items = []
    for t in ("5.", ".5", "0.", ".0", "-5", "5-", "(5)", "1,5", "1.5.", "00000000000000000000001", "79228162514264337593543950335", "79228162514264337593543950336",
              "-79228162514264337593543950335", "99999999999999999999999999999", "0.00000000000000000000000000001", "0.12345678901234567890123456789",
              "1.00000000000000000000000000000", "1" + "0" * 40, "٣", "１", "5 ", "\t5", "5　", "1e5", "+5", " 5 "):
        items.append({"fn": "toDecimal", "text": t})
        items.append({"fn": "toDecimalOrNull", "text": t})
    for t in ("2147483647", "2147483648", "4294967296", "99999999999", "0000000000001", "2147483647.", "+0", "-0", "５", "١", "0x1", "1_0", "1 0", "٠"):
        items.append({"fn": "toInt", "text": t})
        items.append({"fn": "toIntOrNull", "text": t})
    put("conversion-edges", "nyuryoku", numbered("FE", items))

    items = []
    for v in ("0.0000000000000000000000000001", "1.0000000000000000000000000001", "7922816251426433759.3543950335", "79228162514264337593543950335",
              "-79228162514264337593543950335", "0.000000000000000000000001", "123456789012345678.123456789", "-0.0000001", "0.10", "1.100", "-0.0", "1E+3"):
        items.append({"fn": "getShosuKeta", "value": v})
        for k in (0, 3, 10, 28, 30):
            items.append({"fn": "getHyojiKeta", "value": v, "keta": k})
        for k in (0, 1, 5, 28):
            items.append({"fn": "formatSuchi", "value": v, "keta": k})
    for v, k in (("-0.4", 0), ("-0.04", 1), ("-0.0004", 3), ("0.5", 0), ("-0.5", 0), ("1.45", 1), ("-1.45", 1), ("0.9995", 3), ("99.5", 0), ("0.05", 1)):
        items.append({"fn": "formatSuchi", "value": v, "keta": k})
    for k in (-1, 0, 1, 40):
        items.append({"fn": "ketaFormat", "keta": k})
    put("display-digits", "nyuryoku", numbered("FF", items))

    items = []
    for b in ("2147483647-2147483647", "2147483648-1", "1-2147483648", "00000000000000000000001-1", "1-00000000000000000000000", "٣-١", "①-①", "1　-1",
              "　1-1", "1-1\u0085", "\u00851-1", "1-1\r\n", "1 -1", "1- 1", "1-１", "+1-+1", "1-1-", "-1-1", "1--", "99999999999-1"):
        items.append({"fn": "yoteiParse", "shukkaBi": "2099-12-31", "bangou": b})
    for b in ("1-1-2147483647", "2147483647-2147483647-2147483647", "1-1-2147483648", "1-1-00000000000000000000001", "1-1-1-", "1--1-1", "1-1-+1", "　1-1-1　",
              "1-1-１", "1-1-0", "0-0-0", "1-1-1\r"):
        items.append({"fn": "denpyoParse", "shukkaBi": "2000-01-01", "bangou": b})
    put("key-parse-edges", "shukkaKey", numbered("FG", items))

    items = []
    for no in (-1, -10, -999, 0, 2147483647):
        for e in (-1, -99, 0, 2147483647):
            items.append({"fn": "formatBangou", "no": no, "edaban": e})
    for no, e, r in ((-1, 1, 1), (1, -1, -1), (2147483647, 2147483647, 2147483647), (0, 0, 0)):
        items.append({"fn": "denpyoMake", "shukkaBi": "", "no": no, "edaban": e, "ruikei": r})
    items.append({"fn": "sql", "a": "A.B", "b": "C D"})
    put("key-format-edges", "shukkaKey", numbered("FH", items))

    put("zairyokbn-out-of-range", "zairyoKbn", numbered("FI", [{"kbn": k} for k in (-2147483648, -7, -1, 0, 7, 255, 65536, 2147483647)]))

    items = []
    for tag, text, keta in (("abc", "abc", 2), ("-1.5", "-1.5", 1), ("-1.500", "-1.500", 0), ("5.", "5.", 0), (".5", ".5", 0), ("1,5", "1,5", 3),
                            (" 1.50 ", " 1.50 ", 0), ("1e3", "1e3", 0), ("1.5", "1.5 ", 0), ("0.0000000000000000000000000001", "0.0000000000000000000000000001", 2),
                            ("12.34", "12.34", 10), ("7", "7", -1), ("7.25", "7.25", -1)):
        items.append({"fn": "getKyoyoShosuKeta", "tag": tag, "text": text, "keta": keta})
    for v in ("1753-01-01", "1752-09-14", "0001-12-31", "9999-12-31", "10000-01-01", "2026-12-01\n", "２０２６-１２-０１", "2026-02-29", "2100-02-29", "1900-02-29",
              "0001-01-00", "2026-00-01"):
        items.append({"fn": "toHizuke", "value": v})
    for s, sh in ((0, 0), (0, 1), (-1, -1), (100, 100), (2147483647, 2147483647)):
        items.append({"fn": "suchiKetaSetsumei", "seisu": s, "shosu": sh})
    put("gamenutil-edges", "gamenUtil", numbered("FJ", items))

    items = []
    for v in (".5", "5.", "1,000", "1,000.5", "1.5-", "-1.5", "(1)", " 1 ", "１", "1e2", "1E-2", "79228162514264337593543950335", "79228162514264337593543950336",
              "-0", "+.5", "1 000", "0x10", "١", "1.5　", " 7", "007.500", "1_0", "١٢", "--1", "+-1", "1.2.3", "1e", "e1", "∞", "NaN", "Infinity"):
        items.append({"steps": [st("init"), settei("setValue", key="K", value=v), settei("getDecimal", key="K", default="-9.5"),
                                settei("getInt", key="K", default=-7)]})
    put("settei-parse-edges", "db", numbered("FK", items))

    items = []
    for kbn, v in ((1, "1.50"), (2, "0.10"), (3, "10.000"), (4, "00.5"), (5, "-0.0"), (6, "0.0000000000000000000000000001"), (1, "79228162514264337593543950335"),
                   (2, "-79228162514264337593543950335"), (3, "1E+2"), (4, "100.00"), (5, "1.0"), (6, "000")):
        items.append({"steps": [st("init"), settei("setHanteiKijun", kbn=kbn, kijun=v), settei("getString", key="HANTEI_KIJUN_%d" % kbn),
                                settei("getHanteiKijun", kbn=kbn), settei("getHanteiKijunAll")]})
    for kbn in (-2147483648, -1, 0, 7, 2147483647):
        items.append({"steps": [st("init"), settei("getHanteiKijun", kbn=kbn), settei("setHanteiKijun", kbn=kbn, kijun="1")]})
    put("settei-kijun-edges", "db", numbered("FL", items))

    items = []
    for v in ("1,000", "1,000.5", ".5", "5.", "1.5-", "(1)", "1e", "1e400", "-1e-5", "1E+2", "٣", "79228162514264337593543950336", "-79228162514264337593543950336",
              "0.00000000000000000000000000001", "1.5　", "　1.5", " 1.5", "+.5", "1 000", "NaN"):
        items.append(conv_step("toDecimal", "s", v))
    for v in ("2147483647", "2147483648", "-2147483648", "-2147483649", "1.0", "1e2", "٣", "+5", "- 5", "1,000", " 5　", "007", "00000000000000000005"):
        items.append(conv_step("toInt", "s", v))
    for v in ("0.5", "1.5", "2.5", "-0.5", "-1.5", "2147483647.5", "2147483647.4", "-2147483648.5", "-2147483648.4", "1e300", "5e-324", "0.1", "0.15", "1234567.1234567"):
        items.append(conv_step("toInt", "r", v))
        items.append(conv_step("toDecimal", "r", v))
    for v in ("9007199254740993", "9223372036854775807", "-9223372036854775808", "4294967296"):
        items.append(conv_step("toDecimal", "i", v))
        items.append(conv_step("toInt", "i", v))
        items.append(conv_step("toStr", "i", v))
    for v in ("1e21", "1e-7", "123456789.123456789", "0.1", "-0.0", "1e15", "1.7976931348623157e308"):
        items.append(conv_step("toStr", "r", v))
    for v in ("3.30", "0.10", "1E+2", "100", "-0.0", "0.0000000000000000000000000001", "79228162514264337593543950335", "1.50", "10.00"):
        items.append(conv_step("p", "d", v))
        items.append(conv_step("toStr", "d", v))
    for v in ("9007199254740993", "9223372036854775807", "-9223372036854775808"):
        items.append(conv_step("p", "i", v))
    for v in ("0.1", "3", "1e21"):
        items.append(conv_step("p", "r", v))
    put("dbaccess-conversion-edges", "db", numbered("FM", items))

    items = []
    for sql in ("SELECT '3'", "SELECT '3.5'", "SELECT 'abc'", "SELECT ''", "SELECT 2.5", "SELECT 3.5", "SELECT -2.5", "SELECT 3.0", "SELECT 1e18", "SELECT 9007199254740993",
                "SELECT 9223372036854775807", "SELECT -9223372036854775808", "SELECT x'01'", "SELECT 0.5", "SELECT 1.5", "SELECT -0.0", "SELECT 1 AS A, 2 AS B",
                "SELECT 3 WHERE 1", "SELECT NULL", "SELECT 0", "SELECT 1e19"):
        items.append({"steps": [st("count", sql=sql), st("exists", sql=sql)]})
    put("dbhojo-count-types", "db", numbered("FN", items))

    cnt = [st("count", sql="SELECT COUNT(*) FROM " + t) for t in TABLES]
    items = []
    items.append({"steps": [st("touch"), st("init"), st("tables")] + cnt})
    items.append({"steps": [st("touch"), st("init"), settei("kojoMei")]})
    items.append({"steps": [st("exec", sql="CREATE TABLE UNRELATED (A TEXT)"), st("init"), st("tables")] + cnt})
    items.append({"steps": [
        st("exec", sql="CREATE TABLE M_BIN (BIN_NO INTEGER NOT NULL PRIMARY KEY, ZAIRYO_KBN INTEGER NOT NULL, ZAIRYO_MEI TEXT, KEIRYO_KETA INTEGER NOT NULL DEFAULT 0, SHIYO_FLG INTEGER NOT NULL DEFAULT 1)"),
        st("exec", sql="INSERT INTO M_BIN VALUES (1, 5, '碎石', 1, 1)"), st("exec", sql="INSERT INTO M_BIN VALUES (2, 5, '碎石2', 1, 1)"),
        st("exec", sql="INSERT INTO M_BIN VALUES (3, 4, '砂', 1, 1)"), st("init"), st("schema", table="M_BIN"), st("dump", table="M_BIN")]})
    items.append({"steps": [
        st("exec", sql="CREATE TABLE M_HAIGO_TANNI (HAIGO_NO TEXT NOT NULL, BIN_NO INTEGER NOT NULL, TANNI_RYO TEXT, PRIMARY KEY (HAIGO_NO, BIN_NO))"),
        st("exec", sql="INSERT INTO M_HAIGO_TANNI VALUES ('H1', 1, '100.5')"), st("init"), st("schema", table="M_HAIGO_TANNI"), st("dump", table="M_HAIGO_TANNI")]})
    items.append({"steps": [st("exec", sql="CREATE TABLE M_SETTEI (SETTEI_KEY TEXT NOT NULL PRIMARY KEY, SETTEI_CHI TEXT)"), st("init"), st("schema", table="M_SETTEI"),
                            settei("kojoMei")]})
    items.append({"steps": [st("init"), st("exec", sql="UPDATE M_SETTEI SET SETTEI_CHI = '' WHERE SETTEI_KEY = 'KOJO_MEI'"), st("init"), st("init"), settei("kojoMei")]})
    items.append({"steps": [st("init"), st("exec", sql="INSERT INTO T_YOTEI (SHUKKA_BI, SHUKKA_NO, EDABAN) VALUES ('2099-01-01', 1, 1)"), st("init"),
                            st("count", sql="SELECT COUNT(*) FROM T_YOTEI WHERE SHUKKA_BI = '2099-01-01'")]})
    put("dbinit-existing-db", "db", numbered("FO", items))

    qs = ["SELECT ZAIRYO_KBN, COUNT(*) AS N, MIN(BIN_NO) AS A, MAX(BIN_NO) AS B FROM M_BIN GROUP BY ZAIRYO_KBN ORDER BY ZAIRYO_KBN",
          "SELECT BIN_KIGO FROM M_BIN ORDER BY BIN_NO",
          "SELECT HAIGO_NO, COUNT(*) AS N, SUM(CAST(TANNI_RYO AS NUMERIC)) AS S FROM M_HAIGO_TANNI GROUP BY HAIGO_NO ORDER BY HAIGO_NO",
          "SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, printf('%03d-%02d', SHUKKA_NO, EDABAN) AS B FROM T_YOTEI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN",
          "SELECT SHUKKA_BI, MAX(TOJITSU_RUIKEI_DAISU) AS M FROM T_JISSEKI GROUP BY SHUKKA_BI ORDER BY SHUKKA_BI",
          "SELECT COUNT(*) AS N FROM T_DOKAJU D JOIN T_JISSEKI J ON D.SHUKKA_BI = J.SHUKKA_BI AND D.SHUKKA_NO = J.SHUKKA_NO AND D.EDABAN = J.EDABAN AND D.RUIKEI_DAISU = J.RUIKEI_DAISU",
          "SELECT COUNT(*) AS N FROM T_YOTEI_SHIJI S LEFT JOIN T_YOTEI Y ON S.SHUKKA_BI = Y.SHUKKA_BI AND S.SHUKKA_NO = Y.SHUKKA_NO AND S.EDABAN = Y.EDABAN WHERE Y.SHUKKA_BI IS NULL",
          "SELECT HAIGO_NO, YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, SAIKOTSUZAI_RITSU FROM M_HAIGO ORDER BY HAIGO_NO",
          "SELECT KEIYAKU_CD, length(SEKOSHA_MEI) AS L1, length(GENBA_MEI) AS L2 FROM M_KEIYAKU ORDER BY KEIYAKU_CD",
          "SELECT SETTEI_KEY, BIKO FROM M_SETTEI ORDER BY SETTEI_KEY"]
    put("sample-aggregates", "db", numbered("FP", [{"steps": [st("init"), st("query", sql=q)]} for q in qs]))
    return files


def fresh_master():
    files = {}

    def put(name, items):
        files["F%02d-%s" % (len(files) + 1, name)] = ("haigoHanei", items)

    big = "79228162514264337593543950335"
    put("max-digits", numbered("MA", [
        H([B(1, 5, 0, "50", big), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "39614081257132168796771975167"), B(2, 5, 0, "50", "39614081257132168796771975168")]),
        H([B(1, 5, 2, "33.33", "7922816251426433759354395033.5"), B(2, 5, 2, "33.33", None), B(3, 5, 2, "33.34", None)]),
        H([B(1, 5, 28, "50", "0.0000000000000000000000000001"), B(2, 5, 28, "50", None)]),
        H([B(1, 5, 28, "1", "1234567890.123456789012345678"), B(2, 5, 28, "99", None)]),
        H([B(1, 5, 3, "12.5", "999999999999999999.999"), B(2, 5, 3, "87.5", None)]),
        H([B(1, 4, 0, "100", big)]),
        H([B(1, 1, 0, None, big), B(2, 3, 0, None, "-" + big)]),
    ]))
    put("many-digit-ratios", numbered("MB", [
        H([B(1, 5, 5, "33.333333333333333333333333", "1000"), B(2, 5, 5, "33.333333333333333333333333", None), B(3, 5, 5, "33.333333333333333333333334", None)]),
        H([B(1, 5, 5, "0.0000000000000000000000001", "1000"), B(2, 5, 5, "99.9999999999999999999999999", None)]),
        H([B(1, 5, 10, "14.285714285714285714285714", "1"), B(2, 5, 10, "85.714285714285714285714286", None)]),
        H([B(1, 5, 4, "33.3333333333", "3.14159265358979323846264338"), B(2, 5, 4, "66.6666666667", None)]),
        H([B(1, 5, 20, "70", "0.1234567890123456789012345678"), B(2, 5, 20, "30", None)]),
        H([B(1, 5, 2, "0.01", "123456789.12"), B(2, 5, 2, "99.99", None)]),
    ]))
    put("ratio-sum-boundaries", numbered("MC", [H([B(1, 5, 1, a, "10"), B(2, 5, 1, b, None)]) for a, b in (
        ("99.99", "0"), ("100.01", "0"), ("99.949", "0"), ("99.951", "0"), ("100.049", "0"), ("100.051", "0"), ("-0.04", "0"), ("-0.05", "0"), ("-0.06", "0"),
        ("0.04", "0"), ("0.05", "0"), ("0.15", "0"), ("0.25", "0"), ("1234567.85", "0"), ("100", "0.00000000000000000000000001"), ("50", "50.0000000000000000000000001"),
        ("0.1", "0.2"), ("33.3", "66.60"), ("200", "-100"), ("-1", "-1"))]))
    put("negative-quantities", numbered("MD", [
        H([B(1, 5, 1, "50", "-100.3"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 1, "50", "-0.05"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "25", "-1"), B(2, 5, 0, "25", "1"), B(3, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "-0.5"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "-50", "10"), B(2, 5, 0, "150", None)]),
        H([B(1, 5, 1, "50", "100"), B(2, 5, 1, "50", "-100")]),
        H([B(1, 5, 1, "50", "-0.1"), B(2, 5, 1, "50", "0.1")]),
    ]))
    put("zeros", numbered("ME", [
        H([B(1, 5, 1, "50", "0"), B(2, 5, 1, "50", None)]),
        H([B(1, 5, 1, "0", "0"), B(2, 5, 1, "100", None)]),
        H([B(1, 5, 1, "0", "0.0"), B(2, 5, 1, "0", "0.00")]),
        H([B(1, 5, 1, "100", "0.00")]),
        H([B(1, 1, 0, None, "0"), B(2, 3, 0, None, "0.0")]),
        H([B(1, 5, 1, "0", None), B(2, 5, 1, "100", "5")]),
        H([B(1, 5, 1, "100.0", "1.50"), B(2, 5, 1, "0.0", None)]),
    ]))
    put("bin-order-duplicates", numbered("MF", [
        H([B(3, 5, 1, "30", "10"), B(1, 5, 1, "30", None), B(2, 5, 1, "40", None)]),
        H([B(10, 5, 1, "50", "7"), B(2, 5, 1, "50", None)]),
        H([B(1, 5, 1, "50", "10"), B(1, 5, 1, "50", None)]),
        H([B(1, 5, 1, "50", "10"), B(1, 4, 1, "50", "20"), B(2, 5, 1, "50", None), B(2, 4, 1, "50", None)]),
        H([B(-1, 5, 1, "50", "9"), B(0, 5, 1, "50", None)]),
        H([B(2147483647, 5, 1, "50", "9"), B(-2147483648, 5, 1, "50", None)]),
        H([B(5, 5, 1, "50", "9"), B(5, 5, 2, "50", "9.99")]),
        H([B(1, 5, 1, "50", None), B(2, 5, 1, "50", "8"), B(1, 5, 1, "50", None)]),
    ]))
    put("empty-and-single", numbered("MG", [
        H([]), H([B(1, 5, 1, None, None)]), H([B(1, 5, 1, None, "5")]), H([B(1, 5, 1, "100", "5")]), H([B(1, 5, 1, "99", "5")]), H([B(1, 5, 1, "0", "5")]),
        H([B(1, 5, 1, "50", None)]), H([B(1, 5, 0, "100", "0.5")]), H([B(1, 5, 0, "100", "-0.5")]), H([B(1, 5, 28, "100", "1")]),
    ]))
    put("kbn-mixture", numbered("MH", [
        H([B(1, 5, 1, "50", "10"), B(2, 5, 1, "50", None), B(3, 4, 1, None, "20"), B(4, 4, 1, None, None)]),
        H([B(1, 5, 1, "50", None), B(2, 5, 1, "50", None), B(3, 4, 1, "10", "20"), B(4, 4, 1, "10", None)]),
        H([B(1, 5, 1, None, "10"), B(2, 4, 1, "100", "20"), B(3, 6, 2, None, "0.5")]),
        H([B(1, 6, 2, None, None), B(2, 6, 2, None, None), B(3, 5, 1, "100", "9")]),
        H([B(1, 6, 2, "60", None), B(2, 6, 2, "40", None), B(3, 5, 1, "100", "9")]),
        H([B(1, 0, 0, "100", "5"), B(2, 99, 0, "100", "6"), B(3, -1, 0, "50", "7"), B(4, -1, 0, "50", None)]),
        H([B(1, 3, 0, "60", "5"), B(2, 3, 0, "50", None)]),
        H([B(1, 2, 0, "60", "5"), B(2, 2, 0, "50", None)]),
        H([B(1, 6, 0, "60", "5"), B(2, 6, 0, "50", None)]),
        H([B(1, 0, 0, "60", "5"), B(2, 0, 0, "50", None)]),
        H([B(1, 7, 0, "60", "5"), B(2, 7, 0, "50", None)]),
    ]))
    put("kakunin-boundaries", numbered("MI", [
        H([B(1, 5, 1, "50", "100.3")], "kakunin", hyoji=["1.50"], kekka=[K(1, "1.5")]),
        H([B(1, 5, 1, "50", "100.3")], "kakunin", hyoji=["1.500000000000000000000000000"], kekka=[K(1, "1.5")]),
        H([B(1, 5, 1, "50", "1.5")], "kakunin", hyoji=["2"], kekka=[K(1, "1.50")]),
        H([B(1, 5, 1, "50", "1.50")], "kakunin", hyoji=["2"], kekka=[K(1, "1.5")]),
        H([B(1, 5, 1, "50", "100")], "kakunin", hyoji=["0"], kekka=[K(1, "0.0")]),
        H([B(1, 5, 1, "50", "100")], "kakunin", hyoji=["0"], kekka=[K(1, None)]),
        H([B(1, 5, 1, "50", None)], "kakunin", hyoji=["0"], kekka=[K(1, "0")]),
        H([B(1, 5, 1, "50", "7"), B(2, 5, 1, "50", "8")], "kakunin", hyoji=["1"], kekka=[K(1, "2"), K(2, "3")]),
        H([B(1, 5, 1, "50", "7")], "kakunin", hyoji=["1", "2"], kekka=[K(1, "2"), K(2, "3")]),
        H([B(1, 5, 1, "50", "7")], "kakunin", hyoji=["1", "2"], kekka=[K(1, "2")]),
        H([B(1, 5, 1, "50", "7"), B(2, 5, 1, "50", "7")], "kakunin", hyoji=["9", "9"], kekka=[K(1, "2")]),
        H([], "kakunin", hyoji=["9"], kekka=[K(1, "2")]),
        H([], "kakunin", hyoji=[], kekka=[K(1, "2")]),
        H([B(1, 5, 1, "50", "7")], "kakunin", hyoji=[], kekka=[]),
        H([B(1, 5, 1, "50", "-0")], "kakunin", hyoji=["1"], kekka=[K(1, "0")]),
    ]))
    put("hanei-kakunin-flow", numbered("MJ", [
        H([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=["50.2", "50.1"]),
        H([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=["50", "50"]),
        H([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=[None, None]),
        H([B(1, 5, 1, "60", "100.3"), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=["1", "2"]),
        H([B(1, 5, 1, "50", None), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=["1", "2"]),
        H([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)], "haneiKakunin", hyoji=["1"]),
        H([B(1, 5, 1, "33.3", "100"), B(2, 5, 1, "33.3", None), B(3, 5, 1, "33.4", None)], "haneiKakunin", hyoji=["33.3", "33.3", "33.4"]),
        H([B(1, 5, 1, "33.3", "100"), B(2, 5, 1, "33.3", None), B(3, 5, 1, "33.4", None)], "haneiKakunin", hyoji=["33.30", "33.30", "33.40"]),
        H([B(1, 1, 0, None, "320"), B(2, 5, 1, "100", "10")], "haneiKakunin", hyoji=["300", "10"]),
    ]))
    put("keta-extremes", numbered("MK", [
        H([B(1, 5, 29, "50", "1"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, -1, "50", "1.25"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 28, "50", "1.25"), B(2, 5, 28, "50", None)]),
        H([B(1, 5, 2147483647, "50", "1.25"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "1.25"), B(2, 5, -100, "50", None)]),
        H([B(1, 5, 0, "50", None), B(2, 5, 0, "50", "3"), B(3, 5, -5, "0", None)]),
        H([B(1, 5, 4, "10", "1.00005"), B(2, 5, 4, "10", None), B(3, 5, 4, "80", None)]),
        H([B(1, 5, 0, "10", "1.5"), B(2, 5, 0, "10", None), B(3, 5, 0, "80", None)]),
        H([B(1, 5, 0, "50", "0.5"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "2.5"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "3"), B(2, 5, 0, "50", None)]),
    ]))
    put("last-bin-remainder", numbered("ML", [
        H([B(1, 5, 1, "50", "100.3"), B(2, 5, 0, "50", None)]),
        H([B(1, 5, 0, "50", "100.3"), B(2, 5, 1, "50", None)]),
        H([B(1, 5, 0, "33", "100.7"), B(2, 5, 0, "33", None), B(3, 5, 3, "34", None)]),
        H([B(1, 5, 0, "10", "0.01"), B(2, 5, 0, "10", None), B(3, 5, 0, "80", None)]),
        H([B(1, 5, 0, "99.9", "5"), B(2, 5, 0, "0.1", None)]),
        H([B(1, 5, 0, "0.1", "5"), B(2, 5, 0, "99.9", None)]),
        H([B(1, 5, 2, "50", "0.005"), B(2, 5, 2, "50", None)]),
        H([B(1, 5, 2, "50", "0.015"), B(2, 5, 2, "50", None)]),
        H([B(1, 5, 2, "50", "-0.015"), B(2, 5, 2, "50", None)]),
        H([B(1, 5, 1, "15", "99.9"), B(2, 5, 1, "15", None), B(3, 5, 1, "70", None)]),
    ]))
    put("blank-ratio-bins", numbered("MM", [
        H([B(1, 5, 1, "100", "10"), B(2, 5, 1, None, "5"), B(3, 5, 1, None, "5")]),
        H([B(1, 5, 1, None, "10"), B(2, 5, 1, None, "5"), B(3, 5, 1, "100", None)]),
        H([B(1, 5, 1, "50", None), B(2, 5, 1, None, "5"), B(3, 5, 1, "50", "6")]),
        H([B(1, 5, 1, None, None), B(2, 5, 1, "100", "6")]),
        H([B(1, 5, 1, "100", None), B(2, 5, 1, None, None)]),
        H([B(1, 5, 1, "100", None), B(2, 5, 1, None, "3")]),
        H([B(1, 5, 1, "70", "1"), B(2, 5, 1, None, "2"), B(3, 5, 1, "30", "3"), B(4, 5, 1, None, None)]),
    ]))
    return files


def main():
    write_group("Common/inputs/marume.json", "marume", marume_dev())
    write_group("Common/inputs/nyuryokuCheck.json", "nyuryoku", nyuryoku_dev())
    write_group("Common/inputs/shukkaKey.json", "shukkaKey", shukkakey_dev())
    write_group("Common/inputs/zairyoKbn.json", "zairyoKbn", zairyokbn_dev())
    write_group("Common/inputs/gamenUtil.json", "gamenUtil", gamenutil_dev())
    write_group("Common/inputs/settei.json", "db", settei_dev())
    write_group("Common/inputs/dbInit.json", "db", dbinit_dev())
    write_group("Common/inputs/dbInitSample.json", "db", dbinitsample_dev())
    write_group("Common/inputs/dbAccess.json", "db", dbaccess_dev())
    write_group("Common/inputs/dbHojo.json", "db", dbhojo_dev())
    write_group("Master/inputs/haigoHanei.json", "haigoHanei", hanei_dev())
    for name, (group, cases) in fresh_common().items():
        write_group("Common/fresh/inputs/%s.json" % name, group, cases)
    for name, (group, cases) in fresh_master().items():
        write_group("Master/fresh/inputs/%s.json" % name, group, cases)


if __name__ == "__main__":
    main()
