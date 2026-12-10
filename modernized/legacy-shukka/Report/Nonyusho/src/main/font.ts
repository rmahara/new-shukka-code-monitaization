import type PDFDocument from "pdfkit";
import { FONT_PATH_ENV, resolveFontFile } from "@domain/Common/PdfFont";
import type { PdfOptions } from "./types";

// 帳票のフォント(日本語)。レガシーは GDI+ の "MS Gothic"。Web 版は pdfkit に同梱の OFL フォント(BIZ UD ゴシック)を埋め込む。
// 探し方は Common/PdfFont(options.fontPath → 環境変数 SHUKKA_FONT_PATH → 同梱フォント)。

export { FONT_PATH_ENV };

/** .ttc(フォントコレクション)から選ぶフォント名(PostScript 名)の候補。利用者が .ttc を指定したときだけ使う */
const TTC_FONT_NAMES: readonly string[] = ["MS-Gothic", "MS-Mincho", "Meiryo", "MS-PGothic", "MS-UIGothic", "MS-PMincho", "BIZ-UDGothic"];

/** 使うフォントファイルのパスを決める(Common/PdfFont)。明示したパスが無ければ例外 */
export const resolveFontPath = (options: PdfOptions = {}): string => resolveFontFile(options.fontPath);

/** doc の現在のフォントにする。.ttc は名前の候補を順に試す。 */
export function useFont(doc: InstanceType<typeof PDFDocument>, path: string): void {
  if (!/\.ttc$/i.test(path)) {
    doc.font(path);
    return;
  }
  for (const name of TTC_FONT_NAMES) {
    try {
      doc.font(path, name);
      return;
    } catch {
      // この名前のフォントはこのコレクションにない。次の候補へ
    }
  }
  throw new Error(`フォントコレクションから読めるフォントが見つかりません。${FONT_PATH_ENV} に別のフォントを指定してください。(${path})`);
}
