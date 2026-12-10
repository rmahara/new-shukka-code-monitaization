# TRANSFORMATION_NOTES — Report/TanniryoYomikomi(+ ShukkaKey の keySql)

対象: `TanniryoCalc.cs:155-313`(DB 読み込み) → `src/main/{denpyoList,readers,yomikomi,index}.ts`。あわせて `ShukkaKey.cs` の SQL 条件・パラメータ(22-30, 54-70, 84, 115-145)を `Common/ShukkaKey/src/main/keySql.ts` に追加(ShukkaKey MEDIUM の持ち越し項目を解消)。
等価性の根拠は**トレース基準**(.NET は未実行)。ゴールデンは DbInitSample の 36 伝票を `yomikomi` で読み、Calc の fixture(C# を読んだ Python 再実装の出力)の入力と全フィールドで一致、`sakusei` も expected と一致。

## 対応表

| legacy | target |
|---|---|
| `GetDenpyoList(string…)` (155-180) | `denpyoList.ts` `getDenpyoList` |
| `GetDenpyoList(DateTime…)` (182-192) | **移さない**(タイムゾーン・カルチャ依存を避ける。呼び出し側が `yyyy-MM-dd` 文字列を渡す) |
| `Sakusei` / `Yomikomi` (194-222) | `yomikomi.ts` `sakusei` / `yomikomi` |
| `YomikomiHeader` (224-252) | `yomikomi.ts` `yomikomiHeader`(非公開) |
| `YomikomiShukkaShiji` / `YomikomiBin` / `YomikomiHaigoTanni` (254-295) | `readers.ts` |
| `YomikomiDokaju` (297-313) | `yomikomi.ts` `yomikomiDokaju`(非公開) |
| `YoteiKey.WHERE/Where/On/BangouSql/P`、`DenpyoKey.WHERE/Where/On/BangouSql/HyojiSql/P` | `ShukkaKey/keySql.ts` |

## 設計上の判断

- `Db` を引数で渡す(グローバルな接続を持たない)。`SqliteParameter[]` は「@ なしのキー名のオブジェクト」(DbAccess の規約)。
- 例外: 伝票がなければ `Error`(C# は InvalidOperationException。メッセージは同じ)。
- `getHanteiKijunAll` の `ReadonlyMap<ZairyoKbn, Dec>` は `ReadonlyMap<number, Dec>` へそのまま渡せた(型エラーなし)。

## レガシーどおりに固定した癖(ユーザー承認済み)

1. 配合番号が NULL の伝票は `HAIGO_NO = ''` で単位量を引き、`''` の行を拾う。
2. `SHIJI_RYO = ''` の行は `IS NOT NULL` を通り、null 値で `yomikomiShukkaShiji` に入る。
3. 出荷No の条件は 0 埋め文字列を文字コードで比較する(「2」を指定すると何も当たらない)。

## 固定していないもの

`yoteiParams` の `extra` に同名キーがあるとき、負数の printf(SQLite と TS の `pad` が食い違うが想定外)、.NET と JS の Trim の差、例外クラス。

## 検証結果

- keySql 69 件 + Yomikomi 150 件(getDenpyoList 45 / yomikomi 24 / 部品 40 / サンプル 41)。`equivalence cases executed: 36`。全体テストと `tsc --noEmit` は通過。
- 変異テスト 31 種はすべて検出(テスト作成時。参照実装で実施。同値変異 2 つは別の変異に差し替え)。
- カナリア(実装に対して): 動荷重の ORDER BY 入れ替え → 31 failed / Trim 除去 → 4 failed / M_HAIGO の LEFT→INNER JOIN → 21 failed / `SHIYO_FLG === 1` を `!== 0` に → 2 failed / `IS NOT NULL` 除去 → 1 failed / keySql の printf 桁 → 16 failed。すべて復元して 402/402。

## architecture-critic

結果は下の節に記録する。

| # | 重大度 | 内容 | 扱い |
|---|---|---|---|
| — | HIGH | なし(SQL に値の埋め込みなし、文字列・ORDER BY・NULL・評価順は C# と一致) | — |
| 1 | MEDIUM | 複数 SELECT が別トランザクション | **対応済み**: `yomikomi` を `runInTransaction` で包んだ(全テスト通過) |
| 2 | MEDIUM | 等価性の根拠が Python 再実装に依存(循環) | 認識済み。notes 冒頭と README に明記。SQL 文字列は keySql のテストで C# の文字列と 1 文字単位で固定済み。.NET 実行での突き合わせは未実施(最終 notes の未検証事項) |
| 3 | MEDIUM | `yoteiParams` の extra が同名キーを上書き | **未対応**: 承認済みテストが「key → extra の順」を固定しているため変更しない。同名キーを渡さないのは呼び出し側の責任(C# は重複パラメータで不定)。フォローアップ |
| 4–8 | LOW | alias の識別子検証、型の緩さ、`ToDictionary` の重複、Trim の差、prepare の繰り返し | フォローアップ |
| 9–11 | NIT | 命名、`@internal` の付与 | フォローアップ |
