import type { TanniryoInjiGyo, TanniryoRetsuJoho } from "@domain/Report/TanniryoModel";
import { TANNIRYO_LAYOUT as L } from "./constants";

// 紙面の位置の計算(印字するページ数も、描画も同じ計算を使う)。レガシー: Report/TanniryoLayout.cs
// 単位は 1/100 インチ、文字の大きさは pt。A4 縦(原点 0,0)。数値は double(レガシーは float)。

/** 行の位置の許容誤差(レガシー: TanniryoLayout.cs:304, 262) */
const GOSA = 0.01;

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** 表の 1 行分の位置(レガシー: TanniryoGyoIchi) */
export interface GyoIchi {
  readonly gyoNo: number;
  readonly blockNo: number;
  readonly blockNaiNo: number;
  readonly pageNo: number;
  readonly top: number;
  readonly takasa: number;
}

export interface Geometry {
  readonly nakaLeft: number;
  readonly nakaWidth: number;
  readonly nakaBottom: number;
  readonly titleRect: Rect;
  readonly headerTop: number;
  readonly midashiTop: number;
  readonly midashiBottom: number;
  readonly tanniX: number;
  readonly batchX: number;
  readonly retsuX: readonly number[];
  readonly retsuHaba: number;
  readonly hyoRight: number;
  readonly retsuMidashiFontSize: number;
  readonly gyo: readonly GyoIchi[];
  readonly pageSu: number;
  readonly hyoPageSu: number;
  readonly shikiPageNo: number;
  readonly shikiRect: Rect;
  readonly hyoBottom: readonly number[];
  readonly honbunFontSize: number;
}

const isHankaku = (c: string): boolean => (c >= " " && c <= "~") || (c >= "｡" && c <= "ﾟ");

/** 等幅フォント(MS ゴシック)の幅の見積り。半角(ASCII・半角カナ)は 0.5 文字、それ以外は 1 文字。レガシー: SuiteiHaba */
export function suiteiHaba(moji: string | null | undefined, fontSize: number): number {
  if (moji === null || moji === undefined || moji === "") return 0;
  const mojiSu = [...moji].reduce((sum, c) => sum + (isHankaku(c) ? 0.5 : 1), 0);
  return ((mojiSu * fontSize) / 72) * 100;
}

/** 差・合否判定基準・合否判定の 3 行は同じブロック */
const blockKey = (shubetsu: string): string => (shubetsu === "HanteiKijun" || shubetsu === "Hantei" ? "Sa" : shubetsu);

function makeBlockNo(gyo: readonly TanniryoInjiGyo[]): number[] {
  const no: number[] = [];
  gyo.forEach((g, i) => {
    const prev = no[i - 1];
    const onaji = i > 0 && blockKey(g.shubetsu) === blockKey(gyo[i - 1]?.shubetsu ?? "");
    no.push(prev === undefined ? 0 : onaji ? prev : prev + 1);
  });
  return no;
}

/** 行の位置。ブロックがページの残りに入らなければ次のページへ。1 ページより大きいブロックだけは途中で送る */
function makeGyoIchi(blockNo: readonly number[], top: number, bottom: number, takasa: number): { gyo: GyoIchi[]; hyoBottom: number[] } {
  const gyo: GyoIchi[] = [];
  const hyoBottom: number[] = [];
  let y = top;
  let page = 0;
  let i = 0;
  while (i < blockNo.length) {
    const blockSu = blockNo.slice(i).findIndex((b) => b !== blockNo[i]);
    const n = blockSu < 0 ? blockNo.length - i : blockSu;
    if (y > top && y + n * takasa > bottom + GOSA) {
      hyoBottom.push(y);
      [page, y] = [page + 1, top];
    }
    for (let j = 0; j < n; j++, i++) {
      if (y > top && y + takasa > bottom + GOSA) {
        hyoBottom.push(y);
        [page, y] = [page + 1, top];
      }
      gyo.push({ gyoNo: i, blockNo: blockNo[i] ?? 0, blockNaiNo: j, pageNo: page, top: y, takasa });
      y += takasa;
    }
  }
  if (gyo.length > 0) hyoBottom.push(y);
  return { gyo, hyoBottom };
}

/** 文字が列の幅に入るための文字の倍率(1 以下) */
function yokoBairitsu(moji: readonly (string | null)[], retsuHaba: number): number {
  const haba = retsuHaba - L.SERU_YOHAKU * 2;
  const saidai = Math.max(0, ...moji.map((s) => suiteiHaba(s, L.HONBUN_FONT_SIZE)));
  return saidai <= haba || saidai <= 0 ? 1 : haba / saidai;
}

/** 計算式の説明の位置。表の最後のページの表の下に入ればそこに、入らなければ次のページの列見出しの位置 */
function makeShiki(nakaLeft: number, nakaWidth: number, nakaBottom: number, pageTop: number, hyoBottom: number, hyoPageSu: number, shikiSu: number) {
  if (shikiSu <= 0) return { page: -1, rect: { left: 0, top: 0, width: 0, height: 0 } };
  const gyoSu = Math.ceil(shikiSu / L.SHIKI_RETSU_SU);
  const height = L.SHIKI_MIDASHI_TAKASA + gyoSu * L.SHIKI_GYO_TAKASA;
  const top = hyoBottom + L.SHIKI_ATO_SUKIMA;
  if (top + height <= nakaBottom + GOSA) return { page: hyoPageSu - 1, rect: { left: nakaLeft, top, width: nakaWidth, height } };
  return { page: hyoPageSu, rect: { left: nakaLeft, top: pageTop, width: nakaWidth, height } };
}

/** 1 伝票分(行と列)のレイアウトを計算する。レガシー: TanniryoLayout.KeisanA4 */
export function keisanA4(gyo: readonly TanniryoInjiGyo[], retsu: readonly TanniryoRetsuJoho[], shikiSu: number): Geometry {
  const nakaLeft = L.YOHAKU_YOKO;
  const nakaTop = L.YOHAKU_TATE;
  const nakaRight = L.A4_TATE_HABA - L.YOHAKU_YOKO;
  const nakaBottom = L.A4_TATE_TAKASA - L.YOHAKU_TATE;
  const nakaWidth = nakaRight - nakaLeft;
  const headerTop = nakaTop + L.TITLE_TAKASA;
  const headerBottom = headerTop + L.HEADER_GYO_TAKASA * L.HEADER_GYO_SU;
  const retsuLeft = nakaLeft + L.ZAIRYO_HABA + L.TANNI_HABA + L.BATCH_HABA;
  const retsuHaba = retsu.length === 0 ? L.RETSU_HABA_MAX : Math.min(L.RETSU_HABA_MAX, (nakaRight - retsuLeft) / retsu.length);
  const midashiTop = headerBottom + L.HEADER_ATO_SUKIMA;
  const midashiBottom = midashiTop + L.MIDASHI_TAKASA;

  const blockNo = makeBlockNo(gyo);
  const aki = nakaBottom - midashiBottom;
  const hitsuyo = gyo.length * L.GYO_TAKASA;
  const tateBairitsu = hitsuyo <= aki ? 1 : Math.max(L.TATE_BAIRITSU_MIN, aki / hitsuyo);
  const yoko = yokoBairitsu(gyo.flatMap((g) => g.atai), retsuHaba);
  const { gyo: gyoIchi, hyoBottom } = makeGyoIchi(blockNo, midashiBottom, nakaBottom, L.GYO_TAKASA * tateBairitsu);
  const hyoPageSu = Math.max(1, hyoBottom.length);
  const saigo = hyoBottom[hyoBottom.length - 1] ?? midashiBottom;
  const shiki = makeShiki(nakaLeft, nakaWidth, nakaBottom, midashiTop, saigo, hyoPageSu, shikiSu);

  return {
    nakaLeft,
    nakaWidth,
    nakaBottom,
    titleRect: { left: nakaLeft, top: nakaTop, width: nakaWidth, height: L.TITLE_TAKASA },
    headerTop,
    midashiTop,
    midashiBottom,
    tanniX: nakaLeft + L.ZAIRYO_HABA,
    batchX: nakaLeft + L.ZAIRYO_HABA + L.TANNI_HABA,
    retsuX: retsu.map((_, i) => retsuLeft + retsuHaba * i),
    retsuHaba,
    hyoRight: retsuLeft + retsuHaba * retsu.length,
    retsuMidashiFontSize: L.HONBUN_FONT_SIZE * yokoBairitsu(retsu.flatMap((r) => [r.midashi, r.binKigo]), retsuHaba),
    gyo: gyoIchi,
    pageSu: Math.max(hyoPageSu, shiki.page + 1),
    hyoPageSu,
    shikiPageNo: shiki.page,
    shikiRect: shiki.rect,
    hyoBottom: hyoBottom.length === 0 ? [midashiBottom] : hyoBottom,
    honbunFontSize: Math.max(L.HONBUN_FONT_SIZE_MIN, L.HONBUN_FONT_SIZE * Math.min(tateBairitsu, yoko)),
  };
}
