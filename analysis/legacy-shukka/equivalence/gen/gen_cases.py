#!/usr/bin/env python3
"""Common / Master の cases.json と fresh-cases.json を、inputs/ のファイル一覧から作る(compare.py の形式)。"""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TITLES = {
    "marume": "Marume 四捨五入(桁0〜4・負数・中間値・null)",
    "nyuryokuCheck": "NyuryokuCheck 全関数(空白・全角・符号・桁境界・日付・時刻・コード)",
    "shukkaKey": "ShukkaKey 予定・伝票キーの組立と解析",
    "zairyoKbn": "ZairyoKbn 材料区分の名前・記号・骨材判定",
    "gamenUtil": "GamenUtil 画面部品に依存しない関数",
    "settei": "Settei 設定の書込みと読出し・判定基準",
    "dbInit": "DbInit テーブル定義と再実行",
    "dbInitSample": "DbInitSample サンプルデータの全表ダンプ",
    "dbAccess": "DbAccess 変換・問合せ・トランザクション",
    "dbHojo": "DbHojo 件数の取得",
    "haigoHanei": "HaigoHanei 配合表単位量への反映と確認行",
}
SYSTEM = "legacy-shukka"


def build(area, fresh):
    pre = "fresh/" if fresh else ""
    d = os.path.join(ROOT, area, pre + "inputs")
    cases = []
    for f in sorted(os.listdir(d)):
        if not f.endswith(".json"):
            continue
        name = f[:-5]
        if fresh:
            cid, title = name.split("-", 1)[0], "新しい入力 " + name
            cid = "%s-%s" % (area[0], cid)
        else:
            cid, title = name, TITLES[name]
        cases.append({"id": cid, "title": title, "legacy": pre + "legacy/" + f, "new": pre + "new/" + f})
    out = {"system": SYSTEM, "legacy": {"label": "C# .NET 10 (WinForms), Microsoft.Data.Sqlite",
                                        "command": "dotnet run --project harness/Common/Common.csproj -- %s/inputs %s/legacy" % (pre + area, pre + area)},
           "new": {"label": "TypeScript, vitest, better-sqlite3", "command": "npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/common.equiv.test.ts"},
           "cases": cases}
    p = os.path.join(ROOT, area, "fresh-cases.json" if fresh else "cases.json")
    with open(p, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


for a in ("Common", "Master"):
    build(a, False)
    build(a, True)
