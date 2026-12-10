import * as C from "./constants";
import { makeTextOp } from "./hojo";
import type { DrawOp, Measure, NonyushoData, TextAlign } from "./types";

// 納入書の紙面のレイアウト計算(A5 横、1 伝票 1 ページ)。レガシー: Report/NonyushoLayout.cs Keisan とその部品、
// NonyushoPrint.DrawPage (NP:305-327)。単位は 1/100 インチ。紙は A5 横(827 x 583)固定。

type Shurui = "title" | "atesaki" | "komoku" | "midashi" | "atai";

const FONT_SIZE: Readonly<Record<Shurui, number>> = {
  title: C.TITLE_FONT_SIZE,
  atesaki: C.ATESAKI_FONT_SIZE,
  komoku: C.KOMOKU_FONT_SIZE,
  midashi: C.MIDASHI_FONT_SIZE,
  atai: C.ATAI_FONT_SIZE,
};

/** 枠 1 つ(または枠のない文字)。NonyushoSeru */
interface Seru {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly moji: string;
  readonly shurui: Shurui;
  readonly yoko: TextAlign;
  readonly isWaku: boolean;
}

interface Box {
  readonly left: number;
  readonly right: number;
}

const fromLtrb = (l: number, t: number, r: number, b: number) => ({ x: l, y: t, w: r - l, h: b - t });

const komoku = (x: number, y: number, w: number, h: number, moji: string, yoko: TextAlign = "left"): Seru => ({
  x, y, w, h, moji, shurui: "komoku", yoko, isWaku: true,
});
const atai = (r: { x: number; y: number; w: number; h: number }, moji: string, yoko: TextAlign): Seru => ({
  ...r, moji, shurui: "atai", yoko, isWaku: true,
});
const midashi = (r: { x: number; y: number; w: number; h: number }, moji: string): Seru => ({
  ...r, moji, shurui: "midashi", yoko: "center", isWaku: true,
});

/** 会社名と工場名を全角空白でつなぐ(どちらかが空欄ならもう一方だけ)。 */
const joinKaisha = (kaisha: string, kojo: string): string => [kaisha, kojo].filter((s) => s !== "").join("　");
/** 値に単位(m³)を付ける。空欄は空欄のまま。 */
const tsukeruTanni = (v: string): string => (v === "" ? "" : `${v} m³`);

/** 項目名の枠と、右端までの値の枠 */
function komokuAtai(b: Box, top: number, takasa: number, komokuHaba: number, k: string, v: string): Seru[] {
  return [komoku(b.left, top, komokuHaba, takasa, k), atai(fromLtrb(b.left + komokuHaba, top, b.right, top + takasa), v, "left")];
}

/** 運搬車番号と納入時刻(発・着) */
function unpanNonyuJikoku(b: Box, y: number, d: NonyushoData): Seru[] {
  const h = C.GYO_TAKASA;
  const x1 = b.left + C.KOMOKU_HABA;
  const x2 = x1 + C.ATAI_HABA;
  const x3 = x2 + C.KOMOKU2_HABA;
  const x4 = x3 + C.HATSU_CHAKU_HABA;
  const x5 = x4 + C.HATSU_JIKOKU_HABA;
  const x6 = x5 + C.HATSU_CHAKU_HABA;
  return [
    komoku(b.left, y, C.KOMOKU_HABA, h, "運搬車番号"),
    atai({ x: x1, y, w: C.ATAI_HABA, h }, d.shaBan, "left"),
    komoku(x2, y, C.KOMOKU2_HABA, h, "納入時刻"),
    komoku(x3, y, C.HATSU_CHAKU_HABA, h, "発", "center"),
    atai({ x: x4, y, w: C.HATSU_JIKOKU_HABA, h }, d.hatsuJikoku, "center"),
    komoku(x5, y, C.HATSU_CHAKU_HABA, h, "着", "center"),
    atai(fromLtrb(x6, y, b.right, y + h), d.chakuJikoku, "center"),
  ];
}

/** 納入容積と累計(m³) */
function nonyuYoseki(b: Box, y: number, d: NonyushoData): Seru[] {
  const h = C.GYO_TAKASA;
  const x1 = b.left + C.KOMOKU_HABA;
  const x2 = x1 + C.ATAI_HABA;
  const x3 = x2 + C.KOMOKU2_HABA;
  return [
    komoku(b.left, y, C.KOMOKU_HABA, h, "納入容積"),
    atai({ x: x1, y, w: C.ATAI_HABA, h }, tsukeruTanni(d.nonyuYoseki), "left"),
    komoku(x2, y, C.KOMOKU2_HABA, h, "累計"),
    atai(fromLtrb(x3, y, b.right, y + h), tsukeruTanni(d.ruikei), "left"),
  ];
}

/** 呼び方(見出しと値の 2 段)。 */
function yobikata(b: Box, y: number, d: NonyushoData): Seru[] {
  const takasa = C.MIDASHI_GYO_TAKASA + C.GYO_TAKASA;
  const values = [d.yobikataKigo, d.yobiKyodo, d.slump, d.saidaiSunpo, d.cementKigo];
  const goukei = C.YOBIKATA_WARIAI.reduce((a, c) => a + c, 0);
  const haba = b.right - b.left - C.KOMOKU_HABA;
  const out: Seru[] = [komoku(b.left, y, C.KOMOKU_HABA, takasa, "呼び方")];
  let x = b.left + C.KOMOKU_HABA;
  C.YOBIKATA_WARIAI.forEach((wariai, i) => {
    // 最後の列は右端まで(割合の足し算の誤差で右端からずれないように)
    const r = i === C.YOBIKATA_WARIAI.length - 1 ? b.right : x + (haba * wariai) / goukei;
    out.push(midashi(fromLtrb(x, y, r, y + C.MIDASHI_GYO_TAKASA), C.YOBIKATA_MIDASHI[i] ?? ""));
    out.push(atai(fromLtrb(x, y + C.MIDASHI_GYO_TAKASA, r, y + takasa), values[i] ?? "", "center"));
    x = r;
  });
  return out;
}

/** 配合表(kg/m³)。見出しと配合計画値の 2 段。列の数は data.haigoRetsu の数(0 なら項目名だけ)。 */
function haigoHyo(b: Box, y: number, d: NonyushoData): Seru[] {
  const takasa = C.MIDASHI_GYO_TAKASA + C.GYO_TAKASA;
  const su = d.haigoRetsu.length;
  const haba = (b.right - b.left - C.KOMOKU_HABA) / Math.max(1, su);
  const out: Seru[] = [komoku(b.left, y, C.KOMOKU_HABA, takasa, "配合表(kg/m³)")];
  d.haigoRetsu.forEach((retsu, i) => {
    const x = b.left + C.KOMOKU_HABA + haba * i;
    const r = i === su - 1 ? b.right : b.left + C.KOMOKU_HABA + haba * (i + 1);
    out.push(midashi(fromLtrb(x, y, r, y + C.MIDASHI_GYO_TAKASA), retsu.midashi));
    out.push(atai(fromLtrb(x, y + C.MIDASHI_GYO_TAKASA, r, y + takasa), retsu.atai, "right"));
  });
  return out;
}

/** 水セメント比、水結合材比、細骨材率、スラッジ固形分率(項目名と値の 4 組) */
function hi(b: Box, y: number, d: NonyushoData): Seru[] {
  const kumi: readonly (readonly [string, string])[] = [
    ["水セメント比(%)", d.mizuCementHi],
    ["水結合材比(%)", d.mizuKetsugozaiHi],
    ["細骨材率(%)", d.saikotsuzaiRitsu],
    ["スラッジ固形分率(%)", d.sludgeKokeibunRitsu],
  ];
  const haba = (b.right - b.left) / kumi.length;
  return kumi.flatMap(([k, v], i) => {
    const x = b.left + haba * i;
    const r = i === kumi.length - 1 ? b.right : b.left + haba * (i + 1);
    return [
      komoku(x, y, C.KOMOKU_HABA, C.GYO_TAKASA, k),
      atai(fromLtrb(x + C.KOMOKU_HABA, y, r, y + C.GYO_TAKASA), v, "right"),
    ];
  });
}

/** 備考(行数で高さを割る。枠は全体で 1 つ、文字は枠のない行ごと) */
function biko(b: Box, y: number, d: NonyushoData): Seru[] {
  const x = b.left + C.KOMOKU_HABA;
  const gyoTakasa = C.BIKO_TAKASA / Math.max(1, d.biko.length);
  const gyo = d.biko.map(
    (moji, i): Seru => ({
      ...fromLtrb(x, y + gyoTakasa * i, b.right, y + gyoTakasa * (i + 1)),
      moji,
      shurui: "atai",
      yoko: "left",
      isWaku: false,
    }),
  );
  return [komoku(b.left, y, C.KOMOKU_HABA, C.BIKO_TAKASA, "備考"), atai(fromLtrb(x, y, b.right, y + C.BIKO_TAKASA), "", "left"), ...gyo];
}

/** 認印の枠(見出しと、印を押す空欄) */
function inkan(left: number, top: number, mei: string): Seru[] {
  return [
    komoku(left, top, C.INKAN_HABA, C.INKAN_MIDASHI_TAKASA, mei, "center"),
    atai({ x: left, y: top + C.INKAN_MIDASHI_TAKASA, w: C.INKAN_HABA, h: C.INKAN_TAKASA }, "", "center"),
  ];
}

/** 表(製造会社名〜備考)の枠と文字。返り値は [枠と文字, 表の下端]。 */
function hyo(b: Box, hyoTop: number, d: NonyushoData): readonly [Seru[], number] {
  const g = C.GYO_TAKASA;
  const y1 = hyoTop + g * 2;
  const y2 = y1 + g * 2;
  const y3 = y2 + C.MIDASHI_GYO_TAKASA + g;
  const y4 = y3 + C.MIDASHI_GYO_TAKASA + g;
  const y5 = y4 + g;
  const seru = [
    ...komokuAtai(b, hyoTop, g, C.KOMOKU_HABA, "製造会社名・工場名", joinKaisha(d.kaishaMei, d.kojoMei)),
    ...komokuAtai(b, hyoTop + g, g, C.KOMOKU_HABA, "納入場所", d.nonyuBasho),
    ...unpanNonyuJikoku(b, y1, d),
    ...nonyuYoseki(b, y1 + g, d),
    ...yobikata(b, y2, d),
    ...haigoHyo(b, y3, d),
    ...hi(b, y4, d),
    ...biko(b, y5, d),
  ];
  return [seru, y5 + C.BIKO_TAKASA];
}

/** 枠 → 文字の順に DrawOp にする(DrawPage NP:313-321)。 */
function toOps(seru: readonly Seru[], measure: Measure): DrawOp[] {
  return seru.flatMap((s) => {
    const ops: DrawOp[] = s.isWaku ? [{ kind: "rect", x: s.x, y: s.y, w: s.w, h: s.h, lineWidth: C.KEISEN_HABA }] : [];
    const text = makeTextOp(s.moji, s, FONT_SIZE[s.shurui], s.yoko, measure);
    return text === null ? ops : [...ops, text];
  });
}

/**
 * 納入書 1 ページ分の描画(枠・線・文字を描く順に並べたもの)を作る。紙は A5 横(827 x 583)固定。
 * measure は文字の幅(レイアウトの単位)を測る関数。
 */
export function makeNonyushoLayout(data: NonyushoData, measure: Measure): DrawOp[] {
  const naka = {
    left: C.YOHAKU_YOKO,
    top: C.YOHAKU_TATE,
    right: C.A5_YOKO_HABA - C.YOHAKU_YOKO,
  };
  const ueTop = naka.top + C.TITLE_TAKASA + C.TITLE_ATO_SUKIMA;
  const ueLeft = naka.right - C.UE_KOMOKU_HABA - C.UE_ATAI_HABA;
  const ueBottom = ueTop + C.UE_GYO_TAKASA * 2;
  const ueBox = { left: ueLeft, right: naka.right };
  const title: Seru = {
    ...fromLtrb(naka.left, naka.top, naka.right, naka.top + C.TITLE_TAKASA),
    moji: C.TITLE,
    shurui: "title",
    yoko: "center",
    isWaku: false,
  };
  const atesaki: Seru = {
    ...fromLtrb(naka.left, ueTop, ueLeft - C.ATESAKI_SUKIMA, ueBottom),
    moji: data.atesaki,
    shurui: "atesaki",
    yoko: "left",
    isWaku: false,
  };
  const hyoTop = ueBottom + C.HYO_MAE_SUKIMA;
  const box = { left: naka.left, right: naka.right };
  const [hyoSeru, hyoBottom] = hyo(box, hyoTop, data);
  const inkanTop = hyoBottom + C.INKAN_MAE_SUKIMA;
  const seru = [
    title,
    ...komokuAtai(ueBox, ueTop, C.UE_GYO_TAKASA, C.UE_KOMOKU_HABA, "No.", data.denpyoNo),
    ...komokuAtai(ueBox, ueTop + C.UE_GYO_TAKASA, C.UE_GYO_TAKASA, C.UE_KOMOKU_HABA, "納入年月日", data.nonyuBi),
    atesaki,
    ...hyoSeru,
    ...inkan(naka.right - C.INKAN_HABA * 2, inkanTop, "荷受職員認印"),
    ...inkan(naka.right - C.INKAN_HABA, inkanTop, "出荷係"),
  ];
  return [
    ...toOps(seru, measure),
    { kind: "rect", ...fromLtrb(naka.left, hyoTop, naka.right, hyoBottom), lineWidth: C.FUTOSEN_HABA },
    { kind: "rect", ...fromLtrb(ueLeft, ueTop, naka.right, ueBottom), lineWidth: C.FUTOSEN_HABA },
    { kind: "line", x1: naka.left, y1: ueBottom, x2: ueLeft - C.ATESAKI_SUKIMA, y2: ueBottom, lineWidth: C.KEISEN_HABA },
  ];
}
