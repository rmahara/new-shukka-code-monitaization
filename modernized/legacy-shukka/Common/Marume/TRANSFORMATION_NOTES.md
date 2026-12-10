# Common/Marume 変換ノート

対象: `legacy-shukka/src/LegacyShukka/Common/Marume.cs`(34行)→ TypeScript
関連ルール: RULE-002(丸め。P0、人が「正しい」と確認済み)

## 同値性の強さ

**同値性は trace ベース(手計算)。このPCではレガシーを実行していない。**
ブリーフ Q3 でユーザーが「手計算のみ」を選んだ。期待値は、ルールカードと .NET の
`Math.Round(decimal, int, MidpointRounding.AwayFromZero)` の文書化された仕様から手で出した。

## 対応表

| レガシー | 新 | 内容 |
|---|---|---|
| `Common/Marume.cs:15-33` `Round(decimal, int)` | `src/main/marume.ts` `round` | 0から離れる向きの四捨五入 |
| `Common/Marume.cs:15-33` `Round(decimal?, int)` | `src/main/marume.ts` `roundOrNull` | null は null のまま返す |
| (.NET の decimal) | `src/main/decimal.ts` `Dec` | decimal.js の共有クローン |

## 意図した差異

1. keta が範囲外(0〜28 の整数以外)のとき、`ArgumentOutOfRangeException` の代わりに `RangeError` を投げる。
2. TypeScript 側だけのガードを足した。keta が 1.5 や NaN、±Infinity の場合は `RangeError`。
   C# では型で防がれる入力。
3. 符号付きゼロ(例: -0.4 を 0 桁に丸めた値)の表示は固定していない。レガシー側の挙動が未確認。

## 移植していないもの

なし(34行すべて対応)。

## 検証結果

- `equivalence cases executed: 128`(vitest 128 件、すべて成功)
- Canary: 丸めモードを ROUND_HALF_EVEN に変更 → 43 件失敗
- Canary: keta の上限を +1 → 3 件失敗
- `tsc --noEmit`: エラーなし
- 実行環境は Node 22.18.0。要件は Node 24 LTS だが、24 では未検証。

## 対象バージョン

| 構成要素 | 版 | 備考 |
|---|---|---|
| Node.js | 24 LTS 必須(`.nvmrc`、`engines`) | このPCは 22.18.0。**24 は未検証** |
| TypeScript | 7.0.2 | |
| vitest | 5.1.2 | |
| decimal.js | ^10.6.0 | 更新方針が決まるまで固定を検討 |

サポート終了日と出典はブリーフの Target versions 表を参照(`MODERNIZATION_BRIEF.md`)。

## architecture-critic のレビュー結果

HIGH 3件、MEDIUM 3件、LOW 6件。

### 対応した項目

- **H1(部分対応)**: `decimal.ts` のコメントから「レガシーに合わせた」を外した。確認済みの範囲(丸めは引数で明示するため設定に依存しない)と、未確認の範囲(算術の丸めと有効桁の .NET との同等性)を分けて書いた。
- **H3(部分対応)**: `.nvmrc` を追加し、対象バージョンの表を上に載せた。

### 対応していない項目(理由つき)

- **H2**: `dotnet` で `Math.Round` の出力を書き出し、ゴールデンファイルで突き合わせる案。
  ブリーフ Q3 でユーザーが「手計算のみ」を選んだので、私の判断では変えない。
  この PC には dotnet 10.0.402 がある。ユーザーが方針を変えれば実施できる。
- **H1(残り)**: 乗除の丸めと桁数が .NET と同じか。TanniryoCalc の移植時に、手計算の期待値で確かめる。
- **H3(残り)**: `engine-strict=true` は、この PC(Node 22)で `npm install` が失敗するので入れていない。`package-lock.json` はコミット対象にする。
- **M1**: `Dec` の型と値を同名にする設計の見直し、`dec(s: string)` ファクトリ、NaN/Infinity/範囲の検査。後続モジュールで `Dec` を作る場面ができたときに検討する。
- **M2**: 符号付きゼロと末尾ゼロの表示。帳票・DB 文字列化を実装するときに決める。
- **M3**: `@domain/*` エイリアスの二重管理と deep import の禁止(ESLint)。
- **L1〜L6**: `isolatedModules` / `verbatimModuleSyntax` の追加、拡張子付き import、`roundOrNull` の型表現、テストの重複整理、Prettier/ESLint の導入、上限 28 の根拠確認。

## 後続モジュールへの引き継ぎ

- `ZeroSeiki` など表示を扱うモジュールで、符号付きゼロと末尾ゼロの扱いを決める(レガシーの実挙動は未確認)。
- 乗除をラップする関数の要否を、TanniryoCalc の移植前に決める。
