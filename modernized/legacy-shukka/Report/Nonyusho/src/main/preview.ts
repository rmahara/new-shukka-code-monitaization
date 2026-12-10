import type { Db } from "@domain/Common/DbAccess";
import { denpyoNo, yoteiBangou } from "@domain/Common/ShukkaKey";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { getNonyushoData } from "./data";
import type { NonyushoPreview } from "./types";

// プレビューの入口。レガシー: Report/FrmNonyushoPreview.cs Load (FP:56-70)、NonyushoPrint.GetPdfFileMei (NP:71-75)

const MSG_SAKUSEI_SHIPPAI = "納入書の作成に失敗しました。\n";

/** PDF の初期ファイル名(納入書_{出荷日}_{出荷No-枝番}_{伝票No}.pdf。例: 納入書_2026-12-01_001-01_2.pdf)。 */
export function getPdfFileName(key: DenpyoKey): string {
  return `納入書_${key.shukkaBi}_${yoteiBangou(key)}_${denpyoNo(key)}.pdf`;
}

/** データを作る。失敗(伝票なし・DB の例外)は例外にせず、画面に出すメッセージ(原文の前置き付き)で返す。 */
export function getNonyushoPreview(db: Db, key: DenpyoKey): NonyushoPreview {
  try {
    return { ok: true, data: getNonyushoData(db, key), pdfFileName: getPdfFileName(key) };
  } catch (error) {
    return { ok: false, message: MSG_SAKUSEI_SHIPPAI + (error instanceof Error ? error.message : String(error)) };
  }
}
