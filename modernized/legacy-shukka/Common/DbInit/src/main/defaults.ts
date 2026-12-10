import { Dec } from "@domain/Common/Marume";

/** 工場名(KOJO_MEI)の初期値(設計書 7-2)。RULE-166。レガシー: Common/DbInit.cs:215 */
export const KOJO_MEI_SHOKICHI = "架空工場";

/**
 * 容積割増の初期値(新規入力の初期値とサンプルデータの全配合)。
 * レガシー: Common/DbInitSample.cs:17 (YOSEKI_WARIMASHI_SHOKICHI = 1.015m)。配合の画面(FrmHaigo)も使うので、
 * 640 行のサンプルデータに依存しないよう、ここに置く。小数は Dec(number にしない。RULE-139 の TEXT の小数の規約)。
 */
export const YOSEKI_WARIMASHI_SHOKICHI = new Dec("1.015");
