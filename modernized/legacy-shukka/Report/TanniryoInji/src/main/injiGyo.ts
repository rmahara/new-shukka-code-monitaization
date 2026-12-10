import type { Dec } from "@domain/Common/Marume";
import { isKotsuzai } from "@domain/Common/ZairyoKbn";
import { HYOMENSUI_KETA, TANNI_KETA_TSUIKA, TOCHU_KETA, hyojiRetsu } from "@domain/Report/TanniryoModel";
import type {
  GyoShubetsu,
  TanniryoBatchGyo,
  TanniryoInjiGyo,
  TanniryoKekka,
  TanniryoRetsuJoho,
} from "@domain/Report/TanniryoModel";
import { formatGohi, formatKijun, formatSa, formatSuchi } from "./format";
import { makeKetsugoHani } from "./ketsugo";

// 帳票の上から順(順算 → 判定 → 逆算)の印字行。レガシー: TanniryoCalc.Inji.cs:135-261

/** 単位: 1m³ あたり */
const TANNI_KG_M3 = "kg/m3";
/** 単位: バッチの量 */
const TANNI_KG = "kg";
/** 練量の表示の小数桁 */
const NERI_KETA = 2;
/** 容積割増の表示の小数桁(見出し) */
const WARIMASHI_KETA = 3;

type Atai = readonly (Dec | null)[];
type Cells = readonly (string | null)[];
type Batches = readonly TanniryoBatchGyo[];

/** 印字行を作る手伝い。列は印字する列だけにし、骨材を結合する行は結合範囲の最初の列に値を入れる。 */
class InjiGyoSakusei {
  private readonly gyo: TanniryoInjiGyo[] = [];
  private readonly retsu: readonly TanniryoRetsuJoho[];
  private readonly ketsugo: ReturnType<typeof makeKetsugoHani>;
  private readonly yosekiMei: string;

  constructor(private readonly k: TanniryoKekka) {
    this.retsu = hyojiRetsu(k.retsu);
    this.ketsugo = makeKetsugoHani(this.retsu);
    const w = k.header.yosekiWarimashi;
    this.yosekiMei = w === null ? "容積保証" : `容積保証（${formatSuchi(w, WARIMASHI_KETA)}）`;
  }

  build(): readonly TanniryoInjiGyo[] {
    this.addJunsan();
    this.addHantei();
    this.addGyakusan();
    return this.gyo;
  }

  private addJunsan(): void {
    const k = this.k;
    this.add("HaigoKeikakuChi", kigo("c", "配合計画値〔単位量〕"), TANNI_KG_M3, this.keta(k.haigoKeikakuChi));
    this.add("ShukkaShijiChi", kigo("d", "出荷指示配合値"), TANNI_KG_M3, this.keta(k.shukkaShijiChi));
    this.addBatch("YosekiHosho", kigo("e", this.yosekiMei), TANNI_KG_M3, () => this.tochu(k.yosekiHosho));
    this.addBatch("Marume", kigo("f", "丸め"), TANNI_KG_M3, () => this.keta(k.junsanMarume));
    this.addBatch("HyomensuiRitsu", kigo("g", "表面水補正（%）"), "%", (b) =>
      this.keta(of(k.hyomensuiRitsu, b), () => HYOMENSUI_KETA),
    );
    this.addBatch("HyomensuiHoseiChi", kigo("h", "表面水補正値"), TANNI_KG_M3, (b) => this.tochu(of(k.hyomensuiHoseiChi, b)));
    this.addBatch("HyomensuiHosei", kigo("i", "表面水補正"), TANNI_KG_M3, (b) => this.tochu(of(k.hyomensuiHosei, b)));
    this.addBatch("YoryoHenko", kigo("j", "容量変更"), TANNI_KG, (b) => this.tochu(of(k.yoryoHenko, b)), true);
    this.addBatch("SetteiChi", kigo("k", "設定値"), TANNI_KG, (b) => this.keta(of(k.junsanSetteiChi, b)));
    this.addBatch("SetteiTanni", kigo("m", "設定値単位量"), TANNI_KG_M3, (b) =>
      this.keta(of(k.setteiTanni, b), (r) => r.keiryoKeta + TANNI_KETA_TSUIKA),
    );
  }

  private addHantei(): void {
    const k = this.k;
    const tanni = (values: Atai) => (i: number) => formatSuchi(values[i] ?? null, retsuAt(k, i).keiryoKeta + TANNI_KETA_TSUIKA);
    this.add("TanniA", "設定値の単位量〔A〕", TANNI_KG_M3, this.ketsugoCells(tanni(k.tanniA)), true);
    this.addBatch("KeiryoChi", kigo("n", "計量値"), TANNI_KG, (b) => this.keta(of(k.keiryoChi, b)));
    this.add("KeiryoKei", kigo("p", "運搬車1台分計量値計"), TANNI_KG, this.keta(k.keiryoKei));
    this.add("TanniB", "運搬車1台平均単位量〔B〕", TANNI_KG_M3, this.ketsugoCells(tanni(k.tanniB)), true);
    this.add("Sa", "差（B－A）÷A×100", "", this.ketsugoCells((i) => formatSa(k.sa[i] ?? null, k.gosaInjiKeta)), true);
    this.add("HanteiKijun", "合否判定基準", "", this.ketsugoCells((i) => formatKijun(k.hanteiKijun[i] ?? null)), true);
    this.add("Hantei", "合否判定", "", this.ketsugoCells((i) => formatGohi(k.gohi[i] ?? null)), true);
  }

  private addGyakusan(): void {
    const k = this.k;
    this.addBatch("GyakuYoryoHenko", kigo("q", "容量変更"), TANNI_KG_M3, (b) => this.tochu(of(k.gyakuYoryoHenko, b)), true);
    this.addBatch("GyakuHyomensuiHoseiChi", kigo("r", "表面水補正値"), TANNI_KG_M3, (b) =>
      this.tochu(of(k.gyakuHyomensuiHoseiChi, b)),
    );
    this.addBatch("GyakuHyomensuiHosei", kigo("s", "表面水補正"), TANNI_KG_M3, (b) => this.tochu(of(k.gyakuHyomensuiHosei, b)));
    this.addBatch("GyakuMarume", kigo("t", "丸め"), TANNI_KG_M3, (b) => this.keta(of(k.gyakuMarume, b)));
    this.addBatch("GyakuYosekiHosho", kigo("u", this.yosekiMei), TANNI_KG_M3, (b) => this.tochu(of(k.gyakuYosekiHosho, b)));
    this.addBatch("GyakuMarume2", kigo("v", "丸め"), TANNI_KG_M3, (b) => this.keta(of(k.gyakuMarume2, b)));
    this.add("GyakusanHaigoChi", kigo("w", "逆算した配合値〔単位量〕"), TANNI_KG_M3, this.keta(k.gyakusanHaigoChi));
  }

  private add(shubetsu: GyoShubetsu, midashi: string, tanni: string, atai: Cells, isKetsugo = false): void {
    this.gyo.push({ shubetsu, daimidashi: midashi, shomidashi: "", batchNo: null, atai, tanni, isKetsugo });
  }

  /** バッチごとの行をバッチ番号の小さい順に足す。isNeri なら見出しの右に「(練量m3)」を添える。 */
  private addBatch(
    shubetsu: GyoShubetsu,
    midashi: string,
    tanni: string,
    atai: (b: TanniryoBatchGyo) => Cells,
    isNeri = false,
  ): void {
    const batches = [...this.k.hyomensuiRitsu].sort((a, b) => a.batchNo - b.batchNo);
    for (const b of batches) {
      const shomidashi = isNeri && b.neriRyo !== null ? `(${formatSuchi(b.neriRyo, NERI_KETA)}m3)` : "";
      this.gyo.push({ shubetsu, daimidashi: midashi, shomidashi, batchNo: b.batchNo, atai: atai(b), tanni, isKetsugo: false });
    }
  }

  /** 列ごとの keiryoKeta(ketaOf を渡したときはその桁)で表示する。 */
  private keta(atai: Atai, ketaOf?: (r: TanniryoRetsuJoho) => number): Cells {
    return this.retsu.map((r) => formatSuchi(atai[r.index] ?? null, ketaOf?.(r) ?? r.keiryoKeta));
  }

  /** 途中の値として小数 4 桁で表示する。 */
  private tochu(atai: Atai): Cells {
    return this.retsu.map((r) => formatSuchi(atai[r.index] ?? null, TOCHU_KETA));
  }

  /** 骨材を区分ごとに結合する行。骨材の列は結合範囲の最初の列に計の列の値を入れ、ほかは空欄。 */
  private ketsugoCells(hyoji: (columnIndex: number) => string | null): Cells {
    const atai = this.retsu.map((r) => (isKotsuzai(r.zairyoKbn) ? null : hyoji(r.index)));
    for (const k of this.ketsugo) {
      atai[k.kaishi] = hyoji(k.keiRetsu);
    }
    return atai;
  }
}

/** 見出しの頭に記号を付ける(例: 「e 容積保証（1.015）」)。 */
function kigo(mark: string, midashi: string): string {
  return `${mark} ${midashi}`;
}

/** バッチの行の中から、同じバッチの値を取り出す。ないバッチは例外(C# の First)。 */
function of(gyo: Batches, batch: TanniryoBatchGyo): Atai {
  const found = gyo.find((g) => g.batchNo === batch.batchNo);
  if (found === undefined) {
    throw new Error(`バッチ ${batch.batchNo} の行がありません。`);
  }
  return found.atai;
}

function retsuAt(k: TanniryoKekka, index: number): TanniryoRetsuJoho {
  const r = k.retsu[index];
  if (r === undefined) {
    throw new RangeError(`列の位置が範囲外です: ${index}`);
  }
  return r;
}

/** 帳票の上から順に、印字用の文字列にした行を返す(列は hyojiRetsu)。 */
export function makeInjiGyo(kekka: TanniryoKekka): readonly TanniryoInjiGyo[] {
  return new InjiGyoSakusei(kekka).build();
}
