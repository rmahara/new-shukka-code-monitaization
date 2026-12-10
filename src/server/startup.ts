import { resolveDbPath } from "@domain/Common/DbAccess";
import { initDatabase } from "@domain/Common/DbInit";
import { insertSampleData } from "@domain/Common/DbInitSample";

type Init = (dbPath: string, insertSample: typeof insertSampleData) => void;

export interface StartupOptions {
  /** DB ファイルのパス。省略時は環境変数 SHUKKA_DB_PATH、なければ <cwd>/data/shukka.db */
  readonly dbPath?: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** テスト用の差し替え */
  readonly init?: Init;
}

export interface StartOrExitOptions extends StartupOptions {
  /** テスト用の差し替え(省略時は process.exit) */
  readonly exit?: (code: number) => void;
  /** テスト用の差し替え(省略時は標準エラー出力) */
  readonly write?: (message: string) => void;
}

// Next.js の開発サーバーはモジュールを再読込するので、「初期化済み」はプロセスの globalThis に持つ。
const READY_KEY = Symbol.for("shukka.db.ready");
type Holder = { [READY_KEY]?: string };

/**
 * サーバーの起動時に 1 プロセスにつき 1 回だけ DB を初期化する(新しい DB ならテーブルとサンプルデータを作る)。
 * RULE-117 / RULE-123(DbInit MEDIUM-2)。失敗したら DB のパスを入れたエラーで止める(原因は cause に残す)。
 * 失敗は「初期化済み」として覚えない(次の呼び出しでやり直す)。
 */
export function ensureDatabase(options: StartupOptions = {}): string {
  const holder = globalThis as Holder;
  const ready = holder[READY_KEY];
  if (ready !== undefined) {
    return ready;
  }
  const dbPath = options.dbPath ?? resolveDbPath(options.env);
  const init = options.init ?? initDatabase;
  try {
    init(dbPath, insertSampleData);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`データベースを初期化できません(${dbPath}): ${reason}`, { cause: error });
  }
  holder[READY_KEY] = dbPath;
  return dbPath;
}

/** テスト用: 「初期化済み」を忘れる */
export function resetStartupForTest(): void {
  delete (globalThis as Holder)[READY_KEY];
}

/**
 * サーバーの起動時に使う。DB を初期化できなければ、DB のパスを入れたメッセージを標準エラーに出してプロセスを終了する
 * (起動したまま全リクエストが 500 になるのを避ける。RULE-123)。
 */
export function startOrExit(options: StartOrExitOptions = {}): void {
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const write = options.write ?? ((message: string) => process.stderr.write(message));
  try {
    ensureDatabase(options);
  } catch (error) {
    write(`${error instanceof Error ? error.message : String(error)}
`);
    exit(1);
  }
}
