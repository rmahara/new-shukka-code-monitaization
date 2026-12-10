import { toDecimal as dbToDecimal, toInt as dbToInt, toStr, type Db } from "@domain/Common/DbAccess";
import { getKyoyoShosuKeta, suchiKetaSetsumei } from "@domain/Common/GamenUtil";
import { formatSuchi, getHyojiKeta, isSuchi, trimNet } from "@domain/Common/NyuryokuCheck";
import type { DenpyoKey } from "@domain/Common/ShukkaKey";
import { isKotsuzai } from "@domain/Common/ZairyoKbn";
import {
  KETA_CHI_SEISU,
  KETA_HYOMENSUI_SEISU,
  KETA_HYOMENSUI_SHOSU,
  MSG_NO_INPUT,
} from "./constants";
import { selectMeisaiRows } from "./repository";
import type { MeisaiColumn, MeisaiError, MeisaiRow } from "./types";

/**
 * ビン明細の行。設定値・計量値は max(ビンの桁, 値の実際の小数桁) の桁、表面水率は小数 1 桁で表示する
 * (保存値の小数桁が多ければその桁。ビンの桁を減らしても値を丸めない)。hyoji = 表示した文字(セルの Tag)。
 * key が null なら使用中のビンが空欄で並ぶ。RULE-188 / RULE-134。レガシー: FrmDokaju.cs:449-477 (ShowMeisai)
 */
export function getMeisai(db: Db, key: DenpyoKey | null, batchNo: number): readonly MeisaiRow[] {
  return selectMeisaiRows(db, key, batchNo).map((r): MeisaiRow => {
    const kbn = dbToInt(r["ZAIRYO_KBN"]) ?? 0;
    const keta = dbToInt(r["KEIRYO_KETA"]) ?? 0;
    const show = (value: unknown): string => {
      const dec = dbToDecimal(value);
      return formatSuchi(dec, getHyojiKeta(dec, keta));
    };
    const setteiChi = show(r["SETTEI_CHI"]);
    const keiryoChi = show(r["KEIRYO_CHI"]);
    return {
      binNo: dbToInt(r["BIN_NO"]) ?? 0,
      binKigo: toStr(r["BIN_KIGO"]),
      zairyoMei: toStr(r["ZAIRYO_MEI"]),
      zairyoKbn: kbn,
      keiryoKeta: keta,
      setteiChi,
      keiryoChi,
      hyomensuiRitsu: formatSuchi(dbToDecimal(r["HYOMENSUI_RITSU"]), KETA_HYOMENSUI_SHOSU),
      hyomensuiReadOnly: !isKotsuzai(kbn),
      hyoji: { setteiChi, keiryoChi },
    };
  });
}

/** 設定値・計量値の検査(必須、整数 5 桁・小数は keta 桁以内)。keta は許容小数桁。レガシー: FrmDokaju.cs:629-640 (GetChiError) */
function getChiError(text: string, zairyo: string, komoku: string, keta: number): string | null {
  if (text === "") {
    return `${zairyo}の${komoku}を入力してください。`;
  }
  return isSuchi(text, KETA_CHI_SEISU, keta)
    ? null
    : `${zairyo}の${komoku}は${suchiKetaSetsumei(KETA_CHI_SEISU, keta)}で入力してください。`;
}

/** 表面水率の検査(空欄可、整数 2 桁・小数 1 桁。変えていない値を許す処理はない)。レガシー: FrmDokaju.cs:643-650 */
function getHyomensuiError(text: string, zairyo: string): string | null {
  if (text === "" || isSuchi(text, KETA_HYOMENSUI_SEISU, KETA_HYOMENSUI_SHOSU)) {
    return null;
  }
  return `${zairyo}の表面水率は${suchiKetaSetsumei(KETA_HYOMENSUI_SEISU, KETA_HYOMENSUI_SHOSU)}で入力してください。`;
}

interface GyoCheck {
  readonly error: { readonly message: string; readonly column: MeisaiColumn } | null;
  readonly isNyuryoku: boolean;
}

/** 1 行の検査(V13〜V18)。設定値と計量値は両方入れるか両方空欄。レガシー: FrmDokaju.cs:595-623 (GetGyoError) */
function checkGyo(row: MeisaiRow): GyoCheck {
  const zairyo = row.zairyoMei;
  const settei = trimNet(row.setteiChi);
  const keiryo = trimNet(row.keiryoChi);
  const hyomensui = trimNet(row.hyomensuiRitsu);
  const isNyuryoku = settei !== "" || keiryo !== "";
  if (!isNyuryoku) {
    const message = hyomensui === "" ? null : `${zairyo}の表面水率を入れるときは、設定値と計量値も入力してください。`;
    return { error: message === null ? null : { message, column: "setteiChi" }, isNyuryoku };
  }
  const steps: readonly (readonly [MeisaiColumn, string | null])[] = [
    ["setteiChi", getChiError(settei, zairyo, "設定値", getKyoyoShosuKeta(row.hyoji.setteiChi, settei, row.keiryoKeta))],
    ["keiryoChi", getChiError(keiryo, zairyo, "計量値", getKyoyoShosuKeta(row.hyoji.keiryoChi, keiryo, row.keiryoKeta))],
    ["hyomensuiRitsu", getHyomensuiError(hyomensui, zairyo)],
  ];
  const failed = steps.find(([, message]) => message !== null);
  return { error: failed === undefined ? null : { message: failed[1] as string, column: failed[0] }, isNyuryoku };
}

/**
 * ビン明細の検査。最初に失敗した行(上から)で止まり、全行が通ったあと入力のある行が 0 なら V19。RULE-057 / RULE-162。
 * row は渡した配列の添字、column はフォーカスを移すセル。レガシー: FrmDokaju.cs:567-589 (CheckMeisai)
 */
export function checkMeisai(rows: readonly MeisaiRow[]): MeisaiError | null {
  let nyuryokuSu = 0;
  for (const [i, row] of rows.entries()) {
    const { error, isNyuryoku } = checkGyo(row);
    if (error !== null) {
      return { message: error.message, row: i, column: error.column };
    }
    nyuryokuSu += isNyuryoku ? 1 : 0;
  }
  if (nyuryokuSu > 0) {
    return null;
  }
  return rows.length > 0
    ? { message: MSG_NO_INPUT, row: 0, column: "setteiChi" }
    : { message: MSG_NO_INPUT, row: null, column: null };
}
