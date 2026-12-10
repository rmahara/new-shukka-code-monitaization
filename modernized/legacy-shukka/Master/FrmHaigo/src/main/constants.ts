// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)

/** 入力欄の桁数(= Designer の MaxLength)。レガシー: FrmHaigo.Designer.cs:101,121,142,162,183,204,225,246,266 */
export const HAIGO_MAX_LENGTH = {
  haigoNo: 10,
  yosekiWarimashi: 5,
  yobikata: 30,
  yobiKyodo: 3,
  slump: 3,
  saidaiSunpo: 3,
  saikotsuzaiRitsu: 5,
  cementShurui: 30,
  biko: 200,
} as const;

/** 検査メッセージの項目名。レガシー: FrmHaigo.cs:322-330 */
export const HAIGO_LABELS = {
  haigoNo: "配合番号",
  yosekiWarimashi: "容積割増",
  yobikata: "呼び方",
  yobiKyodo: "呼び強度",
  slump: "スランプ",
  saidaiSunpo: "粗骨材の最大寸法",
  saikotsuzaiRitsu: "細骨材率",
  cementShurui: "セメントの種類",
  biko: "備考",
} as const;

/** 一覧のセルの桁数(Designer の MaxInputLength。サービスは強制しない)。レガシー: FrmHaigo.Designer.cs:324,334 */
export const MEISAI_MAX_LENGTH = { hiritsu: 5, haigoRyo: 10 } as const;

/** 数値欄の桁。レガシー: FrmHaigo.cs:19-38 */
export const KETA_SEISU_3 = 3;
export const KETA_WARIMASHI_SEISU = 1;
export const KETA_WARIMASHI_SHOSU = 3;
export const KETA_SAIKOTSUZAI_SEISU = 3;
export const KETA_SAIKOTSUZAI_SHOSU = 1;
export const SAIKOTSUZAI_RITSU_MAX = 100;
export const KETA_TANNI_SEISU = 5;
export const KETA_HIRITSU_SEISU = 3;
export const KETA_HIRITSU_SHOSU = 1;
export const HIRITSU_MAX = 100;

/** 反映の確認に出す行の数(これより多ければ「など」を付ける)。レガシー: FrmHaigo.cs:653 */
export const HANEI_KAKUNIN_GYO_MAX = 3;

/** 登録の前に「配合表単位量に反映」していないときのエラー。レガシー: FrmHaigo.Db.cs:12 (MSG_HANEI_MAE) */
export const MSG_HANEI_MAE = "配合表単位量に反映してから登録してください。";
