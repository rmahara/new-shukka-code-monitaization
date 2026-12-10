# Common/ShukkaKey 変換ノート

対象: `legacy-shukka/src/LegacyShukka/Common/ShukkaKey.cs`(170行)→ TypeScript
関連ルール: RULE-063(キーの書式と解析、P1)、RULE-001(P0)のうち伝票キーの構造だけ。
RULE-001 の採番(`MAX+1`)は FrmJisseki と DB の処理なので Phase 4 で扱う。

## 同値性の強さ

**同値性は trace ベース(手計算)。このPCではレガシーを実行していない。**
ブリーフ Q3 で「手計算のみ」を選んだ。期待値は C# の制御フローを1行ずつ追って手で出した。

## 対応表

| レガシー | 新 | 内容 |
|---|---|---|
| `ShukkaKey.cs:14-23` 定数 `SHUKKA_NO_MAX` / `EDABAN_MAX` | `src/main/yoteiKey.ts` | 宣言のみ(解析では強制しない) |
| `ShukkaKey.cs:26-32` `Bangou` / `FormatBangou` | `yoteiKey.ts` `yoteiBangou` / `formatBangou` | `001-02` の書式化 |
| `ShukkaKey.cs:37-41` `YoteiKey.Parse` | `yoteiKey.ts` `parseYoteiKey` | 形が違えば null |
| `ShukkaKey.cs:88,100-104` `Yotei` / `Of` | `denpyoKey.ts` `yoteiOf` / `denpyoKeyOf` | |
| `ShukkaKey.cs:91-97` `Bangou` / `DenpyoNo` / `Hyoji` | `denpyoKey.ts` `denpyoBangou` / `denpyoNo` / `denpyoHyoji` | |
| `ShukkaKey.cs:109-113` `DenpyoKey.Parse` | `denpyoKey.ts` `parseDenpyoKey` | |
| `ShukkaKey.cs:152-169` `ToSuji` | `src/main/toSuji.ts` | 内部関数(index から出さない) |
| (C# の `ToString("000")`) | `src/main/pad.ts` | 0 埋め |

## 意図した差異

- **D1:** C# の `int.TryParse` は 2147483648 以上で失敗する。TS の数値は大きな値も受けるので、同じ上限で null を返すガードを `toSuji.ts` に入れた。
- レコードの値の等価性は持たない(下の MEDIUM 2)。
- `DenpyoKey.Of(null)` の `ArgumentNullException` は、型で防ぐので移植していない。

## 移植していないもの

`WHERE`、`Where(alias)`、`On(a, b)`、`BangouSql`、`HyojiSql`、`P(...)`(`SqliteParameter`)。
SQL 文字列と ADO.NET に結びついているため。better-sqlite3 の名前付きパラメータで、Repository を移植する Phase 2〜4 で必要になった時点に作る。

## 検証結果

- `equivalence cases executed: 183`(`it.each` の行数と単独テストの合計。vitest の合計も 183。全体では Marume と合わせて 311 件、すべて成功)
- `tsc --noEmit`: エラーなし
- Canary(各回、コードを元に戻して確認):
  - 「1以上」を「0以上」に緩める → 10 件失敗
  - int32 のガード(D1)を外す → 7 件失敗
  - trim を外す → 10 件失敗
  - 全角数字を許す変更 → 56 件失敗(編集の仕方が荒く、純粋な単独変更とは言い切れない。失敗するという確認にとどまる)
- 実行環境は Node 22.18.0。要件は Node 24 LTS。24 では未検証。

## architecture-critic のレビュー結果

HIGH はなし。非負の入力では、移植の挙動がレガシーと変わる例は見つからなかった。
`dotnet fsi` と Node で `Trim()` と `trim()` を実測して比べた。

### 対応した項目
- **LOW 5(一部):** `pad` を `pad.ts` に分けた。
- **LOW 10(一部):** テストのコメントの誤りを直した。U+200B は両方とも除かないので、差ではなかった。

### 対応していない項目(理由つき)
- **Trim の実測差(ブリーフ外の確認事項):** U+0085 は .NET だけが除く。U+FEFF(BOM)は JS だけが除く。BOM 付きの文字列をレガシーは拒否するが、この移植は受け付ける。固定はしていない。実際の入力経路(画面・コンボボックスの値)では起きにくいと見ているが、未確認。
- **MEDIUM 1:** `noUncheckedIndexedAccess` のために、到達しない分岐が `yoteiKey.ts` と `denpyoKey.ts` にある。固定長タプルを返す形にすると消える。ブランチカバレッジを測る段階で直す。
- **MEDIUM 2:** C# の record は値の等価性を持つ。TS のオブジェクトは `===` や `Map` のキーで挙動が変わる。Dictionary を移植する場面が出たら、`denpyoBangou` / `yoteiBangou` をキー文字列として使う。
- **MEDIUM 3:** `DenpyoKey` は `YoteiKey` として渡せるので、`ruikeiDaisu` が漏れうる。境界では `yoteiOf` を通す。
- **MEDIUM 4(最重要):** SQL のヘルパーを移植しないリスク。レガシーには約 184 か所の呼び出しがある(上限の見積もり)。手書きの WHERE が `EDABAN` や `RUIKEI_DAISU` を落としても、エラーにならず複数行に当たる。データ層の Phase で、キー条件とパラメータを1か所にまとめるヘルパー(`yoteiWhere` / `denpyoWhere` / `keyParams`)を作る。SQL 側の `printf('%03d-%02d')` と `formatBangou` が、非負の整数で一致することもテストで確かめる。
- **LOW 5(残り):** `formatBangou(NaN, 1)` は `"NaN-01"` を返す。小数・NaN の入力を弾くかどうかは、呼び出し側が決まる段階で決める。
- **LOW 6:** `INT32_MAX_DIGITS` は冗長だが、意図を示すので残している。
- **LOW 7:** `SHUKKA_NO_MAX` / `EDABAN_MAX` は呼び出し側がまだない。テストは定数の値だけを固定している。
- **LOW 8、9、11:** 記録のみ。LOW 11 は、`legacy/` が `20261223-ai\legacy-shukka` へのジャンクションだという想定どおりの配置。

## 後続モジュールへの引き継ぎ

- 負数の書式化は未固定(C# `-005`、JS `0-5`、SQLite `-05` と3通り)。負の出荷No・枝番が現れる経路があるかを、データ層で確認する。
- 上のMEDIUM 4を、データ層(DbAccess / DbHojo と各 Repository)の計画に入れる。
