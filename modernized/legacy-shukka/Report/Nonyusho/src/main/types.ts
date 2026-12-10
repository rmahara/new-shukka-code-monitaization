// 納入書(レディーミクストコンクリート納入書)の型。レガシー: Report/NonyushoData.cs, NonyushoLayout.cs

/** 配合表の 1 列(見出しと配合計画値の文字列)。NonyushoHaigoRetsu */
export interface NonyushoHaigoRetsu {
  readonly midashi: string;
  readonly atai: string;
}

/** 1 伝票分の印字する文字列(空欄は "")。NonyushoData の 22 項目 */
export interface NonyushoData {
  readonly denpyoNo: string;
  readonly nonyuBi: string;
  readonly atesaki: string;
  readonly kaishaMei: string;
  readonly kojoMei: string;
  readonly nonyuBasho: string;
  readonly shaBan: string;
  readonly hatsuJikoku: string;
  readonly chakuJikoku: string;
  readonly nonyuYoseki: string;
  readonly ruikei: string;
  readonly yobikataKigo: string;
  readonly yobiKyodo: string;
  readonly slump: string;
  readonly saidaiSunpo: string;
  readonly cementKigo: string;
  readonly haigoRetsu: readonly NonyushoHaigoRetsu[];
  readonly mizuCementHi: string;
  readonly mizuKetsugozaiHi: string;
  readonly saikotsuzaiRitsu: string;
  readonly sludgeKokeibunRitsu: string;
  readonly biko: readonly string[];
}

/** 文字の幅を測る関数。戻り値はレイアウトの単位(1/100 インチ)。テストは偽物、本番は pdfkit の実寸(measure.ts) */
export type Measure = (text: string, fontName: string, fontSizePt: number) => number;

export type TextAlign = "left" | "center" | "right";

/** 枠(1/100 インチ)。DrawRectangle */
export interface RectOp {
  readonly kind: "rect";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly lineWidth: number;
}

/** 線。DrawLine */
export interface LineOp {
  readonly kind: "line";
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly lineWidth: number;
}

/** 1 行の文字。x..h は文字の矩形(枠の左右を 3 狭めたもの)、fontSize は縮小した後のポイント */
export interface TextOp {
  readonly kind: "text";
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly text: string;
  readonly fontName: string;
  readonly fontSize: number;
  readonly align: TextAlign;
}

export type DrawOp = RectOp | LineOp | TextOp;

export interface PdfOptions {
  /** フォントファイルのパス。なければ環境変数 SHUKKA_FONT_PATH、さらになければ Windows の MS ゴシック等 */
  readonly fontPath?: string;
}

export type NonyushoPreview =
  | { readonly ok: true; readonly data: NonyushoData; readonly pdfFileName: string }
  | { readonly ok: false; readonly message: string };
