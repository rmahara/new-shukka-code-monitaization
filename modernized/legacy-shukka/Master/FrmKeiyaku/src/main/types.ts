/** 画面の入力文字列そのまま(未 Trim)。レガシー: FrmKeiyaku.cs:20-30 (KeiyakuData は Trim 後) */
export interface KeiyakuInput {
  readonly keiyakuCd: string;
  readonly sekoshaMei: string;
  readonly genbaMei: string;
  readonly genbaJusho: string;
  readonly tel: string;
  readonly biko: string;
}

/** 一覧 1 行(DB の 6 列。NULL は空文字) */
export type KeiyakuRow = KeiyakuInput;

/** エラーのフォーカス先。"ichiran" は一覧、"none" はフォーカス移動なし(削除ガード) */
export type KeiyakuField = "keiyakuCd" | "sekoshaMei" | "genbaMei" | "genbaJusho" | "tel" | "biko" | "ichiran" | "none";

export interface KeiyakuError {
  readonly field: KeiyakuField;
  readonly message: string;
}

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: KeiyakuError }
  | { readonly ok: true; readonly confirmMessage: string };

export type SaveResult =
  | { readonly ok: false; readonly error: KeiyakuError }
  | { readonly ok: true; readonly keiyakuCd: string };

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: KeiyakuError }
  | { readonly ok: true; readonly keiyakuCd: string; readonly confirmMessage: string };
