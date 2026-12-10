/**
 * .NET の Char.IsWhiteSpace が true になる文字。
 * U+0009-U+000D、U+0020、U+0085、U+00A0、U+1680、U+2000-U+200A、U+2028、U+2029、U+202F、U+205F、U+3000。
 * JS の trim() とは U+FEFF(JS のみ空白)と U+0085(.NET のみ空白)が違うので、自前で持つ。
 * U+200B・U+180E は .NET でも空白ではない。
 */
function isNetWhitespace(code: number): boolean {
  return (
    (code >= 0x0009 && code <= 0x000d) ||
    code === 0x0020 ||
    code === 0x0085 ||
    code === 0x00a0 ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000
  );
}

/**
 * 前後の空白を取り除く。レガシー: string.Trim()
 * 正規表現ではなく両端から数える(長い空白列でも線形時間。正規表現だと途中の空白列で二乗時間になる)。
 */
export function trimNet(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && isNetWhitespace(text.charCodeAt(start))) {
    start++;
  }
  while (end > start && isNetWhitespace(text.charCodeAt(end - 1))) {
    end--;
  }
  return text.slice(start, end);
}

/** 入力されているか(空白だけは未入力とみなす)。RULE-075。レガシー: NyuryokuCheck.cs:24-28 (IsHissu) */
export function isHissu(text: string): boolean {
  return trimNet(text).length > 0;
}
