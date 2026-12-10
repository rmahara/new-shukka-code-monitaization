using System.Globalization;

namespace FrameworkHarness;

/// <summary>
/// 使い方: dotnet run -- &lt;出力のルート(equivalence/Framework)&gt;
/// 入力を inputs/*.json に、.NET の実測値を legacy/*.json に書く。新しい側(TypeScript)は runners/framework.equiv.test.ts が同じ入力を読む。
/// </summary>
internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        CultureInfo.CurrentCulture = CultureInfo.InvariantCulture;
        string root = args.Length > 0 ? args[0] : throw new ArgumentException("出力のルートを指定してください");
        string[] folders = { "inputs", "legacy", "new", "compare" };
        foreach (string f in folders)
        {
            Directory.CreateDirectory(Path.Combine(root, f));
        }

        Probes.Environment(Path.Combine(root, "legacy", "env.json"));
        Probes.Format(root);
        Probes.Arith(root);
        Probes.Parse(root);
        Probes.Dates(root);
        Probes.Dtp(Path.Combine(root, "legacy", "dtp.json"));
        Probes.Sort(root);
        Sweeps.Run(root);
        Console.WriteLine("done");
        return 0;
    }
}
