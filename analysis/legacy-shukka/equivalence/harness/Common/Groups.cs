using System.Text.Json;
using LegacyShukka.Common;
using LegacyShukka.Master;

namespace EquivHarness;

/// <summary>グループ名 → ケースの処理</summary>
public static class Groups
{
    public static Func<JsonElement, object?> Get(string group)
    {
        return group switch
        {
            "marume" => Marume_,
            "nyuryoku" => Nyuryoku,
            "shukkaKey" => ShukkaKey_,
            "zairyoKbn" => ZairyoKbn_,
            "gamenUtil" => GamenUtil_,
            "haigoHanei" => HaigoHanei_,
            "db" => DbSteps.Run,
            _ => throw new InvalidOperationException("unknown group: " + group),
        };
    }

    private static object? Marume_(JsonElement c)
    {
        decimal? v = Program.Dec(c.GetProperty("value"));
        int keta = Program.Int(c, "keta");
        // null は null 許容の版、値があるときは decimal の版を呼ぶ(両方を調べる)
        return v == null ? Program.Dstr(Marume.Round(v, keta)) : Program.Dstr(Marume.Round(v.Value, keta));
    }

    private static object? Nyuryoku(JsonElement c)
    {
        string fn = Program.Str(c, "fn")!;
        string Text() => Program.Str(c, "text")!;
        return fn switch
        {
            "isHissu" => NyuryokuCheck.IsHissu(Text()),
            "isKetaNai" => NyuryokuCheck.IsKetaNai(Text(), Program.Int(c, "max")),
            "isSuchi" => NyuryokuCheck.IsSuchi(Text(), Program.Int(c, "seisu"), Program.Int(c, "shosu")),
            "isSeisu" => NyuryokuCheck.IsSeisu(Text(), Program.Int(c, "keta")),
            "isDate" => NyuryokuCheck.IsDate(Text()),
            "isTime" => NyuryokuCheck.IsTime(Text()),
            "isCode" => NyuryokuCheck.IsCode(Text()),
            "toDecimal" => Program.Dstr(NyuryokuCheck.ToDecimal(Text())),
            "toDecimalOrNull" => Program.Dstr(NyuryokuCheck.ToDecimalOrNull(Text())),
            "toInt" => NyuryokuCheck.ToInt(Text()),
            "toIntOrNull" => NyuryokuCheck.ToIntOrNull(Text()),
            "ketaFormat" => NyuryokuCheck.KetaFormat(Program.Int(c, "keta")),
            "getShosuKeta" => NyuryokuCheck.GetShosuKeta(Program.Dec(c.GetProperty("value"))),
            "getHyojiKeta" => NyuryokuCheck.GetHyojiKeta(Program.Dec(c.GetProperty("value")), Program.Int(c, "keta")),
            "formatSuchi" => NyuryokuCheck.FormatSuchi(Program.Dec(c.GetProperty("value")), Program.Int(c, "keta")),
            _ => throw new InvalidOperationException("unknown fn: " + fn),
        };
    }

    private static Obj YoteiShape(YoteiKey k)
    {
        return new Obj().Add("shukkaBi", k.ShukkaBi).Add("shukkaNo", k.ShukkaNo).Add("edaban", k.Edaban).Add("bangou", k.Bangou);
    }

    private static Obj DenpyoShape(DenpyoKey k)
    {
        return new Obj().Add("shukkaBi", k.ShukkaBi).Add("shukkaNo", k.ShukkaNo).Add("edaban", k.Edaban)
            .Add("ruikeiDaisu", k.RuikeiDaisu).Add("bangou", k.Bangou).Add("denpyoNo", k.DenpyoNo)
            .Add("hyoji", k.Hyoji).Add("yoteiBangou", k.Yotei.Bangou);
    }

    private static object? ShukkaKey_(JsonElement c)
    {
        string fn = Program.Str(c, "fn")!;
        switch (fn)
        {
            case "formatBangou":
                return YoteiKey.FormatBangou(Program.Int(c, "no"), Program.Int(c, "edaban"));
            case "yoteiParse":
            {
                YoteiKey? k = YoteiKey.Parse(Program.Str(c, "shukkaBi")!, Program.Str(c, "bangou"));
                return k == null ? null : YoteiShape(k);
            }
            case "denpyoParse":
            {
                DenpyoKey? k = DenpyoKey.Parse(Program.Str(c, "shukkaBi")!, Program.Str(c, "bangou"));
                return k == null ? null : DenpyoShape(k);
            }
            case "denpyoMake":
            {
                var y = new YoteiKey(Program.Str(c, "shukkaBi")!, Program.Int(c, "no"), Program.Int(c, "edaban"));
                return DenpyoShape(DenpyoKey.Of(y, Program.Int(c, "ruikei")));
            }
            case "sql":
            {
                string a = Program.Str(c, "a")!;
                string b = Program.Str(c, "b")!;
                return new Obj()
                    .Add("yoteiWhereConst", YoteiKey.WHERE).Add("denpyoWhereConst", DenpyoKey.WHERE)
                    .Add("yoteiWhere", YoteiKey.Where(a)).Add("yoteiOn", YoteiKey.On(a, b)).Add("yoteiBangouSql", YoteiKey.BangouSql(a))
                    .Add("denpyoWhere", DenpyoKey.Where(a)).Add("denpyoOn", DenpyoKey.On(a, b))
                    .Add("denpyoBangouSql", DenpyoKey.BangouSql(a)).Add("denpyoHyojiSql", DenpyoKey.HyojiSql(a));
            }
            case "constants":
                return new Obj().Add("shukkaNoMax", YoteiKey.SHUKKA_NO_MAX).Add("edabanMax", YoteiKey.EDABAN_MAX);
            default:
                throw new InvalidOperationException("unknown fn: " + fn);
        }
    }

    private static object? ZairyoKbn_(JsonElement c)
    {
        if (c.TryGetProperty("fn", out JsonElement fn) && fn.GetString() == "constants")
        {
            return new Obj().Add("max", ZairyoKbn.Max).Add("min", Settei.ZAIRYO_KBN_MIN).Add("settMax", Settei.ZAIRYO_KBN_MAX);
        }
        int kbn = Program.Int(c, "kbn");
        return new Obj().Add("mei", ZairyoKbn.GetMei(kbn)).Add("kigo", ZairyoKbn.GetKigo(kbn)).Add("isKotsuzai", ZairyoKbn.IsKotsuzai(kbn));
    }

    private static object? GamenUtil_(JsonElement c)
    {
        string fn = Program.Str(c, "fn")!;
        switch (fn)
        {
            case "suchiKetaSetsumei":
                return GamenUtil.SuchiKetaSetsumei(Program.Int(c, "seisu"), Program.Int(c, "shosu"));
            case "toHizuke":
            {
                DateTime? d = GamenUtil.ToHizuke(Program.Str(c, "value"));
                return d == null ? null : GamenUtil.ToHizukeMojiretsu(d.Value);
            }
            case "getKyoyoShosuKeta":
            {
                var cell = new System.Windows.Forms.DataGridViewTextBoxCell { Tag = Program.Str(c, "tag") };
                return GamenUtil.GetKyoyoShosuKeta(cell, Program.Str(c, "text")!, Program.Int(c, "keta"));
            }
            default:
                throw new InvalidOperationException("unknown fn: " + fn);
        }
    }

    // ---- Master/HaigoHanei ----

    private static List<HaigoHanei.HaneiNyuryoku> Bins(JsonElement arr)
    {
        return arr.EnumerateArray().Select(b => new HaigoHanei.HaneiNyuryoku(
            Program.Int(b, "binNo"), Program.Int(b, "kbn"), Program.Int(b, "keta"),
            Program.Dec(b.GetProperty("hiritsu")), Program.Dec(b.GetProperty("haigoRyo")))).ToList();
    }

    private static List<object?> KekkaOut(IReadOnlyList<HaigoHanei.HaneiKekka> kekka)
    {
        return kekka.Select(k => (object?)new Obj().Add("binNo", k.BinNo).Add("tanniRyo", Program.Dstr(k.TanniRyo))).ToList();
    }

    private static List<object?> HenkoOut(IReadOnlyList<HaigoHanei.HaneiHenko> henko)
    {
        return henko.Select(h => (object?)new Obj().Add("binNo", h.BinNo).Add("mae", Program.Dstr(h.Mae)).Add("ato", Program.Dstr(h.Ato))).ToList();
    }

    private static Obj HaneiOut(string? err, IReadOnlyList<HaigoHanei.HaneiKekka> kekka)
    {
        return err != null
            ? new Obj().Add("ok", false).Add("message", err)
            : new Obj().Add("ok", true).Add("kekka", KekkaOut(kekka));
    }

    private static object? HaigoHanei_(JsonElement c)
    {
        string fn = Program.Str(c, "fn")!;
        var bins = Bins(c.GetProperty("bins"));
        switch (fn)
        {
            case "hanei":
            {
                string? err = HaigoHanei.Hanei(bins, out var kekka);
                return HaneiOut(err, kekka);
            }
            case "kakunin":
            {
                var kekka = c.GetProperty("kekka").EnumerateArray()
                    .Select(k => new HaigoHanei.HaneiKekka(Program.Int(k, "binNo"), Program.Dec(k.GetProperty("tanniRyo")))).ToList();
                var hyoji = c.GetProperty("hyoji").EnumerateArray().Select(Program.Dec).ToList();
                return HenkoOut(HaigoHanei.GetKakuninGyo(bins, hyoji, kekka));
            }
            case "haneiKakunin":
            {
                string? err = HaigoHanei.Hanei(bins, out var kekka);
                var hyoji = c.GetProperty("hyoji").EnumerateArray().Select(Program.Dec).ToList();
                return new Obj().Add("hanei", HaneiOut(err, kekka))
                    .Add("kakunin", err != null ? null : HenkoOut(HaigoHanei.GetKakuninGyo(bins, hyoji, kekka)));
            }
            default:
                throw new InvalidOperationException("unknown fn: " + fn);
        }
    }
}
