using System.Globalization;
using System.Text;

namespace Tanniryo;

/// <summary>キーの順序を保つ JSON オブジェクト。new O { { "キー", 値 }, ... } で作る</summary>
public sealed class O : List<KeyValuePair<string, object?>>
{
    public void Add(string key, object? value) => Add(new KeyValuePair<string, object?>(key, value));
}

/// <summary>
/// 出力の JSON(UTF-8、LF、インデント 2、末尾に改行 1 つ)。TypeScript 側の JSON.stringify(x, null, 2) + "\n" と同じ形にする。
/// decimal は呼び出し側で正規形の文字列(末尾の 0 を落とす)にしてから渡す
/// </summary>
public static class Json
{
    public static string Canon(decimal? value)
    {
        if (value is not decimal v)
        {
            return null!;
        }
        if (v == 0m)
        {
            return "0";
        }
        string s = v.ToString(CultureInfo.InvariantCulture);
        if (s.Contains('.'))
        {
            s = s.TrimEnd('0').TrimEnd('.');
        }
        return s;
    }

    public static string Serialize(object? value)
    {
        var sb = new StringBuilder();
        Write(sb, value, 0);
        sb.Append('\n');
        return sb.ToString();
    }

    private static void Write(StringBuilder sb, object? value, int depth)
    {
        switch (value)
        {
            case null:
                sb.Append("null");
                break;
            case string s:
                WriteString(sb, s);
                break;
            case bool b:
                sb.Append(b ? "true" : "false");
                break;
            case int or long:
                sb.Append(Convert.ToString(value, CultureInfo.InvariantCulture));
                break;
            case O o:
                if (o.Count == 0)
                {
                    sb.Append("{}");
                    break;
                }
                sb.Append("{\n");
                for (int i = 0; i < o.Count; i++)
                {
                    sb.Append(' ', (depth + 1) * 2);
                    WriteString(sb, o[i].Key);
                    sb.Append(": ");
                    Write(sb, o[i].Value, depth + 1);
                    sb.Append(i + 1 < o.Count ? ",\n" : "\n");
                }
                sb.Append(' ', depth * 2).Append('}');
                break;
            case System.Collections.IEnumerable list:
                var items = list.Cast<object?>().ToList();
                if (items.Count == 0)
                {
                    sb.Append("[]");
                    break;
                }
                sb.Append("[\n");
                for (int i = 0; i < items.Count; i++)
                {
                    sb.Append(' ', (depth + 1) * 2);
                    Write(sb, items[i], depth + 1);
                    sb.Append(i + 1 < items.Count ? ",\n" : "\n");
                }
                sb.Append(' ', depth * 2).Append(']');
                break;
            default:
                throw new NotSupportedException(value.GetType().Name);
        }
    }

    private static void WriteString(StringBuilder sb, string s)
    {
        sb.Append('"');
        foreach (char c in s)
        {
            switch (c)
            {
                case '"': sb.Append("\\\""); break;
                case '\\': sb.Append("\\\\"); break;
                case '\b': sb.Append("\\b"); break;
                case '\f': sb.Append("\\f"); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                default:
                    if (c < 0x20)
                    {
                        sb.Append("\\u").Append(((int)c).ToString("x4", CultureInfo.InvariantCulture));
                    }
                    else
                    {
                        sb.Append(c);
                    }
                    break;
            }
        }
        sb.Append('"');
    }
}
