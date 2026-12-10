import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";

// E2E の土台: ビルド済みアプリを使い捨ての DB で起動し、システムにある Edge / Chrome を Playwright で操作する。
// ブラウザのダウンロードはしない。ブラウザは環境変数 SHUKKA_BROWSER_PATH で指定できる。見つからなければ失敗(スキップしない)。

const PORT = 3199;
export const BASE = `http://localhost:${PORT}`;
const BROWSER_ENV = "SHUKKA_BROWSER_PATH";
const BROWSER_CANDIDATES: readonly string[] = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const SERVER_WAIT_MS = 60_000;

export interface Server {
  readonly stop: () => Promise<void>;
}

export function findBrowser(): string {
  const fromEnv = process.env[BROWSER_ENV];
  const found = fromEnv !== undefined && fromEnv !== "" ? fromEnv : BROWSER_CANDIDATES.find((p) => existsSync(p));
  if (found === undefined || !existsSync(found)) {
    throw new Error(`E2E に使うブラウザ(Edge / Chrome)が見つかりません。環境変数 ${BROWSER_ENV} に実行ファイルのパスを設定してください。`);
  }
  return found;
}

async function waitUntilUp(child: ChildProcess): Promise<void> {
  const limit = Date.now() + SERVER_WAIT_MS;
  while (Date.now() < limit) {
    if (child.exitCode !== null) throw new Error(`サーバーが終了しました(終了コード ${child.exitCode})。`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // まだ起動していない
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("サーバーが起動しませんでした。");
}

/** ビルド済みのアプリを、使い捨ての DB(サンプルデータ入り)で起動する */
export async function startServer(): Promise<Server> {
  if (!existsSync(join(process.cwd(), ".next", "BUILD_ID"))) throw new Error("先に `npm run build` を実行してください。");
  const dir = mkdtempSync(join(tmpdir(), "shukka-e2e-"));
  const child = spawn(process.execPath, [join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT)], {
    env: { ...process.env, SHUKKA_DB_PATH: join(dir, "e2e.db") },
    stdio: "ignore",
  });
  try {
    await waitUntilUp(child);
  } catch (error) {
    child.kill();
    throw error;
  }
  return {
    stop: async () => {
      child.kill();
      await new Promise((r) => setTimeout(r, 500));
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export interface Session {
  readonly browser: Browser;
  readonly page: Page;
  /** ページ例外・コンソールエラー・失敗/4xx 以上のレスポンス(あれば不具合) */
  readonly problems: string[];
}

export async function openBrowser(): Promise<Session> {
  const browser = await chromium.launch({ executablePath: findBrowser(), headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("/api/")) problems.push(`http ${r.status()}: ${r.url()}`);
  });
  return { browser, page, problems };
}

/** メッセージボックス(role=alertdialog)の文言とボタン、既定のボタンを読み、指定のボタンを押す */
export async function answerDialog(page: Page, click: string | null): Promise<{ message: string; buttons: string[]; defaultButton: string }> {
  const dialog = page.locator('[role="alertdialog"]');
  await dialog.waitFor({ timeout: 5000 });
  const message = (await dialog.locator(".mb-message").innerText()).replace(/\n+/g, " / ");
  const buttons = await dialog.locator("button").allInnerTexts();
  const defaultButton = await dialog.evaluate((e) => e.querySelector("button:focus")?.textContent ?? "");
  if (click !== null) await dialog.getByRole("button", { name: click, exact: true }).click();
  return { message, buttons, defaultButton };
}

export const gridRows = (page: Page): Promise<number> => page.locator("table.grid tbody tr").count();
