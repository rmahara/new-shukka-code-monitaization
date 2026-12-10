import { afterEach, describe, expect, it } from "vitest";
import { BUNDLED_FONT_FILE, FONT_PATH_ENV, bundledFontPath, resolveFontFile } from "../main/index";

const saved = process.env[FONT_PATH_ENV];
afterEach(() => {
  if (saved === undefined) delete process.env[FONT_PATH_ENV];
  else process.env[FONT_PATH_ENV] = saved;
});

describe("PDF フォントの解決(同梱の OFL フォントが既定)", () => {
  it("指定がなければ同梱の BIZ UD ゴシックを返す", () => {
    delete process.env[FONT_PATH_ENV];
    const path = resolveFontFile();
    expect(path).toBe(bundledFontPath());
    expect(path.endsWith(BUNDLED_FONT_FILE)).toBe(true);
  });

  it("引数の fontPath は環境変数より優先する", () => {
    process.env[FONT_PATH_ENV] = "Z:\\env\\no-such.ttf";
    expect(resolveFontFile(bundledFontPath())).toBe(bundledFontPath());
  });

  it("環境変数で指定したファイルを使う", () => {
    process.env[FONT_PATH_ENV] = bundledFontPath();
    expect(resolveFontFile()).toBe(bundledFontPath());
  });

  it("明示したパスが無ければ、同梱フォントには切り替えずエラー(パスを含む)", () => {
    expect(() => resolveFontFile("Z:\\no-such\\font.ttf")).toThrow(/Z:\\no-such\\font\.ttf/);
  });

  it("明示したパスがディレクトリならエラー", () => {
    expect(() => resolveFontFile(process.cwd())).toThrow(/フォントファイルが見つかりません/);
  });
});
