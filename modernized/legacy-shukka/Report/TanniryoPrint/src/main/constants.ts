// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)
// レガシー: Report/FrmTanniryoJoken(.Designer).cs, TanniryoJokenCheck.cs, FrmTanniryoPreview(.Designer).cs, TanniryoLayout.cs, TanniryoPrint(.Hyo).cs

/** 差(%)の小数桁の範囲。レガシー: TanniryoJokenCheck.cs:11-14 */
export const GOSA_KETA_MIN = 0;
export const GOSA_KETA_MAX = 2;

/** 合否判定基準の項目名(添字 0 が材料区分 1)。レガシー: FrmTanniryoJoken.cs:15 */
export const JOKEN_KIJUN_MEI = ["セメント", "混和材", "水", "細骨材", "粗骨材", "混和剤"] as const;

/** 入力欄の桁数(= Designer の MaxLength)。レガシー: FrmTanniryoJoken.Designer.cs:115,132,202〜337,364 */
export const JOKEN_MAX_LENGTH = { shukkaNo: 9, kijun: 6, gosaKeta: 1 } as const;

/** 条件画面のタイトル(メッセージの見出しにも使う)。レガシー: FrmTanniryoJoken.Designer.cs */
export const JOKEN_TITLE = "単位量計量印字記録 出力条件";

/** 条件画面の文言(Designer の Text そのまま) */
export const JOKEN_LABELS = {
  shukkaBi: "出荷日",
  kara: "～",
  shukkaNo: "出荷No",
  shukkaNoSetsumei: "001、001-01、001-01-02 の形（空欄のときは条件にしません）",
  kijunInji: "合否判定基準を印字する",
  kijunGroup: "合否判定基準（±%）",
  pct: "%",
  gosaKeta: "差の小数桁",
  gosaKetaHani: "（0～2）",
  kijunSetsumei: "「プレビュー」を押したときに設定として保存します",
  preview: "プレビュー",
  close: "閉じる",
} as const;

/** 出荷日を選ぶ部品の範囲(DateTimePicker の既定の MinDate / MaxDate。.NET の仕様の理解で、実行では未確認) */
export const SHUKKA_BI_MIN = "1753-01-01";
export const SHUKKA_BI_MAX = "9998-12-31";

/** プレビュー画面のタイトルとボタンの文言。レガシー: FrmTanniryoPreview.Designer.cs */
export const PREVIEW_TITLE = "単位量計量印字記録 プレビュー";
export const PREVIEW_LABELS = { insatsu: "印刷", close: "閉じる", bairitsu: "拡大率", mae: "前ページ", tsugi: "次ページ" } as const;

/** 拡大率の選択肢。倍率 0 は「全体表示」。レガシー: FrmTanniryoPreview.cs:14-22 */
export const BAIRITSU_LIST: readonly { readonly mei: string; readonly bairitsu: number }[] = [
  { mei: "全体表示", bairitsu: 0 },
  { mei: "50%", bairitsu: 0.5 },
  { mei: "75%", bairitsu: 0.75 },
  { mei: "100%", bairitsu: 1 },
  { mei: "150%", bairitsu: 1.5 },
  { mei: "200%", bairitsu: 2 },
];

/** 出荷実績が 0 件のときのメッセージ。レガシー: FrmTanniryoJoken.cs:109 */
export const MSG_JISSEKI_NASHI = "条件に合う出荷実績がありません。";

/** 印刷の失敗の文言。レガシー: FrmTanniryoPreview.cs:198-201 */
export function insatsuErrorMessage(error: Error): string {
  return "印刷できませんでした。\n" + error.message;
}

/** 紙面の寸法(1/100 インチ)と文字の大きさ(pt)。レガシー: TanniryoLayout.cs:44-117、TanniryoPrint.cs:672 */
export const TANNIRYO_LAYOUT = {
  A4_TATE_HABA: 827,
  A4_TATE_TAKASA: 1169,
  YOHAKU_YOKO: 40,
  YOHAKU_TATE: 35,
  TITLE_FONT_SIZE: 14,
  HEADER_FONT_SIZE: 9,
  HONBUN_FONT_SIZE: 8,
  HONBUN_FONT_SIZE_MIN: 5,
  TITLE_TAKASA: 36,
  HEADER_GYO_TAKASA: 16,
  HEADER_GYO_SU: 4,
  HEADER_ATO_SUKIMA: 6,
  MIDASHI_TAKASA: 30,
  GYO_TAKASA: 13.5,
  TATE_BAIRITSU_MIN: 0.8,
  ZAIRYO_HABA: 160,
  TANNI_HABA: 34,
  BATCH_HABA: 18,
  RETSU_HABA_MAX: 72,
  SERU_YOHAKU: 3,
  SHIKI_FONT_SIZE: 7,
  SHIKI_GYO_TAKASA: 11,
  SHIKI_MIDASHI_TAKASA: 14,
  SHIKI_ATO_SUKIMA: 8,
  SHIKI_RETSU_SU: 2,
  HEADER_KOMOKU_HABA: 56,
} as const;

/** 描画の定数(フォント・タイトル・線の太さ・点線・不合格の枠)。レガシー: TanniryoPrint.cs:17-27、TanniryoPrint.Hyo.cs:553-558 */
export const TANNIRYO_PRINT = {
  FONT_MEI: "MS Gothic",
  TITLE: "単位量計量印字記録",
  TSUZUKI: "（つづき）",
  WAKU_HABA: 1.2,
  SEN_HABA: 0.6,
  TENSEN_HABA: 0.4,
  TENSEN_DASH: [2, 2],
  FUGOKAKU: "不合格",
  FUGOKAKU_WAKU_SUKIMA: 1.5,
  FUGOKAKU_WAKU_HABA: 1,
} as const;
