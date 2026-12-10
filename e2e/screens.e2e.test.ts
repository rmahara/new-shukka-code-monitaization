import type { Locator } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BASE, answerDialog, gridRows, openBrowser, startServer, type Server, type Session } from "./harness";

// 全画面の実ブラウザ操作(2026-12-09 の手動確認を自動化したもの)。サンプルデータの使い捨て DB で、上から順に実行する。
// 確認しないもの: 印刷ダイアログ、PDF の見た目(headless では iframe の PDF 表示ができないため、PDF は取得結果の %PDF で確認)、キーボード操作、狭い画面幅

let server: Server;
let s: Session;

beforeAll(async () => {
  server = await startServer();
  s = await openBrowser();
});
afterAll(async () => {
  await s?.browser.close();
  await server?.stop();
});

const goto = (path: string) => s.page.goto(BASE + path, { waitUntil: "networkidle" });
const clickButton = (name: string) => s.page.getByRole("button", { name, exact: true }).click();
/** 行を選び、サーバーが返す明細の応答(urlPart)が画面に反映されるまで待つ。待たずに編集すると、あとから届く応答に上書きされる */
const selectRow = async (row: Locator, urlPart: string): Promise<void> => {
  await Promise.all([s.page.waitForResponse((r) => r.url().includes(urlPart) && r.request().method() === "GET"), row.click()]);
  await s.page.waitForLoadState("networkidle");
};

describe("メニューと全ページ", () => {
  it("メニューのボタンが並び、全ページがエラーなく開く", async () => {
    await goto("/");
    expect(await s.page.getByRole("button").allInnerTexts()).toEqual([
      "契約マスタ（現場情報）", "配合情報", "計量ビンマスタ", "出荷予定", "出荷実績", "動荷重（表面水含む）", "単位量計量印字記録", "終了",
    ]);
    for (const path of ["/keiyaku", "/bin", "/haigo", "/yotei", "/jisseki", "/dokaju", "/tanniryo"]) {
      await goto(path);
      expect(await s.page.locator("h1").count(), path).toBe(1);
    }
    expect(s.problems).toEqual([]);
  });

  it("「閉じる」でメニューへ戻る(全画面)", async () => {
    for (const path of ["/keiyaku", "/bin", "/haigo", "/yotei", "/jisseki", "/dokaju"]) {
      await goto(path);
      await clickButton("閉じる");
      await s.page.waitForURL(BASE + "/");
    }
    await goto("/");
    expect(await s.page.locator("a button").count()).toBe(0); // リンクの中にボタンを入れない
  });
});

describe("契約マスタ", () => {
  it("空登録のエラー → 新規登録 → 削除(確認の既定は登録=はい、削除=いいえ)→ 使用中の契約は削除できない", async () => {
    await goto("/keiyaku");
    const input = s.page.locator("input");
    expect(await gridRows(s.page)).toBe(6);

    await clickButton("登録");
    expect((await answerDialog(s.page, "OK")).message).toBe("契約コードを入力してください。");

    await input.nth(0).fill("K900");
    await input.nth(1).fill("試験会社");
    await input.nth(2).fill("試験現場");
    await clickButton("登録");
    const confirm = await answerDialog(s.page, "はい");
    expect([confirm.message, confirm.defaultButton]).toEqual(["契約コード K900 を追加します。よろしいですか？", "はい"]);
    expect((await answerDialog(s.page, "OK")).message).toBe("登録しました。");
    await expect.poll(() => gridRows(s.page)).toBe(7);

    await s.page.locator("table.grid tbody tr", { hasText: "K900" }).click();
    expect(await input.nth(0).inputValue()).toBe("K900");
    await clickButton("削除");
    const del = await answerDialog(s.page, "はい");
    expect([del.message, del.defaultButton]).toEqual(["契約コード K900 を削除します。よろしいですか？", "いいえ"]);
    expect((await answerDialog(s.page, "OK")).message).toBe("削除しました。");
    await expect.poll(() => gridRows(s.page)).toBe(6);

    await s.page.locator("table.grid tbody tr", { hasText: "K001" }).click();
    await clickButton("削除");
    expect((await answerDialog(s.page, "OK")).message).toBe("この契約は出荷実績（11 件）で使われているため、削除できません。");
    expect(await gridRows(s.page)).toBe(6);
  });
});

describe("使用中データの削除ガードと空登録(ビン・配合・予定・動荷重)", () => {
  it.each([
    ["/bin", "ビン番号を入力してください。", /^このビンは配合表単位量（3 件）で使われているため、削除できません。/],
    ["/haigo", "配合番号を入力してください。", /^この配合は出荷実績（6 件）で使われているため、削除できません。$/],
    ["/yotei", "契約コードを入力するか、一覧から選んでください。", /^この予定には出荷実績（2 件）があるため、削除できません。$/],
  ])("%s", async (path, emptyMessage, guard) => {
    await goto(path);
    const rows = await gridRows(s.page);
    await s.page.locator("table.grid tbody tr").nth(0).click();
    await clickButton("削除");
    expect((await answerDialog(s.page, "OK")).message).toMatch(guard);
    expect(await gridRows(s.page)).toBe(rows);
    await clickButton("新規");
    await clickButton("登録");
    expect((await answerDialog(s.page, "OK")).message).toBe(emptyMessage);
  });

  it("動荷重: バッチ削除の確認は既定「いいえ」。「いいえ」なら消えない", async () => {
    await goto("/dokaju");
    const rows = await gridRows(s.page);
    await s.page.locator("table.grid tbody tr").nth(0).click();
    await clickButton("削除");
    const d = await answerDialog(s.page, "いいえ");
    expect([d.message, d.defaultButton]).toEqual(["出荷No 001-01 の伝票No 1 のバッチ数 1 のバッチを削除します。よろしいですか？", "いいえ"]);
    expect(await gridRows(s.page)).toBe(rows);
  });
});

describe("配合: 配合表単位量に反映", () => {
  it("配合量を変えて反映すると、変わる行の確認が出る", async () => {
    await goto("/haigo");
    await s.page.locator("table.grid tbody tr").nth(0).click();
    await expect.poll(() => s.page.locator("input.cell").evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value))).toContain("1010"); // 明細が読み込まれるまで待つ
    await s.page.locator("input.cell").nth(1).fill("123");
    await clickButton("配合表単位量に反映");
    const d = await answerDialog(s.page, "はい");
    expect(d.message).toBe("配合表単位量が変わる行があります（粗骨材① 606→680、粗骨材② 404→453）。反映しますか？");
  });
});

describe("出荷実績と納入書", () => {
  it("新規登録 → 削除、納入書ボタンでプレビューへ(PDF が取得でき、iframe に blob が入る)", async () => {
    await goto("/jisseki");
    const rows = await gridRows(s.page);
    await s.page.locator("select").selectOption({ index: 1 });
    const input = s.page.locator("input:not([disabled]):not([readonly]):not([type=date])");
    await input.nth(0).fill("999");
    await input.nth(1).fill("1.5");
    await input.nth(2).fill("11:00");
    await clickButton("登録");
    await answerDialog(s.page, "はい");
    expect((await answerDialog(s.page, "OK")).message).toBe("登録しました（出荷No 001-01 の伝票No 3）。");
    await expect.poll(() => gridRows(s.page)).toBe(rows + 1);

    await s.page.locator("table.grid tbody tr", { hasText: "999" }).first().click();
    await clickButton("削除");
    await answerDialog(s.page, "はい");
    expect((await answerDialog(s.page, "OK")).message).toBe("削除しました。");
    await expect.poll(() => gridRows(s.page)).toBe(rows);

    await s.page.locator("table.grid tbody tr").nth(0).click();
    await clickButton("納入書");
    await s.page.waitForURL(/\/nonyusho\?denpyo=2026-12-07_001-01-01/);
    await expect.poll(() => s.page.locator("iframe").getAttribute("src")).toMatch(/^blob:/);
    expect(await s.page.getByRole("button", { name: "PDF出力" }).isEnabled()).toBe(true);
    await clickButton("閉じる");
    await s.page.waitForURL(BASE + "/jisseki");

    const pdf = await s.page.request.get(`${BASE}/api/nonyusho?denpyo=2026-12-02_003-01-02`);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 4).toString("latin1")).toBe("%PDF");
  });
});

describe("単位量計量印字記録", () => {
  it("入力エラー・該当なし・正常なプレビュー", async () => {
    await goto("/tanniryo");
    const text = () => s.page.locator("input[type=text], input:not([type])");
    await text().nth(0).fill("abc");
    await clickButton("プレビュー");
    expect((await answerDialog(s.page, "OK")).message).toBe("出荷No は 001、001-01、001-01-02 の形（出荷No、出荷No-枝番、出荷No-枝番-伝票No）で入力してください。");

    await text().nth(0).fill("900");
    await text().nth(1).fill("900");
    await clickButton("プレビュー");
    expect((await answerDialog(s.page, "OK")).message).toBe("条件に合う出荷実績がありません。");

    await text().nth(0).fill("001");
    await text().nth(1).fill("001");
    await clickButton("プレビュー");
    await expect.poll(() => s.page.locator("iframe").count()).toBe(1);
    expect(await s.page.locator("iframe").getAttribute("src")).toMatch(/^blob:/);
    expect(s.problems).toEqual([]);
  });
});

// 登録・更新・削除の正常系(ビンは 1〜13 が埋まっていて新規追加できないので、更新だけ)。メッセージは原文どおり。
describe("登録・更新・削除の正常系", () => {
  /** 確認(はい)→ 完了メッセージ(OK)を押し、2 つのメッセージを返す */
  const confirmThenDone = async (confirm: string): Promise<{ confirm: string; defaultButton: string; done: string }> => {
    const c = await answerDialog(s.page, confirm);
    const d = await answerDialog(s.page, "OK");
    return { confirm: c.message, defaultButton: c.defaultButton, done: d.message };
  };

  it("ビン: 材料名を更新できる(更新後に元へ戻す)", async () => {
    await goto("/bin");
    const row = s.page.locator("table.grid tbody tr").nth(12);
    await row.click();
    const original = await s.page.locator("#zairyoMei").inputValue();
    await s.page.locator("#zairyoMei").fill(`${original}改`);
    await clickButton("登録");
    expect(await confirmThenDone("はい")).toEqual({ confirm: "ビン番号 13 を更新します。よろしいですか？", defaultButton: "はい", done: "登録しました。" });
    await expect.poll(() => s.page.locator("table.grid", { hasText: `${original}改` }).count()).toBe(1);

    await s.page.locator("table.grid tbody tr").nth(12).click();
    await s.page.locator("#zairyoMei").fill(original);
    await clickButton("登録");
    await confirmThenDone("はい");
    await expect.poll(() => s.page.locator("table.grid", { hasText: `${original}改` }).count()).toBe(0);
  });

  it("予定: 新規登録(出荷No・枝番は自動採番)→ 備考の更新 → 削除", async () => {
    await goto("/yotei");
    expect(await gridRows(s.page)).toBe(3);
    await clickButton("新規");
    await s.page.locator("select").nth(0).selectOption({ index: 1 }); // 契約 K001
    await s.page.locator("select").nth(1).selectOption({ index: 1 }); // 配合 A01808
    await s.page.locator("#yoteiSuryo").fill("5.5");
    await s.page.locator("#kaishiJikoku").fill("13:00");
    await clickButton("登録");
    expect(await confirmThenDone("はい")).toEqual({
      confirm: "出荷予定を追加します（出荷No・枝番は登録のときに自動で振ります）。よろしいですか？",
      defaultButton: "はい",
      done: "登録しました（出荷日 2026-12-07　出荷No 004-01）。",
    });
    await expect.poll(() => gridRows(s.page)).toBe(4);

    const added = s.page.locator("table.grid tbody tr", { hasText: "004-01" });
    await added.click();
    expect(await s.page.locator("#shukkaNo").inputValue()).toBe("004-01");
    await s.page.locator("#biko").fill("E2E更新");
    await clickButton("登録");
    expect((await confirmThenDone("はい")).confirm).toBe("出荷No 004-01 を更新します。よろしいですか？");
    await expect.poll(() => s.page.locator("table.grid", { hasText: "E2E更新" }).count()).toBe(1);

    await added.click();
    await clickButton("削除");
    const del = await confirmThenDone("はい");
    expect([del.confirm, del.defaultButton, del.done]).toEqual(["出荷日 2026-12-07 の出荷No 004-01 を削除します。よろしいですか？", "いいえ", "削除しました。"]);
    await expect.poll(() => gridRows(s.page)).toBe(3);
  });

  it("配合: 既存の配合を写して新規登録 → 備考の更新 → 削除(配合表単位量もいっしょに消える)", async () => {
    await goto("/haigo");
    const rows = await gridRows(s.page);
    await s.page.locator("table.grid tbody tr").nth(0).click();
    await expect.poll(() => s.page.locator("input.cell").evaluateAll((e) => e.map((x) => (x as HTMLInputElement).value))).toContain("1010");
    const headIds = ["yosekiWarimashi", "yobikata", "yobiKyodo", "slump", "saidaiSunpo", "saikotsuzaiRitsu", "cementShurui"];
    const head = await Promise.all(headIds.map(async (id) => [id, await s.page.locator(`#${id}`).inputValue()] as const));
    const cells = (await s.page.locator("input.cell").evaluateAll((e) => e.map((x) => [x.getAttribute("aria-label") ?? "", (x as HTMLInputElement).value] as const))).filter(([, v]) => v !== "");

    await clickButton("新規");
    await s.page.locator("#haigoNo").fill("A99999");
    for (const [id, v] of head) await s.page.locator(`#${id}`).fill(v);
    for (const [label, v] of cells) await s.page.getByLabel(label, { exact: true }).fill(v);
    await clickButton("配合表単位量に反映"); // 変わる行がなければ確認は出ない
    await clickButton("登録");
    expect(await confirmThenDone("はい")).toEqual({ confirm: "配合番号 A99999 を追加します。よろしいですか？", defaultButton: "はい", done: "登録しました。" });
    await expect.poll(() => gridRows(s.page)).toBe(rows + 1);

    const added = s.page.locator("table.grid tbody tr", { hasText: "A99999" });
    await selectRow(added, "/api/haigo/meisai");
    expect(await s.page.locator("#haigoNo").inputValue()).toBe("A99999");
    await s.page.locator("#biko").fill("E2E更新");
    await clickButton("登録");
    expect((await confirmThenDone("はい")).confirm).toBe("配合番号 A99999 を更新します。よろしいですか？");
    await expect.poll(() => s.page.locator("table.grid", { hasText: "E2E更新" }).count()).toBe(1);

    await added.click();
    await clickButton("削除");
    const del = await confirmThenDone("はい");
    expect([del.confirm, del.defaultButton, del.done]).toEqual([
      "配合番号 A99999 を削除します。 / この配合の配合表単位量（7 件）もいっしょに削除します。 / よろしいですか？", "いいえ", "削除しました。",
    ]);
    await expect.poll(() => gridRows(s.page)).toBe(rows);
  });

  it("動荷重: 既存バッチの値を写して新規登録 → 練量の更新 → 削除", async () => {
    await goto("/dokaju");
    const batchRows = () => s.page.locator("table[aria-label=バッチ一覧] tbody tr");
    const before = await batchRows().count();
    await batchRows().nth(0).click();
    await expect.poll(() => s.page.locator("#keiryoJikoku").inputValue()).toBe("08:21");
    const cells = (await s.page.locator("table[aria-label=ビン明細] input").evaluateAll((e) => e.map((x) => [x.getAttribute("aria-label") ?? "", (x as HTMLInputElement).value] as const))).filter(([, v]) => v !== "");

    await clickButton("新規");
    await s.page.locator("#denpyoKey").selectOption({ index: 1 }); // 001-01 伝票No 1(同じ配合 A05301)
    await s.page.locator("#keiryoJikoku").fill("09:30");
    await s.page.locator("#neriRyo").fill("1.50");
    for (const [label, v] of cells) await s.page.getByLabel(label, { exact: true }).fill(v);
    await clickButton("登録");
    expect(await confirmThenDone("はい")).toEqual({
      confirm: "出荷No 001-01 の伝票No 1 にバッチ数 3（当日累計 14）を追加します。よろしいですか？", defaultButton: "はい", done: "登録しました。",
    });
    await expect.poll(() => batchRows().count()).toBe(before + 1);

    const added = batchRows().filter({ hasText: "09:30" });
    await selectRow(added.first(), "/api/dokaju/batch");
    await s.page.locator("#neriRyo").fill("1.60");
    await clickButton("登録");
    expect((await confirmThenDone("はい")).confirm).toBe("出荷No 001-01 の伝票No 1 のバッチ数 3（当日累計 14）を更新します。よろしいですか？");
    await expect.poll(() => added.first().innerText()).toContain("1.60");
    await selectRow(added.first(), "/api/dokaju/batch");
    await expect.poll(() => s.page.locator("#neriRyo").inputValue()).toBe("1.60");

    await clickButton("削除");
    const del = await confirmThenDone("はい");
    expect([del.confirm, del.defaultButton, del.done]).toEqual(["出荷No 001-01 の伝票No 1 のバッチ数 3 のバッチを削除します。よろしいですか？", "いいえ", "削除しました。"]);
    await expect.poll(() => batchRows().count()).toBe(before);
  });
});
