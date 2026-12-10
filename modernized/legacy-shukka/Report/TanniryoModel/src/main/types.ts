import type { Dec } from "@domain/Common/Marume";
import type { GyoShubetsu } from "./constants";

// 単位量計量印字記録の計算の入力と結果。レガシー: Report/TanniryoModel.cs
// 循環参照を避けるため、データ型はメソッドを持たない(ToInjiGyo などは TanniryoInji の関数)。

/** 計量ビン 1 つ分(M_BIN の 1 行)。keiryoKeta は設定値・計量値などの小数桁(〔A〕〔B〕は +1)。 */
export interface BinJoho {
  readonly binNo: number;
  readonly zairyoKbn: number;
  readonly zairyoMei: string;
  readonly keiryoKeta: number;
  readonly shiyo: boolean;
  readonly binKigo: string;
}

/** 配合ごとのビン番号 → 帳票の列の位置(0〜14)と、列に入りきらなかったビン番号。 */
export interface BinRetsuTaio {
  readonly retsu: ReadonlyMap<number, number>;
  readonly afureBinNo: readonly number[];
}

/** 配合表単位量 1 行分。shijiRyo が null なら tanniRyo(配合計画値)を使う。 */
export interface HaigoTanniJoho {
  readonly binNo: number;
  readonly tanniRyo: Dec | null;
  readonly shijiRyo: Dec | null;
}

/** 動荷重 1 行分(1 バッチ × 1 ビン)。 */
export interface DokajuJoho {
  readonly batchNo: number;
  readonly binNo: number;
  readonly neriRyo: Dec | null;
  readonly setteiChi: Dec | null;
  readonly keiryoChi: Dec | null;
  readonly hyomensuiRitsu: Dec | null;
  readonly keiryoJikoku: string;
}

/** 帳票ヘッダー(1 出荷分)。 */
export interface TanniryoHeader {
  readonly shukkaBi: string;
  readonly shukkaNo: string;
  readonly sekoshaMei: string;
  readonly genbaMei: string;
  readonly haigoNo: string;
  readonly yobikata: string;
  readonly shaBan: string;
  readonly seizoRyo: Dec | null;
  readonly ruikeiDaisu: number | null;
  readonly hatsuJikoku: string;
  readonly yosekiWarimashi: Dec | null;
}

/** 計算の入力(1 出荷分)。hanteiKijun のキーは材料区分 1〜6。 */
export interface TanniryoNyuryoku {
  readonly header: TanniryoHeader;
  readonly bins: readonly BinJoho[];
  readonly haigoTanni: readonly HaigoTanniJoho[];
  readonly dokaju: readonly DokajuJoho[];
  readonly hanteiKijun: ReadonlyMap<number, Dec>;
  readonly gosaInjiKeta: number;
}

/** 帳票の列 1 つ分(15 列)。 */
export interface TanniryoRetsuJoho {
  readonly index: number;
  readonly binNo: number | null;
  readonly zairyoKbn: number;
  readonly midashi: string;
  readonly isKei: boolean;
  readonly shiyo: boolean;
  readonly keiryoKeta: number;
  readonly binKigo: string;
}

/** 骨材の値を 1 つにまとめて出す(セルを結合する)範囲。 */
export interface TanniryoKetsugo {
  readonly kaishi: number;
  readonly su: number;
  readonly keiRetsu: number;
}

/** バッチごとの行。atai は 15 列、値がない所は null。 */
export interface TanniryoBatchGyo {
  readonly batchNo: number;
  readonly neriRyo: Dec | null;
  readonly atai: readonly (Dec | null)[];
}

/** 帳票にそのまま印字する 1 行(文字列)。 */
export interface TanniryoInjiGyo {
  readonly shubetsu: GyoShubetsu;
  readonly daimidashi: string;
  readonly shomidashi: string;
  readonly batchNo: number | null;
  readonly atai: readonly (string | null)[];
  readonly tanni: string;
  readonly isKetsugo: boolean;
}

type Values = readonly (Dec | null)[];
type Batches = readonly TanniryoBatchGyo[];

/** 計算結果(1 出荷分)。数値の配列はすべて 15 列で、値がない所は null(0 と区別する)。 */
export interface TanniryoKekka {
  readonly header: TanniryoHeader;
  readonly retsu: readonly TanniryoRetsuJoho[];
  readonly batchJikoku: readonly string[];
  // 順算
  readonly haigoKeikakuChi: Values;
  readonly shukkaShijiChi: Values;
  readonly yosekiHosho: Values;
  readonly junsanMarume: Values;
  readonly hyomensuiRitsu: Batches;
  readonly hyomensuiHoseiChi: Batches;
  readonly hyomensuiHosei: Batches;
  readonly yoryoHenko: Batches;
  readonly junsanSetteiChi: Batches;
  readonly setteiTanni: Batches;
  // 判定
  readonly setteiChi: Batches;
  readonly tanniA: Values;
  readonly keiryoChi: Batches;
  readonly keiryoKei: Values;
  readonly tanniB: Values;
  readonly sa: Values;
  readonly hanteiKijun: Values;
  readonly gohi: readonly (boolean | null)[];
  // 逆算
  readonly gyakuYoryoHenko: Batches;
  readonly gyakuHyomensuiHoseiChi: Batches;
  readonly gyakuHyomensuiHosei: Batches;
  readonly gyakuMarume: Batches;
  readonly gyakuYosekiHosho: Batches;
  readonly gyakuMarume2: Batches;
  readonly gyakusanHaigoChi: Values;
  readonly gosaInjiKeta: number;
  /** 警告(動荷重に値があるのに帳票に出していないビン)。ない時は空。 */
  readonly keikoku: readonly string[];
}
