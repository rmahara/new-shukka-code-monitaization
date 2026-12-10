#!/usr/bin/env python3
"""Mechanically extract the golden master for Master/HaigoHanei from the legacy sample data.

Reads  legacy/legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs
  - InsertHaigo  : the `tanni` tuple array (HaigoNo, Bin, HaigoRyo?, Ryo, Hiritsu?)
  - InsertBin    : the `rows` tuple array  (No, Mei, Kbn, KeiryoKeta, Kigo)
Writes src/test/fixtures/haigoHanei.sample.expected.json

Per HaigoNo: the Hanei input (binNo, zairyoKbn, keta, hiritsu, haigoRyo; decimals kept as literal
text) and the expected output (tanniRyo = the TANNI_RYO column), in the legacy file order.

Any parse problem exits non-zero (nothing is written). Usage:
  python -I extract_expected.py [path/to/DbInitSample.cs] [path/to/output.json]
"""
import json
import re
import sys
from pathlib import Path

REL_SOURCE = Path("legacy/legacy-shukka/src/LegacyShukka/Common/DbInitSample.cs")
DEC = r"\d+(?:\.\d+)?"
TANNI_RE = re.compile(
    r'\(\s*"(?P<no>[A-Z]\d+)"\s*,\s*(?P<bin>\d+)\s*,\s*(?P<haigo>null|' + DEC + r"m)\s*,\s*"
    r"(?P<ryo>" + DEC + r"m)\s*,\s*(?P<hir>null|" + DEC + r"m)\s*\)"
)
BIN_RE = re.compile(
    r'\(\s*(?P<no>\d+)\s*,\s*"(?P<mei>[^"]*)"\s*,\s*(?P<kbn>\d+)\s*,\s*(?P<keta>\d+)\s*,\s*"(?P<kigo>[^"]*)"\s*\)'
)


def fail(msg: str) -> "None":
    sys.stderr.write("extract_expected: " + msg + "\n")
    sys.exit(1)


def find_repo_root() -> Path:
    here = Path(__file__).resolve()
    for p in [here.parent, *here.parents]:
        if (p / REL_SOURCE).is_file():
            return p
    fail("cannot find " + str(REL_SOURCE) + " above " + str(here))
    raise AssertionError


def array_body(text: str, anchor: str) -> str:
    """Text inside the `{ ... };` initializer that follows the first occurrence of anchor."""
    start = text.find(anchor)
    if start < 0 or text.find(anchor, start + 1) >= 0:
        fail("anchor not found exactly once: " + anchor)
    open_ = text.find("{", start)
    close = text.find("\n        };", open_)
    if open_ < 0 or close < 0:
        fail("initializer braces not found after: " + anchor)
    body = text[open_ + 1 : close]
    return re.sub(r"//[^\n]*", "", body)


def parse_all(body: str, rx: "re.Pattern[str]", what: str) -> list:
    matches = list(rx.finditer(body))
    rest = rx.sub("", body)
    if re.sub(r"[\s,]", "", rest) != "":
        fail("unparsed text in " + what + ": " + rest.strip()[:80])
    if not matches:
        fail("no rows in " + what)
    return matches


def lit(s: str):
    if s == "null":
        return None
    if not s.endswith("m"):
        fail("decimal literal without m suffix: " + s)
    return s[:-1]


def main() -> None:
    root = find_repo_root()
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else root / REL_SOURCE
    out = (
        Path(sys.argv[2])
        if len(sys.argv) > 2
        else Path(__file__).resolve().parent.parent / "src/test/fixtures/haigoHanei.sample.expected.json"
    )
    text = src.read_text(encoding="utf-8")

    bins = {}
    for m in parse_all(array_body(text, "var rows = new (int No, string Mei, int Kbn, int KeiryoKeta, string Kigo)[]"), BIN_RE, "M_BIN rows"):
        no = int(m["no"])
        if no in bins:
            fail("duplicate M_BIN no " + str(no))
        bins[no] = (int(m["kbn"]), int(m["keta"]))

    mixes = {}
    for m in parse_all(array_body(text, "var tanni = new (string No, int Bin, decimal? HaigoRyo, decimal Ryo, decimal? Hiritsu)[]"), TANNI_RE, "tanni rows"):
        b = int(m["bin"])
        if b not in bins:
            fail("bin " + str(b) + " of " + m["no"] + " is not in M_BIN")
        ryo = lit(m["ryo"])
        row = {
            "binNo": b,
            "zairyoKbn": bins[b][0],
            "keta": bins[b][1],
            "hiritsu": lit(m["hir"]),
            "haigoRyo": lit(m["haigo"]),
            "tanniRyo": ryo,
        }
        rows = mixes.setdefault(m["no"], [])
        if any(r["binNo"] == b for r in rows):
            fail("duplicate bin " + str(b) + " in " + m["no"])
        rows.append(row)

    doc = {
        "source": "Common/DbInitSample.cs (InsertHaigo tanni + InsertBin rows), extracted mechanically",
        "mixes": [{"haigoNo": no, "bins": rows} for no, rows in mixes.items()],
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    sys.stdout.write(
        "wrote %s: %d mixes, %d bins\n" % (out, len(mixes), sum(len(r) for r in mixes.values()))
    )


if __name__ == "__main__":
    main()
