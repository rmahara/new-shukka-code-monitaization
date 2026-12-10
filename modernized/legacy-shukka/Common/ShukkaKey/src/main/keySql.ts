import type { DenpyoKey } from "./denpyoKey";
import type { YoteiKey } from "./yoteiKey";

// キーで DB の行を探す SQL の条件とパラメータ。レガシー: ShukkaKey.cs:22-23, 54-70, 84-85, 115-145 (RULE-063)
// パラメータは DbAccess の規約どおり「@ を付けないキー名」、SQL の中は @名前。

type Extra = Readonly<Record<string, unknown>>;

/** 予定のキーで 1 件を探す WHERE の条件(別名なし)。 */
export const YOTEI_WHERE = "SHUKKA_BI = @SHUKKA_BI AND SHUKKA_NO = @SHUKKA_NO AND EDABAN = @EDABAN";

/** 予定のキーで探す WHERE の条件(別名 alias の列)。 */
export function yoteiWhere(alias: string): string {
  return `${alias}.SHUKKA_BI = @SHUKKA_BI AND ${alias}.SHUKKA_NO = @SHUKKA_NO AND ${alias}.EDABAN = @EDABAN`;
}

/** 2 つのテーブル(別名 a と b)を予定のキーで結ぶ条件。 */
export function yoteiOn(a: string, b: string): string {
  return `${a}.SHUKKA_BI = ${b}.SHUKKA_BI AND ${a}.SHUKKA_NO = ${b}.SHUKKA_NO AND ${a}.EDABAN = ${b}.EDABAN`;
}

/** SQL で「出荷No-枝番」の文字を作る式(別名 alias の列)。 */
export function yoteiBangouSql(alias: string): string {
  return `printf('%03d-%02d', ${alias}.SHUKKA_NO, ${alias}.EDABAN)`;
}

/** 予定のキーのパラメータに、extra のパラメータを足して返す(入力は変更しない)。 */
export function yoteiParams(key: YoteiKey, extra: Extra = {}): Record<string, unknown> {
  return { SHUKKA_BI: key.shukkaBi, SHUKKA_NO: key.shukkaNo, EDABAN: key.edaban, ...extra };
}

/** 伝票のキーで 1 件を探す WHERE の条件(別名なし)。 */
export const DENPYO_WHERE = `${YOTEI_WHERE} AND RUIKEI_DAISU = @RUIKEI_DAISU`;

/** 伝票のキーで探す WHERE の条件(別名 alias の列)。 */
export function denpyoWhere(alias: string): string {
  return `${yoteiWhere(alias)} AND ${alias}.RUIKEI_DAISU = @RUIKEI_DAISU`;
}

/** 2 つのテーブル(別名 a と b)を伝票のキーで結ぶ条件。 */
export function denpyoOn(a: string, b: string): string {
  return `${yoteiOn(a, b)} AND ${a}.RUIKEI_DAISU = ${b}.RUIKEI_DAISU`;
}

/** SQL でキーの文字「出荷No-枝番-累計台数」を作る式(別名 alias の列)。 */
export function denpyoBangouSql(alias: string): string {
  return `printf('%03d-%02d-%02d', ${alias}.SHUKKA_NO, ${alias}.EDABAN, ${alias}.RUIKEI_DAISU)`;
}

/** SQL でメッセージに出す伝票の名前(例: 出荷No 001-01 の伝票No 2)を作る式(別名 alias の列)。 */
export function denpyoHyojiSql(alias: string): string {
  return `printf('出荷No %03d-%02d の伝票No %d', ${alias}.SHUKKA_NO, ${alias}.EDABAN, ${alias}.RUIKEI_DAISU)`;
}

/** 伝票のキーのパラメータに、extra のパラメータを足して返す(入力は変更しない)。 */
export function denpyoParams(key: DenpyoKey, extra: Extra = {}): Record<string, unknown> {
  return yoteiParams(key, { RUIKEI_DAISU: key.ruikeiDaisu, ...extra });
}
