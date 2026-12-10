/** C# の int.MaxValue(int.TryParse の上限。差異 D1: TS 側で明示的に守る) */
const INT32_MAX = 2147483647;
const INT32_MAX_DIGITS = 10;

const ASCII_DIGITS = /^[0-9]+$/;

/**
 * 「001-01」のような、ハイフンで区切った count 個の数字(どれも 1 以上)を読む。形が違えば null。
 * RULE-063 / レガシー: Common/ShukkaKey.cs:146-170 (ShukkaKeyHojo.ToSuji)
 */
export function toSuji(bangou: string | null | undefined, count: number): readonly number[] | null {
  const parts = (bangou ?? "").trim().split("-");
  if (parts.length !== count) {
    return null;
  }
  const numbers: number[] = [];
  for (const part of parts) {
    const value = parsePositiveInt32(part);
    if (value === null) {
      return null;
    }
    numbers.push(value);
  }
  return numbers;
}

function parsePositiveInt32(part: string): number | null {
  if (!ASCII_DIGITS.test(part)) {
    return null;
  }
  const significant = part.replace(/^0+/, "");
  if (significant.length === 0 || significant.length > INT32_MAX_DIGITS) {
    return null;
  }
  const value = Number(significant);
  return value <= INT32_MAX ? value : null;
}
