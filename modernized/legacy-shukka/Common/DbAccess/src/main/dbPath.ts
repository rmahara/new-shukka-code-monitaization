import path from "node:path";

/** DB ファイル名。レガシー: Common/DbAccess.cs:16 */
export const DB_FILE_NAME = "shukka.db";

/** DB ファイルの場所を決める環境変数 */
export const DB_PATH_ENV = "SHUKKA_DB_PATH";

/**
 * DB ファイルのパス。環境変数 SHUKKA_DB_PATH があればそれ、なければ <cwd>/data/shukka.db。
 * 差異 D3: レガシーは exe と同じフォルダの shukka.db。
 */
export function resolveDbPath(
  env: Readonly<Record<string, string | undefined>> = process.env,
  cwd: string = process.cwd(),
): string {
  const fromEnv = env[DB_PATH_ENV];
  if (fromEnv !== undefined && fromEnv !== "") {
    return fromEnv;
  }
  return path.join(cwd, "data", DB_FILE_NAME);
}
