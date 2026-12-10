import type { Dec } from "@domain/Common/Marume";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import type { TanniryoHeader, TanniryoInjiGyo, TanniryoKetsugo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";

// 単位量計量印字記録の型。レガシー: Report/FrmTanniryoJoken.cs, TanniryoJokenCheck.cs, FrmTanniryoPreview.cs, TanniryoPrint.cs

/** 条件画面の入力(画面の文字のまま。前後の空白も除かない)。出荷日は "yyyy-MM-dd"(日付の部品なので形の誤りはない)。 */
export interface JokenInput {
  readonly shukkaBiFrom: string;
  readonly shukkaBiTo: string;
  readonly shukkaNoFrom: string;
  readonly shukkaNoTo: string;
  /** 合否判定基準 6 つの文字(添字 0 が材料区分 1) */
  readonly kijun: readonly string[];
  readonly gosaKeta: string;
  readonly isKijunInji: boolean;
}

export type JokenField =
  | "shukkaBiFrom"
  | "shukkaNoFrom"
  | "kijun1"
  | "kijun2"
  | "kijun3"
  | "kijun4"
  | "kijun5"
  | "kijun6"
  | "gosaKeta"
  | "none";

/** 入力エラー。field はフォーカスを移す欄("none" は欄なし)。 */
export interface JokenError {
  readonly field: JokenField;
  readonly message: string;
}

export type JokenCheckResult =
  | { readonly ok: false; readonly error: JokenError }
  | { readonly ok: true; readonly kijun: readonly Dec[]; readonly gosaKeta: number };

/** 条件画面の初期表示。dates / settei は読めなかったとき null、errors にそのメッセージ。 */
export interface ShokiHyoji {
  readonly shukkaBi: { readonly from: string; readonly to: string } | null;
  readonly settei: { readonly kijun: readonly string[]; readonly gosaKeta: string } | null;
  readonly errors: readonly string[];
}

export type PrepareResult =
  | { readonly ok: false; readonly error: JokenError }
  | {
      readonly ok: true;
      readonly denpyoList: readonly DenpyoKey[];
      readonly isKijunInji: boolean;
      /** 0 件のときのメッセージ(Information)。あれば null */
      readonly infoMessage: string | null;
    };

/** 印字データの条件(makeTanniryoPages) */
export interface PagesJoken {
  readonly shukkaBiFrom: string;
  readonly shukkaBiTo: string;
  readonly shukkaNoFrom: string;
  readonly shukkaNoTo: string;
  readonly isKijunInji: boolean;
}

/** 印字する 1 ページ分(伝票 1 件が複数ページになることがある) */
export interface TanniryoPage {
  /** 全体の通し番号(1 始まり) */
  readonly pageNo: number;
  /** その伝票の中のページ(0 始まり) */
  readonly kekkaPage: number;
  readonly kaishaMei: string;
  readonly header: TanniryoHeader;
  readonly batchJikoku: readonly string[];
  /** 印字する列だけ */
  readonly retsu: readonly TanniryoRetsuJoho[];
  /** 印字する行(合否判定基準を印字しないときは除いたもの) */
  readonly gyo: readonly TanniryoInjiGyo[];
  readonly ketsugo: readonly TanniryoKetsugo[];
}

export type PreviewResult =
  | { readonly ok: true; readonly pages: readonly TanniryoPage[]; readonly keikokuMessage: string | null }
  | { readonly ok: false; readonly message: string };

export interface PageHyoji {
  readonly label: string;
  readonly canMae: boolean;
  readonly canTsugi: boolean;
  readonly canInsatsu: boolean;
}

/** 文字の幅(1/100 インチ)。引数はフォント名と大きさ(pt)。 */
export type Measure = (text: string, fontName: string, fontSizePt: number) => number;

export type DrawOp =
  | {
      readonly kind: "text";
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly text: string;
      readonly fontName: "MS Gothic";
      readonly fontSize: number;
      readonly align: "left" | "center" | "right";
      readonly bold?: boolean;
    }
  | {
      readonly kind: "line";
      readonly x: number;
      readonly y: number;
      /** 終点は (x + w, y + h)。横線は h = 0、縦線は w = 0 */
      readonly w: number;
      readonly h: number;
      readonly lineWidth: number;
      readonly dash?: readonly [2, 2];
    }
  | {
      readonly kind: "rect";
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly lineWidth: number;
    };
