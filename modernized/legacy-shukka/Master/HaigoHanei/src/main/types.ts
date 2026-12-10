import type { Dec } from "@domain/Common/Marume";

/** 反映の入力 1 ビン分(RULE-003 / RULE-043)。 */
export interface HaneiNyuryoku {
  readonly binNo: number;
  readonly zairyoKbn: number;
  /** ビンの小数桁 */
  readonly keta: number;
  /** 配合で入力した比率(%)。null = 比率なし */
  readonly hiritsu: Dec | null;
  /** 入力した単位量。null = 空欄 */
  readonly haigoRyo: Dec | null;
}

/** 反映の結果 1 ビン分。 */
export interface HaneiKekka {
  readonly binNo: number;
  readonly tanniRyo: Dec | null;
}

/** 反映で配合表単位量が変わる行(確認用)。 */
export interface HaneiHenko {
  readonly binNo: number;
  readonly mae: Dec;
  readonly ato: Dec | null;
}

export type HaneiResult =
  | { readonly ok: true; readonly kekka: readonly HaneiKekka[] }
  | { readonly ok: false; readonly error: string };
