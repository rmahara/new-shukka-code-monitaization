#!/usr/bin/env python3
"""Helper for getDenpyoList cases: independently lists the sample slips that a condition selects.

It does NOT run the C# or the port. It takes the 36 slip keys of the TanniryoCalc golden fixture
(src/test/fixtures/tanniryoCalc.sample.expected.json, itself an independent Python reading of Common/DbInitSample.cs) and applies the
rule of legacy TanniryoCalc.GetDenpyoList in plain Python:
  - date range: from <= shukkaBi <= to (string comparison, both ends included)
  - key text 'NNN-EE-RR' (zero padded to 3/2/2); condition text is trimmed; None / blank = no condition
  - from: key[:len(from)] >= from ; to: key[:len(to)] <= to   (character-code comparison, like SQLite BINARY collation)
  - order: date, No, branch, slip number (numeric)
Use it to count the expected slips when you add a getDenpyoList case to src/test/getDenpyoList.test.ts.

Usage:
  python -I count_denpyo_list.py FROM_DATE TO_DATE [NO_FROM] [NO_TO]
  python -I count_denpyo_list.py 2026-12-01 2026-12-07 002-01 002-01
"""
import json
import sys
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[2] / "TanniryoCalc" / "src" / "test" / "fixtures" / "tanniryoCalc.sample.expected.json"


def blank_to_none(text):
    if text is None or text.strip() == "":
        return None
    return text.strip()


def main(argv):
    if len(argv) < 3:
        sys.stderr.write(__doc__)
        return 2
    date_from, date_to = argv[1], argv[2]
    no_from = blank_to_none(argv[3] if len(argv) > 3 else None)
    no_to = blank_to_none(argv[4] if len(argv) > 4 else None)
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    rows = []
    for case in data["denpyo"]:
        day, bangou = case["key"].split(" ")
        no, eda, ruikei = (int(x) for x in bangou.split("-"))
        text = "%03d-%02d-%02d" % (no, eda, ruikei)
        if not (date_from <= day <= date_to):
            continue
        if no_from is not None and not text[: len(no_from)] >= no_from:
            continue
        if no_to is not None and not text[: len(no_to)] <= no_to:
            continue
        rows.append((day, no, eda, ruikei))
    rows.sort()
    print("count: %d" % len(rows))
    for day, no, eda, ruikei in rows:
        print("%s %03d-%02d-%02d" % (day, no, eda, ruikei))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
