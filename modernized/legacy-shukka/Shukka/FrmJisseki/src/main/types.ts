import type { DenpyoKey } from "@domain/Common/ShukkaKey";

/** 入力欄の文字そのまま(Trim 前)。レガシー: FrmJisseki.cs の txtShaBan / txtSeizoRyo / txtHatsuJikoku */
export interface JissekiInput {
  readonly shaBan: string;
  readonly seizoRyo: string;
  readonly hatsuJikoku: string;
}

/** 登録の対象。新規 = 出荷日と予定コンボの値("001-01")、更新 = 一覧から表示している伝票のキー */
export type JissekiTarget =
  | { readonly isShinki: true; readonly shukkaBi: string; readonly yoteiBangou: string | null }
  | { readonly isShinki: false; readonly key: DenpyoKey };

/** フォーカスを移す先。shukkaBi = 日付、yoteiBangou = 予定コンボ、ichiran = 一覧、none = 移さない */
export type JissekiField = "shukkaBi" | "yoteiBangou" | "shaBan" | "seizoRyo" | "hatsuJikoku" | "ichiran" | "none";

export interface JissekiError {
  readonly field: JissekiField;
  readonly message: string;
}

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: JissekiError }
  | { readonly ok: true; readonly confirmMessage: string };

export type SaveResult =
  | { readonly ok: false; readonly error: JissekiError }
  | { readonly ok: true; readonly key: DenpyoKey; readonly infoMessage: string };

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: JissekiError }
  | { readonly ok: true; readonly key: DenpyoKey; readonly confirmMessage: string };

/** 一覧の 1 行。NULL は ""。seizoRyo = 保存された文字、seizoRyoHyoji = 小数 2 桁の表示。レガシー: FrmJisseki.Db.cs:37-48, FrmJisseki.cs:366-384 */
export interface JissekiRow {
  readonly key: DenpyoKey;
  readonly yoteiBangou: string;
  readonly denpyoNo: string;
  readonly tojitsuRuikeiDaisu: string;
  readonly keiyakuCd: string;
  readonly sekoshaMei: string;
  readonly genbaMei: string;
  readonly haigoNo: string;
  readonly shaBan: string;
  readonly seizoRyo: string;
  readonly seizoRyoHyoji: string;
  readonly hatsuJikoku: string;
}

/** 予定コンボの 1 項目。レガシー: FrmJisseki.Db.cs:20-30 */
export interface YoteiItem {
  readonly yoteiBangou: string;
  readonly hyoji: string;
  readonly keiyakuCd: string;
  readonly haigoNo: string;
}

/** 予定を選んだときに画面へ出す値(見込み。実際の番号は登録時に振る)。レガシー: FrmJisseki.cs:341-355 */
export interface YoteiPreview {
  readonly keiyakuCd: string;
  readonly haigoNo: string;
  readonly denpyoNo: string;
  readonly tojitsuRuikeiDaisu: string;
}
