using System.Text;

namespace EquivHarness;

/// <summary>出力用の順序付きオブジェクト(キーの順序は手で決めた順)</summary>
public sealed class Obj
{
    public List<KeyValuePair<string, object?>> Items { get; } = new();

    public Obj Add(string key, object? value)
    {
        Items.Add(new KeyValuePair<string, object?>(key, value));
        return this;
    }
}

/// <summary>JSON.stringify(v, null, 2) と同じ書式で書く最小の書き手(整数・文字列・null・bool・List・Obj だけ)</summary>
public static class JsonOut
{
    public static string Pretty(object? v)
    {
        var sb = new StringBuilder();
        Write(sb, v, 2, 0);
        return sb.ToString();
    }

    public static string Compact(object? v)
    {
        var sb = new StringBuilder();
        Write(sb, v, 0, 0);
        return sb.ToString();
    }

    private static void Nl(StringBuilder sb, int indent, int depth)
    {
        if (indent > 0)
        {
            sb.Append('\n').Append(' ', indent * depth);
        }
    }

    private static void Write(StringBuilder sb, object? v, int indent, int depth)
    {
        switch (v)
        {
            case null: sb.Append("null"); break;
            case string s: WriteString(sb, s); break;
            case bool b: sb.Append(b ? "true" : "false"); break;
            case int i: sb.Append(i.ToString(System.Globalization.CultureInfo.InvariantCulture)); break;
            case long l: sb.Append(l.ToString(System.Globalization.CultureInfo.InvariantCulture)); break;
            case Obj o:
                if (o.Items.Count == 0) { sb.Append("{}"); break; }
                sb.Append('{');
                for (int k = 0; k < o.Items.Count; k++)
                {
                    if (k > 0) sb.Append(',');
                    Nl(sb, indent, depth + 1);
                    WriteString(sb, o.Items[k].Key);
                    sb.Append(indent > 0 ? ": " : ":");
                    Write(sb, o.Items[k].Value, indent, depth + 1);
                }
                Nl(sb, indent, depth);
                sb.Append('}');
                break;
            case System.Collections.IList list:
                if (list.Count == 0) { sb.Append("[]"); break; }
                sb.Append('[');
                for (int k = 0; k < list.Count; k++)
                {
                    if (k > 0) sb.Append(',');
                    Nl(sb, indent, depth + 1);
                    Write(sb, list[k], indent, depth + 1);
                }
                Nl(sb, indent, depth);
                sb.Append(']');
                break;
            default:
                throw new InvalidOperationException("出力できない型: " + v.GetType().Name);
        }
    }

    private static void WriteString(StringBuilder sb, string s)
    {
        sb.Append('"');
        for (int i = 0; i < s.Length; i++)
        {
            char c = s[i];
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
                    bool lone = char.IsSurrogate(c)
                        && !(char.IsHighSurrogate(c) && i + 1 < s.Length && char.IsLowSurrogate(s[i + 1]))
                        && !(char.IsLowSurrogate(c) && i > 0 && char.IsHighSurrogate(s[i - 1]));
                    if (c < 0x20 || lone)
                    {
                        sb.Append("\\u").Append(((int)c).ToString("x4"));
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
