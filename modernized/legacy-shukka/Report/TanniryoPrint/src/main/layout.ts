import { denpyoNoOf } from "@domain/Report/TanniryoModel";
import { KEISAN_SHIKI, formatSuchi } from "@domain/Report/TanniryoInji";
import { toHizuke } from "@domain/Common/GamenUtil";
import { TANNIRYO_LAYOUT as L, TANNIRYO_PRINT as P } from "./constants";
import { drawMoji, type Align, type Box } from "./drawMoji";
import { keisanA4, type Geometry } from "./geometry";
import { drawHyo, drawKeisen } from "./layoutHyo";
import type { DrawOp, Measure, TanniryoPage } from "./types";

// 1 ページの描画の中身(位置・文字・線)を作る。pdf.ts がこれを PDF にする。レガシー: Report/TanniryoPrint.cs DrawPage

/** ヘッダーの項目: [左端の割合, 右端の割合, 行, 項目名, 値] */
type Komoku = readonly [number, number, number, string, string | null];

/** yyyy-MM-dd を yyyy/MM/dd にする。日付でなければそのまま */
const formatHizuke = (hizuke: string): string => (toHizuke(hizuke) === null ? hizuke : hizuke.replaceAll("-", "/"));

function headerKomoku(page: TanniryoPage): readonly Komoku[] {
  const h = page.header;
  return [
    [0, 0.25, 0, "出荷日付", formatHizuke(h.shukkaBi)],
    [0.25, 0.75, 0, "施工者名", h.sekoshaMei],
    [0.75, 1, 0, "配合番号", h.haigoNo],
    [0, 0.25, 1, "出荷No", h.shukkaNo],
    [0.25, 0.75, 1, "現 場 名", h.genbaMei],
    [0.75, 1, 1, "呼 び 方", h.yobikata],
    [0, 0.25, 2, "伝票No", denpyoNoOf(h)],
    [0.25, 0.5, 2, "車    番", h.shaBan],
    [0.5, 0.75, 2, "製 造 量", formatSuchi(h.seizoRyo, 2)],
    [0.75, 1, 2, "容積割増", formatSuchi(h.yosekiWarimashi, 3)],
    [0.25, 0.5, 3, "発 時 刻", h.hatsuJikoku],
    [0.5, 1, 3, "時    刻", page.batchJikoku.join("  ")],
  ];
}

/** タイトル(中央)、ページと会社名(右上)。伝票の 2 ページ目からはタイトルに「（つづき）」 */
function drawTitle(measure: Measure, geo: Geometry, page: TanniryoPage): DrawOp[] {
  const { left, top, width, height } = geo.titleRect;
  const han = height / 2;
  const title: Box = [left, top, width, height];
  return [
    ...drawMoji(measure, P.TITLE + (page.kekkaPage > 0 ? P.TSUZUKI : ""), L.TITLE_FONT_SIZE, title, "center").ops,
    ...drawMoji(measure, `P. ${page.pageNo}`, L.HEADER_FONT_SIZE, [left, top, width, han], "right").ops,
    ...drawMoji(measure, page.kaishaMei, L.HEADER_FONT_SIZE, [left, top + han, width, han], "right").ops,
  ];
}

/** ヘッダー(項目名を左、値をその右に) */
function drawHeader(measure: Measure, geo: Geometry, page: TanniryoPage): DrawOp[] {
  return headerKomoku(page).flatMap(([hidari, migi, gyo, mei, atai]) => {
    const left = geo.nakaLeft + geo.nakaWidth * hidari;
    const right = geo.nakaLeft + geo.nakaWidth * migi;
    const top = geo.headerTop + L.HEADER_GYO_TAKASA * gyo;
    const meiBox: Box = [left, top, L.HEADER_KOMOKU_HABA, L.HEADER_GYO_TAKASA];
    const ataiBox: Box = [left + L.HEADER_KOMOKU_HABA, top, right - L.SERU_YOHAKU - (left + L.HEADER_KOMOKU_HABA), L.HEADER_GYO_TAKASA];
    return [...drawMoji(measure, mei, L.HEADER_FONT_SIZE, meiBox, "left").ops, ...drawMoji(measure, atai, L.HEADER_FONT_SIZE, ataiBox, "left").ops];
  });
}

/** 列見出し。左の欄は「材料」「単位」「ﾊﾞｯﾁ」、材料の列は材料の名前とその下にビン記号 */
function drawRetsuMidashi(measure: Measure, geo: Geometry, page: TanniryoPage): DrawOp[] {
  const { midashiTop: mt, midashiBottom: mb } = geo;
  const size = geo.honbunFontSize;
  const box = (l: number, r: number): Box => [l, mt, r - l, mb - mt];
  const takasa = (mb - mt) / 2;
  const left = [
    drawMoji(measure, "材料", size, box(geo.nakaLeft, geo.tanniX), "center"),
    drawMoji(measure, "単位", size, box(geo.tanniX, geo.batchX), "center", 0),
    drawMoji(measure, "ﾊﾞｯﾁ", size, box(geo.batchX, geo.retsuX[0] ?? geo.hyoRight), "center", 0),
  ].flatMap((w) => w.ops);
  const retsu = page.retsu.slice(0, geo.retsuX.length).flatMap((r, i) => {
    const x = (geo.retsuX[i] ?? 0) + L.SERU_YOHAKU;
    const w = geo.retsuHaba - L.SERU_YOHAKU * 2;
    const fs = geo.retsuMidashiFontSize;
    return [...drawMoji(measure, r.midashi, fs, [x, mt, w, takasa], "center", 0).ops, ...drawMoji(measure, r.binKigo, fs, [x, mt + takasa, w, takasa], "center", 0).ops];
  });
  return [...left, ...retsu];
}

/** 計算式の説明。見出し「計算式」の下に、説明を上から順に 2 列に分けて書く */
function drawShiki(measure: Measure, geo: Geometry): DrawOp[] {
  const { left, top, width } = geo.shikiRect;
  const gyoSu = Math.ceil(KEISAN_SHIKI.length / L.SHIKI_RETSU_SU);
  const haba = width / L.SHIKI_RETSU_SU;
  const align: Align = "left";
  const head = drawMoji(measure, "計算式", L.SHIKI_FONT_SIZE, [left, top, width, L.SHIKI_MIDASHI_TAKASA], align).ops;
  const body = KEISAN_SHIKI.flatMap((s, i) => {
    const x = left + haba * Math.floor(i / gyoSu) + L.SERU_YOHAKU;
    const y = top + L.SHIKI_MIDASHI_TAKASA + L.SHIKI_GYO_TAKASA * (i % gyoSu);
    return drawMoji(measure, s, L.SHIKI_FONT_SIZE, [x, y, haba - L.SERU_YOHAKU * 2, L.SHIKI_GYO_TAKASA], align).ops;
  });
  return [...head, ...body];
}

/**
 * 1 ページ(A4 縦 827 x 1169。1/100 インチ)の描画の中身を、描く順に返す。measure は文字の実際の幅。
 * 計算式の説明だけのページには表を描かない
 */
export function makeTanniryoLayout(page: TanniryoPage, measure: Measure): DrawOp[] {
  const geo = keisanA4(page.gyo, page.retsu, KEISAN_SHIKI.length);
  const hasHyo = page.kekkaPage < geo.hyoPageSu;
  return [
    ...drawTitle(measure, geo, page),
    ...drawHeader(measure, geo, page),
    ...(hasHyo ? [...drawRetsuMidashi(measure, geo, page), ...drawHyo(measure, geo, page), ...drawKeisen(geo, page)] : []),
    ...(page.kekkaPage === geo.shikiPageNo ? drawShiki(measure, geo) : []),
  ];
}
