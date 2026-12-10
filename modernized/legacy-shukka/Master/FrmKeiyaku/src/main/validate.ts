import { checkCode, checkMojiretsu } from "@domain/Common/GamenUtil";
import { trimNet } from "@domain/Common/NyuryokuCheck";
import { KEIYAKU_LABELS, KEIYAKU_MAX_LENGTH } from "./constants";
import type { KeiyakuError, KeiyakuInput } from "./types";

const TEL_PATTERN = /^[0-9-]+$/;

/** 電話の検査(桁 → 半角数字とハイフン。空は文字種を調べない)。レガシー: FrmKeiyaku.cs:243-255 */
function checkTel(tel: string): string | null {
  const lengthError = checkMojiretsu(tel, KEIYAKU_LABELS.tel, false, KEIYAKU_MAX_LENGTH.tel);
  if (lengthError !== null) {
    return lengthError;
  }
  const trimmed = trimNet(tel);
  return trimmed !== "" && !TEL_PATTERN.test(trimmed) ? "電話は半角数字とハイフンで入力してください。" : null;
}

/** 入力検査。最初のエラーで止まる。レガシー: FrmKeiyaku.cs:217-222 (InputCheck)。RULE-084 */
export function validateKeiyaku(input: KeiyakuInput): KeiyakuError | null {
  const steps: readonly (readonly [KeiyakuError["field"], string | null])[] = [
    ["keiyakuCd", checkCode(input.keiyakuCd, KEIYAKU_LABELS.keiyakuCd, KEIYAKU_MAX_LENGTH.keiyakuCd)],
    ["sekoshaMei", checkMojiretsu(input.sekoshaMei, KEIYAKU_LABELS.sekoshaMei, true, KEIYAKU_MAX_LENGTH.sekoshaMei)],
    ["genbaMei", checkMojiretsu(input.genbaMei, KEIYAKU_LABELS.genbaMei, true, KEIYAKU_MAX_LENGTH.genbaMei)],
    ["genbaJusho", checkMojiretsu(input.genbaJusho, KEIYAKU_LABELS.genbaJusho, false, KEIYAKU_MAX_LENGTH.genbaJusho)],
    ["tel", checkTel(input.tel)],
    ["biko", checkMojiretsu(input.biko, KEIYAKU_LABELS.biko, false, KEIYAKU_MAX_LENGTH.biko)],
  ];
  for (const [field, message] of steps) {
    if (message !== null) {
      return { field, message };
    }
  }
  return null;
}
