import type { Db } from "@domain/Common/DbAccess";
import { checkDate, checkMojiretsu, checkSuchi, checkTime, getComboError, getHaigoList, getKeiyakuList, kakuteiCode } from "@domain/Common/GamenUtil";
import { toDecimal, trimNet } from "@domain/Common/NyuryokuCheck";
import { yoteiBangou, type YoteiKey } from "@domain/Common/ShukkaKey";
import { YOTEI_LABELS, YOTEI_MAX_LENGTH, YOTEI_SURYO_KETA } from "./constants";
import { getJufukuKey } from "./repository";
import type { YoteiError, YoteiField, YoteiInput } from "./types";

/** 検査の結果。error が null なら keiyakuCd / haigoNo はマスタの表記(保存・重複検索に使う) */
export interface YoteiCheck {
  readonly error: YoteiError | null;
  readonly keiyakuCd: string;
  readonly haigoNo: string;
}

const err = (field: YoteiField, message: string | null): YoteiError | null =>
  message === null ? null : { field, message };

/** 予定数量。桁の検査のあと 0 より大きいこと。RULE-047。レガシー: FrmYotei.cs:360-371 (CheckYoteiSuryo) */
function checkYoteiSuryo(text: string): YoteiError | null {
  const base = err(
    "yoteiSuryo",
    checkSuchi(text, YOTEI_LABELS.yoteiSuryo, true, YOTEI_SURYO_KETA.seisu, YOTEI_SURYO_KETA.shosu),
  );
  if (base !== null) {
    return base;
  }
  return toDecimal(text).lte(0)
    ? { field: "yoteiSuryo", message: "予定数量は 0 より大きい値を入力してください。" }
    : null;
}

/** 新規のとき、同じ出荷日・契約・配合の予定がまだないか(同じ配合は枝番を分けない)。RULE-046。レガシー: FrmYotei.cs:343-357 (CheckJufuku) */
function checkJufuku(db: Db, shukkaBi: string, keiyakuCd: string, haigoNo: string): YoteiError | null {
  const jufuku = getJufukuKey(db, trimNet(shukkaBi), keiyakuCd, haigoNo);
  if (jufuku === null) {
    return null;
  }
  return {
    field: "haigoNo",
    message:
      `出荷日 ${jufuku.shukkaBi} に、同じ契約・配合の出荷予定（出荷No ${yoteiBangou(jufuku)}）がすでにあります。\n` +
      "その予定を直すときは、一覧から選んでください。",
  };
}

/**
 * 入力検査。最初のエラーで止まる(日付 → 契約 → 配合 → 重複(新規のみ)→ 数量 → 時刻 → 備考)。RULE-045 / 108。
 * 契約・配合はマスタの表記に直して返す。レガシー: FrmYotei.cs:329-338 (InputCheck)、CodeComboRendo.cs:94-141
 */
export function checkYotei(db: Db, input: YoteiInput, sentakuKey: YoteiKey | null): YoteiCheck {
  const keiyakuItems = getKeiyakuList(db);
  const haigoItems = getHaigoList(db);
  const keiyakuCd = kakuteiCode(keiyakuItems, input.keiyakuCd).text;
  const haigoNo = kakuteiCode(haigoItems, input.haigoNo).text;
  const error =
    err("shukkaBi", checkDate(input.shukkaBi, YOTEI_LABELS.shukkaBi, true)) ??
    err("keiyakuCd", getComboError(keiyakuItems, input.keiyakuCd, YOTEI_LABELS.keiyakuCd)) ??
    err("haigoNo", getComboError(haigoItems, input.haigoNo, YOTEI_LABELS.haigoNo)) ??
    (sentakuKey === null ? checkJufuku(db, input.shukkaBi, keiyakuCd, haigoNo) : null) ??
    checkYoteiSuryo(input.yoteiSuryo) ??
    err("kaishiJikoku", checkTime(input.kaishiJikoku, YOTEI_LABELS.kaishiJikoku, true)) ??
    err("biko", checkMojiretsu(input.biko, YOTEI_LABELS.biko, false, YOTEI_MAX_LENGTH.biko));
  return { error, keiyakuCd, haigoNo };
}

/** 入力検査(エラーだけ返す)。sentakuKey があれば(登録済みの予定の更新)重複の検査だけ省く */
export function validateYotei(db: Db, input: YoteiInput, sentakuKey: YoteiKey | null): YoteiError | null {
  return checkYotei(db, input, sentakuKey).error;
}
