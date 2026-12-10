/** API の呼び出し。HTTP エラー(500 など)はサーバーが返した error 文言の Error にする(画面側でダイアログに出す)。 */
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
        ? data.error
        : `サーバーがエラーを返しました(${response.status})。`;
    throw new Error(message);
  }
  return data as T;
}

export const getJson = <T>(url: string): Promise<T> => request<T>(url);

export const sendJson = <T>(url: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<T> =>
  request<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
