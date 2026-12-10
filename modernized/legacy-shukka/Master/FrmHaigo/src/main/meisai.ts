import { getKyoyoShosuKeta, suchiKetaSetsumei } from "@domain/Common/GamenUtil";
import type { Db } from "@domain/Common/DbAccess";
import { toDecimal as dbToDecimal, toInt as dbToInt, toStr } from "@domain/Common/DbAccess";
import { formatSuchi, getHyojiKeta, isHissu, isSuchi, toDecimal, toDecimalOrNull, trimNet } from "@domain/Common/NyuryokuCheck";
import type { Dec } from "@domain/Common/Marume";
import { getKakuninGyo, hanei, type HaneiKekka, type HaneiNyuryoku } from "@domain/Master/HaigoHanei";
import { getBinRetsuMei } from "@domain/Report/TanniryoCalc";
import { yomikomiBin } from "@domain/Report/TanniryoYomikomi";
import {
  HANEI_KAKUNIN_GYO_MAX,
  HIRITSU_MAX,
  KETA_HIRITSU_SEISU,
  KETA_HIRITSU_SHOSU,
  KETA_TANNI_SEISU,
} from "./constants";
import { toHaneiNyuryoku } from "./convert";
import { selectMeisaiRows } from "./repository";
import type { HaneiTekiyoResult, MeisaiError, MeisaiRow } from "./types";

/** 配合表単位量がある(空白だけでない)ビンの配合表の列の名前(材料区分の中でビン番号順に ①②③ へ詰める)。レガシー: FrmHaigo.cs:479-495 */
function retsuMeiOf(db: Db, rows: readonly MeisaiRow[]): ReadonlyMap<number, string> {
  const aruBin = rows.filter((r) => trimNet(r.tanniRyo) !== "").map((r) => r.binNo);
  return getBinRetsuMei(yomikomiBin(db), aruBin);
}

/**
 * 使用中のビンの行(ビン番号順)。haigoNo が空・未登録なら値は空欄。比率は小数 1 桁、単位量はビンの桁で表示する
 * (保存値の小数桁が多ければその桁。ビンの桁を減らしても値を丸めない)。hyoji = 表示した文字。
 * RULE-109 / RULE-051。レガシー: FrmHaigo.cs:464-473 (ShowMeisai)、496-518 (AddGyo)
 */
export function getMeisai(db: Db, haigoNo: string): readonly MeisaiRow[] {
  const rows = selectMeisaiRows(db, haigoNo).map((r): MeisaiRow => {
    const keta = dbToInt(r["KEIRYO_KETA"]) ?? 0;
    const show = (value: unknown, k: number): string => {
      const dec = dbToDecimal(value);
      return formatSuchi(dec, getHyojiKeta(dec, k));
    };
    const hiritsu = show(r["KONGO_HIRITSU"], KETA_HIRITSU_SHOSU);
    const haigoRyo = show(r["HAIGO_RYO"], keta);
    const tanniRyo = show(r["TANNI_RYO"], keta);
    return {
      binNo: dbToInt(r["BIN_NO"]) ?? 0,
      binKigo: toStr(r["BIN_KIGO"]),
      zairyoMei: toStr(r["ZAIRYO_MEI"]),
      zairyoKbn: dbToInt(r["ZAIRYO_KBN"]) ?? 0,
      keiryoKeta: keta,
      hiritsu,
      haigoRyo,
      tanniRyo,
      haigoRetsuMei: "",
      hyoji: { hiritsu, haigoRyo, tanniRyo },
    };
  });
  const retsuMei = retsuMeiOf(db, rows);
  return rows.map((r) => ({ ...r, haigoRetsuMei: retsuMei.get(r.binNo) ?? "" }));
}

/** 比率の入力が正しいか(空欄、または 0 より大きく 100 以下で小数 shosuKeta 桁までの数値)。レガシー: FrmHaigo.cs:570-582 (IsHiritsuOk) */
export function isHiritsuOk(text: string, shosuKeta: number): boolean {
  if (!isHissu(text)) {
    return true;
  }
  if (!isSuchi(text, KETA_HIRITSU_SEISU, shosuKeta)) {
    return false;
  }
  const hiritsu = toDecimal(text);
  return hiritsu.gt(0) && hiritsu.lte(HIRITSU_MAX);
}

/**
 * 1 行の検査(比率 → 単位量の順)。変えていない表示値(hyoji と同じ文字)は表示した桁まで許す。
 * 単位量のメッセージの桁はビンの桁。RULE-051。レガシー: FrmHaigo.cs:541-565 (GetGyoError)
 */
function getGyoError(row: MeisaiRow, index: number): MeisaiError | null {
  const hiritsu = trimNet(row.hiritsu);
  if (!isHiritsuOk(hiritsu, getKyoyoShosuKeta(row.hyoji.hiritsu, hiritsu, KETA_HIRITSU_SHOSU))) {
    return {
      message: `${row.zairyoMei}の比率は 0 より大きく 100 以下の数値（小数1桁まで）を入力してください。空欄でもかまいません。`,
      row: index,
      field: "hiritsu",
    };
  }
  const tanni = trimNet(row.haigoRyo);
  const kyoyoKeta = getKyoyoShosuKeta(row.hyoji.haigoRyo, tanni, row.keiryoKeta);
  if (tanni !== "" && !isSuchi(tanni, KETA_TANNI_SEISU, kyoyoKeta)) {
    return {
      message: `${row.zairyoMei}の単位量は${suchiKetaSetsumei(KETA_TANNI_SEISU, row.keiryoKeta)}で入力してください。`,
      row: index,
      field: "haigoRyo",
    };
  }
  return null;
}

/** 一覧の入力検査。最初の行のエラーで止まる。RULE-051。レガシー: FrmHaigo.cs:523-536 (CheckMeisai) */
export function checkMeisai(rows: readonly MeisaiRow[]): MeisaiError | null {
  for (const [i, row] of rows.entries()) {
    const error = getGyoError(row, i);
    if (error !== null) {
      return error;
    }
  }
  return null;
}

/** 確認メッセージの数値(一覧と同じ桁。空欄は「空欄」)。レガシー: FrmHaigo.cs:687-690 (HyojiSuchi) */
const hyojiSuchi = (value: Dec | null, keta: number): string =>
  value === null ? "空欄" : formatSuchi(value, getHyojiKeta(value, keta));

/**
 * 反映で配合表単位量が、表示中の値からも入力した値からも違う値に変わる行があれば確認のメッセージを返す。
 * 行は一覧にいま出ている配合表の列の名前(なければ材料名)と「前→後」で、先頭の 3 行だけを出す。
 * RULE-052。レガシー: FrmHaigo.cs:667-684 (GetHaneiKakuninMsg)
 */
function getHaneiKakuninMsg(
  rows: readonly MeisaiRow[],
  nyuryoku: readonly HaneiNyuryoku[],
  kekka: readonly HaneiKekka[],
): string | null {
  const hyojiTanni = rows.map((r) => toDecimalOrNull(r.tanniRyo));
  const henko = getKakuninGyo(nyuryoku, hyojiTanni, kekka);
  if (henko.length === 0) {
    return null;
  }
  const gyo = henko.slice(0, HANEI_KAKUNIN_GYO_MAX).map((h) => {
    const row = rows.find((r) => r.binNo === h.binNo) as MeisaiRow;
    const mei = row.haigoRetsuMei !== "" ? row.haigoRetsuMei : row.zairyoMei;
    return `${mei} ${hyojiSuchi(h.mae, row.keiryoKeta)}→${hyojiSuchi(h.ato, row.keiryoKeta)}`;
  });
  const nado = henko.length > HANEI_KAKUNIN_GYO_MAX ? " など" : "";
  return `配合表単位量が変わる行があります（${gyo.join("、")}${nado}）。反映しますか？`;
}

/**
 * 「配合表単位量に反映」。入力した単位量を比率で分け(比率のない区分はそのまま写し)、配合表単位量と配合表の列を入れ直した行を返す。
 * DB には書かない。確認メッセージがあっても結果は返す(画面が「いいえ」なら捨てる)。hyoji は変えない。
 * RULE-003 / RULE-051 / RULE-052。レガシー: FrmHaigo.cs:129-151 (btnHanei_Click)、620-650
 */
export function haneiTekiyo(db: Db, rows: readonly MeisaiRow[]): HaneiTekiyoResult {
  const rowError = checkMeisai(rows);
  if (rowError !== null) {
    return { ok: false, error: { field: "meisai", message: rowError.message } };
  }
  const nyuryoku = toHaneiNyuryoku(rows);
  const result = hanei(nyuryoku);
  if (!result.ok) {
    return { ok: false, error: { field: "meisai", message: result.error } };
  }
  const confirmMessage = getHaneiKakuninMsg(rows, nyuryoku, result.kekka);
  const withTanni = rows.map((r, i) => {
    const tanni = result.kekka[i]?.tanniRyo ?? null;
    return { ...r, tanniRyo: formatSuchi(tanni, getHyojiKeta(tanni, r.keiryoKeta)) };
  });
  const retsuMei = retsuMeiOf(db, withTanni);
  return {
    ok: true,
    rows: withTanni.map((r) => ({ ...r, haigoRetsuMei: retsuMei.get(r.binNo) ?? "" })),
    confirmMessage,
  };
}
