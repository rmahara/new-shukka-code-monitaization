import type { TanniryoInjiGyo, TanniryoKetsugo } from "@domain/Report/TanniryoModel";
import { TANNIRYO_LAYOUT as L, TANNIRYO_PRINT as P } from "./constants";
import { drawMoji, type Box } from "./drawMoji";
import type { Geometry, GyoIchi } from "./geometry";
import type { DrawOp, Measure, TanniryoPage } from "./types";

// 表の行と罫線の描画。レガシー: Report/TanniryoPrint.Hyo.cs

const NO_MIN = 0;
/** MS ゴシックの行の高さ(1/100 インチ)。GDI+ の Font.GetHeight は未確認なので 1 em と見なす(MS ゴシックは ascent + descent = 1 em) */
const fontHeight = (sizePt: number): number => (sizePt / 72) * 100;

interface Seru {
  readonly box: Box;
  readonly align: "center" | "right";
  readonly isKetsugo: boolean;
}

/** 材料の列の値のセル。結合する行の骨材は結合したセル(中央)の先頭だけ。結合の 2 列目以降は null */
function seruOf(geo: Geometry, gyo: TanniryoInjiGyo, ichi: GyoIchi, i: number, ketsugo: readonly TanniryoKetsugo[]): Seru | null {
  const k = gyo.isKetsugo ? ketsugo.find((x) => x.kaishi <= i && i < x.kaishi + x.su) : undefined;
  if (k !== undefined && k.kaishi !== i) return null;
  const left = (geo.retsuX[k?.kaishi ?? i] ?? 0) + L.SERU_YOHAKU;
  const width = geo.retsuHaba * (k?.su ?? 1) - L.SERU_YOHAKU * 2;
  return { box: [left, ichi.top, width, ichi.takasa], align: k === undefined ? "right" : "center", isKetsugo: k !== undefined };
}

/** 不合格の文字を囲む枠(文字の幅 haba。右寄せか中央) */
function fugokakuWaku(box: Box, haba: number, align: "center" | "right", honbunSize: number): DrawOp {
  const [left, top, width, height] = box;
  const s = P.FUGOKAKU_WAKU_SUKIMA;
  const h = Math.min(height, fontHeight(honbunSize)) + s;
  const x = align === "center" ? left + (width - haba) / 2 - s : left + width - haba - s;
  return { kind: "rect", x, y: top + (height - h) / 2, w: haba + s * 2, h, lineWidth: P.FUGOKAKU_WAKU_HABA };
}

function drawAtai(measure: Measure, geo: Geometry, page: TanniryoPage, gyo: TanniryoInjiGyo, ichi: GyoIchi): DrawOp[] {
  const size = geo.honbunFontSize;
  const n = Math.min(gyo.atai.length, geo.retsuX.length);
  return Array.from({ length: n }, (_, i) => i).flatMap((i) => {
    const seru = seruOf(geo, gyo, ichi, i, page.ketsugo);
    if (seru === null) return [];
    const atai = gyo.atai[i];
    if (gyo.shubetsu !== "Hantei" || atai !== P.FUGOKAKU) return [...drawMoji(measure, atai, size, seru.box, seru.align).ops];
    const w = drawMoji(measure, atai, size, seru.box, seru.align, L.HONBUN_FONT_SIZE_MIN, true);
    return [...w.ops, fugokakuWaku(seru.box, w.haba, seru.align, size)];
  });
}

/** 表の行(伝票の中の kekkaPage ページ目)。見出しは前の行と違うときだけ。単位・バッチはすべての行 */
export function drawHyo(measure: Measure, geo: Geometry, page: TanniryoPage): DrawOp[] {
  const rows = geo.gyo.filter((i) => i.pageNo === page.kekkaPage);
  const size = geo.honbunFontSize;
  return rows.flatMap((ichi, n) => {
    const g1 = page.gyo[ichi.gyoNo];
    if (g1 === undefined) return [];
    const prev = n === 0 ? undefined : page.gyo[rows[n - 1]?.gyoNo ?? -1];
    const zairyo: Box = [geo.nakaLeft + L.SERU_YOHAKU, ichi.top, L.ZAIRYO_HABA - L.SERU_YOHAKU * 2, ichi.takasa];
    const tanni: Box = [geo.tanniX + L.SERU_YOHAKU / 2, ichi.top, L.TANNI_HABA - L.SERU_YOHAKU, ichi.takasa];
    const batch: Box = [geo.batchX + L.SERU_YOHAKU / 2, ichi.top, L.BATCH_HABA - L.SERU_YOHAKU, ichi.takasa];
    const showDai = n === 0 || prev?.daimidashi !== g1.daimidashi || ichi.blockNaiNo === 0;
    return [
      ...(showDai ? drawMoji(measure, g1.daimidashi, size, zairyo, "left").ops : []),
      ...drawMoji(measure, g1.shomidashi, size, zairyo, "right").ops,
      ...drawMoji(measure, g1.tanni, size, tanni, "center", NO_MIN).ops,
      ...drawMoji(measure, g1.batchNo === null ? null : String(g1.batchNo), size, batch, "right").ops,
      ...drawAtai(measure, geo, page, g1, ichi),
    ];
  });
}

const line = (x1: number, y1: number, x2: number, y2: number, lineWidth: number, dash = false): DrawOp =>
  ({ kind: "line", x: x1, y: y1, w: x2 - x1, h: y2 - y1, lineWidth, ...(dash ? { dash: P.TENSEN_DASH } : {}) });

/** 行の区切りの線。判定(TanniA)と逆算(GyakuYoryoHenko)の最初の行の上は太線、ブロックの区切りは細線、中は点線 */
function rowLines(geo: Geometry, page: TanniryoPage, rows: readonly GyoIchi[], right: number): DrawOp[] {
  return rows.slice(0, -1).map((ichi, n) => {
    const tsugi = rows[n + 1] as GyoIchi;
    const tsugiShubetsu = page.gyo[tsugi.gyoNo]?.shubetsu;
    const isKugiri = (tsugiShubetsu === "TanniA" || tsugiShubetsu === "GyakuYoryoHenko") && page.gyo[ichi.gyoNo]?.shubetsu !== tsugiShubetsu;
    const y = ichi.top + ichi.takasa;
    if (isKugiri) return line(geo.nakaLeft, y, right, y, P.WAKU_HABA);
    if (tsugi.blockNo !== ichi.blockNo) return line(geo.nakaLeft, y, right, y, P.SEN_HABA);
    return line(geo.nakaLeft, y, right, y, P.TENSEN_HABA, true);
  });
}

/** 材料の列の区切り。骨材を結合する行では結合の範囲の中に引かない */
function columnLines(geo: Geometry, page: TanniryoPage, rows: readonly GyoIchi[]): DrawOp[] {
  return geo.retsuX.slice(1).flatMap((x, k) => {
    const i = k + 1;
    const rowOps = rows
      .filter((ichi) => !(page.gyo[ichi.gyoNo]?.isKetsugo === true && page.ketsugo.some((kt) => kt.kaishi < i && i < kt.kaishi + kt.su)))
      .map((ichi) => line(x, ichi.top, x, ichi.top + ichi.takasa, P.SEN_HABA));
    return [line(x, geo.midashiTop, x, geo.midashiBottom, P.SEN_HABA), ...rowOps];
  });
}

/** 罫線(伝票の中の kekkaPage ページ目)。表の外枠と列見出しの下は太線 */
export function drawKeisen(geo: Geometry, page: TanniryoPage): DrawOp[] {
  const left = geo.nakaLeft;
  const right = geo.hyoRight;
  const top = geo.midashiTop;
  const bottom = geo.hyoBottom[Math.min(page.kekkaPage, geo.hyoBottom.length - 1)] ?? top;
  const rows = geo.gyo.filter((i) => i.pageNo === page.kekkaPage);
  const first = geo.retsuX[0] ?? right;
  return [
    ...rowLines(geo, page, rows, right),
    ...[geo.tanniX, geo.batchX, first].map((x) => line(x, top, x, bottom, P.SEN_HABA)),
    ...columnLines(geo, page, rows),
    line(left, geo.midashiBottom, right, geo.midashiBottom, P.WAKU_HABA),
    { kind: "rect", x: left, y: top, w: right - left, h: bottom - top, lineWidth: P.WAKU_HABA },
  ];
}
