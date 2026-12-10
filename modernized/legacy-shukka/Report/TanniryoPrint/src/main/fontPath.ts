import { basename } from "node:path";
import { FONT_PATH_ENV, resolveFontFile } from "@domain/Common/PdfFont";

// PDF に使う日本語フォント。探し方は Common/PdfFont(fontPath → 環境変数 SHUKKA_FONT_PATH → 同梱の OFL フォント BIZ UD ゴシック)。
// 明示したパスが無ければ、代わりのフォントには切り替えずエラー。レガシーの帳票フォントは MS Gothic。

export { FONT_PATH_ENV };

export interface FontChoice {
  readonly path: string;
  /** .ttc(フォントの集まり)から取り出すフォントの名前(PostScript 名)。.ttf なら undefined */
  readonly face: string | undefined;
}

/** 利用者が指定した .ttc のうち、名前が分かるもの */
const KNOWN_TTC: Readonly<Record<string, string>> = { "msgothic.ttc": "MS-Gothic", "msmincho.ttc": "MS-Mincho", "meiryo.ttc": "Meiryo" };

/** 使うフォントを決める。見つからなければ Error(どこを探したかを含める) */
export function resolveFont(fontPath: string | undefined): FontChoice {
  const path = resolveFontFile(fontPath);
  return { path, face: KNOWN_TTC[basename(path).toLowerCase()] };
}
