import { checkCombo, checkMojiretsu, checkSuchi } from "@domain/Common/GamenUtil";
import { toInt, trimNet } from "@domain/Common/NyuryokuCheck";
import type { Db } from "@domain/Common/DbAccess";
import { BIN_MAX_LENGTH, BIN_NO_MAX, BIN_NO_MIN, KETA_MAX } from "./constants";
import { isBinKigoJufuku, isSonzai } from "./repository";
import type { BinData, BinError, BinInput } from "./types";

const BIN_KIGO_PATTERN = new RegExp(`^[0-9A-Za-z]{1,${BIN_MAX_LENGTH.binKigo}}$`);

/** ビン記号の入力が正しいか(必須、半角英数字 5 文字以内)。レガシー: FrmBin.Db.cs:33-36 */
export function isBinKigoOk(text: string): boolean {
  return BIN_KIGO_PATTERN.test(trimNet(text));
}

const err = (field: BinError["field"], message: string | null): BinError | null =>
  message === null ? null : { field, message };

/** ビン番号(1〜13)。レガシー: FrmBin.cs:263-275 (CheckBinNo) */
function checkBinNo(text: string): BinError | null {
  const base = err("binNo", checkSuchi(text, "ビン番号", true, BIN_MAX_LENGTH.binNo, 0));
  if (base !== null) {
    return base;
  }
  const binNo = toInt(text);
  return binNo < BIN_NO_MIN || binNo > BIN_NO_MAX
    ? {
        field: "binNo",
        message: `ビン番号は ${BIN_NO_MIN}～${BIN_NO_MAX} で入力してください（帳票の列が ${BIN_NO_MAX} ビン分のため）。`,
      }
    : null;
}

/** ビン記号(形式 → 他ビンと重複)。レガシー: FrmBin.cs:244-258 (CheckBinKigo) */
function checkBinKigo(db: Db, input: BinInput): BinError | null {
  if (!isBinKigoOk(input.binKigo)) {
    return {
      field: "binKigo",
      message: `ビン記号は半角英数字 ${BIN_MAX_LENGTH.binKigo} 文字以内で入力してください（例: G1）。`,
    };
  }
  return isBinKigoJufuku(db, input.binKigo, toInt(input.binNo))
    ? { field: "binKigo", message: `ビン記号 ${trimNet(input.binKigo)} はほかのビンで使われています。` }
    : null;
}

/** 小数桁(0〜4)。レガシー: FrmBin.cs:292-304 (CheckKeta) */
function checkKeta(text: string): BinError | null {
  const base = err("keiryoKeta", checkSuchi(text, "計量値の小数桁", true, 1, 0));
  if (base !== null) {
    return base;
  }
  return toInt(text) > KETA_MAX
    ? { field: "keiryoKeta", message: `計量値の小数桁は 0～${KETA_MAX} で入力してください。` }
    : null;
}

/** 入力検査。最初のエラーで止まる。レガシー: FrmBin.cs:232-239 (InputCheck)。RULE-079〜082 */
export function validateBin(db: Db, input: BinInput): BinError | null {
  return (
    checkBinNo(input.binNo) ??
    err("zairyoKbn", checkCombo(input.zairyoKbn, "材料区分")) ??
    err("zairyoMei", checkMojiretsu(input.zairyoMei, "材料名", true, BIN_MAX_LENGTH.zairyoMei)) ??
    checkBinKigo(db, input) ??
    checkKeta(input.keiryoKeta)
  );
}

/** 新規のとき、ビン番号が未登録か。検査済み(validateBin 通過後)の入力に使う。レガシー: FrmBin.cs:280-290 */
export function checkShinkiJufuku(db: Db, binNo: string, isShinki: boolean): BinError | null {
  const no = toInt(binNo);
  if (!isShinki || !isSonzai(db, no)) {
    return null;
  }
  return {
    field: "binNo",
    message: `ビン番号 ${no} はすでに登録されています。\nそのビンを直すときは、一覧から選んでください。`,
  };
}

/** 検査済みの入力から保存用の値を作る。レガシー: FrmBin.cs:309-320 (GetInputData) */
export function toBinData(input: BinInput): BinData {
  return {
    binNo: toInt(input.binNo),
    zairyoKbn: toInt(input.zairyoKbn),
    zairyoMei: trimNet(input.zairyoMei),
    keiryoKeta: toInt(input.keiryoKeta),
    isShiyo: input.isShiyo,
    binKigo: trimNet(input.binKigo),
  };
}
