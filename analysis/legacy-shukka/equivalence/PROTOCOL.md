# 新旧の出力比較の約束事(2026-12-09、ユーザー許可のもと .NET を実行)

## 構成(領域 = Common / Master / Report。proof_pack は領域のフォルダを見る)
```
equivalence/
  harness/<名前>/<名前>.csproj, Program.cs   レガシーのソースを Compile Include で参照する .NET ハーネス(Directory.Build.props 共通)
  runners/<名前>.equiv.test.ts                新しい側(TypeScript)の実行。`npx vitest run --config vitest.equiv.config.ts <ファイル>`
  <領域>/inputs/<グループ>.json               新旧共通の入力(開発用ケース)
  <領域>/legacy/<グループ>.json               レガシー(.NET)の出力
  <領域>/new/<グループ>.json                  新しい側の出力
  <領域>/cases.json                            開発用ケース(compare.py の形式。パスは cases.json のフォルダからの相対)
  <領域>/fresh/…, <領域>/fresh-cases.json      新しい入力(開発で使っていないもの。10 件以上)
```
## 出力の形(新旧で同一にする)
- グループごとに 1 ファイル。UTF-8、LF、インデント 2、末尾に改行 1 つ。トップは `[{"id": "...", "result": ...}]` か、例外・失敗は `{"id": "...", "error": "<例外の型名だけ>"}`(メッセージ文は入れない)。
- キーの順序は、新旧とも手で決めた同じ順にする。decimal は文字列(不変カルチャ、末尾の 0 を落とした正規形)で出す。日付・文字列はそのまま。
- 比較は compare.py(バイト比較)で行う。差が出たら、そのまま報告する(出力を手で直さない。マスクは本当に毎回変わる値だけ)。
## 守ること
- レガシー(legacy/legacy-shukka)には何も書かない。ハーネスの obj / bin はハーネスのフォルダに作る。
- 新しい側のコード(modernized/, src/, app/)とテストは変更しない。差があれば報告する(直すかどうかは別に決める)。
- 使い捨ての DB は一時フォルダに作り、終わったら消す(DbAccess.DbPath を差し替える)。
