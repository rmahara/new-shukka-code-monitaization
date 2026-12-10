# フェーズ2(code-modernization プラグイン)の記録

- 日付: 2026-12-09
- 対象: `legacy-shukka`(C# .NET 10 WinForms + SQLite)→ TypeScript(Node.js)+ SQLite の Web システム
- ブランチ: `phase/2-code-modernization`
- プラグイン: code-modernization v1.2.0
- 制約: フェーズ1のコード・履歴は読まない。仕様は `legacy-shukka/` のソースだけから作る。**.NET は一切実行しない**(ユーザー決定)。

## 1. 使ったスキルと順序

| 順 | スキル | 成果物 |
|---|---|---|
| 1 | preflight | `analysis/legacy-shukka/PREFLIGHT.md`(確認 5 問への回答を含む) |
| 2 | assess | `ASSESSMENT.md`、`ARCHITECTURE.mmd` |
| 3 | map | `topology.json`、`TOPOLOGY.html`、`*.mmd` |
| 4 | extract-rules(Workflow) | `BUSINESS_RULES.md`、`DATA_OBJECTS.md`、`rules_result.json` |
| 5 | review | `RULE_REVIEWS.json/.md`(P0 規則に対する人の判断) |
| 6 | brief | `MODERNIZATION_BRIEF.md`(Phase 1〜5、全体計画を承認) |
| 7 | transform(23 モジュール、Phase 1〜5 に分割) | `modernized/legacy-shukka/<領域>/<モジュール>/`(src/main、src/test、README、TRANSFORMATION_NOTES.md) |
| 8 | verify | `analysis/legacy-shukka/VERIFICATION.md/.json`、`equivalence/` |

`reimagine`・`uplift`・`harden` は使っていない。`transform` は 1 モジュールごとに「計画 → 承認 → 特性テスト → 承認 → 実装 → 証明 → カナリア → ノート → architecture-critic」を回した。

仕様書(`analysis/legacy-shukka/specs/*.md`)は、プラグイン標準の成果物ではなく、画面・帳票の実装前にソースから書き起こした補助資料(common-ui、frm-keiyaku、frm-bin、frm-haigo、frm-yotei、frm-jisseki、frm-dokaju、nonyusho、tanniryo-print)。

## 2. 人への確認依頼

AskUserQuestion の呼び出しは **48 回(質問 74 件)**。トランスクリプトから数えた。

| 種類 | 回数の目安 | 内容 |
|---|---|---|
| preflight の確認 5 問 | 1〜2 回 | 範囲・ビルドとテスト・独自のビルド基盤・過去の試行・変更禁止 |
| 抽出の深さ・分割方針 | 数回 | extract-rules の深さ(Standard/Thorough)と使うエージェント数の上限 |
| P0 規則の判断(review) | 数回(RULE-001/003/007〜012/043/117 ほか) | 正しい・誤り・要議論 |
| brief の Open Question | 数回 | フレームワーク、Node の版、突き合わせ方法、サンプル DB、旧 DB 移行、PDF ライブラリなど |
| 計画の承認 | 約 9 回(Phase 2〜5 の計画、全体計画) | 全体計画(Phase 3〜5 まとめて)を 2026-12-09 に承認 |
| 特性テストの承認 | 約 16 回 | モジュールごと、または 2〜3 本まとめて |
| テスト修正の承認 | 3 回(+ 今回 Phase 5 で 1 回) | 承認済みテストが矛盾していたときだけ。修正前に必ず聞いた(FrmHaigo 10 件、FrmDokaju 7 件、Phase 5 の 4 件ほか) |

中断した質問(「続けて」だけが返ってきたとき)は承認とみなさず、聞き直した。

## 3. つまずいた点

- **承認済みテストの誤り**: 「保存済みの値は表示桁まで許す(`hyoji`)」という仕様のため、拒否されるはずの入力を「未変更」と扱ってしまうテストが FrmHaigo と FrmDokaju で出た。実装ではなくテスト側の誤りだったので、ユーザー承認のうえ直した。
- **MessageBox の identity**: `useMemo` を付けていなかったため、ダイアログを開くたびに画面の `useEffect` が再実行され、入力が消えた。
- **公開 API の形違い(FrmBin)**: `BinData` と `BinInput` の取り違え。内部関数 `*Of` を足して解消。
- **GET が設定を書き換える(Phase 5 批評 H1)**: 単位量一覧の PDF 用 GET が M_SETTEI を 7 回別々に書いていた。1 つの IMMEDIATE トランザクションにまとめ、GET では保存しない形に直した。
- **Windows 環境**: heredoc の Python で正規表現が壊れる、コンソールが cp932、Bash の cwd が移る、`sleep` が使えない。絶対パスと Write ツール、バックグラウンド通知で回避した。
- **書き込めるサブエージェントの限り**: legacy-analyst と architecture-critic は読み取り専用。実装は general-purpose、テストは test-engineer に任せた。
- **仕様書と BUSINESS_RULES.md の食い違い**: RULE-031(縮小は縦倍率のみと読めるが、ソースは縦横の小さい方)、RULE-040(幅 622 と 637)など。常にソースを優先し、仕様書に差異として記録した。
- **verify の粒度**: 証明パックは最上位フォルダ(Common/Master/Report/Shukka)単位で判定する。サブモジュールごとに実行した JUnit XML を 1 つの suite にまとめて記録した。

## 4. プラグインの役に立った点・立たなかった点

役に立った点

- 「計画 → 承認 → テスト → 承認 → 実装 → カナリア」の型が決まっていて、承認の機会が自然に入る。
- `brief` の Phase 分けと完了基準が、そのまま作業の進捗管理になった(基準にチェックを付けていく)。
- カナリア(わざとコードを壊して赤を確認)の習慣がテストの質を上げた。各モジュールで 3〜7 種を実施した。
- `extract-rules` の参照者による検証で、根拠の弱い規則が弾かれた。
- `verify` のスクリプトが、判定の理由を言葉で出す(判断は人と数式で行い、AI の印象に頼らない)。

立たなかった点・不便だった点

- 1 モジュールごとの手順が重く、モジュールが 23 個あると承認の回数が多い。まとめ承認にしないと進まない。
- `verify` は「レガシーを実行できること」を前提にしている。.NET を動かさない今回の条件では、最大でも PARTLY PROVEN にしかならない。
- `verify` の module は最上位フォルダの単位で、入れ子のモジュール構成(領域/モジュール)と合わない。カナリアを全モジュール分用意するのは現実的でない。
- ブリーフの前提(例: Node 22)が、後で決めた内容(Node 24)と食い違い、手で直す必要があった。
- エージェント間でファイルが衝突しないよう、担当を細かく切る必要があった(共有ファイルは自分で編集した)。

## 5. 最終構成

- **画面**: 8 ページ(メニュー `/`、契約 `/keiyaku`、ビン `/bin`、配合 `/haigo`、予定 `/yotei`、実績 `/jisseki`、動荷重(表面水含む) `/dokaju`、単位量計量印字記録 `/tanniryo`)と、納入書プレビュー `/nonyusho`。実績画面から納入書へのリンクあり。
- **API**: `route.ts` 29 本(keiyaku 3、bin 3、haigo 5、yotei 3、jisseki 5、dokaju 6、nonyusho 1、tanniryo 3)。
- **ドメインモジュール**: 23(Common 10、Master 4、Report 6、Shukka 3)。
- **テスト**: 101 ファイル、**4826 件通過 + 5 todo**、`tsc --noEmit` クリーン、`next build` 成功。
- **PDF**: pdfkit。納入書は A5 横 1 枚、単位量計量印字記録は A4。レイアウトは「描画命令(DrawOp)」の純粋関数にして座標を直接テストした。
- **起動**: `npm install` → `npm run build` → `npm start`。Windows では `start-shukka.bat`(ASCII のみ・CRLF)。初回起動で `data/shukka.db` とサンプルデータ(架空)を作る。

## 6. 確認できたこと

- 全テストの通過(上記)。
- 計算ロジックの等価性は、ソースの読解、手計算、独立した Python の参照実装(サンプル 36 伝票の累計と比、単位量一覧の描画命令約 11,000 件のゴールデン)から導いた期待値との照合。
- 各モジュールのカナリア(壊して赤、戻して緑)。Phase 5 の批評で直した H1 もカナリア確認済み。
- 実サーバー(`next start`)で、メニュー・各画面のページが 200、一覧 API、削除ガード、納入書 PDF(`%PDF`、Content-Disposition)、単位量一覧 PDF(`%PDF`、2 ページ)、入力エラーの 400/404 を確認した。
- PDF を画像にして目で見た(納入書 1 枚、単位量一覧 2 ページ)。枠・日本語・右寄せ・罫線・点線・計算式は崩れていなかった。
- `legacy/` 配下を編集していない。

## 7. 確認できていないこと

- **.NET の挙動はすべて**(実行していない)。次の点は、仕様の文書上の理解を前提にしている:
  - `decimal.TryParse` の `AllowDecimalPoint`(`1.` や `.5` を受ける)
  - `AllowLeadingWhite` の範囲
  - `DateTimePicker` の既定範囲
  - decimal の除算で 29 桁目が出る場合
- **PDF の見た目**: 納入書・単位量一覧とも、人が紙面の設計と見比べていない。実フォントでの縮小の挙動、字形が欠けた文字の扱いは未確認。
- **画面操作**: 2026-12-09 に Playwright(playwright-core)で実際の Microsoft Edge を操作して確認した。その操作は `e2e/screens.e2e.test.ts`(`npm run build` のあとに `npm run e2e`、14 件通過。5 回連続で安定)としてリポジトリに入れた。カナリア(アイコンを外すと 404 を検出して赤、配合の完了メッセージを壊すと正常系のテストが赤)確認済み。確認した範囲:
  - 全 8 ページが開き、ページ例外なし。
  - 契約マスタ: 空登録のエラー、新規登録(確認は既定「はい」)、行選択、削除(確認は既定「いいえ」)、使用中の契約の削除ガード、閉じる → メニュー。
  - ビン・配合・予定: 行選択で入力欄に値が入る、使用中の削除ガード、新規で入力が既定値に戻る、空登録のエラー。動荷重: バッチ削除の確認(既定「いいえ」)、空登録のエラー。
  - 配合: 配合量を手で変えて「配合表単位量に反映」を押すと、変わる行の確認ダイアログ(粗骨材 606→680 など)が出る。
  - 実績: 予定を選んで新規登録 → 削除(行数 7 → 8 → 7)。「納入書」ボタンで `/nonyusho` へ遷移し、Edge の PDF ビューアに納入書が表示される。
  - 単位量一覧: 出荷No の形のエラー、差の桁のエラー、該当なし(0 件)のメッセージ、正常なプレビュー(全 16 ページを Edge の PDF ビューアで表示)。
  - 正常系の登録・更新・削除も確認した: ビン(1〜13 が埋まっているため、既存ビンの更新のみ)、予定(自動採番 004-01 の登録 → 備考の更新 → 削除)、配合(既存配合を写して A99999 を登録 → 備考の更新 → 削除。単位量 7 件もいっしょに消える)、動荷重(既存バッチを写して登録 → 練量の更新 → 削除)。確認メッセージ・既定ボタン・完了メッセージは原文どおり。
  - 確認していない: 印刷ダイアログ、PDF 出力ボタンのダウンロード、キーボード操作(Enter・Tab の移動)、画面幅が狭い場合。
  - 観察: 行を選んだ直後(サーバーの応答が届く前)に入力すると、あとから届く応答で入力が上書きされる。人の操作速度では起きにくいが、E2E は行選択の応答を待つ作りにした。アプリは未対応。
- 2 プロセスの同時起動(初回の DB 作成の競合)、`next dev` での `instrumentation` の終了の挙動。
- ビンの種類ごとの上限を超える実データ(FrmBin U-7)。
- HTTP レベルのルートテスト(ハンドラーまでは通っているが、`route.ts` 自体のテストはない)。
- **verify の判定は 4 領域とも PARTLY PROVEN**(スクリプトの判定。NOT PROVEN ではない)。理由の原文:
  - レガシーを実行できず、新旧出力の比較とフレッシュ入力の比較ができない(トレースベース)。
  - 領域ごとのカナリアを verify 用には記録していない(各モジュールのノートに記録はある)。
  - skip・todo のテスト(5 件)に理由が付いていない。
  - `legacy/legacy-shukka/src/LegacyShukka/obj/` の 2 ファイル(`project.assets.json`、`*.nuget.dgspec.json`)が分析開始後に更新されている(2026-12-08 13:27)。このセッションで dotnet は実行していないので、原因は未調査(誰かの restore か IDE)。内容はソースではなく生成物。
- 本番利用に向けた未解決事項:
  - **フォント(Phase 5 批評 H3)**: ユーザーの指示で、OFL の等幅フォント「BIZ UD ゴシック」(`fonts/BIZUDGothic-Regular.ttf`、ライセンスは `fonts/OFL.txt`)を同梱して既定にした。MS ゴシック等は既定では使わない。**まだ確認していない**: 入手元は googlefonts/morisawa-biz-ud-gothic(GitHub)。ライセンス条項の法務確認は未実施。レガシーの MS ゴシックと字形・幅が少し違うので、紙面の見た目は人が確認する必要がある。
  - 認証・認可がない(ローカル利用を前提)。Origin/Content-Type 検査なし(CSRF)。
  - 複数 PC での共有、メニューの権限(common-ui の未確定事項)。
  - 各仕様書の未確定事項(FrmBin U-1〜U-9、FrmYotei U-1〜U-14、FrmJisseki 16 件、FrmDokaju U-1〜U-18、納入書 13 件、単位量一覧 12 件)。
  - 各 `TRANSFORMATION_NOTES.md` の批評の MEDIUM/LOW(共通コードの重複など)は記録のみで未対応。

## 8. 次にやるとよいこと

1. 印刷と PDF 出力、キーボード操作を人が確認し、PDF の紙面を設計と見比べる(上記の自動操作で確認していない範囲)。
2. フォントの方針(H3)を決める。
3. verify を完全にするなら、レガシーを Windows で実行して出力を記録し、`cases.json` と突き合わせる(今回は .NET 実行なしの条件)。

## 追補: .NET を実行した新旧比較(2026-12-09、ユーザー許可)

レガシーのソースを読み取り専用で参照する検証ハーネス(`analysis/legacy-shukka/equivalence/harness/`)を作り、同じ入力で新旧を実行して compare.py で比べた。レガシーには何も書いていない。

| 領域 | 開発用 | fresh | 判定 |
|---|---|---|---|
| Common | 6 same / 4 differs | 3 same / 13 differs | NOT PROVEN |
| Master | 1 same | 11 same / 2 differs | NOT PROVEN |
| Report | 13 same / 7 differs | 37 same / 6 differs | NOT PROVEN |
| Shukka | 比較なし(画面は対象外) | なし | PARTLY PROVEN |

**これまでの「PARTLY PROVEN」は、実測すると「差がある」に変わった。** 差は次の 4 種類に集約され、画面から入る通常の値では丸め後の値・印字行・判定は新旧で一致した(納入書 36 伝票、単位量一覧 36 伝票を含む)。
1. decimal の桁(.NET は 28/29 桁で丸めて桁あふれは例外、新しい側は有効 28 桁で通す)
2. 数値文字列の書き方(`.5` `5.` `1,000` などを .NET は読み、新しい側は弾く/既定値に戻す)
3. 負数・範囲外の書式(ゼロ詰め、`-0` の符号)
4. DbInit の旧版 DB 移行(列追加)が新しい側にない、空ファイルの扱いが違う(D6 は決定済み)

詳細な実測は `analysis/legacy-shukka/equivalence/Framework/FACTS.md`。todo だった U-1/U-2 は「.NET も 0 から離れる向きに丸める」で新旧一致(正の中間値 52 件)、RULE-163 は「.NET は DateTimePicker の範囲(1753〜9998 年)に収め、新しい側は DB の値をそのまま返す」で、年 2000〜2099 の入力検査があるため実害はほぼない。

**未決(人の判断が要る)**: 上の 1〜3 を新しい側で直すか、許容する差異として承認するか。4 の旧版 DB 移行は、持ち込み運用があるなら課題。未承認のため判定は NOT PROVEN のまま。Common の dbInit は M_BIN の構造が legacy ハーネスで読めず(原因未調査)、比較できていない。

### 追補2: 数値文字列の読み方を .NET に合わせた(2026-12-10)
`NyuryokuCheck.toDecimal`、`Settei.parseDecimal`、`DbAccess.toDecimal` を、.NET の実測(`Framework/legacy/parse.json`)に合わせた。`.5`、`5.`、`1,000`、`1,5`(=15)、`1-`、`1.5-`、U+0085 の空白を読む。BOM(U+FEFF)は .NET が空白とみなさないため、DbAccess では例外になる。
- 99 入力のうち、3 関数で残る差は **28 桁を超える値(丸め・範囲外)と末尾の NUL だけ**。実運用で起きない値なので、許容する差異として扱う(承認は人が行う。ここでは未承認の差として残す)。
- 直さなかったもの: 負数の書式(ゼロ詰め、`-0`)、旧版 DB の移行(持ち込まない運用と決定済み)。
