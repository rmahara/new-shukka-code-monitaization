import { toDecimal, toDecimalOrNull, trimNet } from "@domain/Common/NyuryokuCheck";
import type { HaneiNyuryoku } from "@domain/Master/HaigoHanei";
import type { MeisaiRow, TanniData } from "./types";

/**
 * 入力欄の文字を decimal.Parse してから文字に戻したもの(先頭の 0 は消え、小数桁は保つ)。空欄は null。
 * 例: "050.5" → "50.5"、"55.0" → "55.0"。差異 D2: Dec は桁を持たないので、文字の小数桁で toFixed して桁を保つ。
 * レガシー: NyuryokuCheck.cs:85-95 (ToDecimal / ToDecimalOrNull) + DbAccess.cs:58-69 (P は decimal を ToString)
 */
export function decimalText(text: string): string | null {
  const dec = toDecimalOrNull(text);
  if (dec === null) {
    return null;
  }
  const scale = trimNet(text).split(".")[1]?.length ?? 0;
  return dec.toFixed(scale);
}

/** 必須の小数(容積割増)。decimalText と同じ形で、空欄は例外(検査済みの入力に使う) */
export function requiredDecimalText(text: string): string {
  return toDecimal(text).toFixed(trimNet(text).split(".")[1]?.length ?? 0);
}

/** 一覧の行を反映の入力にする。レガシー: FrmHaigo.Db.cs:107-110 (ToHaneiNyuryoku)、FrmHaigo.cs:587-603 (GetMeisaiData) */
export function toHaneiNyuryoku(rows: readonly MeisaiRow[]): readonly HaneiNyuryoku[] {
  return rows.map((r) => ({
    binNo: r.binNo,
    zairyoKbn: r.zairyoKbn,
    keta: r.keiryoKeta,
    hiritsu: toDecimalOrNull(r.hiritsu),
    haigoRyo: toDecimalOrNull(r.haigoRyo),
  }));
}

/** 一覧の行を保存用にする。レガシー: FrmHaigo.Db.cs:149-169 (SaveTanni に渡す TanniGyo) */
export function toTanniData(rows: readonly MeisaiRow[]): readonly TanniData[] {
  return rows.map((r) => ({
    binNo: r.binNo,
    hiritsu: decimalText(r.hiritsu),
    haigoRyo: decimalText(r.haigoRyo),
    tanniRyo: decimalText(r.tanniRyo),
  }));
}
