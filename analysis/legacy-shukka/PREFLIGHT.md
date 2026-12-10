# PREFLIGHT — legacy-shukka

- 実施日: 2026-12-08
- `legacy/legacy-shukka` → `D:\_source\_work\hikiai\20261223-ai\legacy-shukka`(Windows の junction。コピーはしていない。読み取り専用で扱う)

## Answers

### 1. Scope
完全なシステム

### 2. Build & test locally
できる

> 注記(Claude): 依頼文では「利用者の PC には .NET がない」前提だが、この開発 PC には `dotnet 10.0.402` が入っていた(Check 3 参照)。回答「できる」はこの開発 PC のことと解釈。CI の所要時間は未回答(**人が埋める未回答項目**)。

### 3. Bespoke build infrastructure
ない

### 4. Prior attempts
ない(フェーズ1が初めて)

### 5. Off limits
ない

## Check 6 の結論(スコープ境界)

**単独のリポジトリ**。`legacy-shukka/` は独自の `.git`(7 コミット)を持ち、上位に sln・reactor ルートはない。外向き(外部ソースへの参照)・内向き(外部からの利用)の依存はなし。blast radius なし。

## 結果一覧

| # | チェック | 状態 | 内容・対応 |
|---|---|---|---|
| 0 | 人への確認 | ✅ | 5 問すべて回答済み(CI 所要時間のみ未回答) |
| 1 | スタック判定 | ✅ | C# / .NET 10 WinForms(`net10.0-windows`)、SQLite(`Microsoft.Data.Sqlite 10.0.15`)。`.cs` 59 ファイル・15,048 行(コード 10,636 行)。画面は `Frm*.cs` + `Designer.cs`。DB 初期化・サンプルデータは `Common/DbInit*.cs` のコード内 |
| 2 | 分析ツール | ⚠️ | `scc 4.1.0` ✅、`python3 3.13` ✅、`lizard` ❌(portfolio 専用なので影響なし。`pip install lizard`)、`cloc` なし(不要) |
| 3a | ビルド定義 | ✅ | CI 定義・`nuget.config`・`Directory.Build.props` なし。標準の `dotnet` 単一プロジェクト。独自のビルド機構なし。`win-x64.pubxml` は自己完結・単一ファイル発行 |
| 3b | スモークテスト(レガシー) | ✅ | `dotnet 10.0.402` あり。`legacy/` を汚さないよう scratch へコピーして `dotnet build -c Release` → 成功(警告0・エラー0・4秒) |
| 3b | スモークテスト(移行先) | ✅ | scratch で `npm i typescript vitest better-sqlite3` が成功し、vitest で SQLite を使う 1 テストが通った(Node v22.18.0) |
| 4 | ソースの完全性 | ⚠️ | 参照切れの include なし。DDL は独立ファイルでなく `DbInit.cs` 内。配備・設定ファイルなし。**バイナリのみ**: `publish/LegacyShukka.exe`、`publish/shukka.db`(出来上がりのサンプルDB)。`legacy/src/.../bin,obj` にビルド成果物が残っている(.gitignore 対象) |
| 5 | 任意の文脈 | ✅ | 運用テレメトリなし。`legacy-shukka/` は git 履歴あり(7 コミット) |
| 6 | スコープ境界 | ✅ | 単独リポジトリ(上記) |
| 7 | 編集保護 | ⚠️ | `permissions.deny` に `Edit(legacy/**)` なし(ユーザー設定・プロジェクト設定とも)。junction の実体 `Edit(//d/_source/_work/hikiai/20261223-ai/legacy-shukka/**)` も未設定。下記の設定例を追加すると安全 |

### Check 7 の設定例(プロジェクトの `.claude/settings.json`)

```json
{ "permissions": { "deny": ["Edit(/legacy/**)", "Edit(//d/_source/_work/hikiai/20261223-ai/legacy-shukka/**)"] } }
```

権限ルールは Claude のファイルツールと一部のシェルコマンドだけを対象にします。スクリプトが直接ファイルを開く場合は防げません。確実にするには OS 側(読み取り専用マウントなど)で守ります。

## 注意点(人の判断が要る)

1. **.NET の有無の食い違い**: 依頼文は「.NET がない」前提で、計算の突き合わせは手計算とサンプルデータで行う方針。実際にはこの PC には .NET 10 SDK があり、レガシーをビルド・実行できる。レガシーを実際に動かして計算結果を比べるかどうかを、実装前に確認したい。
2. `publish/shukka.db` は仕様の読み取り元として扱ってよいかも確認したい(「ソースコードだけから」という指示との関係)。

## コマンドごとの判定

| コマンド | 判定 | 理由 |
|---|---|---|
| assess / map / extract-rules | Ready | scc・python3 あり。参照切れなし |
| brief | Ready | 発見成果物のみ必要 |
| transform / reimagine | Ready | 移行先(Node + TypeScript + SQLite)がこの PC で動くことを確認済み |
| harden | Ready-with-gaps | 専用の SAST ツールなし(Claude による手動レビューのみ) |
| uplift | 対象外 | 同一スタックの版上げではない(C# → TypeScript) |

## 最重要の対応

致命的な赤はなし。強いて挙げれば、上の「.NET の食い違い」(実機突き合わせをするかどうか)を決めること。

次のステップ: `/code-modernization:modernize-assess legacy-shukka`
