#!/usr/bin/env python3
"""Mechanically extract the expected sample data from the legacy C# source.

Reads (read-only):
  legacy/legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs
  legacy/legacy-shukka/src/LegacyShukka/Common/DbInit.cs     (KOJO_MEI_SHOKICHI)
  legacy/legacy-shukka/src/LegacyShukka/Common/Settei.cs     (KEY_KOJO_MEI)
Writes:
  src/test/fixtures/dbInitSample.expected.json

Decimal values are JSON strings holding the exact C# literal text (47.0m -> "47.0");
ints are JSON numbers; null is JSON null. Anything unparsable -> non-zero exit, no output file.
Deterministic: no clocks, no randomness, rows in INSERTION order (the order of InsertSampleData).
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODULE_DIR = HERE.parent
REPO = MODULE_DIR.parents[3]  # .../modernized/legacy-shukka/Common/DbInitSample -> repo root
LEGACY = REPO / "legacy" / "legacy-shukka" / "src" / "LegacyShukka" / "Common"
OUT = MODULE_DIR / "src" / "test" / "fixtures" / "dbInitSample.expected.json"

CALL_ORDER = ["InsertSettei", "InsertBin", "InsertKeiyaku", "InsertHaigo", "InsertYotei",
              "InsertYoteiShiji", "InsertJisseki", "InsertDokaju1", "InsertDokaju2"]

COLUMNS = {
    "M_SETTEI": ["SETTEI_KEY", "SETTEI_CHI", "BIKO"],
    "M_BIN": ["BIN_NO", "ZAIRYO_KBN", "ZAIRYO_MEI", "KEIRYO_KETA", "SHIYO_FLG", "BIN_KIGO"],
    "M_KEIYAKU": ["KEIYAKU_CD", "SEKOSHA_MEI", "GENBA_MEI", "GENBA_JUSHO", "TEL", "BIKO"],
    "M_HAIGO": ["HAIGO_NO", "YOBIKATA", "YOBI_KYODO", "SLUMP", "SAIDAI_SUNPO", "CEMENT_SHURUI",
                "YOSEKI_WARIMASHI", "BIKO", "SAIKOTSUZAI_RITSU"],
    "M_HAIGO_TANNI": ["HAIGO_NO", "BIN_NO", "HAIGO_RYO", "TANNI_RYO", "KONGO_HIRITSU"],
    "T_YOTEI": ["SHUKKA_BI", "SHUKKA_NO", "EDABAN", "KEIYAKU_CD", "HAIGO_NO", "YOTEI_SURYO",
                "KAISHI_JIKOKU", "BIKO"],
    "T_YOTEI_SHIJI": ["SHUKKA_BI", "SHUKKA_NO", "EDABAN", "BIN_NO", "SHIJI_RYO"],
    "T_JISSEKI": ["SHUKKA_BI", "SHUKKA_NO", "EDABAN", "RUIKEI_DAISU", "KEIYAKU_CD", "HAIGO_NO",
                  "SHA_BAN", "SEIZO_RYO", "HATSU_JIKOKU", "TOJITSU_RUIKEI_DAISU"],
    "T_DOKAJU": ["SHUKKA_BI", "SHUKKA_NO", "EDABAN", "RUIKEI_DAISU", "BATCH_NO", "BIN_NO",
                 "RUIKEI_BATCH_NO", "KEIRYO_JIKOKU", "NERI_RYO", "SETTEI_CHI", "KEIRYO_CHI",
                 "HYOMENSUI_RITSU"],
}


class Fail(Exception):
    pass


def need(cond, msg):
    if not cond:
        raise Fail(msg)


def read(path):
    need(path.is_file(), f"source file not found: {path}")
    return path.read_text(encoding="utf-8")


# ---------------------------------------------------------------- tokenizer
TOKEN = re.compile(r'''\s*(?:
    (?P<str>"(?:[^"\\]|\\.)*")
  | (?P<dec>\d+(?:\.\d+)?m)\b
  | (?P<int>\d+)\b
  | (?P<null>null)\b
  | (?P<ident>[A-Za-z_][A-Za-z_0-9.]*)
  | (?P<punc>[(),])
)''', re.X)


def tokenize(text, what):
    pos, out = 0, []
    text = text.rstrip()
    while pos < len(text):
        m = TOKEN.match(text, pos)
        need(m and m.end() > pos, f"{what}: cannot tokenize near {text[pos:pos+40]!r}")
        kind = m.lastgroup
        out.append((kind, m.group(kind)))
        pos = m.end()
    return out


def strip_comments(text):
    # '//' comment lines / trailing comments; no string in this file contains '//'
    lines = []
    for ln in text.split("\n"):
        idx = ln.find("//")
        if idx >= 0:
            need(ln[:idx].count('"') % 2 == 0, f"'//' inside a string literal: {ln!r}")
            ln = ln[:idx]
        lines.append(ln)
    return "\n".join(lines)


def decode_str(tok):
    s = tok[1:-1]
    need("\\" not in s, f"escape sequence not supported: {tok}")
    return s


def literal(tok, consts):
    kind, val = tok
    if kind == "str":
        return decode_str(val)
    if kind == "dec":
        return {"dec": val[:-1]}  # marker: decimal text
    if kind == "int":
        return int(val)
    if kind == "null":
        return None
    if kind == "ident":
        need(val in consts, f"unresolved identifier {val}")
        return consts[val]
    raise Fail(f"unexpected token {tok}")


def tuple_list(body, arity, consts, what):
    """Parse '( a, b, ... ), ( ... ),' into a list of value lists. Whole text must be consumed."""
    toks = tokenize(strip_comments(body), what)
    rows, i = [], 0
    while i < len(toks):
        need(toks[i] == ("punc", "("), f"{what}: expected '(' got {toks[i]}")
        i += 1
        row = []
        while True:
            need(i < len(toks), f"{what}: unterminated tuple")
            row.append(literal(toks[i], consts))
            i += 1
            need(i < len(toks), f"{what}: unterminated tuple")
            if toks[i] == ("punc", ","):
                i += 1
                continue
            need(toks[i] == ("punc", ")"), f"{what}: expected ',' or ')' got {toks[i]}")
            i += 1
            break
        need(len(row) == arity, f"{what}: tuple has {len(row)} items, expected {arity}: {row}")
        rows.append(row)
        if i < len(toks):
            need(toks[i] == ("punc", ","), f"{what}: expected ',' between tuples, got {toks[i]}")
            i += 1
    return rows


def dec(v):
    need(isinstance(v, dict) and "dec" in v, f"expected decimal literal, got {v!r}")
    return v["dec"]


def dec_or_null(v):
    return None if v is None else dec(v)


def as_int(v):
    need(isinstance(v, int) and not isinstance(v, bool), f"expected int, got {v!r}")
    return v


def as_str(v):
    need(isinstance(v, str), f"expected string, got {v!r}")
    return v


# ---------------------------------------------------------------- C# structure
def method_body(src, name):
    m = re.search(r"private static void " + name + r"\(", src)
    need(m, f"method {name} not found")
    nxt = re.search(r"\n    (?:private|public) static [^\n]*\(|\n}\s*$", src[m.end():])
    need(nxt, f"end of method {name} not found")
    return src[m.end(): m.end() + nxt.start()]


def array_block(body, decl_regex, what):
    """Text between 'new (...)[]\\n{' of the matched declaration and the closing '};'."""
    m = re.search(decl_regex + r"\s*\n\s*\{\n", body)
    need(m, f"{what}: array declaration not found")
    end = body.find("\n        };", m.end())
    need(end >= 0, f"{what}: array end not found")
    return body[m.end(): end]


def int_array(src, name):
    m = re.search(r"private static readonly int\[\] " + name + r" = \{ ([\d, ]+) \};", src)
    need(m, f"constant {name} not found")
    return [int(x) for x in m.group(1).split(",")]


def main():
    src = read(LEGACY / "DbInitSample.cs")
    dbinit = read(LEGACY / "DbInit.cs")
    settei_src = read(LEGACY / "Settei.cs")

    consts = {}
    m = re.search(r'const decimal YOSEKI_WARIMASHI_SHOKICHI = (\d+(?:\.\d+)?)m;', src)
    need(m, "YOSEKI_WARIMASHI_SHOKICHI not found")
    consts["YOSEKI_WARIMASHI_SHOKICHI"] = {"dec": m.group(1)}
    m = re.search(r'const string KOJO_MEI_SHOKICHI = ("(?:[^"\\]|\\.)*");', dbinit)
    need(m, "KOJO_MEI_SHOKICHI not found")
    consts["KOJO_MEI_SHOKICHI"] = decode_str(m.group(1))
    m = re.search(r'const string KEY_KOJO_MEI = ("(?:[^"\\]|\\.)*");', settei_src)
    need(m, "Settei.KEY_KOJO_MEI not found")
    consts["Settei.KEY_KOJO_MEI"] = decode_str(m.group(1))
    bins = {}
    for name in re.findall(r"private static readonly int\[\] (BINS_\w+) =", src):
        bins[name] = int_array(src, name)
    need(len(bins) == 5, f"expected 5 BINS_* constants, found {sorted(bins)}")
    consts.update(bins)

    # InsertSampleData must call the 9 methods in exactly this order
    body = method_body(src, "InsertSampleData")
    calls = re.findall(r"^\s+(Insert\w+)\(cn, tran\);", body, re.M)
    need(calls == CALL_ORDER, f"InsertSampleData call order changed: {calls}")

    out = {t: [] for t in COLUMNS}

    # --- M_SETTEI
    b = method_body(src, "InsertSettei")
    need("INSERT OR REPLACE INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI, BIKO) VALUES" in b, "M_SETTEI SQL changed")
    rows = tuple_list(array_block(b, r"new \(string Key, string Chi, string Biko\)\[\]", "settei"), 3, consts, "settei")
    for k, c, bk in rows:
        out["M_SETTEI"].append(dict(zip(COLUMNS["M_SETTEI"], [as_str(k), as_str(c), as_str(bk)])))

    # --- M_BIN (SHIYO_FLG literal 1 in the SQL)
    b = method_body(src, "InsertBin")
    need("@KEIRYO_KETA, 1, @BIN_KIGO)" in b, "M_BIN SQL changed (SHIYO_FLG literal 1)")
    rows = tuple_list(array_block(b, r"new \(int No, string Mei, int Kbn, int KeiryoKeta, string Kigo\)\[\]", "bin"),
                      5, consts, "bin")
    for no, mei, kbn, keta, kigo in rows:
        out["M_BIN"].append(dict(zip(COLUMNS["M_BIN"], [as_int(no), as_int(kbn), as_str(mei), as_int(keta), 1, as_str(kigo)])))

    # --- M_KEIYAKU
    b = method_body(src, "InsertKeiyaku")
    rows = tuple_list(array_block(b, r"new \(string Cd, string Sekosha, string Genba, string Jusho, string Tel, string Biko\)\[\]",
                                  "keiyaku"), 6, consts, "keiyaku")
    for r in rows:
        out["M_KEIYAKU"].append(dict(zip(COLUMNS["M_KEIYAKU"], [as_str(x) for x in r])))

    # --- M_HAIGO + M_HAIGO_TANNI
    b = method_body(src, "InsertHaigo")
    need("@WARIMASHI, '', @SAIKOTSUZAI_RITSU)" in b, "M_HAIGO SQL changed (BIKO literal '')")
    need('DbAccess.P("@WARIMASHI", YOSEKI_WARIMASHI_SHOKICHI)' in b, "M_HAIGO WARIMASHI parameter changed")
    rows = tuple_list(array_block(b, r"new \(string No, string Yobikata, int Kyodo, int Slump, int Sunpo, string Cement, decimal SaikotsuzaiRitsu\)\[\]",
                                  "haigo"), 7, consts, "haigo")
    for no, yobi, kyodo, slump, sunpo, cement, ritsu in rows:
        out["M_HAIGO"].append(dict(zip(COLUMNS["M_HAIGO"], [
            as_str(no), as_str(yobi), as_int(kyodo), as_int(slump), as_int(sunpo), as_str(cement),
            dec(consts["YOSEKI_WARIMASHI_SHOKICHI"]), "", dec(ritsu)])))
    rows = tuple_list(array_block(b, r"new \(string No, int Bin, decimal\? HaigoRyo, decimal Ryo, decimal\? Hiritsu\)\[\]",
                                  "tanni"), 5, consts, "tanni")
    for no, bn, hr, ryo, hi in rows:
        out["M_HAIGO_TANNI"].append(dict(zip(COLUMNS["M_HAIGO_TANNI"], [
            as_str(no), as_int(bn), dec_or_null(hr), dec(ryo), dec_or_null(hi)])))

    # --- T_YOTEI
    b = method_body(src, "InsertYotei")
    rows = tuple_list(array_block(b, r"new \(string Bi, int No, int Eda, string Keiyaku, string Haigo, decimal Suryo, string Jikoku, string Biko\)\[\]",
                                  "yotei"), 8, consts, "yotei")
    for bi, no, eda, kei, hai, suryo, jik, bk in rows:
        out["T_YOTEI"].append(dict(zip(COLUMNS["T_YOTEI"], [
            as_str(bi), as_int(no), as_int(eda), as_str(kei), as_str(hai), dec(suryo), as_str(jik), as_str(bk)])))

    # --- T_YOTEI_SHIJI
    b = method_body(src, "InsertYoteiShiji")
    m = re.search(r'new YoteiKey\("(\d{4}-\d{2}-\d{2})", (\d+), (\d+)\);', b)
    need(m, "YoteiShiji key not found")
    sbi, sno, seda = m.group(1), int(m.group(2)), int(m.group(3))
    rows = tuple_list(array_block(b, r"new \(int Bin, decimal Ryo\)\[\]", "shiji"), 2, consts, "shiji")
    for bn, ryo in rows:
        out["T_YOTEI_SHIJI"].append(dict(zip(COLUMNS["T_YOTEI_SHIJI"], [sbi, sno, seda, as_int(bn), dec(ryo)])))

    # --- T_JISSEKI (INSERT ... SELECT from the parent T_YOTEI; key "NNN-EE-RR")
    b = method_body(src, "InsertJisseki")
    need("SELECT Y.SHUKKA_BI, Y.SHUKKA_NO, Y.EDABAN, @RUIKEI_DAISU, Y.KEIYAKU_CD, Y.HAIGO_NO, @SHABAN, @SEIZO, @JIKOKU, @TOJITSU" in b,
         "T_JISSEKI SQL changed")
    rows = tuple_list(array_block(b, r"new \(string Bi, string No, int Tojitsu, string ShaBan, decimal Seizo, string Jikoku\)\[\]",
                                  "jisseki"), 6, consts, "jisseki")
    parents = {(y["SHUKKA_BI"], y["SHUKKA_NO"], y["EDABAN"]): y for y in out["T_YOTEI"]}
    for bi, no, tojitsu, shaban, seizo, jik in rows:
        sno, eda, rui = parse_denpyo(no)
        parent = parents.get((bi, sno, eda))
        need(parent is not None, f"T_JISSEKI {bi} {no}: parent T_YOTEI row missing")
        out["T_JISSEKI"].append(dict(zip(COLUMNS["T_JISSEKI"], [
            bi, sno, eda, rui, parent["KEIYAKU_CD"], parent["HAIGO_NO"], as_str(shaban), dec(seizo),
            as_str(jik), as_int(tojitsu)])))

    # --- T_DOKAJU via InsertBatch calls, in call order (Dokaju1 then Dokaju2)
    batch_re = re.compile(
        r'InsertBatch\(cn, tran, "(\d{4}-\d{2}-\d{2})", "(\d{3}-\d{2}-\d{2})", (\d+), (\d+), "(\d{2}:\d{2})", (\d+(?:\.\d+)?)m, (BINS_\w+),\s*'
        r'new\[\] \{([^}]*)\},\s*new\[\] \{([^}]*)\},\s*new decimal\?\[\] \{([^}]*)\}\);')
    for meth in ("InsertDokaju1", "InsertDokaju2"):
        b = strip_comments(method_body(src, meth))
        found = list(batch_re.finditer(b))
        need(found, f"{meth}: no InsertBatch calls parsed")
        need(len(found) == b.count("InsertBatch(cn, tran,"), f"{meth}: some InsertBatch call did not match the pattern")
        for m in found:
            bi, no, bno, rbno, jik, neri, binname, s_set, s_kei, s_hyo = m.groups()
            need(binname in bins, f"unknown bin array {binname}")
            blist = bins[binname]
            sets = list_items(s_set, False)
            keis = list_items(s_kei, False)
            hyos = list_items(s_hyo, True)
            need(len(sets) == len(keis) == len(hyos) == len(blist),
                 f"{meth} {bi} {no} batch {bno}: array lengths {len(sets)}/{len(keis)}/{len(hyos)} vs bins {len(blist)}")
            sno, eda, rui = parse_denpyo(no)
            for i, bn in enumerate(blist):
                out["T_DOKAJU"].append(dict(zip(COLUMNS["T_DOKAJU"], [
                    bi, sno, eda, rui, int(bno), bn, int(rbno), jik, neri, sets[i], keis[i], hyos[i]])))

    for t, cols in COLUMNS.items():
        for r in out[t]:
            need(list(r.keys()) == cols, f"{t}: column mismatch in {r}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("{\n")
        for ti, (t, rows) in enumerate(out.items()):
            f.write(f'  "{t}": [\n')
            f.write(",\n".join("    " + json.dumps(r, ensure_ascii=False) for r in rows))
            f.write("\n  ]" + ("," if ti < len(out) - 1 else "") + "\n")
        f.write("}\n")
    json.loads(OUT.read_text(encoding="utf-8"))  # sanity: valid JSON
    for t, rows in out.items():
        print(f"{t}: {len(rows)}")
    print(f"written: {OUT}")


def parse_denpyo(s):
    m = re.fullmatch(r"(\d{3})-(\d{2})-(\d{2})", s)
    need(m, f"denpyo key format wrong: {s!r}")
    return int(m.group(1)), int(m.group(2)), int(m.group(3))


def list_items(text, nullable):
    items = [x.strip() for x in text.split(",")]
    res = []
    for x in items:
        if x == "null":
            need(nullable, "null in a non-nullable array")
            res.append(None)
        else:
            mm = re.fullmatch(r"(\d+(?:\.\d+)?)m", x)
            need(mm, f"bad decimal array item {x!r}")
            res.append(mm.group(1))
    return res


if __name__ == "__main__":
    try:
        main()
    except Fail as e:
        print(f"extract_expected: FAILED: {e}", file=sys.stderr)
        sys.exit(1)
