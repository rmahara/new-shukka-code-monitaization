using System.Globalization;
using System.Text;
using System.Text.Json;
using LegacyShukka.Common;
using LegacyShukka.Report;

// 納入書のデータの新旧比較(.NET 側)。使い方: Nonyusho <入力.json> <出力.json> [<入力.json> <出力.json> ...]
// 入力・出力の形は PROTOCOL.md と runners/nonyusho.equiv.test.ts(同じ形で書く)を参照。日本語は JSON ファイル経由で受け渡す。
internal static class Program
{
    private static string _tmp = "";
    private static string _template = "";

    private static int Main(string[] args)
    {
        if (args.Length == 0 || args.Length % 2 != 0)
        {
            Console.Error.WriteLine("usage: Nonyusho <in.json> <out.json> [<in.json> <out.json> ...]");
            return 2;
        }
        _tmp = Path.Combine(Path.GetTempPath(), "nonyusho-equiv-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(_tmp);
        try
        {
            _template = Path.Combine(_tmp, "template.db");
            DbAccess.DbPath = _template;
            DbInit.Init(); // レガシーの DbInit / DbInitSample でサンプル DB を作る
            for (int i = 0; i < args.Length; i += 2)
            {
                RunFile(args[i], args[i + 1]);
            }
            return 0;
        }
        finally
        {
            try { Directory.Delete(_tmp, true); } catch (IOException) { /* 使い捨て。残っても次回は別名 */ }
        }
    }

    private static void RunFile(string inPath, string outPath)
    {
        using JsonDocument doc = JsonDocument.Parse(File.ReadAllText(inPath, new UTF8Encoding(false)));
        var results = new List<object?>();
        foreach (JsonElement c in doc.RootElement.EnumerateArray())
        {
            results.AddRange(RunCase(c));
        }
        var sb = new StringBuilder();
        Json.Write(sb, results, 0);
        sb.Append('\n');
        File.WriteAllText(outPath, sb.ToString(), new UTF8Encoding(false));
        Console.WriteLine(outPath + ": " + results.Count + " results");
    }

    private static List<object?> RunCase(JsonElement c)
    {
        string id = c.GetProperty("id").GetString()!;
        string type = c.GetProperty("type").GetString()!;
        var list = new List<object?>();
        try
        {
            switch (type)
            {
                case "denpyo":
                    PrepareDb(c);
                    list.Add(Ok(id, Haki(NonyushoData.Sakusei(ReadKey(c.GetProperty("key"))))));
                    break;
                case "denpyo-all":
                    PrepareDb(c);
                    foreach (DenpyoKey k in AllKeys())
                    {
                        string sub = id + "/" + k.ShukkaBi + "/" + k.ShukkaNo.ToString("000", CultureInfo.InvariantCulture) + "-" +
                                     k.Edaban.ToString("00", CultureInfo.InvariantCulture) + "/" + k.RuikeiDaisu.ToString(CultureInfo.InvariantCulture);
                        list.Add(Guard(sub, () => Haki(NonyushoData.Sakusei(k))));
                    }
                    break;
                case "denpyo-msg":
                    PrepareDb(c);
                    list.Add(Ok(id, Msg(ReadKey(c.GetProperty("key")))));
                    break;
                default:
                    list.Add(Guard(id, () => RunPure(type, c)));
                    break;
            }
        }
        catch (Exception e)
        {
            list.Add(Err(id, e));
        }
        return list;
    }

    private static object? Guard(string id, Func<object?> f)
    {
        try { return Ok(id, f()); }
        catch (Exception e) { return Err(id, e); }
    }

    private static Obj Ok(string id, object? result) => new() { { "id", id }, { "result", result } };

    private static Obj Err(string id, Exception e) => new() { { "id", id }, { "error", e.GetType().Name } };

    // ---------------------------------------------------------------- DB

    private static void PrepareDb(JsonElement c)
    {
        string path = Path.Combine(_tmp, Guid.NewGuid().ToString("N") + ".db");
        File.Copy(_template, path);
        DbAccess.DbPath = path;
        if (c.TryGetProperty("sql", out JsonElement sqls))
        {
            foreach (JsonElement s in sqls.EnumerateArray())
            {
                DbAccess.Execute(s.GetString()!);
            }
        }
    }

    private static DenpyoKey ReadKey(JsonElement k) =>
        new(k.GetProperty("shukkaBi").GetString()!, k.GetProperty("shukkaNo").GetInt32(), k.GetProperty("edaban").GetInt32(), k.GetProperty("ruikeiDaisu").GetInt32());

    private static List<DenpyoKey> AllKeys()
    {
        var dt = DbAccess.Query("SELECT SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU FROM T_JISSEKI ORDER BY SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU");
        return dt.Rows.Cast<System.Data.DataRow>()
            .Select(r => new DenpyoKey(DbAccess.ToStr(r["SHUKKA_BI"]), DbAccess.ToInt(r["SHUKKA_NO"]) ?? 0, DbAccess.ToInt(r["EDABAN"]) ?? 0, DbAccess.ToInt(r["RUIKEI_DAISU"]) ?? 0))
            .ToList();
    }

    private static Obj Msg(DenpyoKey key)
    {
        try
        {
            NonyushoData.Sakusei(key);
            return new Obj { { "threw", false } };
        }
        catch (Exception e)
        {
            return new Obj { { "threw", true }, { "type", e.GetType().Name }, { "message", e.Message } };
        }
    }

    // ---------------------------------------------------------------- 純粋関数

    private static decimal? Dec(JsonElement e) =>
        e.ValueKind == JsonValueKind.Null ? null : DbAccess.ToDecimal(e.GetString());

    private static object? RunPure(string type, JsonElement c)
    {
        switch (type)
        {
            case "ruikei":
            {
                var gyo = c.GetProperty("gyo").EnumerateArray()
                    .Select(g => new NonyushoRuikeiGyo(g.GetProperty("ruikeiDaisu").GetInt32(), g.GetProperty("hatsuJikoku").GetString()!, Dec(g.GetProperty("seizoRyo"))))
                    .ToList();
                return Pure(NonyushoData.KeisanRuikei(gyo, c.GetProperty("ruikeiDaisu").GetInt32()), 2);
            }
            case "mizu-cement":
                return Pure(NonyushoData.KeisanMizuCementHi(Dec(c.GetProperty("mizu")), Dec(c.GetProperty("cement"))), 1);
            case "mizu-ketsugo":
            {
                var kon = c.GetProperty("konwazai").EnumerateArray().Select(Dec).ToList();
                return Pure(NonyushoData.KeisanMizuKetsugozaiHi(Dec(c.GetProperty("mizu")), Dec(c.GetProperty("cement")), kon), 1);
            }
            default:
                throw new ArgumentException("unknown type " + type);
        }
    }

    /// <summary>{value: 正規形の decimal か null, text: 表示の文字(null は "")}</summary>
    private static Obj Pure(decimal? v, int keta) => new()
    {
        { "value", v is decimal d ? Canon(d) : null },
        { "text", TanniryoCalc.FormatSuchi(v, keta) ?? "" },
    };

    /// <summary>decimal の正規形(不変カルチャ、末尾の 0 を落とす、-0 は 0)</summary>
    private static string Canon(decimal d)
    {
        string s = d.ToString(CultureInfo.InvariantCulture);
        if (s.Contains('.'))
        {
            s = s.TrimEnd('0').TrimEnd('.');
        }
        return s == "-0" ? "0" : s;
    }

    // ---------------------------------------------------------------- 22 項目

    private static Obj Haki(NonyushoData n) => new()
    {
        { "denpyoNo", n.DenpyoNo },
        { "nonyuBi", n.NonyuBi },
        { "atesaki", n.Atesaki },
        { "kaishaMei", n.KaishaMei },
        { "kojoMei", n.KojoMei },
        { "nonyuBasho", n.NonyuBasho },
        { "shaBan", n.ShaBan },
        { "hatsuJikoku", n.HatsuJikoku },
        { "chakuJikoku", n.ChakuJikoku },
        { "nonyuYoseki", n.NonyuYoseki },
        { "ruikei", n.Ruikei },
        { "yobikataKigo", n.YobikataKigo },
        { "yobiKyodo", n.YobiKyodo },
        { "slump", n.Slump },
        { "saidaiSunpo", n.SaidaiSunpo },
        { "cementKigo", n.CementKigo },
        { "haigoRetsu", n.HaigoRetsu.Select(h => (object?)new Obj { { "midashi", h.Midashi }, { "atai", h.Atai } }).ToList() },
        { "mizuCementHi", n.MizuCementHi },
        { "mizuKetsugozaiHi", n.MizuKetsugozaiHi },
        { "saikotsuzaiRitsu", n.SaikotsuzaiRitsu },
        { "sludgeKokeibunRitsu", n.SludgeKokeibunRitsu },
        { "biko", n.Biko.Select(b => (object?)b).ToList() },
    };
}

/// <summary>キーの順序を保つオブジェクト(Add(key, value) で初期化子を使う)</summary>
internal sealed class Obj : List<KeyValuePair<string, object?>>
{
    public void Add(string key, object? value) => Add(new KeyValuePair<string, object?>(key, value));
}

/// <summary>JSON.stringify(x, null, 2) と同じ形(UTF-8、LF、インデント 2、日本語はそのまま)で書く</summary>
internal static class Json
{
    public static void Write(StringBuilder sb, object? v, int ind)
    {
        switch (v)
        {
            case null: sb.Append("null"); break;
            case bool b: sb.Append(b ? "true" : "false"); break;
            case string s: Str(sb, s); break;
            case Obj o:
                if (o.Count == 0) { sb.Append("{}"); break; }
                sb.Append("{\n");
                for (int i = 0; i < o.Count; i++)
                {
                    sb.Append(' ', ind + 2);
                    Str(sb, o[i].Key);
                    sb.Append(": ");
                    Write(sb, o[i].Value, ind + 2);
                    sb.Append(i < o.Count - 1 ? ",\n" : "\n");
                }
                sb.Append(' ', ind).Append('}');
                break;
            case List<object?> a:
                if (a.Count == 0) { sb.Append("[]"); break; }
                sb.Append("[\n");
                for (int i = 0; i < a.Count; i++)
                {
                    sb.Append(' ', ind + 2);
                    Write(sb, a[i], ind + 2);
                    sb.Append(i < a.Count - 1 ? ",\n" : "\n");
                }
                sb.Append(' ', ind).Append(']');
                break;
            default: throw new InvalidOperationException("unsupported " + v.GetType());
        }
    }

    private static void Str(StringBuilder sb, string s)
    {
        sb.Append('"');
        foreach (char ch in s)
        {
            switch (ch)
            {
                case '"': sb.Append("\\\""); break;
                case '\\': sb.Append("\\\\"); break;
                case '\b': sb.Append("\\b"); break;
                case '\f': sb.Append("\\f"); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                default:
                    if (ch < 0x20) sb.Append("\\u").Append(((int)ch).ToString("x4", CultureInfo.InvariantCulture));
                    else sb.Append(ch);
                    break;
            }
        }
        sb.Append('"');
    }
}
