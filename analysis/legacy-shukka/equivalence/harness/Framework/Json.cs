using System.Globalization;
using System.Reflection;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace FrameworkHarness;

/// <summary>JSON の書き出しと、結果の共通の形(ok/value、error)を作る補助</summary>
internal static class J
{
    private static readonly JsonSerializerOptions Options = new()
    {
        WriteIndented = true,
        IndentSize = 2,
        NewLine = "\n",
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    /// <summary>UTF-8(BOM なし)、LF、インデント 2、末尾に改行 1 つで書く</summary>
    public static void Write(string path, object value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, JsonSerializer.Serialize(value, Options) + "\n", new UTF8Encoding(false));
    }

    /// <summary>decimal の正規形(不変カルチャ、末尾の 0 を落とす、-0 は 0)</summary>
    public static string Norm(decimal d)
    {
        string s = d.ToString(CultureInfo.InvariantCulture);
        if (s.Contains('.'))
        {
            s = s.TrimEnd('0').TrimEnd('.');
        }
        return s == "-0" ? "0" : s;
    }

    public static string? Norm(decimal? d) => d.HasValue ? Norm(d.Value) : null;

    public static Dictionary<string, object?> Err(Exception e)
    {
        if (e is TargetInvocationException t && t.InnerException != null)
        {
            e = t.InnerException;
        }
        return new() { ["error"] = e.GetType().Name };
    }

    /// <summary>例外は {"error": "<型名>"} にして返す</summary>
    public static object? Try(Func<object?> f)
    {
        try { return f(); }
        catch (Exception e) { return Err(e); }
    }

    /// <summary>{"ok": ..., "value": ...}(読めなければ ok=false、value=null)</summary>
    public static Dictionary<string, object?> Ok(bool ok, string? value) => new() { ["ok"] = ok, ["value"] = ok ? value : null };

    public static Dictionary<string, object?> Case(string id, object? result) => new() { ["id"] = id, ["result"] = result };
}
