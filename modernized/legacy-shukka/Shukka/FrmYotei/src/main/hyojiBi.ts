/**
 * 開いたときに選ぶ出荷日。list(予定がある出荷日。新しい順)に今日があれば今日、なければ先頭、予定がなければ空文字。RULE-160。
 * レガシー: FrmYotei.cs:228-232 (GetShokiHyojiBi)
 */
export function getShokiHyojiBi(list: readonly string[], today: string): string {
  return list.includes(today) ? today : (list[0] ?? "");
}

/** 日付のプルダウンで選ぶ日。wanted が list にあればそれ、なければ初めの日。レガシー: FrmYotei.cs:190-196 (ShowHizukeList) */
export function selectHyojiBi(list: readonly string[], wanted: string | null, today: string): string {
  return wanted !== null && list.includes(wanted) ? wanted : getShokiHyojiBi(list, today);
}
