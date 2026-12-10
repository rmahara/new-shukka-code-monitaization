# .NET の実行時の挙動の実測(Framework)

実測日 2026-12-09。.NET 10.0.13(Windows 11、ICU 有効 = InvariantGlobalization なし)、SQLite 3.53.3(Microsoft.Data.Sqlite 側)。
新しい側は Node v24.22.3、better-sqlite3 の SQLite 3.54.1、decimal.js(Dec: 精度 28、ROUND_HALF_UP)。

## 作り方と置き場
| もの | 場所 |
|---|---|
| ハーネス(.NET) | `harness/Framework/`(Framework.csproj、Program.cs、Probes.cs、Sweeps.cs、Inputs.cs、Json.cs)。実行: `dotnet run -- <このフォルダ>` |
| 新しい側 | `runners/framework.equiv.test.ts`(`npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/framework.equiv.test.ts`) |
| 入力 | `inputs/*.json`(新旧共通。ハーネスが書く) |
| .NET の実測値 | `legacy/*.json`(`env.json`、`dtp.json` は新旧照合なしの記録) |
| TypeScript の結果 | `new/*.json` |
| 不一致の一覧 | `compare/*.json`(`mismatchesByKey` に件数、`mismatches` に先頭 300 件) |

- レガシーの関数をそのまま呼んだもの: `NyuryokuCheck`(FormatSuchi、GetShosuKeta、GetHyojiKeta、ToDecimal、ToInt、IsDate、IsTime、IsSuchi、IsSeisu、IsCode、IsHissu)、`Marume.Round`、`TanniryoCalc.FormatSuchi/FormatSa/FormatKijun`、`TanniryoJokenCheck.TryParseKijun/TryParseGosaKeta`、`DbAccess.ToDecimal`、`GamenUtil.ToHizuke/GetHaniNaiHizuke/SetHizuke`、`NonyushoData.KeisanMizuCementHi/KeisanMizuKetsugozaiHi`、`NonyushoData.FormatNonyuBi`(private、リフレクション)、`TanniryoCalc.TanniRyo/Kyoyosa`(private、リフレクション)、`DateTimePicker`(実物、ヘッドレス)、SQLite の ORDER BY(実物)。
- 複製(式を同じ形で書いたもの): `TanniryoCalc.Junsan.cs` の式(123・98・201・228 行)= sweep-junsan。`Settei.GetDecimal/GetInt` は `decimal.TryParse(s, NumberStyles.Number|Integer, Invariant)` を直接呼ぶ(DB を経由しない)。
- 照合の数: 11 グループ、9,342 ケース、23,352 個の値を比べた。不一致 4,880 値のうち **4,716 値は「丸める前の商の末尾の桁」だけの差**(後述 2-2)。残り 164 値(四則 39、書式 26、文字→数 95、DateTimePicker 4)が下に書いた差。

## 結論(先に)
| # | 問い | 答え |
|---|---|---|
| 1 | 書式の丸め方向は | decimal のカスタム書式(`0.0`、`0.00`)、`F`、`N` はすべて **AwayFromZero(0 から離れる向きの四捨五入)**。ToEven ではない。TS の Dec(ROUND_HALF_UP)と中間値 52 件で全部一致 |
| 2 | 除算・乗算の桁は | .NET は **小数 28 桁**まで(整数部が大きいと有効 29 桁)、Dec は **有効 28 桁**。商の末尾の桁は違うが、**丸めた結果は 9,000 ケース(現実的 6,000 + 桁多め 3,000)で 1 件も違わない** |
| 3 | TryParse | TS は多くが一致。違いは「.NET が受けて TS が受けない」側に偏る(`.5`、`1.`、`1,5`、末尾の `-`、末尾の NUL)。画面の経路(IsSuchi を先に通る)では届かない |
| 4 | DateTimePicker | 既定の MinDate = **1753-01-01**、MaxDate = **9998-12-31**。`TryParseExact("yyyy-MM-dd")` は TS の isDate / toHizuke と 82 入力すべて一致 |
| 5 | 文字列の並べ替え | レガシーは C# 側が `StringComparer.Ordinal`、SQL は SQLite の BINARY。TS の `<`(UTF-16)と better-sqlite3 は .NET の実測と一致。ただし **Ordinal と SQLite BINARY は、U+10000 以上の文字(絵文字・𠮷)と U+E000〜U+FFFF の文字の間で順序が逆になる**(新旧とも同じ) |

## todo への答え
### U-1 / U-2(FrmDokaju の丸めた表示値を中間値で保存)
- `decimal.ToString("0.0")`、`"0.00"`、`"F1"`、`"F2"`、`"N1"` は **AwayFromZero**。`NyuryokuCheck.FormatSuchi(2.25m, 1)` = `"2.3"`、`FormatSuchi(1.755m, 2)` = `"1.76"`、`0.05` → `"0.1"`、`0.125` → `"0.13"`、`1.005` → `"1.01"`(2 桁)、`999.95` → `"1000.0"`、`-2.25` → `"-2.3"`、`2.35` → `"2.4"`。
- 値は decimal の桁で丸める(2 進の誤差の影響なし。`1.005` が `1.00` にならない)。
- TS の `formatSuchi`(Dec#toFixed、ROUND_HALF_UP = 0 から離れる向き)は、正の中間値 52 件すべて一致。**「.NET のカスタム書式の丸めモードはソースにない」という todo は、AwayFromZero で解決**。`it.todo` を `2.25 → "2.3"`、`1.755 → "1.76"` のテストにしてよい。
- 例外が 1 つある: 丸めて 0 になる**負の値**。`-0.04` を `"0.0"` にすると .NET は `"0.0"`(符号なし)、TS は `"-0.0"`。`-0.005` → 0 桁・1 桁も同じ。FrmDokaju の表面水率・練量は IsSuchi(マイナス不可)を通った値なので届かない。

### RULE-163(最新の出荷日が DateTimePicker の範囲外)
- `new DateTimePicker().MinDate` = `1753-01-01 00:00:00`、`MaxDate` = `9998-12-31 00:00:00`(`DateTimePicker.MinimumDateTime` / `MaximumDateTime` と同じ)。FrmDokaju・FrmJisseki のデザイナーは MinDate / MaxDate を設定していないので、これが実際の範囲。
- レガシーは `GamenUtil.SetHizuke` → `GetHaniNaiHizuke` で範囲に収める: `0001-01-01`・`1752-12-31` → `1753-01-01`、`9999-01-01`・`9999-12-31` → `9998-12-31`。例外にはならない(収めずに `Value` へ代入すると ArgumentOutOfRangeException)。
- TS の `getShokiShukkaBi` は DB の値をそのまま返す(`toHizuke` は年 1〜9999 の実在日を通す)。範囲外 4 件(`0001-01-01`、`1752-12-31`、`9999-01-01`、`9999-12-31`)は **新旧で開く日が違う**(レガシーは範囲の端、TS は DB の値)。11 件中 4 件。
- 実害の見込み: ほぼなし。DB の出荷日は入力検査(IsDate: 年 2000〜2099)を通った値で、範囲外が入るのは DB を直接書き換えたときだけ。TS 側は `<input type="date">` に渡すだけで落ちない。

## 1 decimal の書式の丸め
値 52 × 書式 17 種(`inputs/format.json`、`legacy/format.json`)。レガシーが実際に使う書式: `NyuryokuCheck.KetaFormat`(`0`、`0.0`、`0.00`、`0.000`)、`TanniryoCalc.FormatSuchi`(`F<n>`、Marume.Round の後)、`FormatNormal`(`0.############`)、`HaigoHanei.cs:104`(`0.#`)。`N` と `G` はレガシーでは使っていない(参考)。

| 値 | `0.0` / `F1` | `0.00` / `F2` | `N1` | `0.#` |
|---|---|---|---|---|
| 2.25 | 2.3 | 2.25 | 2.3 | 2.3 |
| 1.755 | 1.8 | 1.76 | 1.8 | 1.8 |
| 0.05 | 0.1 | 0.05 | 0.1 | 0.1 |
| -2.25 | -2.3 | -2.25 | -2.3 | -2.3 |
| 2.35 | 2.4 | 2.35 | 2.4 | 2.4 |
| 0.125 | 0.1 | 0.13 | 0.1 | 0.1 |
| 1.005 | 1.0 | 1.01 | 1.0 | 1 |
| 999.95 | 1000.0 | 999.95 | 1,000.0 | 1000 |
| 0.005 | 0.0 | 0.01 | 0.0 | 0 |
| -0.005 | 0.0 | -0.01 | 0.0 | 0 |
| -0.04 | 0.0 | -0.04 | 0.0 | 0 |
| 2.2499999999999999999999999999 | 2.2 | 2.25 | 2.2 | 2.2 |
| 2.2500000000000000000000000001 | 2.3 | 2.25 | 2.3 | 2.3 |

- `N` は桁区切りを入れる(`1,000.0`)。レガシーは使っていないので影響なし。
- `0` を丸めた `-0` は `"0.0"`(符号なし)。
- 一致/不一致(TS 側の対応: `NyuryokuCheck.formatSuchi` と `TanniryoInji.formatSuchi/formatSa/formatKijun`、`getShosuKeta`、`getHyojiKeta`、素朴な移植 = `Dec#toFixed`): 1,248 値中 26 不一致。内訳:
  - 丸めて 0 になる負の値(`-0.005`、`-0.04`、`-0.004`)の `NyuryokuCheck.formatSuchi` と `toFixed`: .NET `"0.0"` / TS `"-0.0"`(21 値)。**`TanniryoInji.formatSuchi` は丸めてから 0 を直すので一致**(`NyuryokuCheck` の notes の M1 =「.NET 側未確認」の答え。TS の `formatSuchi` は直していない)。
  - 小数 29 桁以上の入力 `0.00000000000000000000000000005`(5E-29)(5 値): `decimal.Parse` が 28 桁に丸めて 0 にするため、.NET は `getShosuKeta` = 0・`FormatSa` = `"0%"`、TS は 29・`"+0%"`。DB に 29 桁以上は入らない(IsSuchi は小数 3 桁まで)ので実害なし。

## 2 decimal の除算・乗算の桁
### 2-1 桁の数え方(`inputs/arith.json` 92 件、`legacy/arith.json`)
| 計算 | .NET | TS(Dec) |
|---|---|---|
| 1m / 3m | 0.3333333333333333333333333333(小数 28 桁) | 同じ |
| 2m / 3m | 0.6666666666666666666666666667 | 同じ |
| 10m / 3m | 3.3333333333333333333333333333(小数 28 桁・有効 29 桁) | 3.333333333333333333333333333(有効 28 桁) |
| 100m / 3m | 33.333333333333333333333333333(小数 27 桁) | 33.33333333333333333333333333(有効 28 桁) |
| 1m / 7m | 0.1428571428571428571428571429 | 同じ |
| 22m / 7m | 3.1428571428571428571428571429 | 3.142857142857142857142857143 |
| 2/3 × 3 | 2.0000000000000000000000000001 | 2 |
| 10/3 × 3 | 10 | 9.999999999999999999999999999 |
| 1e-28 / 3 | 0 | 3.333…e-29(Dec は桁の下限なし) |
| 0.0000000000000000000000000015 / 10、…0025 / 10(商 1.5e-28、2.5e-28) | 2e-28、2e-28(**最近接偶数**) | 1.5e-28、2.5e-28 |
| 0.5 × 1e-28 | 0(最近接偶数) | 5e-29 |
| 1.5 × 1e-28 | 2e-28 | 1.5e-28 |
| 1e-15 × 1e-15 | 0(28 桁の下限で切れる) | 1e-30 |
| 79228162514264337593543950335 × 2 | OverflowException | 158456325028528675187087900700 |
| 1e15 × 1e15 | OverflowException | 1e30 |
| max + 1 | OverflowException | 79228162514264337593543950340(Dec の精度 28 で丸まる) |
| max × 1 | 79228162514264337593543950335 | 79228162514264337593543950340 |
| 1 / 0 | DivideByZeroException | RangeError(divDec のガード。どちらも例外) |
| `Math.Round(x, 28, AwayFromZero)` | 動く | 動く |
| `Math.Round(x, 29)`、`Math.Round(x, -1)` | ArgumentOutOfRangeException | RangeError(どちらも例外) |
| `Marume.Round(…5e-28, 27)` | 1e-27(0 から離れる向き) | 同じ |

- .NET の decimal は「結果を小数 28 桁(整数部が 0 でないと有効 29 桁も)に収め、収まらない桁は最近接偶数で丸める」。decimal.ts の「算術の丸めは最近接偶数」は **正しい**(1.5e-28 → 2e-28、2.5e-28 → 2e-28、0.5e-28 → 0)。ただし Dec は有効 28 桁・ROUND_HALF_UP で、桁の数え方も丸め方も違う。
- `Math.Round(decimal, n, AwayFromZero)` は新旧一致(`MAX_SCALE` = 28 も正しい)。

### 2-2 実際の計算式の掃引(`inputs/sweep-*.json`、シード固定)
各 1,800 件 = 現実的な入力 1,200 + 桁の多い入力 600(整数部 1〜8 桁、小数部 0〜20 桁)。現実的な入力はサンプル DB・入力検査の桁(整数部 5 桁以内、小数 3 桁以内)の範囲: 水 100〜250、セメント 150〜600、合計 50〜5000、製造量 0.5〜10、容積割増 1.00〜1.10、基準 0〜15、練量 0.5〜10(小数 0〜3 桁)。

| 式(レガシーの出どころ) | 丸めた結果の不一致 | 丸める前の商の不一致(現実的 / 桁多め) |
|---|---|---|
| 水セメント比 = 水 ÷ セメント × 100 → 小数 1 桁(`NonyushoData.KeisanMizuCementHi`) | 0 / 1,800 | 75 / 468 |
| 水結合材比(`KeisanMizuKetsugozaiHi`) | 0 / 1,800 | 157 / 419 |
| 単位量 = 合計 ÷(製造量 × 容積割増)→ KEIRYO_KETA + 1 桁(`TanniRyo`) | 0 / 1,800(製造量 0 の 32 件は両方とも例外) | 911 / 428 |
| 差(%) = (B − A) ÷ A × 100 → GOSA_INJI_KETA、合否(`Kyoyosa`) | 0 / 1,800(合否も一致) | 1,087 / 190 |
| 順算の式 4 種(複製。表面水補正・÷練量・÷(1+r/100)・重み付け平均) | 0 / 1,800 | 665 / 316 |

- 丸め後の値と合否は **9,000 ケースで 1 件も違わない**。不一致は丸める前の商の 28 桁目前後(例: `mizu-cement#0` .NET `115.14244332264730657584553944` / TS `115.1424433226473065758455394`)だけ。
- 丸め後も違うようになる条件: 丸める位置の次の桁が 5 ちょうどになる商が、.NET では 28 桁目で切れて 5 の手前/奥に動く場合。割り切れない商は、割る数が d 桁なら中間値から 10^-(d+k) 以上離れる(k = 丸める桁)ので、入力が 9〜10 桁以内なら 28 桁で切れても向きは変わらない。割り切れる商は両方とも厳密。納入書・単位量一覧の入力(整数 5 桁、小数 3 桁、製造量 × 容積割増で最大 9 桁前後)は十分に内側。DB に 20 桁超の値を直接入れた場合だけ、理屈の上では差が出うる(今回の桁多め 3,000 ケースでは出ていない)。
- 「Dec 28 桁と C# decimal の丸め境界差」(TanniryoCalc の notes の M2): **現実の入力範囲では差が出ない**ことを実測で確認。

## 3 decimal.TryParse / NumberStyles
レガシーが使う組合せ: `NyuryokuCheck.ToDecimal`(Trim → `AllowDecimalPoint`)、`ToInt`(`NumberStyles.None`)、`TanniryoJokenCheck.TryParseKijun`(`AllowDecimalPoint|AllowLeadingWhite|AllowTrailingWhite`)、`TryParseGosaKeta`(`AllowLeadingWhite|AllowTrailingWhite` の int)、`Settei.GetDecimal`(`Number`)、`GetInt`(`Integer`)、`DbAccess.ToDecimal`(Trim → `Number|AllowExponent`)、`ShukkaKey`(`int.TryParse(…, None)`)。`DateTime.TryParse`・`TimeSpan` は使っていない(`TryParseExact` のみ)。

実測(入力 99 件。`×` は読めない。抜粋。全件は `legacy/parse.json`):

| 入力 | AllowDecimalPoint | AllowLeadingSign | `Number`(Settei、DbAccess) | `Number`+`AllowExponent` | TryParseKijun | int `None` | int `Integer` | TryParseGosaKeta |
|---|---|---|---|---|---|---|---|---|
| `1.` | 1 | × | 1 | 1 | 1 | × | × | × |
| `.5` | 0.5 | × | 0.5 | 0.5 | 0.5 | × | × | × |
| `.` | × | × | × | × | × | × | × | × |
| `-.5` | ×(符号なし) | × | -0.5 | -0.5 | × | × | × | × |
| `1,5` | × | × | **15** | **15** | × | × | × | × |
| `1,000` | × | × | **1000** | **1000** | × | × | × | × |
| `1,` | × | × | 1 | 1 | × | × | × | × |
| `1-` | × | × | **-1** | **-1** | × | × | × | × |
| `1.5+` | × | × | 1.5 | 1.5 | × | × | × | × |
| `+1` | × | 1 | 1 | 1 | × | × | 1 | × |
| `1e3` | × | × | × | 1000 | × | × | × | × |
| `１２３`(全角) | × | × | × | × | × | × | × | × |
| `٣`(アラビア・インド数字) | × | × | × | × | × | × | × | × |
| ` 1 `、`\t1\t`、`1\n`、`1\r\n`、`\v1\f` | × | × | 1 | 1 | 1 | × | 1 | 1 |
| NBSP(U+00A0)、U+3000、U+0085、U+FEFF、U+200B を前後に | × | × | × | × | × | × | × | × |
| `1\u0000`(末尾の NUL) | 1 | 1 | 1 | 1 | **1** | 1 | 1 | **1** |
| 空文字、空白だけ | × | × | × | × | × | × | × | × |
| `79228162514264337593543950335.4` | max(丸め) | max | max | max | max | × | × | × |
| `79228162514264337593543950335.5`、`…336` | × | × | × | × | × | × | × | × |
| `0.00000000000000000000000000005`(小数 29 桁) | 0 | 0 | 0 | 0 | 0 | × | × | × |

- 全角数字・アラビア・インド数字・デーバナーガリー数字は、どの組合せでも読めない。
- `NumberStyles` の前後の空白は U+0009〜U+000D と U+0020 だけ(NBSP、U+3000 は不可)。一方 `string.Trim()` は U+0085、U+00A0、U+3000 も除き、**U+FEFF は除かない**(`NyuryokuCheck` と `DbAccess.ToDecimal` は Trim を先に通す)。
- `decimal.Parse` は小数 28 桁を超える入力を丸める(`…5E-29` → 0、最近接偶数。`…335.4` → max、`…335.5` → 桁あふれ)。
- 末尾の NUL は読み飛ばされる(すべての組合せ)。

TS 側との照合(1,881 値、95 不一致。原因は次のとおり):
| 差 | .NET | TS | 届くか |
|---|---|---|---|
| `NyuryokuCheck.toDecimal("1.")`、`(".5")` | 1 / 0.5 | Error | 届かない。画面は IsSuchi(`^[0-9]{1,n}(\.[0-9]{1,m})?$`)を先に通すので `.5`・`1.` は弾かれる(D5 の「未検証」= 受ける、が正しい) |
| `toDecimal`/`toInt`/`tryParseKijun`/`tryParseGosaKeta`/`parseInt32`/`parseDecimal` の末尾 NUL | 読める | 読めない | JSON の API に NUL を送ったときだけ。TS の方が厳しく安全側 |
| `Settei.parseDecimal`: `.5`、`1.`、`-.5`、`1,5`、`1,000`、`1,000.5`、`1,`、`1-`、`1.5-`、`1.5+` | 読める(`1,5` は 15) | null(既定値に戻る) | Settei の値は画面から ToString で保存した値なので、手で書き換えた場合だけ。parseNumber.ts の「未確認」= .NET は受ける、が正しい |
| `DbAccess.toDecimal(string)` 同上と、U+0085 前後 | 読める | 例外 | 同上 |
| `DbAccess.toDecimal("\uFEFF1")` | 例外(Trim が U+FEFF を除かない) | 1(JS の `trim()` が除く) | **DbAccess は `trimNet` でなく `String#trim` を使っている**。BOM 付きの値が DB に入ったときだけ |
| 29 桁以上・max 超(`79228162514264337593543950336`、`…335.5`、`1.000…001`(38 桁)) | 0 に丸め / 例外 | そのまま / 値を保持 | DB・画面にその桁は入らない |

- `tryParseKijun`(`.5`、`1.`、`-.5`、空白、全角、`1e3`、NBSP、`+1`)は **NUL と 29 桁以上を除いて .NET と一致**。TanniryoPrint/check.ts の「未確認: `.5`・`1.` を受ける」は .NET の実測で裏づけられた。
- `trimNet` は .NET の `Trim` と 99 件すべて一致(U+0085 は除く、U+FEFF は除かない)。`isHissu`、`isSuchi`、`isSeisu`、`isCode` も全件一致。

## 4 DateTimePicker / DateTime
`DateTime.TryParse` は使っていない。`TryParseExact("yyyy-MM-dd", Invariant, None)` の実測(82 入力、`legacy/dates.json`):
| 入力 | 結果 |
|---|---|
| `2026-01-05` | 読める |
| `2026-1-5`、`2026-01-5`、`2026-1-05`、`2026-001-05` | 読めない(0 埋め必須) |
| `2026-02-29`、`2026-02-30`、`2026-04-31`、`1900-02-29`、`2100-02-29`、`0100-02-29` | 読めない(暦に実在しない) |
| `2024-02-29`、`2000-02-29`、`0400-02-29` | 読める |
| `0001-01-01`、`9999-12-31` | 読める(`0000-01-01`、`10000-01-01` は読めない) |
| 全角数字、アラビア・インド数字、`２０２６－０１－０５` | 読めない |
| 前後の空白・タブ・改行・U+3000・NUL | 読めない(`ToHizuke`)。`IsDate` は Trim を先に通すので前後の空白は読める(NUL は Trim が除かないので読めない) |
| `2026/01/05`、`20260105`、`2026-01-05T00:00`、`+2026-01-05` | 読めない |
| `IsDate` の年 | 2000〜2099 だけ。`1999-12-31`、`2100-01-01` は false |
| `IsTime`(`^([01][0-9]\|2[0-3]):[0-5][0-9]$`、Trim 後) | `09:05` true、`9:05`・`24:00`・`12:60`・`12:30:00`・全角・`12：30` false |

- TS の `isDate`、`isTime`、`toHizuke`、`formatNonyuBi` は **82 入力 328 値すべて一致**。
- DateTimePicker の既定値、収める処理、代入の例外は上の「RULE-163」に記載(`legacy/dtp.json`)。`DateTime.MinValue` = 0001-01-01、`MaxValue` = 9999-12-31。
- TimeSpan の検査はレガシーにない(`HH:mm` は正規表現のみ)。

## 5 文字列の比較
レガシーが C# 側で文字列を並べるのは、すべて `StringComparer.Ordinal`(`DbInitIkoKey.cs:46,157,172-173,200-202`、`NonyushoData.cs:239`)か `string.CompareOrdinal`(`TanniryoJokenCheck.cs:90`)。`string.Compare` / `OrderBy(文字列)`(比較子なし)/ `Sort` / `ToUpper` の culture 依存はなし(`StartsWith` も Ordinal 指定)。SQL の ORDER BY(26 か所)は、コード列(KEIYAKU_CD、HAIGO_NO は半角英数字とハイフン)、出荷日・時刻・出荷No(ASCII)、数値(`CAST AS NUMERIC`)だけ。

6 リスト × 6 方式の実測(`legacy/sort.json`、`inputs/sort.json`):
| リスト | 結果 |
|---|---|
| 出荷キー(`001`、`001-01`、`001-01-02`、`001-01-10`、`001-01-2`、`001-02`、`002`、`010`、`1`、`10`、`2`) | Ordinal、SQLite BINARY、NOCASE、culture(invariant、ja-JP)すべて同じ順 |
| 時刻(`""`、`09:05`、`9:05`、`99:99`、…) | Ordinal と SQLite は `…99:99, 9:05`、culture は `…9:05, 99:99`(`9:05` と `99:99` が逆) |
| 大文字小文字(`AB`、`ABC`、`Abc`、`aBc`、`ab`、`abc`、`b`、`B`) | Ordinal と BINARY は大文字が先(`AB, ABC, ABD, Abc, B, aBc, ab, …`)。NOCASE と culture は小文字が先で混ざる |
| 全角・半角・仮名(`セメント`、`ｾﾒﾝﾄ`、`せめんと`、`ＡＢＣ`、`ABC`、`１２３`、`123`) | Ordinal と BINARY は ASCII → 仮名・漢字 → 全角英数 → 半角カナ。culture は全角・半角を同じ位置に寄せる |
| 絵文字・𠮷・U+10000・U+10FFFF と U+E000・U+FF21・U+FFFF | **Ordinal(UTF-16)は `퟿, 𐀀, 😀, 𠮷, U+10FFFF, U+E000, Ａ, U+FFFF`、SQLite BINARY(UTF-8)は `퟿, U+E000, Ａ, U+FFFF, 𐀀, 😀, 𠮷, U+10FFFF`** |
| mixed(51 文字) | 同じ理由で Ordinal と BINARY が違う |

- TS 側: `Array#sort` の `<` 比較(UTF-16 コード単位)は **.NET の Ordinal と 6 リストすべて同じ順**、better-sqlite3 の ORDER BY(BINARY、NOCASE)は **.NET の SQLite と同じ順**(SQLite 3.53.3 と 3.54.1)。`localeCompare("ja-JP")` も .NET の ja-JP と同じだった。24 値すべて一致。
- つまり「C# の Ordinal ソート」を TS の `<` に、「SQL の ORDER BY」をそのまま SQL に置く移植は、新旧で順序が変わらない。**Ordinal と SQLite BINARY が違うのは補助平面の文字を含むときだけ**で、レガシーでも同じ違いがあり、並べ替える列(上記の ASCII のコードと時刻)には届かない。
- 比較子なしの culture 比較は、`9:05` と `99:99`、大文字小文字で Ordinal と順序が違う。レガシーは使っていないので、TS に `localeCompare` を持ち込まないこと(今は使っていない: grep で 0 件)。

## 文書上の仕様を前提にした記述が、どれだけ裏づけられたか
| 場所 | 記述 | 実測 |
|---|---|---|
| FrmDokaju notes / hyoji.test.ts の todo | U-1/U-2: .NET のカスタム書式の丸めモードは不明。Dec は ROUND_HALF_UP | **裏づけ**。AwayFromZero。`2.25 → 2.3`、`1.755 → 1.76`、52 中間値で一致 |
| FrmDokaju notes / todo | RULE-163: 範囲外の最新日の扱いはフレームワーク挙動 | **判明**。MinDate 1753-01-01 / MaxDate 9998-12-31、レガシーは収める。TS は収めない(届かない) |
| FrmDokaju notes | 「DateTimePicker の MinDate/MaxDate は未設定のレガシー」 | 未設定だが既定値で 1753〜9998 の範囲が効いている |
| NyuryokuCheck/display.ts | 桁が実際より小さいときの丸めは未検証 | **裏づけ**(AwayFromZero、TS 一致) |
| NyuryokuCheck notes M1 | 丸めで 0 になる負の値の `-0.00` は .NET 側未確認 | **TS が違う**: .NET は `"0.00"`(符号なし)、`NyuryokuCheck.formatSuchi` は `"-0.00"`(`TanniryoInji.formatSuchi` は一致) |
| NyuryokuCheck/convert.ts D5 | `.5`、`5.` を .NET は受ける(未検証) | **裏づけ**。ただし IsSuchi で弾かれ届かない |
| Settei/parseNumber.ts、TanniryoPrint/check.ts | `.5`、`5.` を受けると理解している | **裏づけ**。parseNumber(Settei)は .NET が受ける `.5`、`1.`、`-.5`、`1,000`、末尾の `-` を受けない(差) |
| Marume/decimal.ts | 算術の丸めは最近接偶数、decimal は 96bit + スケール 0〜28 | **裏づけ**(1.5e-28 → 2e-28、2.5e-28 → 2e-28、5e-29 → 0。桁あふれは OverflowException) |
| Marume/decimal.ts | Dec(28 桁)が decimal と同じ結果になるかは未確認 | **桁は違う**(小数 28 桁 vs 有効 28 桁、下限と桁あふれの扱いも違う)。**丸めた結果は現実の入力で 0 件の差** |
| Marume/decimal.ts | `MAX_SCALE` = 28、範囲外は例外 | **裏づけ**(29、-1 は ArgumentOutOfRangeException) |
| Marume/decimal.ts | `DECIMAL_MAX` = 79228162514264337593543950335 | **裏づけ** |
| TanniryoCalc notes M2 | Dec 28 桁と decimal の丸め境界差(未確認) | 現実の入力で差なし(9,000 ケース)。上の 2-2 の理由づけ |
| Marume notes / HaigoHanei notes | 符号付きゼロの表示は .NET 側未確認 | 丸めて 0 の負の値は .NET で符号なし。TS の `Dec#toFixed` は `-0`(Marume の `round` は `-0` のまま) |
| ShukkaKey notes | Trim: U+0085 は .NET だけが除く、U+FEFF は JS だけが除く | **裏づけ**。`trimNet` は一致。ただし `DbAccess.toDecimal` は `String#trim` を使うので U+0085・U+FEFF で差 |
| NyuryokuCheck notes D4 | `TryParseExact` の非 ASCII 数字などは未確認 | **裏づけ**。全角・アラビア・インド数字は読めない。82 入力で一致 |
| NyuryokuCheck notes D7 | `GetShosuKeta` の `*10` は極端な値で OverflowException になり得る | 今回の極端値(max、小数 28 桁)では桁あふれしなかった(再現せず)。29 桁以上の入力は `decimal.Parse` が先に 28 桁に丸める |

## 再現
```
cd analysis/legacy-shukka/equivalence/harness/Framework
dotnet run -- D:/_source/_work/hikiai/20261223-ai/new-shukka/analysis/legacy-shukka/equivalence/Framework
cd <リポジトリのルート>
npx vitest run --config vitest.equiv.config.ts analysis/legacy-shukka/equivalence/runners/framework.equiv.test.ts
```
