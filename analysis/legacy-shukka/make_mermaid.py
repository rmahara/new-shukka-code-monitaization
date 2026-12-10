#!/usr/bin/env python3
"""topology.json から call-graph.mmd / data-lineage.mmd / critical-path.mmd を作る。"""
import json
from collections import defaultdict

t = json.load(open("topology.json", encoding="utf-8"))
dom_of, dom_name = {}, {}
for d in t["root"]["children"]:
    dom_name[d["id"]] = d["name"]
    for c in d["children"]:
        dom_of[c["id"]] = d["id"]
key = lambda d: d.replace("dom:", "").replace("-", "_")

# call-graph: ドメイン単位
pairs = defaultdict(int)
for e in t["edges"]:
    if e["kind"] == "call" and dom_of[e["source"]] != dom_of[e["target"]]:
        pairs[(dom_of[e["source"]], dom_of[e["target"]])] += 1
lines = ["graph TD"]
for d in t["root"]["children"]:
    if d["id"] != "dom:data":
        lines.append(f'  {key(d["id"])}["{d["name"]}"]')
for (a, b), n in sorted(pairs.items()):
    lines.append(f"  {key(a)} -->|{n}| {key(b)}")
lines += ["  style start fill:#cc785c,color:#fff"]
open("call-graph.mmd", "w", encoding="utf-8").write("\n".join(lines) + "\n")

# data-lineage: ドメイン -> テーブル(読み/書き)
agg = defaultdict(set)
for e in t["edges"]:
    if e["kind"] in ("read", "write"):
        agg[(dom_of[e["source"]], e["target"], e["kind"])].add(e["source"])
lines = ["graph LR"]
tables = sorted({k[1] for k in agg})
for tb in tables:
    lines.append(f'  {tb.replace("ds:", "")}[("{tb[3:]}")]')
for (d, tb, k), srcs in sorted(agg.items()):
    arrow = "==>" if k == "write" else "-.->"
    lines.append(f'  {key(d)}["{dom_name[d]}"] {arrow}|{k} {len(srcs)}| {tb[3:]}')
open("data-lineage.mmd", "w", encoding="utf-8").write("\n".join(lines) + "\n")

# critical-path: 主フロー(最初の persona flow)
fl = t["flows"][0]
lines = ["flowchart TD"]
for i, st in enumerate(fl["steps"]):
    lines.append(f'  s{i}["{i+1}. {st["label"]}"]')
    if i:
        lines.append(f"  s{i-1} --> s{i}")
open("critical-path.mmd", "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("wrote 3 mmd files")
