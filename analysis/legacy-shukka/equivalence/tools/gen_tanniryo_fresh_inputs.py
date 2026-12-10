#!/usr/bin/env python3
"""単位量計量印字記録の新しい入力(fresh。開発用で使っていない入力)を作る。1 入力 1 ファイル(tanniryo-<種類>-fNN.json)。

    python gen_tanniryo_fresh_inputs.py <出力フォルダ = Report/fresh/inputs>

BUSINESS_RULES.md の RULE-007〜012 の例と境界値(四捨五入の 0.5、基準の境界、A が 0、容積割増なし、練量 0 のバッチなど)から作る。
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_tanniryo_dev_inputs import (  # noqa: E402
    K, bin_, case, dk, header, ht,
)


def mini_bins(keta_s=0, keta_w=1):
    return [bin_(8, 1, "セメント", 0, "C1"), bin_(7, 3, "水", keta_w, "W1"), bin_(4, 4, "細骨材", keta_s, "S1"),
            bin_(1, 5, "粗骨材", keta_s, "G1")]


KIJUN1 = {"1": "1", "2": "1", "3": "1", "4": "1", "5": "1", "6": "1"}
FILES = {}


def put(kind, n, cases):
    FILES["tanniryo-%s-f%02d.json" % (kind, n)] = cases


# F01 RULE-007: 細骨材 800 に表面水 5%、粗骨材 900 は空欄(0%)、水 170 → 840 / 900 / 130
put("keisan", 1, [case("F01", header(seizo="2.00", warimashi="1.000"), mini_bins(),
                       [ht(8, "300"), ht(7, "170.0"), ht(4, "800"), ht(1, "900")],
                       [dk(1, 8, "1.00", "300", "300"), dk(1, 7, "1.00", "130.0", "130.0"), dk(1, 4, "1.00", "840", "841", "5.0"),
                        dk(1, 1, "1.00", "900", "899", None)], KIJUN1, 1)])
# F02 RULE-008: 計量値 1680 / 練量 2.0 / 表面水 5% / 割増 1.015 / 桁 0 → q 840、s 800、u 788.177…、v 788
put("keisan", 2, [case("F02", header(seizo="2.0", warimashi="1.015"), mini_bins(),
                       [ht(8, "300"), ht(7, "170.0"), ht(4, "800"), ht(1, "900")],
                       [dk(1, 8, "2.0", "609", "610"), dk(1, 7, "2.0", "300.0", "301.2"), dk(1, 4, "2.0", "1680", "1680", "5.0"),
                        dk(1, 1, "2.0", "1800", "1798")], KIJUN1, 2)])
# F03 RULE-009: v=788(2.0 m3)と 790(1.0 m3)の加重平均 788.667 → 789
put("keisan", 3, [case("F03", header(seizo="3.0", warimashi="1.000"), mini_bins(),
                       [ht(4, "788")],
                       [dk(1, 4, "2.0", "1576", "1576", "0.0"), dk(2, 4, "1.0", "790", "790", "0.0")], KIJUN1, 0)])
# F04 RULE-010: 計画 300 / 指示なし / 割増 1.018 / 練量 2.00 / 桁 0 → 305.4 → 305、610
put("keisan", 4, [case("F04", header(seizo="2.00", warimashi="1.018"), mini_bins(), [ht(8, "300")],
                       [dk(1, 8, "2.00", "610", "610")], KIJUN1, 0)])
# F05 RULE-011: セメント設定値計 1200 / 製造量 2.0 / 割増 1.0 → A = 600.0。細骨材は 2 本で計の列
put("keisan", 5, [case("F05", header(seizo="2.0", warimashi="1.0"),
                       [bin_(8, 1, "C", 0, "C1"), bin_(4, 4, "S1", 0, "S1"), bin_(5, 4, "S2", 0, "S2")],
                       [ht(8, "600"), ht(4, "400"), ht(5, "300")],
                       [dk(1, 8, "1.0", "600", "603"), dk(1, 4, "1.0", "400", "397"), dk(1, 5, "1.0", "300", "305"),
                        dk(2, 8, "1.0", "600", "597"), dk(2, 4, "1.0", "400", "404"), dk(2, 5, "1.0", "300", "296")], KIJUN1, 2)])
# F06 RULE-012: A=300.0、B=303.0、基準 ±1% → 差 +1%(境界は含む)。基準 0.99 なら不合格、差は丸めた後の値で判定(1.4 → 1)
put("keisan", 6, [case("F06", header(seizo="1.0", warimashi="1.0"),
                       [bin_(8, 1, "C", 0, "C1"), bin_(9, 2, "F", 0, "F1"), bin_(7, 3, "W", 1, "W1"), bin_(11, 6, "AE", 2, "AE1")],
                       [ht(8, "300"), ht(9, "100"), ht(7, "150.0"), ht(11, "3.00")],
                       [dk(1, 8, "1.0", "300", "303"), dk(1, 9, "1.0", "100", "101.4"), dk(1, 7, "1.0", "150.0", "148.5"),
                        dk(1, 11, "1.0", "3.00", "3.03")],
                       {"1": "1", "2": "1", "3": "0.99", "4": "1", "5": "1", "6": "1"}, 0)])
# F07 四捨五入の境界: 100.5 → 101、-2.5 → -3(0 から離れる向き)、0.25(桁 1)→ 0.3
put("keisan", 7, [case("F07", header(seizo="1.0", warimashi="1.000"),
                       [bin_(8, 1, "C", 0, "C1"), bin_(4, 4, "S1", 0, "S1"), bin_(7, 3, "W", 1, "W1")],
                       [ht(8, "100.5"), ht(4, "-2.5"), ht(7, "0.25")],
                       [dk(1, 8, "1.0", "100.5", "100.5"), dk(1, 4, "1.0", "-2.5", "-2.5", "0.0"), dk(1, 7, "1.0", "0.25", "0.25")], KIJUN1, 1)])
# F08 A が 0(設定値 0)、B はある → 差は出さない
put("keisan", 8, [case("F08", header(seizo="2.0", warimashi="1.015"), mini_bins(), [ht(8, "300"), ht(7, "170.0")],
                       [dk(1, 8, "2.0", "0", "610"), dk(1, 7, "2.0", "0.0", "340.0")], KIJUN1, 1)])
# F09 容積割増なし(null)の逆算: q と t は出て u・v は空欄。〔A〕〔B〕は出ない
put("keisan", 9, [case("F09", header(seizo="2.0", warimashi=None), mini_bins(), [ht(8, "300"), ht(4, "800")],
                       [dk(1, 8, "2.0", "610", "610"), dk(1, 4, "2.0", "1600", "1612", "3.5")], KIJUN1, 1)])
# F10 練量が 0・null のバッチは加重平均に入れない
put("keisan", 10, [case("F10", header(seizo="3.0", warimashi="1.015"), mini_bins(), [ht(8, "300")],
                        [dk(1, 8, "2.0", "609", "611"), dk(2, 8, "0", "300", "999"), dk(3, 8, None, "300", "888"), dk(4, 8, "1.0", "305", "306")], KIJUN1, 0)])
# F11 表面水が多く、水の補正が負になる
put("keisan", 11, [case("F11", header(seizo="1.0", warimashi="1.000"), mini_bins(), [ht(7, "100.0"), ht(4, "800"), ht(1, "900")],
                        [dk(1, 7, "1.0", "-70.0", "-65.5"), dk(1, 4, "1.0", "920", "921", "15.0"), dk(1, 1, "1.0", "990", "985", "10.0")], KIJUN1, 2)])
# F12 ビンの使用外・あふれ・混和材の連結
put("binretsu", 12, [
    {"id": "F12a", "fn": "binRetsu", "bins": [bin_(2, 2, "F1", 0, "F1"), bin_(3, 2, "F2", 0, "F2"), bin_(5, 2, "F3", 0, "F3"), bin_(9, 4, "S", 0, "S1", False)],
     "haigo": [5, 3, 2, 9], "tsuika": [7]},
    {"id": "F12b", "fn": "binRetsu", "bins": [bin_(1, 6, "A", 2, "A1"), bin_(2, 6, "B", 2, "A2"), bin_(3, 6, "C", 2, "A3"), bin_(4, 6, "D", 2, "A4")],
     "haigo": [4, 3], "tsuika": [2, 1]},
])

# F13 差の桁 2、基準 0.05、指示配合値あり(DB を変える)。A05301(2026-12-04 003-01-01)
put("sakusei-sql", 13, [{"id": "F13", "sql": [
    "UPDATE M_SETTEI SET SETTEI_CHI='2' WHERE SETTEI_KEY='GOSA_INJI_KETA'",
    "UPDATE M_SETTEI SET SETTEI_CHI='0.05' WHERE SETTEI_KEY='HANTEI_KIJUN_1'",
    "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES ('2026-12-04', 3, 1, 8, '355.5')",
    "INSERT INTO T_YOTEI_SHIJI (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO, SHIJI_RYO) VALUES ('2026-12-04', 3, 1, 7, '172.25')"],
    "key": K("2026-12-04", 3, 1, 2)}])
# F14 ビン 6(山砂)を使用外、桁 1、動荷重の欠けたバッチ(2026-12-03 001-01-03)
put("sakusei-sql", 14, [{"id": "F14", "sql": [
    "UPDATE M_BIN SET SHIYO_FLG=0 WHERE BIN_NO=6", "UPDATE M_BIN SET KEIRYO_KETA=1 WHERE BIN_NO IN (4,5)",
    "DELETE FROM T_DOKAJU WHERE SHUKKA_BI='2026-12-03' AND SHUKKA_NO=1 AND EDABAN=1 AND RUIKEI_DAISU=3 AND BATCH_NO=2 AND BIN_NO IN (1, 8)"],
    "key": K("2026-12-03", 1, 1, 3)}])
# F15 Format の境界(2.675 は decimal なら 2.68、-0.45 など)
put("format", 15, [{"id": "F15a", "fn": "suchi", "value": "2.675", "keta": 2}, {"id": "F15b", "fn": "suchi", "value": "-0.45", "keta": 1},
                   {"id": "F15c", "fn": "sa", "value": "0.0049", "keta": 2}, {"id": "F15d", "fn": "sa", "value": "-0.0049", "keta": 2},
                   {"id": "F15e", "fn": "sa", "value": "0.4999", "keta": 0}, {"id": "F15f", "fn": "kijun", "value": "0.35"},
                   {"id": "F15g", "fn": "kijun", "value": "12.3450"}, {"id": "F15h", "fn": "gohi", "value": False}])
# F16 伝票の一覧: 出荷日の範囲と出荷No の上下限
put("list", 16, [{"id": "F16a", "from": "2026-12-03", "to": "2026-12-04", "noFrom": "002-02", "noTo": "003"},
                 {"id": "F16b", "from": "2026-12-01", "to": "2026-12-04", "noFrom": "001-02-03", "noTo": "002-01-01"},
                 {"id": "F16c", "from": "2026-12-04", "to": "2026-12-07", "noFrom": "003", "noTo": "003-01-01"}])


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name, data in FILES.items():
        with open(os.path.join(out, name), "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(len(FILES), "files")


if __name__ == "__main__":
    main()
