import { ZAIRYO_KBN_MAX, ZAIRYO_KBN_MIN, getMei } from "@domain/Common/ZairyoKbn";

// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)

/** ビン番号の範囲(帳票の列が 13 ビン固定)。レガシー: FrmBin.cs:15-16 */
export const BIN_NO_MIN = 1;
export const BIN_NO_MAX = 13;
/** 小数桁の上限。レガシー: FrmBin.cs:19 */
export const KETA_MAX = 4;
/** 入力欄の桁数(= Designer の MaxLength)。レガシー: FrmBin.cs:22-24 */
export const BIN_MAX_LENGTH = { binNo: 2, zairyoMei: 20, keiryoKeta: 1, binKigo: 5 } as const;

/** 材料区分のコンボの選択肢("1 セメント" など)。レガシー: FrmBin.Db.cs:39-49 (GetZairyoKbnList) */
export const ZAIRYO_KBN_OPTIONS: readonly { readonly value: string; readonly hyoji: string }[] = Array.from(
  { length: ZAIRYO_KBN_MAX - ZAIRYO_KBN_MIN + 1 },
  (_, i) => ZAIRYO_KBN_MIN + i,
).map((kbn) => ({ value: String(kbn), hyoji: `${kbn} ${getMei(kbn)}` }));
