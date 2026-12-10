using System.Globalization;
using System.Reflection;
using LegacyShukka.Common;
using LegacyShukka.Report;
using Microsoft.Data.Sqlite;

namespace FrameworkHarness;

internal static class Probes
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    private static decimal D(string s) => decimal.Parse(s, NumberStyles.Float, Inv);
    private static string Path_(string root, string kind, string name) => Path.Combine(root, kind, name + ".json");

    public static void Environment(string path)
    {
        using var cn = new SqliteConnection("Data Source=:memory:");
        cn.Open();
        using var cmd = cn.CreateCommand();
        cmd.CommandText = "select sqlite_version()";
        J.Write(path, new Dictionary<string, object?>
        {
            ["dotnet"] = System.Environment.Version.ToString(),
            ["runtime"] = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription,
            ["os"] = System.Runtime.InteropServices.RuntimeInformation.OSDescription,
            ["invariantGlobalization"] = AppContext.TryGetSwitch("System.Globalization.Invariant", out bool v) && v,
            ["sqliteVersion"] = cmd.ExecuteScalar()?.ToString(),
        });
    }

    // ---- 1. 書式の丸め ----
    public static void Format(string root)
    {
        J.Write(Path_(root, "inputs", "format"), new Dictionary<string, object?>
        {
            ["values"] = Inputs.FormatValues, ["rawFormats"] = Inputs.RawFormats, ["ketas"] = Inputs.Ketas,
        });
        var cases = new List<object>();
        foreach (string text in Inputs.FormatValues)
        {
            decimal d = D(text);
            var raw = new Dictionary<string, object?>();
            foreach (string f in Inputs.RawFormats)
            {
                raw[f] = J.Try(() => d.ToString(f, Inv));
            }
            var nyuryoku = new Dictionary<string, object?>();
            var inji = new Dictionary<string, object?>();
            foreach (int k in Inputs.Ketas)
            {
                nyuryoku[k.ToString()] = J.Try(() => NyuryokuCheck.FormatSuchi(d, k));
                inji[k.ToString()] = J.Try(() => TanniryoCalc.FormatSuchi(d, k));
            }
            var sa = new Dictionary<string, object?>();
            foreach (int k in new[] { 0, 1, 2 })
            {
                sa[k.ToString()] = J.Try(() => TanniryoCalc.FormatSa(d, k));
            }
            cases.Add(J.Case(text, new Dictionary<string, object?>
            {
                ["raw"] = raw, ["nyuryokuFormatSuchi"] = nyuryoku, ["injiFormatSuchi"] = inji, ["injiFormatSa"] = sa,
                ["injiFormatKijun"] = J.Try(() => TanniryoCalc.FormatKijun(d)),
                ["shosuKeta"] = J.Try(() => (object)NyuryokuCheck.GetShosuKeta(d)),
                ["hyojiKeta1"] = J.Try(() => (object)NyuryokuCheck.GetHyojiKeta(d, 1)),
            }));
        }
        J.Write(Path_(root, "legacy", "format"), cases);
    }

    // ---- 2. 四則 ----
    public static void Arith(string root)
    {
        J.Write(Path_(root, "inputs", "arith"), Inputs.Arith.Select(c => new Dictionary<string, object?>
            { ["id"] = c.Id, ["op"] = c.Op, ["a"] = c.A, ["b"] = c.B, ["n"] = c.N }).ToList());
        var cases = new List<object>();
        foreach (var c in Inputs.Arith)
        {
            object? result = J.Try(() =>
            {
                decimal a = D(c.A);
                decimal r = c.Op switch
                {
                    "div" => a / D(c.B),
                    "mul" => a * D(c.B),
                    "add" => a + D(c.B),
                    "sub" => a - D(c.B),
                    "div3mul3" => a / D(c.B) * D(c.B),
                    "round" => Marume.Round(a, c.N),
                    _ => throw new ArgumentException(c.Op),
                };
                return new Dictionary<string, object?> { ["norm"] = J.Norm(r), ["raw"] = r.ToString(Inv) };
            });
            cases.Add(J.Case(c.Id, result));
        }
        J.Write(Path_(root, "legacy", "arith"), cases);
    }

    // ---- 3. 文字 → 数 ----
    private static Dictionary<string, object?> TryDec(string s, NumberStyles st) =>
        J.Ok(decimal.TryParse(s, st, Inv, out decimal d), decimal.TryParse(s, st, Inv, out d) ? J.Norm(d) : null);

    private static Dictionary<string, object?> TryInt(string s, NumberStyles st) =>
        J.Ok(int.TryParse(s, st, Inv, out int i), i.ToString(Inv));

    private static Dictionary<string, object?> Thrown(Func<string?> f)
    {
        try { return J.Ok(true, f()); }
        catch (Exception) { return J.Ok(false, null); }
    }

    public static void Parse(string root)
    {
        J.Write(Path_(root, "inputs", "parse"), Inputs.ParseStrings);
        var cases = new List<object>();
        foreach (string s in Inputs.ParseStrings)
        {
            cases.Add(J.Case(s, new Dictionary<string, object?>
            {
                // 実際に使われている関数(TS 側に対応がある)
                ["nyuryokuToDecimal"] = Thrown(() => J.Norm(NyuryokuCheck.ToDecimal(s))),
                ["nyuryokuToInt"] = Thrown(() => NyuryokuCheck.ToInt(s).ToString(Inv)),
                ["tryParseKijun"] = J.Ok(TanniryoJokenCheck.TryParseKijun(s, out decimal kj), J.Norm(kj)),
                ["tryParseGosaKeta"] = J.Ok(TanniryoJokenCheck.TryParseGosaKeta(s, out int gk), gk.ToString(Inv)),
                ["setteiGetDecimal"] = TryDec(s, NumberStyles.Number),
                ["setteiGetInt"] = TryInt(s, NumberStyles.Integer),
                ["dbToDecimal"] = Thrown(() => J.Norm(DbAccess.ToDecimal((object)s))),
                // 書式の組合せの実測(TS 側に対応なし)
                ["rawAllowDecimalPoint"] = TryDec(s, NumberStyles.AllowDecimalPoint),
                ["rawAllowLeadingSign"] = TryDec(s, NumberStyles.AllowLeadingSign),
                ["rawAllowDecimalPointSign"] = TryDec(s, NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingSign),
                ["rawNumberExponent"] = TryDec(s, NumberStyles.Number | NumberStyles.AllowExponent),
                ["rawFloat"] = TryDec(s, NumberStyles.Float),
                ["rawIntNone"] = TryInt(s, NumberStyles.None),
                // 空白(Trim と IsHissu)
                ["trim"] = s.Trim(),
                ["isHissu"] = NyuryokuCheck.IsHissu(s),
                ["isSuchi_4_2"] = NyuryokuCheck.IsSuchi(s, 4, 2),
                ["isSeisu_3"] = NyuryokuCheck.IsSeisu(s, 3),
                ["isCode"] = NyuryokuCheck.IsCode(s),
            }));
        }
        J.Write(Path_(root, "legacy", "parse"), cases);
    }

    // ---- 4. 日付・時刻 ----
    public static void Dates(string root)
    {
        J.Write(Path_(root, "inputs", "dates"), Inputs.DateStrings);
        MethodInfo formatNonyuBi = typeof(NonyushoData).GetMethod("FormatNonyuBi", BindingFlags.NonPublic | BindingFlags.Static)!;
        var cases = new List<object>();
        foreach (string s in Inputs.DateStrings)
        {
            DateTime? h = GamenUtil.ToHizuke((object)s);
            cases.Add(J.Case(s, new Dictionary<string, object?>
            {
                ["toHizuke"] = h?.ToString("yyyy-MM-dd", Inv),
                ["isDate"] = NyuryokuCheck.IsDate(s),
                ["isTime"] = NyuryokuCheck.IsTime(s),
                ["formatNonyuBi"] = J.Try(() => formatNonyuBi.Invoke(null, new object[] { s })),
                ["tryParseExactYear"] = DateTime.TryParseExact(s, "yyyy-MM-dd", Inv, DateTimeStyles.None, out DateTime d) ? d.Year.ToString(Inv) : null,
            }));
        }
        J.Write(Path_(root, "legacy", "dates"), cases);
    }

    public static void Dtp(string path)
    {
        string fmt = "yyyy-MM-dd HH:mm:ss";
        var dtp = new System.Windows.Forms.DateTimePicker();
        var dates = new[] { "0001-01-01", "1752-12-31", "1753-01-01", "1753-01-02", "2000-01-01", "2026-12-09", "2099-12-31", "9998-12-30", "9998-12-31", "9999-01-01", "9999-12-31" };
        var clamp = new List<object>();
        foreach (string s in dates)
        {
            DateTime d = DateTime.ParseExact(s, "yyyy-MM-dd", Inv);
            clamp.Add(new Dictionary<string, object?>
            {
                ["input"] = s,
                ["getHaniNaiHizuke"] = J.Try(() => GamenUtil.GetHaniNaiHizuke(dtp, d).ToString(fmt, Inv)),
                ["setHizukeThenValue"] = J.Try(() => { var p = new System.Windows.Forms.DateTimePicker(); GamenUtil.SetHizuke(p, d); return p.Value.ToString(fmt, Inv); }),
                ["directValueAssign"] = J.Try(() => { var p = new System.Windows.Forms.DateTimePicker(); p.Value = d; return p.Value.ToString(fmt, Inv); }),
            });
        }
        J.Write(path, new Dictionary<string, object?>
        {
            ["minDate"] = dtp.MinDate.ToString(fmt, Inv),
            ["maxDate"] = dtp.MaxDate.ToString(fmt, Inv),
            ["minimumDateTime"] = System.Windows.Forms.DateTimePicker.MinimumDateTime.ToString(fmt, Inv),
            ["maximumDateTime"] = System.Windows.Forms.DateTimePicker.MaximumDateTime.ToString(fmt, Inv),
            ["defaultValueIsNow"] = (DateTime.Now - dtp.Value).Duration() < TimeSpan.FromMinutes(1),
            ["dateTimeMin"] = DateTime.MinValue.ToString(fmt, Inv),
            ["dateTimeMax"] = DateTime.MaxValue.ToString(fmt, Inv),
            ["clamp"] = clamp,
        });
    }

    // ---- 5. 文字列の並べ替え ----
    public static void Sort(string root)
    {
        J.Write(Path_(root, "inputs", "sort"), Inputs.SortLists.Select(l => new Dictionary<string, object?> { ["id"] = l.Id, ["items"] = l.Items }).ToList());
        var ja = CultureInfo.GetCultureInfo("ja-JP");
        var cases = new List<object>();
        foreach (var (id, items) in Inputs.SortLists)
        {
            cases.Add(J.Case(id, new Dictionary<string, object?>
            {
                ["ordinal"] = items.OrderBy(x => x, StringComparer.Ordinal).ToList(),
                ["ordinalIgnoreCase"] = items.OrderBy(x => x, StringComparer.OrdinalIgnoreCase).ThenBy(x => x, StringComparer.Ordinal).ToList(),
                ["cultureInvariant"] = items.OrderBy(x => x, StringComparer.InvariantCulture).ToList(),
                ["cultureJaJP"] = items.OrderBy(x => x, StringComparer.Create(ja, false)).ToList(),
                ["sqliteBinary"] = SqliteOrder(items, ""),
                ["sqliteNocase"] = SqliteOrder(items, " COLLATE NOCASE"),
            }));
        }
        J.Write(Path_(root, "legacy", "sort"), cases);
    }

    private static List<string> SqliteOrder(string[] items, string collate)
    {
        using var cn = new SqliteConnection("Data Source=:memory:");
        cn.Open();
        using (var c = cn.CreateCommand())
        {
            c.CommandText = "CREATE TABLE t(s TEXT, i INTEGER)";
            c.ExecuteNonQuery();
        }
        for (int i = 0; i < items.Length; i++)
        {
            using var c = cn.CreateCommand();
            c.CommandText = "INSERT INTO t VALUES ($s, $i)";
            c.Parameters.AddWithValue("$s", items[i]);
            c.Parameters.AddWithValue("$i", i);
            c.ExecuteNonQuery();
        }
        using var q = cn.CreateCommand();
        q.CommandText = "SELECT s FROM t ORDER BY s" + collate + ", i";
        var list = new List<string>();
        using var r = q.ExecuteReader();
        while (r.Read())
        {
            list.Add(r.GetString(0));
        }
        return list;
    }
}
