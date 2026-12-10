/** 配合の入力欄の値そのまま(すべて文字列。整数は数字のテキスト、空欄は "")。レガシー: FrmHaigo.cs の各 TextBox */
export interface HaigoInput {
  readonly haigoNo: string;
  readonly yosekiWarimashi: string;
  readonly yobikata: string;
  readonly yobiKyodo: string;
  readonly slump: string;
  readonly saidaiSunpo: string;
  readonly saikotsuzaiRitsu: string;
  readonly cementShurui: string;
  readonly biko: string;
}

/** 一覧の 1 行。画面は選んだ行をそのまま入力欄に写す(HaigoInput と同じキー)。レガシー: FrmHaigo.cs:299-313 */
export type HaigoRow = HaigoInput;

/** 検査済みの配合 1 件分(保存用)。小数は decimal.Parse 後の文字列(桁を保つ)。レガシー: FrmHaigo.cs:53-65 (HaigoData) */
export interface HaigoData {
  readonly haigoNo: string;
  readonly yobikata: string;
  readonly yobiKyodo: number | null;
  readonly slump: number | null;
  readonly saidaiSunpo: number | null;
  readonly cementShurui: string;
  readonly yosekiWarimashi: string;
  readonly biko: string;
  readonly saikotsuzaiRitsu: string | null;
}

/** 表示したときの文字(「変えたか」の比較と、変えていない値の小数桁の許容に使う) */
export interface MeisaiHyoji {
  readonly hiritsu: string;
  readonly haigoRyo: string;
  readonly tanniRyo: string;
}

/** 単位量の一覧の 1 行(1 ビン)。値はセルの文字。レガシー: FrmHaigo.Db.cs:17-33 (TanniGyo) + セル */
export interface MeisaiRow {
  readonly binNo: number;
  readonly binKigo: string;
  readonly zairyoMei: string;
  readonly zairyoKbn: number;
  readonly keiryoKeta: number;
  readonly hiritsu: string;
  readonly haigoRyo: string;
  readonly tanniRyo: string;
  readonly haigoRetsuMei: string;
  readonly hyoji: MeisaiHyoji;
}

/** 保存用の単位量 1 行(文字列は桁を保った decimal の文字。空欄は null) */
export interface TanniData {
  readonly binNo: number;
  readonly hiritsu: string | null;
  readonly haigoRyo: string | null;
  readonly tanniRyo: string | null;
}

/** フォーカスを移す先。HaigoInput のキー = その入力欄、meisai = 一覧のセル、hanei = 反映ボタン、ichiran = 一覧、none = 移さない */
export type HaigoField = keyof HaigoInput | "meisai" | "hanei" | "ichiran" | "none";

export interface HaigoError {
  readonly field: HaigoField;
  readonly message: string;
}

/** 一覧の行のエラー。row は渡した配列の添字、field は移す列 */
export interface MeisaiError {
  readonly message: string;
  readonly row: number;
  readonly field: "hiritsu" | "haigoRyo";
}

export type HaneiTekiyoResult =
  | { readonly ok: false; readonly error: HaigoError }
  | { readonly ok: true; readonly rows: readonly MeisaiRow[]; readonly confirmMessage: string | null };

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: HaigoError }
  | { readonly ok: true; readonly confirmMessage: string };

export type SaveResult =
  | { readonly ok: false; readonly error: HaigoError }
  | { readonly ok: true; readonly haigoNo: string };

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: HaigoError }
  | { readonly ok: true; readonly haigoNo: string; readonly confirmMessage: string };
