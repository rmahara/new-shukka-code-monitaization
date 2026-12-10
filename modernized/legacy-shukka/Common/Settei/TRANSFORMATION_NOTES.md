# Common/Settei 変換ノート

対象: `legacy-shukka/src/LegacyShukka/Common/Settei.cs`(131行)→ TypeScript
関連ルール: RULE-062(材料区分ごとの合否判定基準、P1、Medium)、RULE-133(差%の小数桁、P1、Medium)。
どちらも P0 ではなく、人のレビュー対象外。

## 同値性の強さ

**同値性は trace ベース(手計算)。このPCではレガシーを実行していない。**
ブリーフ Q3 で「手計算のみ」を選んだ。期待値は C# のコードと `NumberStyles` の仕様を読んで手で出した。

## 分割方針(ユーザー承認済み)

Settei は DB に直接つながっている。ブリーフの順では Settei が DbAccess より先なので、次のように分けた。
- **このモジュール:** 値の解釈(既定値、数値の解析、区分の範囲チェック、保存する文字列)。DB には `SetteiStore` インターフェース(`get(key): string | null`、`set(key, value)`)を介して触る。テストはメモリ上の偽ストア。
- **次の Common/DbAccess:** better-sqlite3 で `SetteiStore` を実装する(`SELECT SETTEI_CHI ... WHERE SETTEI_KEY = ?` と `INSERT ... ON CONFLICT(SETTEI_KEY) DO UPDATE`)。本物の SQLite でのテストもそこで書く。

## 対応表

| レガシー | 新 | 内容 |
|---|---|---|
| `Settei.cs:11-26` 定数 | `src/main/settei.ts` `KEY_*` | `ZAIRYO_KBN_MIN` は ZairyoKbn モジュールの `ZAIRYO_KBN_MIN` へ(`FrmTanniryoJoken` が使うため追加) |
| `Settei.cs:31-41` `GetString` | `getString(store, key, default)` | null だけが既定値(空文字は空文字のまま) |
| `Settei.cs:46-54` `GetDecimal` | `getDecimal` + `parseNumber.ts` `parseDecimal` | |
| `Settei.cs:59-67` `GetInt` | `getInt` + `parseNumber.ts` `parseInt32` | |
| `Settei.cs:72-79` `SetValue` | `setValue` | `store.set` に渡すだけ。SQL は DbAccess 側 |
| `Settei.cs:82-88` `KaishaMei` / `KojoMei` / `GosaInjiKeta` | `getKaishaMei` / `getKojoMei` / `getGosaInjiKeta` | DB に触るのでプロパティではなく関数 |
| `Settei.cs:94-122` `GetHanteiKijun` / `SetHanteiKijun` / `GetHanteiKijunAll` | 同名の関数 | 全区分は `ReadonlyMap<ZairyoKbn, Dec>` |
| `Settei.cs:124-130` `CheckZairyoKbn` | `assertZairyoKbn`(内部) | |

## 意図した差異

- **D1:** 区分が範囲外のとき、`ArgumentOutOfRangeException` の代わりに `RangeError`。整数でない値も同じ。メッセージは `材料区分は 1〜6 です。(値)` で、DB に触る前に弾く。
- **D2:** 保存する数値の文字列で、末尾の 0 を保たない(`1.50` は `"1.5"`)。指数表記は使わない。読み戻した値は等しい。
- **D3:** decimal の範囲(約 ±7.9×10^28)を超える文字列は、既定値を返す。
- **D4(レビュー H1 で追加):** decimal の解析が .NET より厳しい。受け付けるのは `[空白][+-]数字[.数字][空白]` だけ。次は既定値(合否基準なら 0)になる。
  - `.5`、`5.`、`1.5-`(末尾の符号。.NET では負数)、`1,000`(桁区切り)
  - これらは `NumberStyles.Number` の定義上は .NET が受け付けるはずだが、実行して確かめていない。ブリーフの「手計算のみ」と、ユーザーが選んだ「確実なものだけ固定する」に従い、固定していない。
  - **リスク:** 手で書き換えた `HANTEI_KIJUN_n` が `.5` だと、0.5 ではなく 0 になり、合否判定が黙って変わる。画面とレガシーの初期データが書く値は `"1"`、`"2"`、`"3"`、`"0"` などの正規の書き方なので、起きるのは手で編集・取り込みした行だけ。
- **D5(レビュー M1 で追加):** `setHanteiKijun` は NaN、無限大、decimal の範囲外を `RangeError` にして保存しない(C# の decimal はこれらを持てない。書いても読み戻せない)。

## 移植していないもの

SQL と ADO.NET(`DbAccess.Scalar`、`Execute`、`P`)に結びついた部分。DbAccess モジュールで `SetteiStore` の実装として作る。

## 検証結果

- `equivalence cases executed: 175`(vitest 175 件、すべて成功。全体は 590 件)
- `tsc --noEmit`: エラーなし
- Canary(各回、コードを元に戻して確認):
  - 空文字を既定値扱いにする → 2 件失敗
  - `GOSA_INJI_KETA` の既定を 1 にする → 5 件失敗
  - 区分チェックを除去 → 24 件失敗
  - decimal の範囲チェックを除去 → 3 件失敗
  - int32 の範囲チェックを除去 → 2 件失敗
  - 保存を `toFixed()` から `toString()` に変える → 3 件失敗
  - 区分チェックを DB 参照の後に回す → 7 件失敗
  - int の前後の空白を許さない → 4 件失敗
- 最初の実装は正規表現をテンプレート文字列で組み立てて、`\.` が「任意の1文字」になる誤りがあり、`1e2`、`1 2`、`0x10` が通った(テスト 4 件で検出)。正規表現リテラルに直して解消した。
- 実行環境は Node 22.18.0。要件は Node 24 LTS。24 では未検証。

## architecture-critic のレビュー結果

### 対応した項目
- **M1:** `setHanteiKijun` の検査(D5)とテスト 7 件。
- **M4:** 区分の一覧を `Object.values(ZAIRYO_KBN)` から導く。`ZAIRYO_KBN_MIN` を ZairyoKbn に追加した(`FrmTanniryoJoken.cs:88,183` が使っている)。
- **M2(一部):** `SetteiStore.get` は、DB の値が数値で返っても文字列にして返す約束をコメントに書いた。
- **L2:** エラーメッセージに値を入れた。
- **H1(一部):** 動作は変えず、D4 として記録した。

### 対応していない項目(理由つき)
- **H1(動作の変更):** `.5`、`5.`、`1.5-`、`1,000` を受け付けるようにする案。ユーザーが「確実なものだけ固定する」を選んだので、私の判断では変えない。選択肢は次の2つ。
  1. `.5` と `5.` だけ受け付ける(リスクが小さい)。
  2. DbAccess の移行時に、dotnet で実測する。または M_SETTEI に正規でない行がないかを調べる。
  - この PC には dotnet 10.0.402 があるので、実測は可能。
- **M2(残り):** better-sqlite3 の実装側で `String(v)` にして返す。実装と、本物の SQLite でのテストは DbAccess で行う。
- **M3:** `@domain` エイリアスは `tsc` と vitest では動く。Next.js のビルドで通るかは、Next のひな形ができたあとに `next build` で確かめる(未検証)。エイリアスが `tsconfig.json` と `vitest.config.ts` の 2 か所にある点は、Marume のレビュー(M3)と同じ。
- **L1:** 小数部が 29 桁以上の文字列で、.NET は丸め、Dec はそのまま保つ。影響は小さいので、コードは足さない。
- **L3、L4:** 記録のみ。
- **設計の問い:** 関数に store を渡す形を保つ(クラスにしない)。呼び出しが増えて面倒になったら、`bindSettei(store)` で束ねる。同期のインターフェースは、better-sqlite3 が同期なのでそのまま。

## 後続モジュールへの引き継ぎ

- **DbAccess:** `SetteiStore` の SQLite 実装と、本物の SQLite でのテスト。DB の値は `String(v)` にして返す。better-sqlite3 は native addon なので、Next では `serverExternalPackages` が要る。dev では接続を `globalThis` に持たせる。
- **DbAccess:** M_SETTEI に、正規でない書き方(`.5` など)の行がないかを調べる確認の手順を決める(D4 のリスク)。
- **画面・API(Phase 3〜4):** `GOSA_INJI_KETA` は負数も通る(RULE-133)。`Marume.round` は 0〜28 以外の桁で `RangeError` を投げるので、呼び出し側で扱いを決める。
- RULE-062 の確認事項「未設定の区分の許容値 0%(厳しい判定)は意図どおりか」は、合否判定を使う画面で確認する。
