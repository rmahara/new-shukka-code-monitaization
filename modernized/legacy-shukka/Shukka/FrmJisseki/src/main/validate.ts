import { checkCombo, checkMojiretsu, checkSuchi, checkTime } from "@domain/Common/GamenUtil";
import { toDecimal } from "@domain/Common/NyuryokuCheck";
import type { Db } from "@domain/Common/DbAccess";
import { JISSEKI_LABELS, JISSEKI_MAX_LENGTH, JISSEKI_SEIZO_KETA, MSG_NO_YOTEI, MSG_SEIZO_ZERO } from "./constants";
import { countYotei } from "./repository";
import type { JissekiError, JissekiField, JissekiInput, JissekiTarget } from "./types";

const fail = (field: JissekiField, message: string | null): JissekiError | null =>
  message === null ? null : { field, message };

/** 製造量: 桁の検査のあと 0 より大きいこと(単位量の計算で割る数に使う)。RULE-059 / RULE-061。レガシー: FrmJisseki.cs:412-424 */
function checkSeizoRyo(text: string): JissekiError | null {
  const format = fail(
    "seizoRyo",
    checkSuchi(text, JISSEKI_LABELS.seizoRyo, true, JISSEKI_SEIZO_KETA.seisu, JISSEKI_SEIZO_KETA.shosu),
  );
  if (format !== null) {
    return format;
  }
  return toDecimal(text).lessThanOrEqualTo(0) ? { field: "seizoRyo", message: MSG_SEIZO_ZERO } : null;
}

/** 車番 → 製造量 → 発時刻の順に検査して最初のエラーを返す。RULE-059。レガシー: FrmJisseki.cs:389-395 (InputCheck の 2〜4) */
export function validateJissekiInput(input: JissekiInput): JissekiError | null {
  return (
    fail("shaBan", checkMojiretsu(input.shaBan, JISSEKI_LABELS.shaBan, true, JISSEKI_MAX_LENGTH.shaBan)) ??
    checkSeizoRyo(input.seizoRyo) ??
    fail("hatsuJikoku", checkTime(input.hatsuJikoku, JISSEKI_LABELS.hatsuJikoku, true))
  );
}

/**
 * 新規のときだけ、その日に予定があり予定を選んでいるか。更新は常に null。RULE-060。
 * 差異: コンボの項目数の代わりに T_YOTEI の件数を数える(コンボを作り直した直後は同じ)。レガシー: FrmJisseki.cs:397-410
 */
export function checkYotei(db: Db, target: JissekiTarget): JissekiError | null {
  if (!target.isShinki) {
    return null;
  }
  if (countYotei(db, target.shukkaBi) === 0) {
    return { field: "shukkaBi", message: MSG_NO_YOTEI };
  }
  return fail("yoteiBangou", checkCombo(target.yoteiBangou, JISSEKI_LABELS.yotei));
}
