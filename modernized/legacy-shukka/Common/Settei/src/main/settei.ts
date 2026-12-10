import { Dec, DECIMAL_MAX } from "@domain/Common/Marume";
import { ZAIRYO_KBN, isZairyoKbn } from "@domain/Common/ZairyoKbn";
import type { ZairyoKbn } from "@domain/Common/ZairyoKbn";
import { parseDecimal, parseInt32 } from "./parseNumber";
import type { SetteiStore } from "./setteiStore";

/** 帳票の会社名 */
export const KEY_KAISHA_MEI = "KAISHA_MEI";
/** 帳票(納入書)の工場名 */
export const KEY_KOJO_MEI = "KOJO_MEI";
/** 合否判定基準のキーの頭。後ろに材料区分(1〜6)を付ける。例: HANTEI_KIJUN_1 */
export const KEY_HANTEI_KIJUN = "HANTEI_KIJUN_";
/** 差(%)の小数桁 */
export const KEY_GOSA_INJI_KETA = "GOSA_INJI_KETA";

const ALL_KBN: readonly ZairyoKbn[] = Object.values(ZAIRYO_KBN);
const ZERO = new Dec(0);

/** 値を文字列で返す。キーがない・NULL のときは defaultValue(空文字が保存されていれば空文字) */
export function getString(store: SetteiStore, key: string, defaultValue = ""): string {
  return store.get(key) ?? defaultValue;
}

/** 値を Dec で返す。キーがない・数値でないときは defaultValue。RULE-062 */
export function getDecimal(store: SetteiStore, key: string, defaultValue: Dec): Dec {
  return parseDecimal(getString(store, key)) ?? defaultValue;
}

/** 値を整数で返す。キーがない・整数でないときは defaultValue。RULE-133 */
export function getInt(store: SetteiStore, key: string, defaultValue: number): number {
  return parseInt32(getString(store, key)) ?? defaultValue;
}

/** 値を保存する(なければ追加、あれば更新) */
export function setValue(store: SetteiStore, key: string, value: string): void {
  store.set(key, value);
}

export function getKaishaMei(store: SetteiStore): string {
  return getString(store, KEY_KAISHA_MEI);
}

export function getKojoMei(store: SetteiStore): string {
  return getString(store, KEY_KOJO_MEI);
}

/** 差(%)の小数桁。既定 0。範囲チェックはしない(負数も通る。RULE-133) */
export function getGosaInjiKeta(store: SetteiStore): number {
  return getInt(store, KEY_GOSA_INJI_KETA, 0);
}

/** 材料区分ごとの合否判定基準(±%)。未設定・数値でなければ 0。RULE-062 */
export function getHanteiKijun(store: SetteiStore, zairyoKbn: number): Dec {
  assertZairyoKbn(zairyoKbn);
  return getDecimal(store, hanteiKey(zairyoKbn), ZERO);
}

/** 材料区分ごとの合否判定基準(±%)を保存する。差異 D2: 末尾の 0 は保たない */
export function setHanteiKijun(store: SetteiStore, zairyoKbn: number, kijun: Dec): void {
  assertZairyoKbn(zairyoKbn);
  assertStorableDecimal(kijun);
  setValue(store, hanteiKey(zairyoKbn), kijun.toFixed());
}

/** 合否判定基準を全区分まとめて返す(キー: 材料区分 1〜6) */
export function getHanteiKijunAll(store: SetteiStore): ReadonlyMap<ZairyoKbn, Dec> {
  return new Map(ALL_KBN.map((kbn) => [kbn, getHanteiKijun(store, kbn)] as const));
}

function hanteiKey(zairyoKbn: ZairyoKbn): string {
  return `${KEY_HANTEI_KIJUN}${zairyoKbn}`;
}

/** 差異 D1: C# の ArgumentOutOfRangeException の代わりに RangeError。整数でない値も同じ */
function assertZairyoKbn(zairyoKbn: number): asserts zairyoKbn is ZairyoKbn {
  if (!isZairyoKbn(zairyoKbn)) {
    throw new RangeError(`材料区分は 1〜6 です。(${String(zairyoKbn)})`);
  }
}

/** C# の decimal は NaN・無限大・範囲外を持てない。書いても読み戻せない値は保存しない */
function assertStorableDecimal(value: Dec): void {
  if (!value.isFinite() || value.abs().greaterThan(DECIMAL_MAX)) {
    throw new RangeError(`decimal の範囲外です。(${value.toString()})`);
  }
}
