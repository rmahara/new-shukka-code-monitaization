import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

// PDF に埋め込む日本語フォントの置き場所と探し方(納入書・単位量計量印字記録で共通)。
// レガシーの帳票は GDI+ の "MS Gothic"(等幅)。Web 版は再配布できる OFL フォント「BIZ UD ゴシック」(半角が全角の半分の等幅)を
// リポジトリの fonts/ に同梱し、既定にする。MS フォントは PDF への埋め込み許諾が未確認なので、既定では使わない。

export const FONT_PATH_ENV = "SHUKKA_FONT_PATH";

/** 同梱フォントのファイル名(fonts/ の下。ライセンスは fonts/OFL.txt) */
export const BUNDLED_FONT_FILE = "BIZUDGothic-Regular.ttf";

/** 同梱フォントの場所。サーバーはリポジトリのルートで起動する前提(npm start / start-shukka.bat) */
export const bundledFontPath = (): string => join(process.cwd(), "fonts", BUNDLED_FONT_FILE);

const isFile = (path: string): boolean => {
  if (!existsSync(/*turbopackIgnore: true*/ path)) return false;
  return statSync(/*turbopackIgnore: true*/ path).isFile();
};

/**
 * 使うフォントファイルのパスを決める。fontPath(引数)→ 環境変数 SHUKKA_FONT_PATH → 同梱フォント。
 * 明示したパスが無いときは、ほかのフォントに切り替えず例外にする(文字化け・空白の PDF を作らない)。
 */
export function resolveFontFile(fontPath?: string): string {
  const fromEnv = process.env[FONT_PATH_ENV];
  const explicit = fontPath !== undefined && fontPath !== "" ? fontPath : fromEnv !== undefined && fromEnv !== "" ? fromEnv : undefined;
  if (explicit !== undefined) {
    if (!isFile(explicit)) {
      throw new Error(`フォントファイルが見つかりません。(${explicit})\n環境変数 ${FONT_PATH_ENV} か fontPath で指定したパスを確認してください。`);
    }
    return explicit;
  }
  const bundled = bundledFontPath();
  if (!isFile(bundled)) {
    throw new Error(
      `同梱の日本語フォントが見つかりません。(${bundled})\nリポジトリのルートで起動するか、環境変数 ${FONT_PATH_ENV} に .ttf / .ttc のパスを設定してください。`,
    );
  }
  return bundled;
}
