using System.Text;
using System.Text.Json;
using LegacyShukka.Common;

namespace Tanniryo;

/// <summary>
/// 使い方:
///   Tanniryo run &lt;入力フォルダ&gt; &lt;出力フォルダ&gt;   入力フォルダの tanniryo-*.json を読み、同名(と -raw)の結果を出力フォルダに書く
///   Tanniryo mkdb &lt;パス&gt;                      レガシーの DbInit でサンプル DB を作る(入力を作るときに中身を見る用)
/// 使い捨ての DB は一時フォルダに作り、終わったら消す。
/// </summary>
internal static class Program
{
    private static readonly UTF8Encoding Utf8 = new(false);

    /// <summary>入力ファイル名(拡張子なし) → 処理。結果は同名、丸める前の値は「名前-raw」に書く</summary>
    private static readonly Dictionary<string, Func<JsonElement, (object?, object?)>> Handlers = new()
    {
        ["tanniryo-keisan"] = Groups.Keisan,
        ["tanniryo-sakusei"] = Groups.Sakusei,
        ["tanniryo-sakusei-sql"] = Groups.SakuseiSql,
        ["tanniryo-format"] = Groups.Format,
        ["tanniryo-list"] = Groups.List,
        ["tanniryo-binretsu"] = Groups.BinRetsu,
    };

    private static readonly HashSet<string> HasRaw = new() { "tanniryo-keisan", "tanniryo-sakusei", "tanniryo-sakusei-sql" };

    /// <summary>ファイル名 → 処理の種類。新しい入力(fresh)は 1 入力 1 ファイルで、名前は「種類-f01」の形</summary>
    private static string? Resolve(string name) => Handlers.Keys
        .Where(k => name == k || name.StartsWith(k + "-f", StringComparison.Ordinal))
        .OrderByDescending(k => k.Length).FirstOrDefault();

    private static int Main(string[] args)
    {
        if (args.Length == 2 && args[0] == "mkdb")
        {
            DbAccess.DbPath = Path.GetFullPath(args[1]);
            DbInit.Init();
            return 0;
        }
        if (args.Length != 3 || args[0] != "run")
        {
            Console.Error.WriteLine("usage: Tanniryo run <inputsDir> <outDir> | Tanniryo mkdb <path>");
            return 2;
        }

        string work = Path.Combine(Path.GetTempPath(), "tanniryo-equiv-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(work);
        try
        {
            Groups.WorkDir = work;
            Groups.TemplateDb = Path.Combine(work, "template.db");
            DbAccess.DbPath = Groups.TemplateDb;
            DbInit.Init();
            Directory.CreateDirectory(args[2]);
            foreach (string file in Directory.GetFiles(args[1], "tanniryo-*.json").OrderBy(f => f, StringComparer.Ordinal))
            {
                string name = Path.GetFileNameWithoutExtension(file);
                string? kind = Resolve(name);
                if (kind == null || !Handlers.TryGetValue(kind, out var handler))
                {
                    Console.Error.WriteLine("skip (no handler): " + name);
                    continue;
                }
                RunFile(file, name, handler, args[2], HasRaw.Contains(kind));
            }
            return 0;
        }
        finally
        {
            DbAccess.DbPath = "";
            Directory.Delete(work, true);
        }
    }

    private static void RunFile(string file, string name, Func<JsonElement, (object?, object?)> handler, string outDir, bool hasRaw)
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(file, Utf8));
        var main = new List<O>();
        var raw = new List<O>();
        foreach (JsonElement c in doc.RootElement.EnumerateArray())
        {
            string id = c.GetProperty("id").GetString()!;
            try
            {
                var (result, rawResult) = handler(c);
                main.Add(new O { { "id", id }, { "result", result } });
                raw.Add(new O { { "id", id }, { "result", rawResult } });
            }
            catch (Exception ex)
            {
                // 例外はメッセージを入れず、型名だけ。丸める前の値の方にも同じ型名を書く
                var e = new O { { "id", id }, { "error", ex.GetType().Name } };
                main.Add(e);
                raw.Add(e);
            }
        }
        File.WriteAllText(Path.Combine(outDir, name + ".json"), Json.Serialize(main), Utf8);
        if (hasRaw)
        {
            File.WriteAllText(Path.Combine(outDir, name + "-raw.json"), Json.Serialize(raw), Utf8);
        }
    }
}
