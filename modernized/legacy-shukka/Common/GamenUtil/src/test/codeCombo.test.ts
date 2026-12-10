// Characterization tests for legacy Common/CodeComboRendo.cs (state transitions as pure functions)
//   RULE-014: lookup = exact match first, then OrdinalIgnoreCase, on the trimmed input (FindIndex :155-175)
//   RULE-115: unregistered code keeps the (trimmed) input and clears the selection (Kakutei :94-108)
//   RULE-065: required and registered check (GetError :129-141)
//   RULE-130: the combo selection writes the code into the text field (cbo_SelectedIndexChanged :68-84)
//
// Oracle: C# read by hand; OrdinalIgnoreCase facts confirmed with a .NET 10 probe:
//   "ß" vs "SS" -> not equal, "ａ" vs "Ａ" -> equal, U+212A (Kelvin) vs "k" -> not equal.
// The legacy FindIndex does NOT trim (the caller does: Kakutei :96). The port's findComboIndex trims with trimNet.
import { describe, expect, it } from "vitest";
import { trimNet } from "@domain/Common/NyuryokuCheck";
import { findComboIndex, getComboError, kakuteiCode, selectComboItem, type ComboItem } from "../main/index";

const item = (code: string, hyoji: string = `${code}　名称`): ComboItem => ({ code, hyoji });

const ITEMS: readonly ComboItem[] = Object.freeze([
  item("K001", "K001　架空中央倉庫新築工事"),
  item("K002", "K002　見本橋梁補修工事"),
  item("k003", "k003　小文字コード"),
  item("A-1"),
]);

describe("trimNet is the Trim used by the port (sanity of the import)", () => {
  it("removes U+3000 and U+0085 like .NET", () => {
    expect(trimNet("　a\u0085")).toBe("a");
  });
});

describe("findComboIndex (RULE-014)", () => {
  it.each([
    ["empty text", ""],
    ["half-width spaces only", "   "],
    ["full-width space only", "　"],
    ["tab and newline only", "\t\n"],
  ])("RULE-014 %s -> -1 (FindIndex :157-160)", (_label, text) => {
    expect(findComboIndex(ITEMS, text)).toBe(-1);
  });

  it.each([
    ["exact match, first item", "K001", 0],
    ["exact match, second item", "K002", 1],
    ["exact match of a lower-case master code", "k003", 2],
    ["exact match with a hyphen", "A-1", 3],
    ["case-insensitive match (lower for upper)", "k001", 0],
    ["case-insensitive match (upper for lower)", "K003", 2],
    ["case-insensitive, mixed", "a-1", 3],
    ["leading and trailing spaces are trimmed", " K002 ", 1],
    ["full-width spaces around are trimmed", "　k001　", 0],
    ["trailing newline is trimmed", "K001\n", 0],
  ] as const)("RULE-014 %s", (_label, text, expected) => {
    expect(findComboIndex(ITEMS, text)).toBe(expected);
  });

  it.each([
    ["unknown code", "K999"],
    ["prefix of a code", "K00"],
    ["a code with an extra character", "K0011"],
    ["inner space", "K 001"],
    ["the display text instead of the code", "K001　架空中央倉庫新築工事"],
    ["the name only", "架空中央倉庫新築工事"],
  ])("RULE-014 not found: %s -> -1", (_label, text) => {
    expect(findComboIndex(ITEMS, text)).toBe(-1);
  });

  it("an empty item list -> -1", () => {
    expect(findComboIndex([], "K001")).toBe(-1);
  });

  it("the lookup uses the code, never the display text", () => {
    expect(findComboIndex([item("K001", "ZZZ")], "ZZZ")).toBe(-1);
    expect(findComboIndex([item("K001", "ZZZ")], "K001")).toBe(0);
  });

  it("RULE-014 exact match wins over an earlier case-insensitive candidate ('ab' before 'AB')", () => {
    const items = [item("ab"), item("AB")];
    expect(findComboIndex(items, "AB")).toBe(1); // candidate 0 is remembered, exact at 1 returns (:165-168)
    expect(findComboIndex(items, "ab")).toBe(0);
  });

  it("RULE-014 exact match wins when the upper-case item comes first too", () => {
    const items = [item("AB"), item("ab")];
    expect(findComboIndex(items, "ab")).toBe(1);
    expect(findComboIndex(items, "AB")).toBe(0);
  });

  it("RULE-014 with no exact match, the FIRST case-insensitive match wins", () => {
    expect(findComboIndex([item("ab"), item("AB")], "Ab")).toBe(0);
    expect(findComboIndex([item("AB"), item("ab")], "aB")).toBe(0);
    expect(findComboIndex([item("x"), item("Ab"), item("aB")], "AB")).toBe(1);
  });

  it("RULE-014 identical codes: the first one", () => {
    expect(findComboIndex([item("A"), item("A")], "A")).toBe(0);
  });

  it("RULE-014 an exact match at the far end beats a case-insensitive hit at the start", () => {
    const items = [item("k1"), item("x"), item("y"), item("K1")];
    expect(findComboIndex(items, "K1")).toBe(3);
  });

  it("RULE-014 OrdinalIgnoreCase folds full-width letters ('ａ' == 'Ａ')", () => {
    expect(findComboIndex([item("Ａ１")], "ａ１")).toBe(0);
  });

  it("RULE-014 OrdinalIgnoreCase does NOT expand 'ß' to 'SS' (verified in .NET; JS toUpperCase would)", () => {
    expect(findComboIndex([item("SS")], "ß")).toBe(-1);
    expect(findComboIndex([item("ß")], "SS")).toBe(-1);
    expect(findComboIndex([item("ß")], "ß")).toBe(0);
  });

  it("RULE-014 OrdinalIgnoreCase: the Kelvin sign U+212A is not 'k' (verified in .NET)", () => {
    expect(findComboIndex([item("k")], "K")).toBe(-1);
  });

  it("RULE-014 the master codes are not trimmed: ' A' never matches 'A'", () => {
    expect(findComboIndex([item(" A")], "A")).toBe(-1);
  });

  it("RULE-014 an item whose code is empty is never found (empty input returns -1 first)", () => {
    expect(findComboIndex([item("")], "")).toBe(-1);
  });
});

describe("kakuteiCode (RULE-014, RULE-115)", () => {
  it.each([
    ["exact", "K001", "K001", 0],
    ["lower-case input is rewritten to the master spelling", "k001", "K001", 0],
    ["upper-case input for a lower-case master code", "K003", "k003", 2],
    ["spaces around", " k002 ", "K002", 1],
    ["full-width spaces around", "　K002　", "K002", 1],
    ["hyphenated", "a-1", "A-1", 3],
  ] as const)("RULE-014 match: %s", (_label, input, text, idx) => {
    expect(kakuteiCode(ITEMS, input)).toEqual({ text, selectedIndex: idx });
  });

  it.each([
    ["unknown code", "K999", "K999"],
    ["unknown lower-case code keeps its spelling", "k999", "k999"],
    ["spaces around are removed", " K999 ", "K999"],
    ["full-width spaces around are removed", "　x　", "x"],
    ["inner space is kept", " K 9 ", "K 9"],
    ["inner full-width space is kept", "K　9", "K　9"],
    ["the display text is kept as typed", "K001　架空", "K001　架空"],
  ])("RULE-115 no match: %s -> trimmed input kept, selectedIndex -1", (_label, input, text) => {
    expect(kakuteiCode(ITEMS, input)).toEqual({ text, selectedIndex: -1 });
  });

  it.each([[""], ["   "], ["　"], ["\t"]])("RULE-115 '%s' -> text '' and selectedIndex -1", (input) => {
    expect(kakuteiCode(ITEMS, input)).toEqual({ text: "", selectedIndex: -1 });
  });

  it("an empty item list keeps the trimmed input", () => {
    expect(kakuteiCode([], " K001 ")).toEqual({ text: "K001", selectedIndex: -1 });
  });

  it("the text becomes the master CODE, never the display text", () => {
    expect(kakuteiCode([item("K001", "K001　名称")], "k001").text).toBe("K001");
  });

  it("with 'ab' / 'AB' the exact spelling decides the selected index", () => {
    const items = [item("ab"), item("AB")];
    expect(kakuteiCode(items, "AB")).toEqual({ text: "AB", selectedIndex: 1 });
    expect(kakuteiCode(items, "Ab")).toEqual({ text: "ab", selectedIndex: 0 });
  });

  it("does not modify the items", () => {
    const items = [item("K001")];
    const before = JSON.stringify(items);
    kakuteiCode(items, "k001");
    expect(JSON.stringify(items)).toBe(before);
  });
});

describe("getComboError (RULE-065, RULE-115)", () => {
  const KOMOKU = "契約コード";

  it.each([[""], ["   "], ["　"], ["\t\n"]])("RULE-065 '%s' -> required message", (text) => {
    expect(getComboError(ITEMS, text, KOMOKU)).toBe("契約コードを入力するか、一覧から選んでください。");
  });

  it("RULE-065 the required message uses the item name given", () => {
    expect(getComboError(ITEMS, "", "配合番号")).toBe("配合番号を入力するか、一覧から選んでください。");
  });

  it.each([
    ["unknown code", "K999", "未登録の契約コードです（K999）。"],
    ["spaces around are not shown", " K999 ", "未登録の契約コードです（K999）。"],
    ["full-width spaces around are not shown", "　K999　", "未登録の契約コードです（K999）。"],
    ["the input is shown as typed (lower case)", "k999", "未登録の契約コードです（k999）。"],
    ["inner space kept", "K 9", "未登録の契約コードです（K 9）。"],
    ["prefix of a registered code", "K00", "未登録の契約コードです（K00）。"],
  ])("RULE-115 unregistered: %s", (_label, text, expected) => {
    // GamenUtil/CodeComboRendo.cs:136-139; the parentheses are full-width （ ）
    expect(getComboError(ITEMS, text, KOMOKU)).toBe(expected);
  });

  it("RULE-115 the unregistered message uses the item name given", () => {
    expect(getComboError(ITEMS, "H9", "配合番号")).toBe("未登録の配合番号です（H9）。");
  });

  it.each([
    ["exact", "K001"],
    ["lower-case", "k001"],
    ["spaces around", " k001 "],
    ["lower-case master code", "K003"],
  ])("RULE-065 registered: %s -> null", (_label, text) => {
    expect(getComboError(ITEMS, text, KOMOKU)).toBeNull();
  });

  it("RULE-065 only existence is checked: a code with illegal characters is just 'unregistered'", () => {
    // no charset or length check in GetError (:129-141)
    expect(getComboError(ITEMS, "!!!!!!!!!!!!", KOMOKU)).toBe("未登録の契約コードです（!!!!!!!!!!!!）。");
  });

  it("RULE-065 only existence is checked: a registered code longer than 10 characters passes", () => {
    expect(getComboError([item("ABCDEFGHIJKL")], "abcdefghijkl", KOMOKU)).toBeNull();
  });

  it("RULE-065 an empty item list: any code is unregistered, empty is required", () => {
    expect(getComboError([], "K001", KOMOKU)).toBe("未登録の契約コードです（K001）。");
    expect(getComboError([], "", KOMOKU)).toBe("契約コードを入力するか、一覧から選んでください。");
  });
});

describe("selectComboItem (RULE-130)", () => {
  it.each([
    ["first", 0, "K001"],
    ["middle", 2, "k003"],
    ["last", 3, "A-1"],
  ] as const)("RULE-130 index %s -> the code, not the display text", (_label, index, expected) => {
    expect(selectComboItem(ITEMS, index)).toBe(expected);
  });

  it.each([
    ["-1 (not selected, Code :43)", -1],
    ["length (one past the end)", 4],
    ["far beyond", 100],
    ["-2", -2],
  ])("RULE-130 out of range %s -> ''", (_label, index) => {
    expect(selectComboItem(ITEMS, index)).toBe("");
  });

  it("RULE-130 an empty list -> ''", () => {
    expect(selectComboItem([], 0)).toBe("");
  });
});
