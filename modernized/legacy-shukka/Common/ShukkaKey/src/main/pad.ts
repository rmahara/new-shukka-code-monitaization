/** 0 埋めして最小桁数にそろえる(C# の ToString("000") 相当。桁あふれは切らない。非負の整数だけを想定) */
export function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}
