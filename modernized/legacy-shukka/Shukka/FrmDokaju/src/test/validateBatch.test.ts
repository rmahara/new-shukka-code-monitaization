// FrmDokaju header checks: validateBatchHeader(input) -> { field, message } | null   (V1..V12, first error wins)
//   RULE-056 (header validation), RULE-055 (voucher must be chosen, V1)
// Oracle: Toroku D:199 (V1) -> CheckBatch D:484-503 -> CheckBangou D:506-517; GU:90-101 CheckSuchi, 119-130 CheckTime, 133-140 CheckCombo;
// NC:36-52 IsSuchi (ASCII [0-9] only, Trim first), NC:72-76 IsTime, NC:85-102 ToDecimal/ToInt; messages GU:143-148.
// Order (D:486-501): ruikei (V2,V3,V4) -> batchNo (V5,V6,V7) -> keiryoJikoku (V8,V9) -> neriRyo (V10,V11,V12).
import { describe, expect, it } from "vitest";
import { DOKAJU_MAX_LENGTH, validateBatchHeader } from "../main/index";
import { input, MSG } from "./support";

const err = (field: string, message: string) => ({ field, message });

describe("constants the screen reads (Designer MaxLength / MaxInputLength)", () => {
  it("RULE-056 DOKAJU_MAX_LENGTH = DG:255,276,297,317 (text boxes) and DG:399,409,421 (grid cells)", () => {
    expect(DOKAJU_MAX_LENGTH).toEqual({
      ruikeiBatchNo: 3, batchNo: 2, keiryoJikoku: 5, neriRyo: 5, setteiChi: 10, keiryoChi: 10, hyomensuiRitsu: 4,
    });
  });
});

describe("validateBatchHeader: a fully valid header", () => {
  it.each([
    ["typical", input()],
    ["smallest numbers", input({ ruikeiBatchNo: "1", batchNo: "1", neriRyo: "0.01", keiryoJikoku: "00:00" })],
    ["largest numbers", input({ ruikeiBatchNo: "999", batchNo: "99", neriRyo: "99.99", keiryoJikoku: "23:59" })],
    ["leading zeros pass the digit check (01 = 1)", input({ ruikeiBatchNo: "001", batchNo: "01", neriRyo: "01.5" })],
    ["surrounding spaces are trimmed", input({ ruikeiBatchNo: " 5 ", batchNo: " 2 ", keiryoJikoku: " 08:30 ", neriRyo: " 2 " })],
    ["integer neri", input({ neriRyo: "2" })],
  ])("RULE-056 %s -> null", (_label, i) => {
    expect(validateBatchHeader(i)).toBeNull();
  });
});

describe("V1 voucher not chosen (checked before everything else)", () => {
  it("RULE-055 empty combo value -> field denpyoKey", () => {
    expect(validateBatchHeader(input({ denpyoKey: "" }))).toEqual(err("denpyoKey", MSG.denpyoRequired));
  });
  it("RULE-055 V1 wins over every later error", () => {
    const i = input({ denpyoKey: "", ruikeiBatchNo: "", batchNo: "", keiryoJikoku: "", neriRyo: "" });
    expect(validateBatchHeader(i)).toEqual(err("denpyoKey", MSG.denpyoRequired));
  });
});

describe("V2-V4 cumulative batch number (3 digits, >= 1)", () => {
  it.each([
    ["", "ruikeiRequired"], ["   ", "ruikeiRequired"], ["　", "ruikeiRequired"],
    ["1234", "ruikeiFormat"], ["0001", "ruikeiFormat"], ["12a", "ruikeiFormat"], ["1.5", "ruikeiFormat"], ["-1", "ruikeiFormat"],
    ["+1", "ruikeiFormat"], ["１２", "ruikeiFormat"], ["1 2", "ruikeiFormat"],
    ["0", "ruikeiMin"], ["00", "ruikeiMin"], ["000", "ruikeiMin"],
  ] as const)("RULE-056 '%s' -> %s", (text, key) => {
    expect(validateBatchHeader(input({ ruikeiBatchNo: text }))).toEqual(err("ruikeiBatchNo", MSG[key]));
  });
});

describe("V5-V7 batch number (2 digits, >= 1)", () => {
  it.each([
    ["", "batchRequired"], ["  ", "batchRequired"], ["　", "batchRequired"],
    ["100", "batchFormat"], ["001", "batchFormat"], ["1a", "batchFormat"], ["1.0", "batchFormat"], ["-1", "batchFormat"], ["９", "batchFormat"],
    ["0", "batchMin"], ["00", "batchMin"],
  ] as const)("RULE-056 '%s' -> %s", (text, key) => {
    expect(validateBatchHeader(input({ batchNo: text }))).toEqual(err("batchNo", MSG[key]));
  });
});

describe("V8-V9 measuring time (HH:mm, 24 hour)", () => {
  it.each([
    ["", "jikokuRequired"], ["  ", "jikokuRequired"], ["　", "jikokuRequired"],
    ["8:30", "jikokuFormat"], ["24:00", "jikokuFormat"], ["12:60", "jikokuFormat"], ["08:3", "jikokuFormat"], ["0830", "jikokuFormat"],
    ["08：30", "jikokuFormat"], ["08:30:00", "jikokuFormat"], ["ab:cd", "jikokuFormat"], ["-1:00", "jikokuFormat"],
  ] as const)("RULE-056 '%s' -> %s", (text, key) => {
    expect(validateBatchHeader(input({ keiryoJikoku: text }))).toEqual(err("keiryoJikoku", MSG[key]));
  });
  it.each(["00:00", "09:05", "19:59", "23:59", "10:00"])("RULE-056 '%s' passes", (text) => {
    expect(validateBatchHeader(input({ keiryoJikoku: text }))).toBeNull();
  });
});

describe("V10-V12 kneading amount (2 + 2 digits, > 0)", () => {
  it.each([
    ["", "neriRequired"], ["  ", "neriRequired"], ["　", "neriRequired"],
    ["123", "neriFormat"], ["1.234", "neriFormat"], ["1.", "neriFormat"], [".5", "neriFormat"], ["-1", "neriFormat"], ["1,5", "neriFormat"],
    ["abc", "neriFormat"], ["1.5.1", "neriFormat"], ["１", "neriFormat"], ["100", "neriFormat"],
    ["0", "neriPositive"], ["00", "neriPositive"], ["0.0", "neriPositive"], ["0.00", "neriPositive"],
  ] as const)("RULE-056 '%s' -> %s", (text, key) => {
    expect(validateBatchHeader(input({ neriRyo: text }))).toEqual(err("neriRyo", MSG[key]));
  });
  it.each(["0.01", "0.1", "9.99", "10", "99.99", "99.9", "1.50"])("RULE-056 '%s' passes", (text) => {
    expect(validateBatchHeader(input({ neriRyo: text }))).toBeNull();
  });
});

describe("order of the header checks (not tab order)", () => {
  const bad = { ruikeiBatchNo: "x", batchNo: "x", keiryoJikoku: "x", neriRyo: "x" };
  it("RULE-056 all four bad -> ruikei first", () => {
    expect(validateBatchHeader(input(bad))).toEqual(err("ruikeiBatchNo", MSG.ruikeiFormat));
  });
  it("RULE-056 ruikei ok -> batchNo next", () => {
    expect(validateBatchHeader(input({ ...bad, ruikeiBatchNo: "1" }))).toEqual(err("batchNo", MSG.batchFormat));
  });
  it("RULE-056 ruikei and batch ok -> time next", () => {
    expect(validateBatchHeader(input({ ...bad, ruikeiBatchNo: "1", batchNo: "1" }))).toEqual(err("keiryoJikoku", MSG.jikokuFormat));
  });
  it("RULE-056 ruikei = 0 (V4) is reported before a blank batch number (V5)", () => {
    expect(validateBatchHeader(input({ ruikeiBatchNo: "0", batchNo: "" }))).toEqual(err("ruikeiBatchNo", MSG.ruikeiMin));
  });
  it("RULE-056 time ok, neri bad -> neri", () => {
    expect(validateBatchHeader(input({ neriRyo: "0" }))).toEqual(err("neriRyo", MSG.neriPositive));
  });
});
