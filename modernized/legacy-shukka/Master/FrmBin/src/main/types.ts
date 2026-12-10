/** 画面の入力値そのまま。zairyoKbn は選択値の文字列("1"〜"6")か未選択("") */
export interface BinInput {
  readonly binNo: string;
  readonly zairyoKbn: string;
  readonly zairyoMei: string;
  readonly keiryoKeta: string;
  readonly binKigo: string;
  readonly isShiyo: boolean;
}

/** 検査済みの 1 件分。レガシー: FrmBin.Db.cs:19-30 (BinData) */
export interface BinData {
  readonly binNo: number;
  readonly zairyoKbn: number;
  readonly zairyoMei: string;
  readonly keiryoKeta: number;
  readonly isShiyo: boolean;
  readonly binKigo: string;
}

export interface BinRow {
  readonly binNo: number;
  readonly binKigo: string;
  readonly zairyoKbn: number;
  readonly zairyoKbnMei: string;
  readonly zairyoMei: string;
  readonly keiryoKeta: number;
  readonly shiyoFlg: number;
  readonly shiyoMei: string;
}

export type BinField = "binNo" | "zairyoKbn" | "zairyoMei" | "keiryoKeta" | "binKigo" | "ichiran" | "none";

export interface BinError {
  readonly field: BinField;
  readonly message: string;
}

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: BinError }
  | { readonly ok: true; readonly confirmMessage: string; readonly isDefaultNo: boolean };

export type SaveResult =
  | { readonly ok: false; readonly error: BinError }
  | { readonly ok: true; readonly binNo: number };

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: BinError }
  | { readonly ok: true; readonly binNo: number; readonly confirmMessage: string };
