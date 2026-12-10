# Common/ZairyoKbn 変換ノート

対象: `legacy-shukka/src/LegacyShukka/Common/ZairyoKbn.cs`(52行)→ TypeScript
関連ルール: RULE-136(区分 1〜6 の名前とビン記号、P1、High)、RULE-064(骨材だけ表面水率を入力できる、P1、Medium)。
どちらも P0 ではなく、人のレビュー対象外。

## 同値性の強さ

**同値性は trace ベース(手計算)。このPCではレガシーを実行していない。**
ブリーフ Q3 で「手計算のみ」を選んだ。期待値は C# の配列とコードを1行ずつ読んで手で出した。

## 対応表

| レガシー | 新 | 内容 |
|---|---|---|
| `ZairyoKbn.cs:9-24` 定数 | `src/main/zairyoKbn.ts` `ZAIRYO_KBN`(`as const`)と `ZairyoKbn` 型 | enum は使わない |
| `ZairyoKbn.cs:27-30` `KBN_MEI`、`Max` | `MEI`(`Record<ZairyoKbn, string>`)、`ZAIRYO_KBN_MAX` | 最大値は定数 |
| `ZairyoKbn.cs:33-36` `GetMei` | `getMei` | 範囲外は空文字 |
| `ZairyoKbn.cs:39-45` `KBN_KIGO`、`GetKigo` | `KIGO`、`getKigo` | C / F / W / S / G / AE |
| `ZairyoKbn.cs:48-51` `IsKotsuzai` | `isKotsuzai` | 4・5 だけ true |
| (なし) | `isZairyoKbn(value: unknown)` | 追加。DB・API の値を確かめる入口 |

## 意図した差異

- **D1:** C# は `int` なので、整数でない値、文字列、null、bigint は入らない。TS は `number` を受けるので、これらは範囲外と同じく空文字 / false を返す。例外は投げない。文字列 `"2"` を 2 として扱うような型変換もしない。
- **追加(レビュー M2):** `isZairyoKbn` を足した。DB や API から来た値は、これで確かめてから使う。不明な区分を黙って空文字にするのはレガシーと同じだが、呼び出し側が壊れたデータを見逃さないための入口。

## 移植していないもの

なし(52行すべて対応)。

## RULE-064 の確認事項

「表面水率は骨材だけという制限を、サーバー側でも強制するか、画面だけか」は、このモジュールでは決められない。判定関数だけを移植した。表面水率を扱う画面と API(Phase 3〜4)で決める。

## 検証結果

- `equivalence cases executed: 104`(vitest 104 件、すべて成功。全体は 415 件)
- `tsc --noEmit`: エラーなし
- Canary(各回、コードを元に戻して確認):
  - 骨材判定に 6 を足す → 2 件失敗
  - 記号 `AE` を `A` に変える → 1 件失敗
  - 区分の上限を +1 する → 3 件失敗
  - 整数チェックを外す → 7 件失敗
  - `typeof` チェックを外す → 0 件失敗。`Number.isInteger` が文字列を変換しないため、結果が変わらない(等価な変更)。テストの漏れではない。
- 最初の実装(配列 2 本 + 範囲チェック + `?? ""`)では、上限 +1 と整数チェック除去のカナリアが失敗しなかった。レビューで、2 つの安全策が重なっていて等価な変更になっていると分かり、`Record` と型ガードに 1 本化した。その後は両方とも失敗するようになった。
- 実行環境は Node 22.18.0。要件は Node 24 LTS。24 では未検証。

## architecture-critic のレビュー結果

HIGH はなし。.NET の `int` として取りうるすべての入力で、挙動はレガシーと一致する。

### 対応した項目
- **M1:** 配列 2 本と `?? ""` をやめ、`Record<ZairyoKbn, string>` と型ガード 1 本にした。コンパイラが全区分の名前と記号の存在を確かめる。
- **M2:** `isZairyoKbn(value: unknown): value is ZairyoKbn` を追加した。`ZairyoKbn` 型が使われるようになった。
- **M3:** 文字列、null、undefined、bigint、真偽値、配列を渡すテストを追加した(28 件)。型変換せずに空文字 / false になることを固定した。
- **L1:** `ZAIRYO_KBN_MAX` を `ZAIRYO_KBN.KONWAZAI_EKI` から導くようにした。
- **L2(一部):** 「前の版の DB にビン記号を入れるときに使う」「混合比率は全部の材料で入力できる」をコメントに戻した。

### 対応していない項目(理由つき)
- **M3(残り):** 不明な区分が DB から来たとき、`getMei` は黙って空文字を返す。これはレガシーと同じなので変えない。壊れたデータを検出する責任は、呼び出し側(Phase 3 以降の DB・API 境界)で `isZairyoKbn` を使って負う。
- **bigint:** better-sqlite3 の `safeIntegers` を使うと、区分が bigint で来る。そのときは空文字 / false になり、エラーにならない。データ層の移植時に `safeIntegers` を使わない方針を確認する。
- **L3:** `-0`、`0.999999`、`6.000001` のテストは追加した。第二の独立した転記との突き合わせは見送る。
- **L4:** ソースはダブルクォート、テストはシングルクォート。Prettier / ESLint を導入する段階で統一する(Marume の引き継ぎと同じ)。
- **L5:** `index.ts` は再エクスポートだけ。`@domain/*` の規約に合わせて残す。

## 後続モジュールへの引き継ぎ

- データ層で、DB から読んだ `ZAIRYO_KBN` の値に `isZairyoKbn` を通す。不正値のときの扱い(エラーにするか、空文字で通すか)を決める。
- RULE-064 のサーバー側強制の有無を、表面水率を扱う画面と API で決める。
