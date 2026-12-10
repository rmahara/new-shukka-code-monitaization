/**
 * 設定(M_SETTEI)の読み書き口。DB への接続は別モジュール(DbAccess)が実装する。
 * 値は文字列で保存している(レガシーと同じ)。
 */
export interface SetteiStore {
  /**
   * キーがない、または DB の値が NULL のときは null。
   * 実装は、DB の値が数値(INTEGER / REAL / bigint)で返っても、必ず文字列にして返すこと
   * (レガシーは DbAccess.ToStr で文字列にしていた)。
   */
  get(key: string): string | null;
  /** なければ追加、あれば更新 */
  set(key: string, value: string): void;
}
