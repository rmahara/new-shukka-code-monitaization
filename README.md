# 出荷管理(shukka-web)

生コン出荷管理システム(旧 `legacy-shukka`、C# WinForms + SQLite)の Web 版。TypeScript(Node.js)+ SQLite。
フェーズ2: code-modernization プラグインで移行している。全画面(契約・ビン・配合・予定・実績・動荷重・納入書・単位量計量印字記録)を移行済み。確認できたことと未確認の事項は `docs/phase2-notes.md` を参照。

## 必要なもの

- Node.js 24 以上(`.nvmrc` 参照)
- Windows 11 で確認

## 起動

```
npm install
npm run build
npm start
```

ブラウザで http://localhost:3000/ を開く。Windows ではフォルダの `start-shukka.bat` をダブルクリックしてもよい
(パッケージの導入・ビルド・起動・ブラウザ表示まで行う)。

初回起動で `data/shukka.db` を作り、サンプルデータ(すべて架空)を入れる。DB がすでにあれば何もしない。
サンプルを入れ直したいときは、サーバーを止めて `data/shukka.db` を消してから起動し直す。

| 設定 | 内容 |
|---|---|
| `SHUKKA_DB_PATH` | DB ファイルの場所(省略時は `data/shukka.db`) |
| `SHUKKA_FONT_PATH` | PDF に埋め込む日本語フォント(省略時は同梱の BIZ UD ゴシック。`fonts/`、OFL) |
| ポート | `npm start -- -p 4000` のように指定(省略時は 3000) |

DB を初期化できなかったときは、DB のパスと原因を表示してサーバーを終了する(終了コード 1)。

## 開発・テスト

```
npm test           # vitest(全モジュールのテスト)
npm run typecheck  # tsc --noEmit
npm run build && npm run e2e   # 画面の E2E(実ブラウザ。Edge / Chrome を使う。下記)
npm run dev        # 開発サーバー
```

## 構成

- `app/`, `instrumentation.ts`, `src/server/` — Next.js のアプリと、起動時の DB 初期化
- `modernized/legacy-shukka/Common/<モジュール>/` — 旧システムから移したモジュール(`src/main`、`src/test`、`TRANSFORMATION_NOTES.md`)
  - `@domain/Common/<モジュール>` の名前で import する
- `analysis/legacy-shukka/` — プラグインの分析結果(業務ルール、移行計画、レポート)
- `legacy/legacy-shukka` — 旧システムのソース(読み取り専用)

## 注意

- `.npmrc` で `ignore-scripts=true` にしている。better-sqlite3 13 は Windows 用のビルド済みバイナリをパッケージに含んでいるが、
  npm 11 は C++ のビルド(Visual Studio の C++ ツールセット)を要求するため。

## E2E テスト

`e2e/` に、実際のブラウザで全画面を操作するテストがある(Playwright の `playwright-core`。ブラウザのダウンロードはしない)。

- 先に `npm run build` を実行する。`npm run e2e` が使い捨ての DB(サンプルデータ入り、ポート 3199)でアプリを起動して操作する。
- ブラウザは、Windows の Edge または Chrome を自動で探す。別のものを使うときは環境変数 `SHUKKA_BROWSER_PATH` に実行ファイルのパスを指定する。見つからなければ失敗する(スキップしない)。
- headless のブラウザは iframe 内の PDF を表示できない。PDF は取得結果(`%PDF`)と、iframe に blob が入ることで確認している。PDF の見た目は確認していない。
