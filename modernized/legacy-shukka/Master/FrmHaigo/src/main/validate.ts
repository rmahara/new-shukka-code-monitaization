import { checkCode, checkMojiretsu, checkSuchi } from "@domain/Common/GamenUtil";
import { isHissu, isSuchi, toDecimal, trimNet } from "@domain/Common/NyuryokuCheck";
import type { Db } from "@domain/Common/DbAccess";
import {
  HAIGO_LABELS,
  HAIGO_MAX_LENGTH,
  KETA_SAIKOTSUZAI_SEISU,
  KETA_SAIKOTSUZAI_SHOSU,
  KETA_SEISU_3,
  KETA_WARIMASHI_SEISU,
  KETA_WARIMASHI_SHOSU,
  SAIKOTSUZAI_RITSU_MAX,
} from "./constants";
import { isSonzai } from "./repository";
import type { HaigoError, HaigoField, HaigoInput } from "./types";

const err = (field: HaigoField, message: string | null): HaigoError | null =>
  message === null ? null : { field, message };

/** 容積割増。単位量の計算で割る数に使うので 0 は不可。RULE-049。レガシー: FrmHaigo.cs:351-362 (CheckYosekiWarimashi) */
function checkYosekiWarimashi(text: string): HaigoError | null {
  const base = err(
    "yosekiWarimashi",
    checkSuchi(text, HAIGO_LABELS.yosekiWarimashi, true, KETA_WARIMASHI_SEISU, KETA_WARIMASHI_SHOSU),
  );
  if (base !== null) {
    return base;
  }
  return toDecimal(text).lte(0)
    ? { field: "yosekiWarimashi", message: "容積割増は 0 より大きい値を入力してください。" }
    : null;
}

/** 細骨材率の入力が正しいか(空欄、または 0〜100 の小数 1 桁までの数値)。レガシー: FrmHaigo.cs:380-392 (IsSaikotsuzaiRitsuOk) */
export function isSaikotsuzaiRitsuOk(text: string): boolean {
  if (!isHissu(text)) {
    return true;
  }
  if (!isSuchi(text, KETA_SAIKOTSUZAI_SEISU, KETA_SAIKOTSUZAI_SHOSU)) {
    return false;
  }
  const ritsu = toDecimal(text);
  return ritsu.gte(0) && ritsu.lte(SAIKOTSUZAI_RITSU_MAX);
}

/** 細骨材率。波ダッシュは U+301C(FrmBin の U+FF5E とは別)。レガシー: FrmHaigo.cs:367-375 (CheckSaikotsuzaiRitsu) */
function checkSaikotsuzaiRitsu(text: string): HaigoError | null {
  return isSaikotsuzaiRitsuOk(text)
    ? null
    : {
        field: "saikotsuzaiRitsu",
        message: "細骨材率は 0〜100 の数値（小数1桁まで）を入力してください。空欄でもかまいません。",
      };
}

/** 入力検査。最初のエラーで止まる(タブ順ではなくこの順)。RULE-049。レガシー: FrmHaigo.cs:320-331 (InputCheck) */
export function validateHaigoHeader(input: HaigoInput): HaigoError | null {
  const max = HAIGO_MAX_LENGTH;
  const label = HAIGO_LABELS;
  return (
    err("haigoNo", checkCode(input.haigoNo, label.haigoNo, max.haigoNo)) ??
    err("yobikata", checkMojiretsu(input.yobikata, label.yobikata, true, max.yobikata)) ??
    err("yobiKyodo", checkSuchi(input.yobiKyodo, label.yobiKyodo, false, KETA_SEISU_3, 0)) ??
    err("slump", checkSuchi(input.slump, label.slump, false, KETA_SEISU_3, 0)) ??
    err("saidaiSunpo", checkSuchi(input.saidaiSunpo, label.saidaiSunpo, false, KETA_SEISU_3, 0)) ??
    err("cementShurui", checkMojiretsu(input.cementShurui, label.cementShurui, false, max.cementShurui)) ??
    checkYosekiWarimashi(input.yosekiWarimashi) ??
    checkSaikotsuzaiRitsu(input.saikotsuzaiRitsu) ??
    err("biko", checkMojiretsu(input.biko, label.biko, false, max.biko))
  );
}

/** 新規のとき、配合番号が未登録か(新規のつもりで既存の配合を置き換えない)。RULE-050。レガシー: FrmHaigo.cs:336-346 */
export function checkShinkiJufuku(db: Db, haigoNo: string, isShinki: boolean): HaigoError | null {
  const no = trimNet(haigoNo);
  if (!isShinki || !isSonzai(db, no)) {
    return null;
  }
  return {
    field: "haigoNo",
    message: `配合番号 ${no} はすでに登録されています。\nその配合を直すときは、一覧から選んでください。`,
  };
}
