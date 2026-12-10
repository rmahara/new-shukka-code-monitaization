# TRANSFORMATION_NOTES — Report/TanniryoModel

対象: `legacy/legacy-shukka/src/LegacyShukka/Report/TanniryoModel.cs`(333 行) → `src/main/{constants,types,functions,index}.ts`
等価性の根拠は**トレース基準**(.NET は未実行)。このモジュールは型と定数と 2 つの小さな関数だけで、計算は TanniryoCalc / TanniryoInji で行う。

## 対応表

| legacy | target |
|---|---|
| `RETSU_SU`, `RETSU_*_KEI`, `HYOMENSUI_KETA`, `DEFAULT_KEIRYO_KETA`, `TANNI_KETA_TSUIKA` (TanniryoCalc.cs:26-44) | `constants.ts` |
| `TOCHU_KETA` (TanniryoCalc.Inji.cs:12) | `constants.ts` |
| `enum TanniryoGyoShubetsu` 24 値 (135-190) | `GYO_SHUBETSU` + `GyoShubetsu`(文字列リテラル union) |
| record 群 `BinJoho`…`TanniryoInjiGyo` (17-209) | `types.ts` の readonly interface |
| `TanniryoKekka` (217-310) | `types.ts` `TanniryoKekka`(メソッドなし) |
| `TanniryoHeader.DenpyoNo` (75) | `denpyoNoOf` |
| `TanniryoKekka.HyojiRetsu` (319) | `hyojiRetsu(retsu)` |
| `TanniryoKekka.KetsugoHani` / `ToInjiGyo` (322, 329) | TanniryoInji の `makeKetsugoHani` / `makeInjiGyo`(循環参照の解消) |

## 設計上の判断

- **循環参照の解消:** C# では `TanniryoKekka` が `TanniryoCalc` を呼び、`TanniryoCalc` が `TanniryoKekka` を返す。TS ではデータ型にメソッドを持たせず、Model ← Calc ← Inji の一方向にした。
- **enum は使わない:** 順序付き readonly 配列＋リテラル union(ユーザー規約)。行種別は 24 個(順算 10・判定 7・逆算 7)。
- **既定値のある項目も必須:** `binKigo`、`shijiRyo`、`keiryoJikoku` など C# で既定値がある項目は TS では必須(ユーザー承認済み)。呼び出し側(Yomikomi など)が明示的に渡す。
- 型のプロパティは C# の PascalCase を camelCase にした。`decimal?` は `Dec | null`。

## 移行しなかったもの

`KetsugoHani`、`ToInjiGyo`(後続モジュールで関数として実装)。

## 検証結果

- テスト 43 件(constants 15 / functions 28)。`equivalence cases executed: 43`(構造の固定。計算の等価性は TanniryoCalc 以降)。
- 全体テストと `tsc --noEmit` は通過。型の形は `@ts-expect-error` で確認。
- カナリア: `drop !isKei → 4 tests failed` / `RETSU_SU 15→14 → 4 tests failed` / `enum に 1 値追加 → 5 tests failed`。すべて復元して 43/43。

## architecture-critic

型だけのモジュールなので、独立したレビューは TanniryoCalc と合わせて行う(型の使われ方を見ないと評価できないため)。

## 引き継ぎ

- `TanniryoNyuryoku.hanteiKijun` は `ReadonlyMap<number, Dec>`。Settei の `getHanteiKijunAll` は `ReadonlyMap<ZairyoKbn, Dec>` を返すので、Yomikomi で受け渡す際に型を合わせる。
- C# の `BinRetsuTaio` は Dictionary/List。TS では `ReadonlyMap<number, number>` と `readonly number[]`。
