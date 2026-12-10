// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)

/** 入力欄の桁数(= Designer の MaxLength)。レガシー: FrmJisseki.Designer.cs:257,277,319 */
export const JISSEKI_MAX_LENGTH = { shaBan: 10, seizoRyo: 5, hatsuJikoku: 5 } as const;

/** 製造量の桁(整数 2 桁、小数 2 桁。m³)。レガシー: FrmJisseki.cs:33-34 */
export const JISSEKI_SEIZO_KETA = { seisu: 2, shosu: 2 } as const;

/** 検査メッセージの項目名。レガシー: FrmJisseki.cs:392-394, 409 */
export const JISSEKI_LABELS = { yotei: "予定", shaBan: "車番", seizoRyo: "製造量", hatsuJikoku: "発時刻" } as const;

/** メッセージ原文。レガシー: FrmJisseki.cs:199, 406-407, 421 */
export const MSG_SELECT_DENPYO = "削除する出荷実績を一覧から選んでください。";
export const MSG_NO_YOTEI = "この出荷日の出荷予定がありません。先に「出荷予定」の画面で予定を登録してください。";
export const MSG_SEIZO_ZERO = "製造量は 0 より大きい値を入力してください。";
