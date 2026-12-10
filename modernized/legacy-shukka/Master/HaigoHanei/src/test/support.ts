// Shared helpers for the HaigoHanei characterization tests (no implementation import: types only).
import { expect } from "vitest";
import { Dec } from "@domain/Common/Marume";
import type { HaneiKekka, HaneiNyuryoku, HaneiResult } from "../main/index";

/** Dec from literal text (decimals are never written as JS numbers). */
export function d(text: string): Dec {
  return new Dec(text);
}

export function decOrNull(text: string | null): Dec | null {
  return text === null ? null : new Dec(text);
}

/** One input bin; hiritsu / haigoRyo are decimal text or null. */
export function nyu(
  binNo: number,
  zairyoKbn: number,
  keta: number,
  hiritsu: string | null,
  haigoRyo: string | null,
): HaneiNyuryoku {
  return { binNo, zairyoKbn, keta, hiritsu: decOrNull(hiritsu), haigoRyo: decOrNull(haigoRyo) };
}

export function kk(binNo: number, tanniRyo: string | null): HaneiKekka {
  return { binNo, tanniRyo: decOrNull(tanniRyo) };
}

/** Dec -> normalized text (Dec has no scale: 3.30 -> "3.3"), null stays null. */
export function str(value: Dec | null): string | null {
  return value === null ? null : value.toString();
}

/** Narrow to the ok branch (fails the test otherwise) and return [binNo, text] pairs in result order. */
export function pairs(result: HaneiResult): readonly (readonly [number, string | null])[] {
  if (!result.ok) {
    throw new Error("expected ok result but got error: " + result.error);
  }
  return result.kekka.map((k) => [k.binNo, str(k.tanniRyo)] as const);
}

export function errorOf(result: HaneiResult): string {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected error result");
  }
  return result.error;
}

/** Message the legacy builds for a bad ratio total (full-width parentheses, full stop). */
export function sumError(mei: string, gokei: string): string {
  return `${mei}の比率の合計が 100 になっていません（合計 ${gokei}）。比率を直してください。`;
}

/** Freeze the array and every element so that any mutation by the implementation throws. */
export function freezeAll<T extends object>(items: readonly T[]): readonly T[] {
  items.forEach((i) => Object.freeze(i));
  return Object.freeze([...items]);
}

/** Plain text snapshot of any structure holding Dec values (Dec serializes via toJSON). */
export function snap(value: unknown): string {
  return JSON.stringify(value);
}
