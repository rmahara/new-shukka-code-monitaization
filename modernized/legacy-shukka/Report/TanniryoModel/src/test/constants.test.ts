// Characterization tests for legacy Report/TanniryoModel.cs (constants and row-kind list).
// Constants come from TanniryoCalc.cs:26-44 and TanniryoCalc.Inji.cs:12.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_KEIRYO_KETA,
  GYO_SHUBETSU,
  HYOMENSUI_KETA,
  RETSU_SAIKOTSUZAI_KEI,
  RETSU_SOKOTSUZAI_KEI,
  RETSU_SU,
  TANNI_KETA_TSUIKA,
  TOCHU_KETA,
} from "../main/index";

describe("constants (RULE-010, RULE-011 digit and column constants)", () => {
  it("RULE-010 RETSU_SU = 15 (13 material columns + 2 total columns)", () => {
    expect(RETSU_SU).toBe(15);
  });
  it("RULE-011 RETSU_SAIKOTSUZAI_KEI = 7 (fine aggregate total column)", () => {
    expect(RETSU_SAIKOTSUZAI_KEI).toBe(7);
  });
  it("RULE-011 RETSU_SOKOTSUZAI_KEI = 11 (coarse aggregate total column)", () => {
    expect(RETSU_SOKOTSUZAI_KEI).toBe(11);
  });
  it("RULE-007 HYOMENSUI_KETA = 1", () => {
    expect(HYOMENSUI_KETA).toBe(1);
  });
  it("RULE-010 DEFAULT_KEIRYO_KETA = 0", () => {
    expect(DEFAULT_KEIRYO_KETA).toBe(0);
  });
  it("RULE-011 TANNI_KETA_TSUIKA = 1 ([A]/[B] have one more digit than measured value)", () => {
    expect(TANNI_KETA_TSUIKA).toBe(1);
  });
  it("RULE-010 TOCHU_KETA = 4 (intermediate values shown with 4 decimals)", () => {
    expect(TOCHU_KETA).toBe(4);
  });
  it("RULE-なし(構造) total columns lie inside 0..RETSU_SU-1 and are distinct", () => {
    expect(RETSU_SAIKOTSUZAI_KEI).toBeLessThan(RETSU_SU);
    expect(RETSU_SOKOTSUZAI_KEI).toBeLessThan(RETSU_SU);
    expect(RETSU_SAIKOTSUZAI_KEI).not.toBe(RETSU_SOKOTSUZAI_KEI);
  });
});

// Order and names copied from the C# enum TanniryoGyoShubetsu (TanniryoModel.cs:135-190).
const EXPECTED = [
  // junsan
  "HaigoKeikakuChi", "ShukkaShijiChi", "YosekiHosho", "Marume", "HyomensuiRitsu",
  "HyomensuiHoseiChi", "HyomensuiHosei", "YoryoHenko", "SetteiChi", "SetteiTanni",
  // hantei
  "TanniA", "KeiryoChi", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei",
  // gyakusan
  "GyakuYoryoHenko", "GyakuHyomensuiHoseiChi", "GyakuHyomensuiHosei", "GyakuMarume",
  "GyakuYosekiHosho", "GyakuMarume2", "GyakusanHaigoChi",
] as const;

describe("GYO_SHUBETSU (RULE-007 to RULE-012 row kinds)", () => {
  // NOTE: the task text said 10/7/6 = 23, but the C# enum has 10/7/7 = 24 members (recounted).
  it("RULE-なし(構造) has 24 entries (10 forward + 7 judgement + 7 reverse)", () => {
    expect(GYO_SHUBETSU).toHaveLength(24);
  });
  it("RULE-なし(構造) names and order equal the C# enum order", () => {
    expect([...GYO_SHUBETSU]).toEqual([...EXPECTED]);
  });
  it("RULE-010 forward block is the first 10 entries", () => {
    expect(GYO_SHUBETSU.slice(0, 10)).toEqual(EXPECTED.slice(0, 10));
    expect(GYO_SHUBETSU[0]).toBe("HaigoKeikakuChi");
    expect(GYO_SHUBETSU[9]).toBe("SetteiTanni");
  });
  it("RULE-012 judgement block is entries 10..16", () => {
    expect(GYO_SHUBETSU.slice(10, 17)).toEqual(["TanniA", "KeiryoChi", "KeiryoKei", "TanniB", "Sa", "HanteiKijun", "Hantei"]);
  });
  it("RULE-008 reverse block is entries 17..23", () => {
    expect(GYO_SHUBETSU.slice(17)).toHaveLength(7);
    expect(GYO_SHUBETSU[17]).toBe("GyakuYoryoHenko");
    expect(GYO_SHUBETSU[23]).toBe("GyakusanHaigoChi");
  });
  it("RULE-なし(構造) no duplicate names", () => {
    expect(new Set(GYO_SHUBETSU).size).toBe(GYO_SHUBETSU.length);
  });
  it("RULE-なし(構造) every name is a non-empty PascalCase string", () => {
    for (const n of GYO_SHUBETSU) expect(n).toMatch(/^[A-Z][A-Za-z0-9]*$/);
  });
});
