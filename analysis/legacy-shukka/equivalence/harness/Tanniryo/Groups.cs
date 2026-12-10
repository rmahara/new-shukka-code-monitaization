using System.Globalization;
using System.Text.Json;
using LegacyShukka.Common;
using LegacyShukka.Report;

namespace Tanniryo;

/// <summary>入力 JSON(JsonElement)の読み取り。decimal は文字列(または数値)から InvariantCulture で読む</summary>
internal static class In
{
    public static string? S(JsonElement e, string name)
        => e.TryGetProperty(name, out var p) && p.ValueKind != JsonValueKind.Null ? p.GetString() : null;

    public static decimal? D(JsonElement e, string name)
    {
        if (!e.TryGetProperty(name, out var p) || p.ValueKind == JsonValueKind.Null)
        {
            return null;
        }
        string text = p.ValueKind == JsonValueKind.String ? p.GetString()! : p.GetRawText();
        return decimal.Parse(text, NumberStyles.Float, CultureInfo.InvariantCulture);
    }

    public static int? I(JsonElement e, string name)
        => e.TryGetProperty(name, out var p) && p.ValueKind != JsonValueKind.Null ? p.GetInt32() : null;

    public static bool B(JsonElement e, string name)
        => e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.True;

    public static bool? BN(JsonElement e, string name)
        => !e.TryGetProperty(name, out var p) || p.ValueKind == JsonValueKind.Null ? null : p.ValueKind == JsonValueKind.True;

    public static List<int> Ints(JsonElement e, string name)
        => e.GetProperty(name).EnumerateArray().Select(x => x.GetInt32()).ToList();

    public static BinJoho Bin(JsonElement b)
        => new(I(b, "binNo")!.Value, I(b, "zairyoKbn")!.Value, S(b, "zairyoMei") ?? "", I(b, "keiryoKeta")!.Value, B(b, "shiyo"), S(b, "binKigo") ?? "");

    public static DenpyoKey Key(JsonElement k)
        => new(S(k, "shukkaBi") ?? "", I(k, "shukkaNo")!.Value, I(k, "edaban")!.Value, I(k, "ruikeiDaisu")!.Value);

    public static TanniryoNyuryoku Nyuryoku(JsonElement c)
    {
        JsonElement h = c.GetProperty("header");
        var header = new TanniryoHeader(S(h, "shukkaBi") ?? "", S(h, "shukkaNo") ?? "", S(h, "sekoshaMei") ?? "", S(h, "genbaMei") ?? "",
            S(h, "haigoNo") ?? "", S(h, "yobikata") ?? "", S(h, "shaBan") ?? "", D(h, "seizoRyo"), I(h, "ruikeiDaisu"),
            S(h, "hatsuJikoku") ?? "", D(h, "yosekiWarimashi"));
        var bins = c.GetProperty("bins").EnumerateArray().Select(Bin).ToList();
        var haigo = c.GetProperty("haigoTanni").EnumerateArray()
            .Select(x => new HaigoTanniJoho(I(x, "binNo")!.Value, D(x, "tanniRyo"), D(x, "shijiRyo"))).ToList();
        var dokaju = c.GetProperty("dokaju").EnumerateArray()
            .Select(x => new DokajuJoho(I(x, "batchNo")!.Value, I(x, "binNo")!.Value, D(x, "neriRyo"), D(x, "setteiChi"), D(x, "keiryoChi"),
                D(x, "hyomensuiRitsu"), S(x, "keiryoJikoku") ?? "")).ToList();
        var kijun = new Dictionary<int, decimal>();
        foreach (var p in c.GetProperty("hanteiKijun").EnumerateObject())
        {
            kijun[int.Parse(p.Name, CultureInfo.InvariantCulture)] = decimal.Parse(p.Value.GetString()!, NumberStyles.Float, CultureInfo.InvariantCulture);
        }
        return new TanniryoNyuryoku(header, bins, haigo, dokaju, kijun, I(c, "gosaInjiKeta")!.Value);
    }
}

/// <summary>結果の JSON(キーの順は TypeScript 側 runners/tanniryo.equiv.test.ts と同じ)</summary>
internal static class Out
{
    public static string? D(decimal? v) => v is null ? null : Json.Canon(v);

    public static List<string?> Dl(IReadOnlyList<decimal?> l) => l.Select(D).ToList();

    public static List<O> Bt(IReadOnlyList<TanniryoBatchGyo> l)
        => l.Select(b => new O { { "batchNo", b.BatchNo }, { "neriRyo", D(b.NeriRyo) }, { "atai", Dl(b.Atai) } }).ToList();

    public static O Header(TanniryoHeader h) => new()
    {
        { "shukkaBi", h.ShukkaBi }, { "shukkaNo", h.ShukkaNo }, { "sekoshaMei", h.SekoshaMei }, { "genbaMei", h.GenbaMei },
        { "haigoNo", h.HaigoNo }, { "yobikata", h.Yobikata }, { "shaBan", h.ShaBan }, { "seizoRyo", D(h.SeizoRyo) },
        { "ruikeiDaisu", h.RuikeiDaisu }, { "hatsuJikoku", h.HatsuJikoku }, { "yosekiWarimashi", D(h.YosekiWarimashi) },
        { "denpyoNo", h.DenpyoNo },
    };

    public static O Retsu(TanniryoRetsuJoho r) => new()
    {
        { "index", r.Index }, { "binNo", r.BinNo }, { "zairyoKbn", r.ZairyoKbn }, { "midashi", r.Midashi }, { "isKei", r.IsKei },
        { "shiyo", r.Shiyo }, { "keiryoKeta", r.KeiryoKeta }, { "binKigo", r.BinKigo },
    };

    public static O Inji(TanniryoInjiGyo g) => new()
    {
        { "shubetsu", g.Shubetsu.ToString() }, { "daimidashi", g.Daimidashi }, { "shomidashi", g.Shomidashi }, { "batchNo", g.BatchNo },
        { "atai", g.Atai.ToList() }, { "tanni", g.Tanni }, { "isKetsugo", g.IsKetsugo },
    };

    public static O Ketsugo(TanniryoKetsugo k) => new() { { "kaishi", k.Kaishi }, { "su", k.Su }, { "keiRetsu", k.KeiRetsu } };

    /// <summary>丸めた値・表示に出る値(全体)。印字行(ToInjiGyo と、基準印字オフの行数)も含む</summary>
    public static O Kekka(TanniryoKekka k)
    {
        var on = TanniryoPrint.GetInjiGyo(k, true);
        var off = TanniryoPrint.GetInjiGyo(k, false);
        return new O
        {
            { "header", Header(k.Header) },
            { "retsu", k.Retsu.Select(Retsu).ToList() },
            { "hyojiRetsu", k.HyojiRetsu.Select(r => r.Index).ToList() },
            { "batchJikoku", k.BatchJikoku.ToList() },
            { "haigoKeikakuChi", Dl(k.HaigoKeikakuChi) },
            { "shukkaShijiChi", Dl(k.ShukkaShijiChi) },
            { "junsanMarume", Dl(k.JunsanMarume) },
            { "hyomensuiRitsu", Bt(k.HyomensuiRitsu) },
            { "junsanSetteiChi", Bt(k.JunsanSetteiChi) },
            { "setteiChi", Bt(k.SetteiChi) },
            { "tanniA", Dl(k.TanniA) },
            { "keiryoChi", Bt(k.KeiryoChi) },
            { "keiryoKei", Dl(k.KeiryoKei) },
            { "tanniB", Dl(k.TanniB) },
            { "sa", Dl(k.Sa) },
            { "hanteiKijun", Dl(k.HanteiKijun) },
            { "gohi", k.Gohi.ToList() },
            { "gyakuMarume", Bt(k.GyakuMarume) },
            { "gyakuMarume2", Bt(k.GyakuMarume2) },
            { "gyakusanHaigoChi", Dl(k.GyakusanHaigoChi) },
            { "gosaInjiKeta", k.GosaInjiKeta },
            { "keikoku", k.Keikoku.ToList() },
            { "ketsugoHani", k.KetsugoHani.Select(Ketsugo).ToList() },
            { "inji", k.ToInjiGyo().Select(Inji).ToList() },
            { "injiGyoSu", new O { { "kijunOn", on.Count }, { "kijunOff", off.Count } } },
        };
    }

    /// <summary>丸める前の途中の値(decimal の桁数・29 桁目の除算が出る値)</summary>
    public static O KekkaRaw(TanniryoKekka k) => new()
    {
        { "yosekiHosho", Dl(k.YosekiHosho) },
        { "hyomensuiHoseiChi", Bt(k.HyomensuiHoseiChi) },
        { "hyomensuiHosei", Bt(k.HyomensuiHosei) },
        { "yoryoHenko", Bt(k.YoryoHenko) },
        { "setteiTanni", Bt(k.SetteiTanni) },
        { "gyakuYoryoHenko", Bt(k.GyakuYoryoHenko) },
        { "gyakuHyomensuiHoseiChi", Bt(k.GyakuHyomensuiHoseiChi) },
        { "gyakuHyomensuiHosei", Bt(k.GyakuHyomensuiHosei) },
        { "gyakuYosekiHosho", Bt(k.GyakuYosekiHosho) },
    };
}

/// <summary>1 ケースの処理。(通常の結果, 丸める前の値の結果 または null)を返す</summary>
internal static class Groups
{
    public static string TemplateDb = "";
    public static string WorkDir = "";

    public static (object?, object?) Keisan(JsonElement c)
    {
        TanniryoKekka k = TanniryoCalc.Keisan(In.Nyuryoku(c));
        return (Out.Kekka(k), Out.KekkaRaw(k));
    }

    public static (object?, object?) Sakusei(JsonElement c)
    {
        DbAccess.DbPath = TemplateDb;
        TanniryoKekka k = TanniryoCalc.Sakusei(In.Key(c.GetProperty("key")));
        return (Out.Kekka(k), Out.KekkaRaw(k));
    }

    /// <summary>サンプル DB の写しに SQL を流してから Sakusei</summary>
    public static (object?, object?) SakuseiSql(JsonElement c)
    {
        string path = Path.Combine(WorkDir, "case-" + Guid.NewGuid().ToString("N") + ".db");
        File.Copy(TemplateDb, path);
        try
        {
            DbAccess.DbPath = path;
            foreach (JsonElement sql in c.GetProperty("sql").EnumerateArray())
            {
                DbAccess.Execute(sql.GetString()!);
            }
            TanniryoKekka k = TanniryoCalc.Sakusei(In.Key(c.GetProperty("key")));
            return (Out.Kekka(k), Out.KekkaRaw(k));
        }
        finally
        {
            DbAccess.DbPath = TemplateDb;
            File.Delete(path);
        }
    }

    public static (object?, object?) Format(JsonElement c)
    {
        string fn = In.S(c, "fn")!;
        object? r = fn switch
        {
            "suchi" => TanniryoCalc.FormatSuchi(In.D(c, "value"), In.I(c, "keta")!.Value),
            "sa" => TanniryoCalc.FormatSa(In.D(c, "value"), In.I(c, "keta")!.Value),
            "kijun" => TanniryoCalc.FormatKijun(In.D(c, "value")),
            "gohi" => TanniryoCalc.FormatGohi(In.BN(c, "value")),
            _ => throw new ArgumentException(fn),
        };
        return (r, null);
    }

    public static (object?, object?) List(JsonElement c)
    {
        DbAccess.DbPath = TemplateDb;
        var list = TanniryoCalc.GetDenpyoList(In.S(c, "from")!, In.S(c, "to")!, In.S(c, "noFrom"), In.S(c, "noTo"));
        return (new O { { "count", list.Count }, { "keys", list.Select(k => k.ShukkaBi + " " + k.Bangou).ToList() } }, null);
    }

    public static (object?, object?) BinRetsu(JsonElement c)
    {
        string fn = In.S(c, "fn")!;
        switch (fn)
        {
            case "binRetsu":
            {
                var bins = c.GetProperty("bins").EnumerateArray().Select(In.Bin).ToList();
                var haigo = In.Ints(c, "haigo");
                BinRetsuTaio t = c.TryGetProperty("tsuika", out var ts) && ts.ValueKind != JsonValueKind.Null
                    ? TanniryoCalc.GetBinRetsu(bins, haigo, In.Ints(c, "tsuika"))
                    : TanniryoCalc.GetBinRetsu(bins, haigo);
                var mei = TanniryoCalc.GetBinRetsuMei(bins, haigo);
                return (new O
                {
                    { "retsu", t.Retsu.OrderBy(x => x.Key).Select(x => new List<int> { x.Key, x.Value }).ToList() },
                    { "afure", t.AfureBinNo.ToList() },
                    { "mei", mei.OrderBy(x => x.Key).Select(x => new List<object> { x.Key, x.Value }).ToList() },
                }, null);
            }
            case "retsuMei":
                return (Enumerable.Range(0, TanniryoCalc.RETSU_SU).Select(TanniryoCalc.GetRetsuMei).ToList(), null);
            case "retsuMeiAt":
                return (TanniryoCalc.GetRetsuMei(In.I(c, "retsu")!.Value), null);
            case "binSuMax":
                return (TanniryoCalc.GetBinSuMax(In.I(c, "kbn")!.Value), null);
            case "ketsugo":
            {
                var retsu = c.GetProperty("retsu").EnumerateArray()
                    .Select(r => new TanniryoRetsuJoho(In.I(r, "index")!.Value, In.I(r, "binNo"), In.I(r, "zairyoKbn")!.Value, In.S(r, "midashi") ?? "",
                        In.B(r, "isKei"), In.B(r, "shiyo"), In.I(r, "keiryoKeta")!.Value, In.S(r, "binKigo") ?? "")).ToList();
                return (TanniryoCalc.MakeKetsugoHani(retsu).Select(Out.Ketsugo).ToList(), null);
            }
            default:
                throw new ArgumentException(fn);
        }
    }
}
