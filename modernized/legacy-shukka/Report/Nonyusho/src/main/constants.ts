// 納入書のレイアウト定数。レガシー: NonyushoLayout.cs:25-110, NonyushoPrint.cs:24-29
// 単位はすべて 1/100 インチ、文字の大きさはポイント。

export const A5_YOKO_HABA = 827;
export const A5_YOKO_TAKASA = 583;
export const YOHAKU_YOKO = 35;
export const YOHAKU_TATE = 30;
export const SERU_YOHAKU = 3;

export const TITLE_FONT_SIZE = 14;
export const ATESAKI_FONT_SIZE = 12;
export const KOMOKU_FONT_SIZE = 8;
export const MIDASHI_FONT_SIZE = 7;
export const ATAI_FONT_SIZE = 9;
/** 入りきらない文字を小さくするときの下限 */
export const FONT_SIZE_MIN = 5;

export const TITLE_TAKASA = 36;
export const UE_GYO_TAKASA = 22;
export const TITLE_ATO_SUKIMA = 4;
export const HYO_MAE_SUKIMA = 8;
export const GYO_TAKASA = 28;
export const MIDASHI_GYO_TAKASA = 22;
export const BIKO_TAKASA = 40;
export const INKAN_MAE_SUKIMA = 10;
export const INKAN_MIDASHI_TAKASA = 18;
export const INKAN_TAKASA = 50;

export const KOMOKU_HABA = 120;
export const UE_KOMOKU_HABA = 90;
export const UE_ATAI_HABA = 170;
export const ATESAKI_SUKIMA = 20;
export const ATAI_HABA = 150;
export const KOMOKU2_HABA = 90;
export const HATSU_CHAKU_HABA = 30;
export const HATSU_JIKOKU_HABA = 90;
/** 呼び方の 5 つの列の幅の割合 */
export const YOBIKATA_WARIAI: readonly number[] = [150, 100, 100, 137, 150];
export const INKAN_HABA = 110;

export const TITLE = "レディーミクストコンクリート納入書";
export const YOBIKATA_MIDASHI: readonly string[] = [
  "コンクリートの種類による記号",
  "呼び強度",
  "スランプ(cm)",
  "粗骨材の最大寸法(mm)",
  "セメントの種類による記号",
];

/** 帳票のフォント名(論理名。実際のフォントファイルは pdf 側で選ぶ) */
export const FONT_MEI = "MS Gothic";
/** 表の外枠などの太線 */
export const FUTOSEN_HABA = 1.6;
/** 枠の罫線 */
export const KEISEN_HABA = 0.7;

/** 1/100 インチ → ポイント */
export const UNIT_TO_PT = 72 / 100;
