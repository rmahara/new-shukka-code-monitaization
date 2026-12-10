#!/usr/bin/env python3
"""legacy-shukka (C# WinForms + SQLite) の依存トポロジを抽出して topology.json を書く。

- ノード: src/LegacyShukka 配下の .cs ファイル(Designer.cs は対応する Frm の LOC に合算)
- call 辺: 他ファイルで宣言された型名への参照(コメント・文字列を除いた本文)
- partial 辺: 同じ型を宣言する複数ファイル(主ファイル -> 従ファイル)
- read/write 辺: SQL 文字列内のテーブル名(INSERT/UPDATE/DELETE/CREATE/DROP/ALTER = write、FROM/JOIN = read)
- 入口: Program.Main
- 行き止まり候補: 入ってくる辺がないモジュール(入口を除く)
- 動的呼び出し: Activator / Assembly / リフレクションを grep して観察に記録
使い方: python3 extract_topology.py   (new-shukka ルートで実行)
"""
import json
import os
import re
from collections import defaultdict

ROOT = "legacy/legacy-shukka"
SRC = os.path.join(ROOT, "src", "LegacyShukka")
OUT = "analysis/legacy-shukka/topology.json"

SKIP_DIRS = {"bin", "obj", "publish", ".git", "Properties"}

DOMAINS = {
    "Program": ("dom:start", "D1 起動・メニュー"),
    "FrmMenu": ("dom:start", "D1 起動・メニュー"),
    "Common/DbAccess": ("dom:db", "D2 DBアクセス基盤"),
    "Common/DbHojo": ("dom:db", "D2 DBアクセス基盤"),
    "Common/DbInit": ("dom:schema", "D3 スキーマ初期化・移行"),
    "Common/DbInitIko": ("dom:schema", "D3 スキーマ初期化・移行"),
    "Common/DbInitIkoKey": ("dom:schema", "D3 スキーマ初期化・移行"),
    "Common/DbInitSample": ("dom:schema", "D3 スキーマ初期化・移行"),
    "Common/GamenFont": ("dom:ui", "D4 画面共通部品"),
    "Common/GamenUtil": ("dom:ui", "D4 画面共通部品"),
    "Common/NyuryokuCheck": ("dom:ui", "D4 画面共通部品"),
    "Common/CodeComboRendo": ("dom:ui", "D4 画面共通部品"),
    "Common/ComboList": ("dom:ui", "D4 画面共通部品"),
    "Common/ShukkaKey": ("dom:rules", "D5 キー・区分・丸め・設定"),
    "Common/ZairyoKbn": ("dom:rules", "D5 キー・区分・丸め・設定"),
    "Common/Marume": ("dom:rules", "D5 キー・区分・丸め・設定"),
    "Common/Settei": ("dom:rules", "D5 キー・区分・丸め・設定"),
    "Report/ChohyoHojo": ("dom:rpt-common", "D8 帳票共通"),
}


def domain_of(node_id):
    if node_id in DOMAINS:
        return DOMAINS[node_id]
    if node_id.startswith("Master/"):
        return ("dom:master", "D6 マスタ保守")
    if node_id.startswith("Shukka/"):
        return ("dom:shukka", "D7 出荷業務")
    if node_id.startswith("Report/Nonyusho") or node_id.startswith("Report/FrmNonyusho"):
        return ("dom:nonyusho", "D9 帳票:納入書")
    if node_id.startswith("Report/"):
        return ("dom:tanniryo", "D10 帳票:単位量一覧")
    raise KeyError(node_id)


def strip_comments(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return re.sub(r"//[^\n]*", "", text)


def strip_strings(text):
    text = re.sub(r'@"(?:[^"]|"")*"', '""', text)
    return re.sub(r'"(?:\\.|[^"\\\n])*"', '""', text)


def node_id_of(path):
    rel = os.path.relpath(path, SRC).replace("\\", "/")
    rel = rel[:-3]
    return rel


def list_files():
    files = []
    for dp, dns, fns in os.walk(SRC):
        dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for fn in fns:
            if fn.endswith(".cs"):
                files.append(os.path.join(dp, fn))
    return sorted(files)


def nonblank_lines(text):
    return sum(1 for ln in text.splitlines() if ln.strip())


def main():
    files = list_files()
    raw = {}
    for p in files:
        with open(p, encoding="utf-8-sig") as f:
            raw[p] = f.read()

    designer_loc = defaultdict(int)
    modules = {}  # id -> info
    for p in files:
        nid = node_id_of(p)
        if nid.endswith(".Designer"):
            designer_loc[nid[: -len(".Designer")]] += nonblank_lines(raw[p])
            continue
        modules[nid] = {"path": p, "text": raw[p], "loc": nonblank_lines(raw[p])}
    for base, loc in designer_loc.items():
        if base in modules:
            modules[base]["loc"] += loc

    # 型名 -> 宣言しているファイル(Designer は本体に畳む)
    type_files = defaultdict(set)
    decl = re.compile(r"\b(?:class|enum|struct|record|interface)\s+([A-Za-z_]\w*)")
    for p in files:
        nid = node_id_of(p)
        nid = nid[: -len(".Designer")] if nid.endswith(".Designer") else nid
        if nid not in modules:
            continue
        body = strip_strings(strip_comments(raw[p]))
        for m in decl.finditer(body):
            type_files[m.group(1)].add(nid)

    def primary(ids):
        return sorted(ids, key=lambda x: (len(x), x))[0]

    edges = set()
    # partial 辺
    for t, ids in type_files.items():
        if len(ids) > 1:
            pr = primary(ids)
            for other in ids:
                if other != pr:
                    edges.add((pr, other, "call"))

    # call 辺
    own_types = defaultdict(set)
    for t, ids in type_files.items():
        for i in ids:
            own_types[i].add(t)
    for nid, info in modules.items():
        body = strip_strings(strip_comments(info["text"]))
        for t, ids in type_files.items():
            if t in own_types[nid]:
                continue
            if re.search(r"(?<![.\w])" + re.escape(t) + r"\b", body):
                edges.add((nid, primary(ids), "call"))
        # 同じ型の Designer 以外のファイルからは自型参照を無視済み

    # データ辺
    table_re = r"\b((?:M|T)_[A-Z0-9_]+)\b"
    tables = set()
    for nid, info in modules.items():
        txt = strip_comments(info["text"])
        for m in re.finditer(table_re, txt):
            tables.add(m.group(1))
    write_pat = [
        r"INSERT\s+(?:OR\s+\w+\s+)?INTO\s+%s", r"UPDATE\s+%s", r"DELETE\s+FROM\s+%s",
        r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?%s", r"DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?%s",
        r"ALTER\s+TABLE\s+%s",
    ]
    read_pat = [r"\bFROM\s+%s", r"\bJOIN\s+%s"]
    realized = set()
    for nid, info in modules.items():
        txt = strip_comments(info["text"])
        for tb in tables:
            for pat in write_pat:
                if re.search(pat % re.escape(tb), txt, re.I):
                    edges.add((nid, "ds:" + tb, "write"))
                    realized.add(tb)
            for pat in read_pat:
                if re.search(pat % re.escape(tb), re.sub(r"DELETE\s+FROM", "DELETE_", txt, flags=re.I), re.I):
                    edges.add((nid, "ds:" + tb, "read"))
                    realized.add(tb)
    # 設定キー(M_SETTEI)を使うクラスはあるが、table の登場のみのものは辺にしない

    # ノード構築
    dom_children = defaultdict(list)
    dom_names = {}
    for nid, info in sorted(modules.items()):
        did, dname = domain_of(nid)
        dom_names[did] = dname
        dom_children[did].append({
            "id": nid, "name": os.path.basename(nid) + ".cs", "kind": "module",
            "language": "csharp", "loc": info["loc"],
            "file": os.path.relpath(info["path"], ROOT).replace("\\", "/"),
        })
    children = []
    for did in sorted(dom_names, key=lambda d: dom_names[d]):
        children.append({"id": did, "name": dom_names[did], "kind": "domain",
                         "children": dom_children[did]})
    ds_children = [{"id": "ds:" + t, "name": t, "kind": "datastore"} for t in sorted(realized)]
    children.append({"id": "dom:data", "name": "SQLite データ(shukka.db)", "kind": "domain",
                     "children": ds_children})

    ids = set(modules) | {c["id"] for c in ds_children}
    edge_list = [{"source": s, "target": t, "kind": k} for s, t, k in sorted(edges)
                 if s in ids and t in ids and s != t]

    entry = ["Program"]
    inbound = defaultdict(int)
    for e in edge_list:
        inbound[e["target"]] += 1
    dead = sorted(n for n in modules if inbound[n] == 0 and n not in entry)

    # 動的呼び出し
    dyn_pat = re.compile(r"Activator\.CreateInstance|Assembly\.|Type\.GetType|\.GetMethod\(|MethodInfo|System\.Reflection")
    dyn = []
    for nid, info in modules.items():
        for ln, line in enumerate(strip_comments(info["text"]).splitlines(), 1):
            if dyn_pat.search(line):
                dyn.append(f"{info['path'] and os.path.relpath(info['path'], SRC).replace(chr(92), '/')}:{ln}")

    # 観察用の集計
    writers = defaultdict(set)
    readers = defaultdict(set)
    for e in edge_list:
        if e["kind"] == "write":
            writers[e["target"]].add(e["source"])
        if e["kind"] == "read":
            readers[e["target"]].add(e["source"])
    in_counts = sorted(((inbound[n], n) for n in modules), reverse=True)[:5]
    master_to_report = [e for e in edge_list if e["source"].startswith("Master/")
                        and e["target"].startswith("Report/")]
    ds_summary = ", ".join(
        f"{t[3:]}(書込{len(writers[t])}/読込{len(readers[t])})" for t in sorted(writers))
    observations = [
        "入口は Program.Main のみ(DbInit.Init → FrmMenu)。画面はすべて FrmMenu の OpenForm<T>() が開く(ジェネリクス引数で静的に解決でき、動的ディスパッチではない)。",
        "被参照数の多いモジュール: " + ", ".join(f"{n}({c})" for c, n in in_counts) + "。ここが変更の影響範囲の中心。",
        "マスタ保守から帳票(単位量一覧)側への逆向き依存: "
        + ", ".join(f"{e['source']}→{e['target']}" for e in master_to_report) + "。",
        "データストアの書き込み元/読み込み元の数: " + ds_summary + "。",
        ("リフレクション等の動的呼び出しは検出なし(grep: Activator/Assembly/GetType/GetMethod/MethodInfo/Reflection。デリゲートの Invoke は除く)。"
         if not dyn else "動的呼び出し候補 " + str(len(dyn)) + " 件: " + ", ".join(dyn[:5])),
        "T_YOTEI_SHIJI への INSERT/UPDATE は DbInitSample(サンプル投入)にしかなく、画面側(FrmYotei)は DELETE のみ。読み取りは TanniryoCalc。画面から指示値を登録する経路は見当たらない。",
        "FrmYotei / FrmKeiyaku は SQL を画面クラスに直書きしており、DB アクセスの層分けが他の画面と不揃い。",
    ]

    topo = {
        "system": "legacy-shukka(生コン出荷管理)",
        "root": {"id": "sys", "name": "legacy-shukka", "kind": "system", "children": children},
        "edges": edge_list,
        "entryPoints": entry,
        "deadEnds": dead,
        "observations": observations,
        "flows": [],
    }
    flows_path = "analysis/legacy-shukka/flows.json"
    if os.path.exists(flows_path):
        with open(flows_path, encoding="utf-8") as f:
            topo["flows"] = json.load(f)
        valid = ids
        for fl in topo["flows"]:
            for st in fl["steps"]:
                bad = [n for n in st["nodes"] if n not in valid]
                assert not bad, f"flows.json に存在しない id: {bad}"
    desc_path = "analysis/legacy-shukka/descriptions.json"
    if os.path.exists(desc_path):
        with open(desc_path, encoding="utf-8") as f:
            descs = json.load(f)
        for dom in children:
            for leaf in dom["children"]:
                if leaf["id"] in descs:
                    leaf["description"] = descs[leaf["id"]]

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(topo, f, ensure_ascii=False, indent=1)

    # サマリ
    kinds = defaultdict(int)
    for e in edge_list:
        kinds[e["kind"]] += 1
    print(f"modules={len(modules)} datastores={len(ds_children)} edges={len(edge_list)} {dict(kinds)}")
    print("domains:")
    for d in children:
        print(f"  {d['name']}: {len(d['children'])} nodes")
    print("entry:", entry)
    print("deadEnds(入ってくる辺なし):", dead)
    print("dynamic call sites:", len(dyn))
    print("top inbound:", in_counts)
    print("tables:", sorted(realized))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
