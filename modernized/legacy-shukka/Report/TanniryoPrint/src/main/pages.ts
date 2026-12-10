import { createSetteiStore } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { getKaishaMei } from "@domain/Common/Settei";
import { KEISAN_SHIKI, makeInjiGyo, makeKetsugoHani } from "@domain/Report/TanniryoInji";
import { hyojiRetsu } from "@domain/Report/TanniryoModel";
import type { TanniryoInjiGyo, TanniryoKekka } from "@domain/Report/TanniryoModel";
import { getDenpyoList, sakusei } from "@domain/Report/TanniryoYomikomi";
import { keisanA4 } from "./geometry";
import type { PagesJoken, TanniryoPage } from "./types";

// 印字データ(伝票ごとの計算結果 → ページ)。レガシー: Report/TanniryoPrint.cs:264-298, 334-342

/** 印字する行。合否判定基準を印字しないときは、その行を除く */
export function getInjiGyo(kekka: TanniryoKekka, isKijunInji: boolean): readonly TanniryoInjiGyo[] {
  return makeInjiGyo(kekka).filter((g) => isKijunInji || g.shubetsu !== "HanteiKijun");
}

/** 計算結果の一覧(出荷No 順)を印字するページにする。伝票 1 件はページ数(A4 縦で計算)だけ増える。通し番号は 1 から */
export function buildPages(kekkaList: readonly TanniryoKekka[], kaishaMei: string, isKijunInji: boolean): TanniryoPage[] {
  const pages: TanniryoPage[] = [];
  for (const kekka of kekkaList) {
    const gyo = getInjiGyo(kekka, isKijunInji);
    const retsu = hyojiRetsu(kekka.retsu);
    const pageSu = keisanA4(gyo, retsu, KEISAN_SHIKI.length).pageSu;
    const ketsugo = makeKetsugoHani(retsu);
    for (let kekkaPage = 0; kekkaPage < pageSu; kekkaPage++) {
      pages.push({ pageNo: pages.length + 1, kekkaPage, kaishaMei, header: kekka.header, batchJikoku: kekka.batchJikoku, retsu, gyo, ketsugo });
    }
  }
  return pages;
}

/** 条件に合う伝票を読み込んで計算し、印字するページにする(0 件なら空) */
export function makeTanniryoPages(db: Db, joken: PagesJoken): TanniryoPage[] {
  const list = getDenpyoList(db, joken.shukkaBiFrom, joken.shukkaBiTo, joken.shukkaNoFrom, joken.shukkaNoTo);
  const kekkaList = list.map((key) => sakusei(db, key));
  return buildPages(kekkaList, getKaishaMei(createSetteiStore(db)), joken.isKijunInji);
}
