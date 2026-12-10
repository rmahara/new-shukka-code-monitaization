using System.Globalization;
using System.Text;
using System.Text.Json;

namespace EquivHarness;

/// <summary>
/// 新旧比較のハーネス(Common 領域と Master 領域の HaigoHanei)。
/// 使い方: dotnet run --project Common.csproj -- &lt;入力フォルダ&gt; &lt;出力フォルダ&gt;(フォルダの *.json を全部)
///        dotnet run --project Common.csproj -- &lt;入力.json&gt; &lt;出力.json&gt;(1 ファイル)
/// 入力は {"group": "...", "cases": [{"id": "...", ...}]}、出力は [{"id": "...", "result": ...}] か [{"id": "...", "error": "<種別>"}]
/// </summary>
public static class Program
{
    public static int Main(string[] args)
    {
        if (args.Length != 2)
        {
            Console.Error.WriteLine("usage: <input dir|file> <output dir|file>");
            return 2;
        }
        try
        {
            if (Directory.Exists(args[0]))
            {
                Directory.CreateDirectory(args[1]);
                foreach (string f in Directory.GetFiles(args[0], "*.json").OrderBy(x => x, StringComparer.Ordinal))
                {
                    RunFile(f, Path.Combine(args[1], Path.GetFileName(f)));
                }
            }
            else
            {
                RunFile(args[0], args[1]);
            }
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("harness failure: " + ex);
            return 1;
        }
    }

    private static void RunFile(string input, string output)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(input, Encoding.UTF8));
        string group = doc.RootElement.GetProperty("group").GetString()!;
        var handler = Groups.Get(group);
        var results = new List<object?>();
        foreach (JsonElement c in doc.RootElement.GetProperty("cases").EnumerateArray())
        {
            var item = new Obj().Add("id", c.GetProperty("id").GetString());
            try
            {
                item.Add("result", handler(c));
            }
            catch (Exception ex)
            {
                item = new Obj().Add("id", c.GetProperty("id").GetString()).Add("error", ErrorKind(ex));
            }
            results.Add(item);
        }
        File.WriteAllText(output, JsonOut.Pretty(results) + "\n", new UTF8Encoding(false));
        Console.WriteLine(Path.GetFileName(input) + ": " + results.Count + " cases");
    }

    /// <summary>例外を種別名にそろえる(新旧の言語が違うので、型名そのものではなく種別で比べる)</summary>
    public static string ErrorKind(Exception ex)
    {
        return ex switch
        {
            OverflowException or FormatException => "NumberError",
            ArgumentOutOfRangeException or IndexOutOfRangeException => "RangeError",
            System.Text.RegularExpressions.RegexParseException => "RangeError",
            ArgumentException => "ArgumentError",
            Microsoft.Data.Sqlite.SqliteException => "DbError",
            _ => ex.GetType().Name,
        };
    }

    // ---- 値の読み書きの補助 ----

    /// <summary>decimal を正規形の文字列にする(不変カルチャ、小数部の末尾の 0 を落とす、-0 は 0)</summary>
    public static string? Dstr(decimal? d)
    {
        if (d == null)
        {
            return null;
        }
        string s = d.Value.ToString(CultureInfo.InvariantCulture);
        if (s.Contains('.'))
        {
            s = s.TrimEnd('0').TrimEnd('.');
        }
        return s == "-0" ? "0" : s;
    }

    public static decimal? Dec(JsonElement e)
    {
        return e.ValueKind == JsonValueKind.Null
            ? null
            : decimal.Parse(e.GetString()!, NumberStyles.Float, CultureInfo.InvariantCulture);
    }

    public static string? Str(JsonElement c, string name)
    {
        return c.GetProperty(name).GetString();
    }

    public static int Int(JsonElement c, string name)
    {
        return c.GetProperty(name).GetInt32();
    }
}
