// 単位量計量印字記録の計算で共有する定数。レガシー: TanniryoCalc.cs:26-44, TanniryoCalc.Inji.cs:12
// (RULE-007 / RULE-010 / RULE-011)

/** 帳票の列数(材料13列＋計の2列) */
export const RETSU_SU = 15;
/** 細骨材計の列の位置(0 始まり) */
export const RETSU_SAIKOTSUZAI_KEI = 7;
/** 粗骨材計の列の位置(0 始まり) */
export const RETSU_SOKOTSUZAI_KEI = 11;
/** 表面水率の小数桁 */
export const HYOMENSUI_KETA = 1;
/** 計の列の桁が決められないときの既定値 */
export const DEFAULT_KEIRYO_KETA = 0;
/** 単位量(〔A〕〔B〕・設定値単位量)を計量値の桁より何桁多く丸めるか */
export const TANNI_KETA_TSUIKA = 1;
/** 途中の値の表示の小数桁 */
export const TOCHU_KETA = 4;

/** 帳票の行の種類。上から順(順算10 → 判定7 → 逆算7)。レガシー: TanniryoGyoShubetsu */
export const GYO_SHUBETSU = [
  // 順算
  "HaigoKeikakuChi",
  "ShukkaShijiChi",
  "YosekiHosho",
  "Marume",
  "HyomensuiRitsu",
  "HyomensuiHoseiChi",
  "HyomensuiHosei",
  "YoryoHenko",
  "SetteiChi",
  "SetteiTanni",
  // 判定
  "TanniA",
  "KeiryoChi",
  "KeiryoKei",
  "TanniB",
  "Sa",
  "HanteiKijun",
  "Hantei",
  // 逆算
  "GyakuYoryoHenko",
  "GyakuHyomensuiHoseiChi",
  "GyakuHyomensuiHosei",
  "GyakuMarume",
  "GyakuYosekiHosho",
  "GyakuMarume2",
  "GyakusanHaigoChi",
] as const;

export type GyoShubetsu = (typeof GYO_SHUBETSU)[number];
