// サーバー起動時に 1 回呼ばれる(Next.js の instrumentation フック)。
// ここで DB を初期化する。失敗すると DB のパスを出してプロセスを終了する(RULE-117 / RULE-123)。
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { startOrExit } = await import("./src/server/startup");
  startOrExit();
}
