// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)

/** 入力欄の桁数(= Designer の MaxLength)。レガシー: FrmYotei.Designer.cs:110,128,155,182,201,219 */
export const YOTEI_MAX_LENGTH = {
  shukkaBi: 10,
  keiyakuCd: 10,
  haigoNo: 10,
  yoteiSuryo: 6,
  kaishiJikoku: 5,
  biko: 200,
} as const;

/** 検査メッセージの項目名。レガシー: FrmYotei.cs:331-337 (InputCheck) */
export const YOTEI_LABELS = {
  shukkaBi: "出荷日",
  keiyakuCd: "契約コード",
  haigoNo: "配合番号",
  yoteiSuryo: "予定数量",
  kaishiJikoku: "開始時刻",
  biko: "備考",
} as const;

/** 予定数量の桁(整数 3 桁、小数 2 桁。m³)。レガシー: FrmYotei.cs:17-18 */
export const YOTEI_SURYO_KETA = { seisu: 3, shosu: 2 } as const;
