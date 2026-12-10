using System.Data;
using System.Globalization;
using System.Text.Json;
using LegacyShukka.Common;
using Microsoft.Data.Sqlite;

namespace EquivHarness;

/// <summary>
/// グループ "db": 一時フォルダに使い捨ての DB を作り、ケースの steps を順に実行する(DbAccess.DbPath を差し替える)。
/// 1 つの step の例外はその step の結果({"error": 種別})にして、次の step へ進む
/// </summary>
public static class DbSteps
{
    private static readonly HashSet<string> Tables = new()
    {
        "M_SETTEI", "M_BIN", "M_KEIYAKU", "M_HAIGO", "M_HAIGO_TANNI", "T_YOTEI", "T_YOTEI_SHIJI", "T_JISSEKI", "T_DOKAJU",
    };

    public static object? Run(JsonElement c)
    {
        string dir = Path.Combine(Path.GetTempPath(), "equiv-net-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        string old = DbAccess.DbPath;
        DbAccess.DbPath = Path.Combine(dir, "t.db");
        try
        {
            var results = new List<object?>();
            foreach (JsonElement step in c.GetProperty("steps").EnumerateArray())
            {
                try
                {
                    results.Add(Step(step));
                }
                catch (Exception ex)
                {
                    results.Add(new Obj().Add("error", Program.ErrorKind(ex)));
                }
            }
            return results;
        }
        finally
        {
            DbAccess.DbPath = old;
            SqliteConnection.ClearAllPools();
            try { Directory.Delete(dir, true); } catch (IOException) { }
        }
    }

    private static SqliteParameter[] Params(JsonElement step)
    {
        var list = new List<SqliteParameter>();
        if (step.TryGetProperty("params", out JsonElement p) && p.ValueKind == JsonValueKind.Object)
        {
            foreach (JsonProperty prop in p.EnumerateObject())
            {
                object? v = prop.Value.ValueKind switch
                {
                    JsonValueKind.Null => null,
                    JsonValueKind.String => prop.Value.GetString(),
                    JsonValueKind.Number => prop.Value.GetInt64(),
                    _ => throw new InvalidOperationException("param type"),
                };
                list.Add(DbAccess.P("@" + prop.Name, v));
            }
        }
        return list.ToArray();
    }

    private static object? Cell(object v)
    {
        return v switch
        {
            DBNull => null,
            string s => s,
            long l => l,
            int i => i,
            _ => throw new NotSupportedException("cell " + v.GetType().Name),
        };
    }

    private static Obj TableOut(DataTable dt)
    {
        var cols = new List<object?>();
        foreach (DataColumn col in dt.Columns)
        {
            cols.Add(col.ColumnName);
        }
        var rows = new List<object?>();
        foreach (DataRow r in dt.Rows)
        {
            rows.Add(JsonOut.Compact(r.ItemArray.Select(x => Cell(x!)).ToList()));
        }
        return new Obj().Add("columns", cols).Add("rows", rows);
    }

    private static object? Step(JsonElement step)
    {
        string op = Program.Str(step, "op")!;
        string path = DbAccess.DbPath;
        switch (op)
        {
            case "init":
                DbInit.Init();
                return "ok";
            case "touch":
                File.WriteAllBytes(path, Array.Empty<byte>());
                return "ok";
            case "exec":
                return DbAccess.Execute(Program.Str(step, "sql")!, Params(step));
            case "query":
                return TableOut(DbAccess.Query(Program.Str(step, "sql")!, Params(step)));
            case "scalar":
            {
                object? v = DbAccess.Scalar(Program.Str(step, "sql")!, Params(step));
                return v == null
                    ? new Obj().Add("kind", "none").Add("value", null)
                    : v == DBNull.Value
                        ? new Obj().Add("kind", "null").Add("value", null)
                        : new Obj().Add("kind", "value").Add("value", Cell(v));
            }
            case "count":
                return DbHojo.Count(Program.Str(step, "sql")!, Params(step));
            case "exists":
                return DbHojo.Exists(Program.Str(step, "sql")!, Params(step));
            case "tx":
                return Tx(step);
            case "dump":
                return Dump(Program.Str(step, "table")!);
            case "schema":
            {
                string t = Program.Str(step, "table")!;
                CheckTable(t);
                return TableOut(DbAccess.Query(
                    "SELECT CAST(cid AS TEXT) AS cid, name, type, CAST(\"notnull\" AS TEXT) AS nn, CAST(dflt_value AS TEXT) AS dflt_value, CAST(pk AS TEXT) AS pk FROM pragma_table_info(@T) ORDER BY cid", DbAccess.P("@T", t)));
            }
            case "tables":
            {
                var dt = DbAccess.Query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
                return dt.Rows.Cast<DataRow>().Select(r => (object?)DbAccess.ToStr(r[0])).ToList();
            }
            case "settei":
                return SetteiOp(step);
            case "conv":
                return Conv(step);
            default:
                throw new InvalidOperationException("unknown op: " + op);
        }
    }

    private static object? Tx(JsonElement step)
    {
        bool fail = step.GetProperty("fail").GetBoolean();
        var sqls = step.GetProperty("sqls").EnumerateArray().Select(e => e.GetString()!).ToList();
        try
        {
            DbAccess.RunInTransaction((cn, tran) =>
            {
                foreach (string s in sqls)
                {
                    DbAccess.Execute(cn, tran, s);
                }
                // 同じトランザクションの中で数える版も通す
                DbHojo.Count(cn, tran, "SELECT COUNT(*) FROM sqlite_master");
                if (fail)
                {
                    throw new InvalidOperationException("途中で失敗");
                }
            });
            return new Obj().Add("completed", true);
        }
        catch (Exception)
        {
            return new Obj().Add("completed", false);
        }
    }

    private static void CheckTable(string t)
    {
        if (!Tables.Contains(t))
        {
            throw new InvalidOperationException("unknown table: " + t);
        }
    }

    private static object? Dump(string t)
    {
        CheckTable(t);
        var pk = DbAccess.Query("SELECT name FROM pragma_table_info(@T) WHERE pk > 0 ORDER BY pk", DbAccess.P("@T", t));
        string order = string.Join(", ", pk.Rows.Cast<DataRow>().Select(r => DbAccess.ToStr(r[0])));
        return TableOut(DbAccess.Query("SELECT * FROM " + t + " ORDER BY " + order));
    }

    private static object? SetteiOp(JsonElement step)
    {
        string fn = Program.Str(step, "fn")!;
        switch (fn)
        {
            case "getString":
                return step.TryGetProperty("default", out JsonElement d)
                    ? Settei.GetString(Program.Str(step, "key")!, d.GetString()!)
                    : Settei.GetString(Program.Str(step, "key")!);
            case "getDecimal":
                return Program.Dstr(Settei.GetDecimal(Program.Str(step, "key")!, Program.Dec(step.GetProperty("default"))!.Value));
            case "getInt":
                return Settei.GetInt(Program.Str(step, "key")!, Program.Int(step, "default"));
            case "setValue":
                Settei.SetValue(Program.Str(step, "key")!, Program.Str(step, "value")!);
                return "ok";
            case "kaishaMei": return Settei.KaishaMei;
            case "kojoMei": return Settei.KojoMei;
            case "gosaInjiKeta": return Settei.GosaInjiKeta;
            case "getHanteiKijun":
                return Program.Dstr(Settei.GetHanteiKijun(Program.Int(step, "kbn")));
            case "setHanteiKijun":
                Settei.SetHanteiKijun(Program.Int(step, "kbn"), Program.Dec(step.GetProperty("kijun"))!.Value);
                return "ok";
            case "getHanteiKijunAll":
            {
                var o = new Obj();
                foreach (var kv in Settei.GetHanteiKijunAll())
                {
                    o.Add(kv.Key.ToString(CultureInfo.InvariantCulture), Program.Dstr(kv.Value));
                }
                return o;
            }
            default:
                throw new InvalidOperationException("unknown settei fn: " + fn);
        }
    }

    // 値の指定 {"t": null|s|i|r|d, "v": 文字列}
    private static object? Spec(JsonElement e)
    {
        string t = e.GetProperty("t").GetString()!;
        string? v = e.TryGetProperty("v", out JsonElement ve) ? ve.GetString() : null;
        return t switch
        {
            "null" => null,
            "s" => v,
            "i" => long.Parse(v!, CultureInfo.InvariantCulture),
            "r" => double.Parse(v!, NumberStyles.Float, CultureInfo.InvariantCulture),
            "d" => decimal.Parse(v!, NumberStyles.Float, CultureInfo.InvariantCulture),
            _ => throw new InvalidOperationException("spec t: " + t),
        };
    }

    private static object? Conv(JsonElement step)
    {
        string fn = Program.Str(step, "fn")!;
        object? v = Spec(step.GetProperty("v"));
        switch (fn)
        {
            case "toStr": return DbAccess.ToStr(v);
            case "toDecimal": return Program.Dstr(DbAccess.ToDecimal(v));
            case "toInt": return DbAccess.ToInt(v);
            case "p":
            {
                var dt = DbAccess.Query("SELECT typeof(@v) AS t, @v AS v", DbAccess.P("@v", v));
                return TableOut(dt);
            }
            default:
                throw new InvalidOperationException("unknown conv fn: " + fn);
        }
    }
}
