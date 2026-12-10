# Common/DbHojo 変換ノート

- 元: `legacy-shukka/src/LegacyShukka/Common/DbHojo.cs`(52行)
- 先: `modernized/legacy-shukka/Common/DbHojo/src/main/count.ts`、`index.ts`
- 規則: RULE-067(件数・存在確認は、行なし・NULL を 0 とみなす。確度 High)
- 同等性の根拠: **トレース方式**。.NET は実行していない。期待値は C# ソースから手で導いた。

## 対応表

| レガシー (DbHojo.cs) | 移植先 | 内容 |
|---|---|---|
| `Count(sql, prms)` 15-18 | `count(db, sql, params)` | `scalar` の結果を件数にする |
| `Count(cn, tran, sql, prms)` 23-26 | 同じ `count`(D6) | `runInTransaction` が渡す同じ `db` で調べる |
| `ToKensu` 28-35 | `toKensu`(内部) | null / 未定義は 0。number・bigint は安全な整数に変換 |
| `Exists(...)` 2種 40-51 | `exists(db, sql, params)` | `count > 0` |

## 意図した差異

| # | 内容 | 理由 |
|---|---|---|
| D6 | トランザクション版のオーバーロードを持たない | better-sqlite3 は接続単位でトランザクションを持つ。DbAccess の D6 と同じ |
| D1 | 文字列(`'3'`、`'abc'`)は TypeError | `Convert.ToInt64` は文字列を解析するが、`COUNT(*)` は常に整数。取り違えを黙って通さない |
| D2 | REAL(`2.5`)は TypeError。安全な整数(±2^53-1)の外は RangeError | レガシーは REAL を銀行丸め、int64 まで通す。件数が 2^53 に届くことはない |

戻り値は `number`(C# は `long`)。ユーザー承認済み。

## 移植しなかったもの

- なし(52行すべて移植)。

## 検証結果

- テスト: DbHojo 62件(レビュー対応で6件追加)。全体 870件が通り、`tsc --noEmit` もクリーン。
- equivalence cases executed: 62件(トレース方式)。
- カナリア(壊して赤になることの確認):
  - 閾値を `> 0` から `> 1` に → 5件失敗
  - NULL を 0 でなく 1 にする → 8件失敗
  - 整数チェックを外す → 5件失敗
  - 安全な整数の範囲チェックを外す → 5件失敗
  - `-0` の正規化を外す(レビュー L2) → 1件失敗
- 確認していないもの: トランザクションの可視性は `db` を 1 つ渡す設計なので、実装を壊す形のカナリアは作れなかった。テスト(未コミット行が見える、ロールバックで消える)が直接その挙動を確認している。
- 固定していないもの: `SELECT 3.0`。JS では整数の `3` と区別できない。

## architecture-critic のレビュー結果

HIGH は 0件。

### 適用した

- **M1**: 件数として読めないときのエラー(TypeError/RangeError)に SQL の先頭 80文字と値を載せ、`cause` に元のエラーを残す。パラメータの値は載せない。
- **M2**: 「REAL は TypeError」の説明を「小数を持つ REAL」に直した(`SELECT 3.0` は整数として通る。レガシーも 3)。
- **M3**: 存在しないテーブルなどの SQL エラーが 0 に化けず投げられることのテスト、`COUNT(DISTINCT col)`(FrmJisseki の実際の形)のテストを追加。
- **L2**: `-0.0` を 0 にそろえるテストを追加。
- **L3(命名)**: 内部関数を `toKensu` から `toCount` に変更。公開名 `count` / `exists` はレガシーと対応させるため据え置き。

### 未対応(記録のみ)

- LOW: トランザクションなし版のレガシーは毎回別の接続で、外側のトランザクションの未コミット行は見えなかった。移植先は渡した `db` で調べるので見える。呼び出し側(FrmHaigo など)の移植時に、外側の `tx` を渡すのは「自分の書込みを見たい」ときだけにする。FrmHaigo.Db.cs:178・198 は `RunInTransaction` の外であることを確認したが、全呼び出しは追っていない。
- LOW: SQL エラーの型がレガシーの `SqliteException` と better-sqlite3 の `SqliteError` で異なる(型で catch する呼び出しがあれば差が出る。未確認)。
- LOW: bigint の分岐は通常の `openDatabase` では届かない(`safeIntegers` を使わない設計)。テストが直接ハンドルの設定で通す。残すかはユーザー承認済み。
- LOW: 内部の異常は `TypeError`/`RangeError` で表す。型で catch する呼び出しはない想定。
- NIT: `exists` は `COUNT(*)` を全部数える(レガシー継承)。呼び出し側の移植時に `EXISTS`/`LIMIT 1` へ変える余地がある(SQL の変更は範囲外)。
- NIT: テスト表の `legacy:` の記述(FormatException、銀行丸め、`ExecuteScalar` の戻り値)は .NET を実行しておらず未検証。移植先はどちらでも安全に動く。
- 呼び出し(legacy-shukka/src): 27か所すべて `COUNT(*)`(1か所は `COUNT(DISTINCT BATCH_NO)`)。TEXT を返す SQL を渡す呼び出しはない。

## 次のモジュールへ

- NyuryokuCheck(144行)は DbHojo に依存しない見込み。DbInit は `count` / `exists` を使う可能性がある。
