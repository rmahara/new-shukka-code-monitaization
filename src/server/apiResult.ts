import { exceptionMessage } from "@domain/Common/GamenUtil";

/** API の戻り値(ルートはこれを Response.json にするだけ)。テストしやすいよう Response から切り離す。 */
export interface ApiResult {
  readonly status: number;
  readonly body: unknown;
}

export const ok = (body: unknown): ApiResult => ({ status: 200, body });
export const badRequest = (message: string): ApiResult => ({ status: 400, body: { error: message } });

/** 想定外の例外を画面用のメッセージ(利用者向け文言 + 空行 + 詳細)にする。レガシー: GamenUtil.ShowException */
export function serverError(userMessage: string, error: unknown): ApiResult {
  return { status: 500, body: { error: exceptionMessage(userMessage, error) } };
}

/** JSON の本文が「文字列だけの値を持つオブジェクト」か。 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}
