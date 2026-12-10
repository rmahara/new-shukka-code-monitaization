import type { YoteiKey } from "@domain/Common/ShukkaKey";

/** 入力欄の値そのまま(すべて文字列。Trim 前)。レガシー: FrmYotei.cs の各 TextBox */
export interface YoteiInput {
  readonly shukkaBi: string;
  readonly keiyakuCd: string;
  readonly haigoNo: string;
  readonly yoteiSuryo: string;
  readonly kaishiJikoku: string;
  readonly biko: string;
}

/** フォーカスを移す先。YoteiInput のキー = その入力欄、ichiran = 一覧、none = 移さない */
export type YoteiField = keyof YoteiInput | "ichiran" | "none";

export interface YoteiError {
  readonly field: YoteiField;
  readonly message: string;
}

/** 一覧の 1 行(NULL は空文字)。yoteiSuryo は画面に出す文字(小数 2 桁)。レガシー: FrmYotei.cs:398-410 (GetIchiran) */
export interface YoteiRow {
  readonly shukkaBi: string;
  readonly shukkaNo: number;
  readonly edaban: number;
  readonly yoteiBangou: string;
  readonly kaishiJikoku: string;
  readonly keiyakuCd: string;
  readonly genbaMei: string;
  readonly haigoNo: string;
  readonly yobikata: string;
  readonly yoteiSuryo: string;
  readonly biko: string;
}

/** 検査済みの 1 件分(保存用)。yoteiSuryo は decimal.Parse 後の文字(小数桁を保つ)。レガシー: FrmYotei.cs:27-38 (YoteiData) */
export interface YoteiData {
  readonly shukkaBi: string;
  readonly keiyakuCd: string;
  readonly haigoNo: string;
  readonly yoteiSuryo: string;
  readonly kaishiJikoku: string;
  readonly biko: string;
}

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: YoteiError }
  | { readonly ok: true; readonly confirmMessage: string };

export type SaveResult =
  | { readonly ok: false; readonly error: YoteiError }
  | { readonly ok: true; readonly key: YoteiKey; readonly infoMessage: string };

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: YoteiError }
  | { readonly ok: true; readonly key: YoteiKey; readonly confirmMessage: string };
