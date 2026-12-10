import { createSetteiStore } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { getKaishaMei } from "@domain/Common/Settei";
import { denpyoNoOf } from "@domain/Report/TanniryoModel";
import type { TanniryoKekka } from "@domain/Report/TanniryoModel";
import { sakusei } from "@domain/Report/TanniryoYomikomi";
import { buildPages } from "./pages";
import type { PageHyoji, PreviewResult } from "./types";

// プレビュー画面のサービス。レガシー: Report/FrmTanniryoPreview.cs

export { BAIRITSU_LIST, PREVIEW_TITLE, insatsuErrorMessage } from "./constants";

const MSG_SAKUSEI = "帳票の作成に失敗しました。\n";
const MSG_KEIKOKU_HEAD =
  "動荷重に値があるのに帳票に出していないビンがあります。そのビンの値は、計・〔A〕〔B〕・判定にも入れていません。\n\n";

/** 表示する伝票の警告を 1 つのメッセージにまとめる。警告のある伝票がなければ null。レガシー: cs:97-109 */
export function getKeikokuMessage(kekkaList: readonly TanniryoKekka[]): string | null {
  const gyo = kekkaList.flatMap((k) =>
    k.keikoku.map((msg) => `${k.header.shukkaBi} 出荷No ${k.header.shukkaNo} の伝票No ${denpyoNoOf(k.header)}: ${msg}`),
  );
  return gyo.length === 0 ? null : MSG_KEIKOKU_HEAD + gyo.join("\n");
}

/** ページ番号(n / 全ページ)とボタンの使用可否。startPage は 0 始まり。レガシー: cs:141-171 */
export function getPageHyoji(startPage: number, pageSu: number): PageHyoji {
  const genzai = pageSu === 0 ? 0 : Math.min(startPage, pageSu - 1) + 1;
  return { label: `${genzai} / ${pageSu}`, canMae: genzai > 1, canTsugi: genzai < pageSu, canInsatsu: pageSu > 0 };
}

/** 前ページの開始ページ(0 より下には行かない) */
export const maeStartPage = (startPage: number): number => (startPage > 0 ? startPage - 1 : startPage);

/** 次ページの開始ページ(最後のページより先には行かない) */
export const tsugiStartPage = (startPage: number, pageSu: number): number => (startPage < pageSu - 1 ? startPage + 1 : startPage);

/**
 * プレビューを開くときの準備(Load): 計算を先にすべて済ませる。1 件でも失敗したら全体が失敗(メッセージを返す)。
 * 警告(帳票に出していないビン)は画面が開いたあとに 1 回出す
 */
export function preparePreview(db: Db, denpyoList: readonly DenpyoKey[], isKijunInji: boolean): PreviewResult {
  try {
    const kekkaList = denpyoList.map((key) => sakusei(db, key));
    const keikokuMessage = getKeikokuMessage(kekkaList);
    const pages = buildPages(kekkaList, getKaishaMei(createSetteiStore(db)), isKijunInji);
    return { ok: true, pages, keikokuMessage };
  } catch (error) {
    return { ok: false, message: MSG_SAKUSEI + (error instanceof Error ? error.message : String(error)) };
  }
}
