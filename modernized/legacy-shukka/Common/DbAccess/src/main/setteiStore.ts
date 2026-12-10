import type { SetteiStore } from "@domain/Common/Settei";
import type { Db } from "./openDatabase";
import { execute, scalar } from "./sql";

/**
 * 設定(M_SETTEI)の SQLite 実装。RULE-062 / RULE-133 の読み書き口。
 * レガシー: Common/Settei.cs:31-41 (GetString の SQL)、72-79 (SetValue の SQL)
 *
 * 値が数値(INTEGER / REAL / bigint)で保存されていても、必ず文字列にして返す
 * (レガシーは DbAccess.ToStr で文字列にしていた)。
 */
export function createSetteiStore(db: Db): SetteiStore {
  return {
    get(key) {
      const value = scalar(db, "SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @SETTEI_KEY", { SETTEI_KEY: key });
      return value === null || value === undefined ? null : String(value);
    },
    set(key, value) {
      execute(
        db,
        "INSERT INTO M_SETTEI (SETTEI_KEY, SETTEI_CHI) VALUES (@SETTEI_KEY, @SETTEI_CHI) " +
          "ON CONFLICT(SETTEI_KEY) DO UPDATE SET SETTEI_CHI = excluded.SETTEI_CHI",
        { SETTEI_KEY: key, SETTEI_CHI: value },
      );
    },
  };
}
