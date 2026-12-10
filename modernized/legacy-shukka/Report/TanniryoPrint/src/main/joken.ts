import { createSetteiStore, query, runInImmediateTransaction } from "@domain/Common/DbAccess";
import type { Db } from "@domain/Common/DbAccess";
import { toHizuke } from "@domain/Common/GamenUtil";
import type { Dec } from "@domain/Common/Marume";
import { KEY_GOSA_INJI_KETA, getGosaInjiKeta, getHanteiKijun, setHanteiKijun, setValue } from "@domain/Common/Settei";
import { getDenpyoList } from "@domain/Report/TanniryoYomikomi";
import { validateJoken } from "./check";
import { JOKEN_KIJUN_MEI, MSG_JISSEKI_NASHI, SHUKKA_BI_MAX, SHUKKA_BI_MIN } from "./constants";
import type { JokenInput, PrepareResult, ShokiHyoji } from "./types";

// 条件画面のサービス(初期表示・設定の保存・プレビューの準備)。レガシー: Report/FrmTanniryoJoken.cs

export { checkShukkaBi, checkShukkaNo, tryParseGosaKeta, tryParseKijun, validateJoken } from "./check";

const MSG_BI_SHOKI = "出荷日の初期表示に失敗しました。\n";
const MSG_SETTEI_SHOKI = "合否判定基準と差の桁の表示に失敗しました。\n";
const MSG_PREPARE = "プレビューの準備に失敗しました。\n";
const KIJUN_KETA_MAX = 12;

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** 日付の部品の範囲に収める。レガシー: GamenUtil.GetHaniNaiHizuke */
const clampHizuke = (hizuke: string): string => (hizuke < SHUKKA_BI_MIN ? SHUKKA_BI_MIN : hizuke > SHUKKA_BI_MAX ? SHUKKA_BI_MAX : hizuke);

/** 出荷日の初期値: 出荷実績の最小日〜最大日(なければ今日〜今日。読めない方は今日)。レガシー: FrmTanniryoJoken.cs:68-81 */
function getShokiShukkaBi(db: Db, today: string): { from: string; to: string } {
  const row = query(db, "SELECT MIN(SHUKKA_BI) AS BI_MIN, MAX(SHUKKA_BI) AS BI_MAX FROM T_JISSEKI")[0];
  const biMin = toHizuke(row?.["BI_MIN"]) ?? today;
  const biMax = toHizuke(row?.["BI_MAX"]) ?? today;
  return { from: clampHizuke(biMin), to: clampHizuke(biMax) };
}

/** 書式 "0.############"(末尾の 0 なし、小数 12 桁まで)で表示する */
const formatKijun = (kijun: Dec): string => kijun.toDecimalPlaces(KIJUN_KETA_MAX).toFixed();

function getShokiSettei(db: Db): { kijun: string[]; gosaKeta: string } {
  const store = createSetteiStore(db);
  const kijun = JOKEN_KIJUN_MEI.map((_, i) => formatKijun(getHanteiKijun(store, i + 1)));
  return { kijun, gosaKeta: String(getGosaInjiKeta(store)) };
}

/** 初期表示。出荷日と設定は別々に読み、片方が失敗してももう片方は表示する。today は yyyy-MM-dd */
export function getShokiHyoji(db: Db, today: string): ShokiHyoji {
  const errors: string[] = [];
  let shukkaBi: ShokiHyoji["shukkaBi"] = null;
  let settei: ShokiHyoji["settei"] = null;
  try {
    shukkaBi = getShokiShukkaBi(db, today);
  } catch (error) {
    errors.push(MSG_BI_SHOKI + messageOf(error));
  }
  try {
    settei = getShokiSettei(db);
  } catch (error) {
    errors.push(MSG_SETTEI_SHOKI + messageOf(error));
  }
  return { shukkaBi, settei, errors };
}

/** 合否判定基準 6 つと差の桁を M_SETTEI に保存する(7 回の書き込みを 1 つの IMMEDIATE トランザクションにまとめる。レガシーはトランザクションなし。批評 H1)。レガシー: cs:179-186 */
export function hozonSettei(db: Db, kijun: readonly Dec[], gosaKeta: number): void {
  runInImmediateTransaction(db, () => {
    const store = createSetteiStore(db);
    kijun.forEach((value, i) => setHanteiKijun(store, i + 1, value));
    setValue(store, KEY_GOSA_INJI_KETA, String(gosaKeta));
  });
}

/**
 * 「プレビュー」ボタンの前半: 検査 → 設定の保存 → 条件に合う伝票の検索。
 * 入力エラーなら何も保存しない。0 件のときも設定は保存する(hozon=false なら保存しない。副作用のない GET 用。批評 H1)。DB の失敗は field "none"。レガシー: cs:98-123
 */
export function prepareTanniryoPreview(db: Db, input: JokenInput, hozon = true): PrepareResult {
  const checked = validateJoken(input);
  if (!checked.ok) return checked;
  try {
    if (hozon) hozonSettei(db, checked.kijun, checked.gosaKeta);
    const denpyoList = getDenpyoList(db, input.shukkaBiFrom, input.shukkaBiTo, input.shukkaNoFrom, input.shukkaNoTo);
    const infoMessage = denpyoList.length === 0 ? MSG_JISSEKI_NASHI : null;
    return { ok: true, denpyoList, isKijunInji: input.isKijunInji, infoMessage };
  } catch (error) {
    return { ok: false, error: { field: "none", message: MSG_PREPARE + messageOf(error) } };
  }
}
