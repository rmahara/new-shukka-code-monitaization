using System.Globalization;
using System.Reflection;
using System.Runtime.CompilerServices;
using LegacyShukka.Common;
using LegacyShukka.Report;

namespace FrameworkHarness;

/// <summary>
/// 実際の計算式を、実測の入力範囲(現実的)と桁の多い入力(ストレス)で動かす。入力は決まった乱数(シード固定)で作り、inputs/ に書く。
/// 実在する関数: NonyushoData.KeisanMizuCementHi / KeisanMizuKetsugozaiHi、TanniryoCalc.TanniRyo / Kyoyosa(private はリフレクション)。
/// junsan は TanniryoCalc.Junsan.cs の式(123,124,98,201,228 行)を同じ形で書いた複製(関数が private で型が重いため)
/// </summary>
internal static class Sweeps
{
    private const int REAL = 1200;
    private const int STRESS = 600;
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    private static decimal D(string s) => decimal.Parse(s, NumberStyles.Float, Inv);

    private static string Fixed(Random r, double lo, double hi, int scale)
    {
        long n = (long)(lo * Math.Pow(10, scale)) + r.NextInt64((long)((hi - lo) * Math.Pow(10, scale)) + 1);
        decimal d = new((int)(n & 0xFFFFFFFF), (int)(n >> 32), 0, false, (byte)scale);
        return d.ToString(Inv);
    }

    /// <summary>桁の多い値(整数部 1〜intMax 桁、小数部 fracMin〜fracMax 桁。全体で 28 桁以内)</summary>
    private static string Long(Random r, int intMax, int fracMin, int fracMax)
    {
        int ni = r.Next(1, intMax + 1);
        int nf = r.Next(fracMin, fracMax + 1);
        string ip = r.Next(1, 10).ToString() + string.Concat(Enumerable.Range(1, ni - 1).Select(_ => r.Next(10).ToString()));
        string fp = string.Concat(Enumerable.Range(0, nf).Select(_ => r.Next(10).ToString()));
        return fp.Length == 0 ? ip : ip + "." + fp;
    }

    private static List<Dictionary<string, object?>> Make(string name, Func<Random, bool, Dictionary<string, object?>> gen, int seed)
    {
        var r = new Random(seed);
        var list = new List<Dictionary<string, object?>>();
        for (int i = 0; i < REAL + STRESS; i++)
        {
            bool stress = i >= REAL;
            var c = new Dictionary<string, object?> { ["id"] = name + "#" + i.ToString(Inv) + (stress ? "s" : "") };
            foreach (var kv in gen(r, stress))
            {
                c[kv.Key] = kv.Value;
            }
            list.Add(c);
        }
        return list;
    }

    private static string? Opt(Random r, Func<string> f) => r.Next(5) == 0 ? null : f();

    private static decimal? N(object? v) => v is string s ? D(s) : null;

    private static readonly MethodInfo TanniRyoM = typeof(TanniryoCalc).GetMethod("TanniRyo", BindingFlags.NonPublic | BindingFlags.Static)!;
    private static readonly MethodInfo KyoyosaM = typeof(TanniryoCalc).GetMethod("Kyoyosa", BindingFlags.NonPublic | BindingFlags.Static)!;

    public static void Run(string root)
    {
        Write(root, "sweep-mizu-cement", Make("mizu-cement", (r, s) => s
            ? new() { ["mizu"] = Long(r, 8, 0, 18), ["cement"] = Long(r, 8, 0, 18) }
            : new() { ["mizu"] = Fixed(r, 100, 250, r.Next(0, 4)), ["cement"] = Fixed(r, 150, 600, r.Next(0, 4)) }, 1),
            c => new Dictionary<string, object?>
            {
                ["rounded"] = J.Norm(NonyushoData.KeisanMizuCementHi(N(c["mizu"]), N(c["cement"]))),
                ["raw"] = J.Norm(D((string)c["mizu"]!) / D((string)c["cement"]!) * 100m),
            });

        Write(root, "sweep-mizu-ketsugozai", Make("mizu-ketsugozai", (r, s) => s
            ? new() { ["mizu"] = Long(r, 6, 0, 16), ["cement"] = Opt(r, () => Long(r, 6, 0, 16)), ["k1"] = Opt(r, () => Long(r, 5, 0, 16)), ["k2"] = Opt(r, () => Long(r, 5, 0, 16)) }
            : new() { ["mizu"] = Fixed(r, 100, 250, r.Next(0, 4)), ["cement"] = Opt(r, () => Fixed(r, 150, 600, r.Next(0, 4))), ["k1"] = Opt(r, () => Fixed(r, 10, 200, r.Next(0, 4))), ["k2"] = Opt(r, () => Fixed(r, 10, 100, r.Next(0, 4))) }, 2),
            c =>
            {
                decimal? k1 = N(c["k1"]), k2 = N(c["k2"]);
                decimal kei = (k1 ?? 0m) + (k2 ?? 0m);
                decimal waru = (N(c["cement"]) ?? 0m) + kei;
                return new Dictionary<string, object?>
                {
                    ["rounded"] = J.Norm(NonyushoData.KeisanMizuKetsugozaiHi(N(c["mizu"]), N(c["cement"]), new[] { k1, k2 })),
                    ["raw"] = kei == 0m || waru == 0m ? null : J.Norm(D((string)c["mizu"]!) / waru * 100m),
                };
            });

        Write(root, "sweep-tanniryo", Make("tanniryo", (r, s) => s
            ? new() { ["goukei"] = Long(r, 6, 0, 16), ["seizo"] = Long(r, 3, 0, 12), ["warimashi"] = Long(r, 1, 0, 14), ["keta"] = r.Next(0, 4) }
            : new() { ["goukei"] = Fixed(r, 50, 5000, r.Next(0, 4)), ["seizo"] = Fixed(r, 0.5, 10, r.Next(0, 3)), ["warimashi"] = Fixed(r, 1, 1.1, 2), ["keta"] = r.Next(0, 4) }, 3),
            c =>
            {
                decimal g = D((string)c["goukei"]!), sz = D((string)c["seizo"]!), w = D((string)c["warimashi"]!);
                int keta = (int)c["keta"]!;
                var retsu = new[] { new TanniryoRetsuJoho(0, 1, ZairyoKbn.CEMENT, "C", false, true, keta) };
                var goukei = new decimal?[TanniryoCalc.RETSU_SU];
                goukei[0] = g;
                var res = (decimal?[])TanniRyoM.Invoke(null, new object?[] { retsu, goukei, (decimal?)(sz * w) })!;
                return new Dictionary<string, object?>
                {
                    ["rounded"] = J.Norm(res[0]),
                    ["raw"] = J.Norm(g / (sz * w)),
                };
            });

        Write(root, "sweep-kyoyosa", Make("kyoyosa", (r, s) =>
        {
            int gk = r.Next(0, 3);
            if (s)
            {
                string a = Long(r, 4, 1, 20);
                return new() { ["a"] = a, ["b"] = Long(r, 4, 1, 20), ["gosaKeta"] = gk };
            }
            int sc = r.Next(0, 4);
            string av = Fixed(r, 0.1, 1500, sc);
            decimal ad = D(av);
            decimal bd = ad + (decimal)(r.NextDouble() * 0.06 - 0.03) * ad;
            return new() { ["a"] = av, ["b"] = decimal.Round(bd, sc, MidpointRounding.AwayFromZero).ToString(Inv), ["gosaKeta"] = gk };
        }, 4),
            c =>
            {
                decimal a = D((string)c["a"]!), b = D((string)c["b"]!);
                int gk = (int)c["gosaKeta"]!;
                var retsu = new[] { new TanniryoRetsuJoho(0, 1, ZairyoKbn.CEMENT, "C", false, true, 3) };
                var ta = new decimal?[TanniryoCalc.RETSU_SU]; var tb = new decimal?[TanniryoCalc.RETSU_SU];
                ta[0] = a; tb[0] = b;
                var kijun = new Dictionary<int, decimal> { [ZairyoKbn.CEMENT] = 1m };
                var res = (ITuple)KyoyosaM.Invoke(null, new object?[] { retsu, ta, tb, kijun, gk })!;
                var sa = (decimal?[])res[0]!;
                var gohi = (bool?[])res[2]!;
                return new Dictionary<string, object?>
                {
                    ["rounded"] = a == 0m ? null : J.Norm(sa[0]),
                    ["gohi"] = a == 0m ? null : gohi[0],
                    ["raw"] = a == 0m ? null : J.Norm((b - a) / a * 100m),
                };
            });

        Write(root, "sweep-junsan", Make("junsan", (r, s) =>
        {
            int kind = r.Next(4);
            return s
                ? new() { ["kind"] = kind, ["x"] = Long(r, 5, 0, 14), ["y"] = Long(r, 3, 0, 14), ["z"] = Long(r, 1, 0, 14), ["keta"] = r.Next(0, 4) }
                : new() { ["kind"] = kind, ["x"] = Fixed(r, 10, 1500, 3), ["y"] = kind == 0 || kind == 2 ? Fixed(r, 0, 15, 1) : Fixed(r, 0.5, 10, 2), ["z"] = Fixed(r, 1, 1.1, 2), ["keta"] = r.Next(0, 4) };
        }, 5),
            c =>
            {
                decimal x = D((string)c["x"]!), y = D((string)c["y"]!), z = D((string)c["z"]!);
                int keta = (int)c["keta"]!;
                switch ((int)c["kind"]!)
                {
                    case 0: // hosei = s * (1 + h / 100)  (Junsan.cs:123)
                        return Rr(x * (1m + y / 100m), keta);
                    case 1: // tn = st / n / warimashi  (Junsan.cs:98)
                        return y == 0m || z == 0m ? Rr(null, keta) : Rr(x / y / z, keta);
                    case 2: // kotsuzai = y / (1 + r / 100)  (Junsan.cs:201)
                        return Rr(x / (1m + y / 100m), keta);
                    default: // haigo = Round(Σ(atai*neri) / Σ neri)  (Junsan.cs:228): 値 x,y,z を atai、重みを 1,2,3 とする
                        return Rr((x * 1m + y * 2m + z * 3m) / 6m, keta);
                }
            });
    }

    private static Dictionary<string, object?> Rr(decimal? raw, int keta) => new()
    {
        ["rounded"] = raw.HasValue ? J.Norm(Marume.Round(raw.Value, keta)) : null,
        ["raw"] = J.Norm(raw),
    };

    private static void Write(string root, string name, List<Dictionary<string, object?>> inputs, Func<Dictionary<string, object?>, Dictionary<string, object?>> f)
    {
        J.Write(Path.Combine(root, "inputs", name + ".json"), inputs);
        var cases = new List<object>();
        foreach (var c in inputs)
        {
            cases.Add(J.Case((string)c["id"]!, J.Try(() => f(c))));
        }
        J.Write(Path.Combine(root, "legacy", name + ".json"), cases);
    }
}
