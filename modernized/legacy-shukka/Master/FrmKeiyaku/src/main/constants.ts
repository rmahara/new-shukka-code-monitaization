// 画面とサーバーの両方が使う定数(import を持たない。ブラウザ側の画面からも読める)

/** 入力欄の桁数。レガシー: FrmKeiyaku.cs:12-17(= Designer の MaxLength) */
export const KEIYAKU_MAX_LENGTH = {
  keiyakuCd: 10,
  sekoshaMei: 50,
  genbaMei: 50,
  genbaJusho: 100,
  tel: 20,
  biko: 200,
} as const;

/** 検査メッセージで使う項目名。レガシー: FrmKeiyaku.cs:217-222 */
export const KEIYAKU_LABELS = {
  keiyakuCd: "契約コード",
  sekoshaMei: "施工者名",
  genbaMei: "現場名",
  genbaJusho: "現場住所",
  tel: "電話",
  biko: "備考",
} as const;
