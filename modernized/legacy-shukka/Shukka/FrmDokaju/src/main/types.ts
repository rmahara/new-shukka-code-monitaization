/** 画面の入力欄の値そのまま(すべて文字列)。denpyoKey はコンボの値「001-01-02」(未選択は "")。レガシー: FrmDokaju.cs の各入力欄 */
export interface BatchInput {
  readonly shukkaBi: string;
  readonly denpyoKey: string;
  readonly ruikeiBatchNo: string;
  readonly batchNo: string;
  readonly keiryoJikoku: string;
  readonly neriRyo: string;
}

/** 表示したときの文字(「変えたか」の比較と、変えていない値の小数桁の許容に使う = セルの Tag) */
export interface MeisaiHyoji {
  readonly setteiChi: string;
  readonly keiryoChi: string;
}

/** ビン明細の 1 行。値はセルの文字。レガシー: FrmDokaju.cs:449-477 (ShowMeisai) */
export interface MeisaiRow {
  readonly binNo: number;
  readonly binKigo: string;
  readonly zairyoMei: string;
  readonly zairyoKbn: number;
  readonly keiryoKeta: number;
  readonly setteiChi: string;
  readonly keiryoChi: string;
  readonly hyomensuiRitsu: string;
  /** 表面水率のセルが読み取り専用(骨材 4・5 以外) */
  readonly hyomensuiReadOnly: boolean;
  readonly hyoji: MeisaiHyoji;
}

export type MeisaiColumn = "setteiChi" | "keiryoChi" | "hyomensuiRitsu";

/** フォーカスを移す先。none = 移さない */
export type DokajuField =
  | "shukkaBi"
  | "denpyoKey"
  | "ruikeiBatchNo"
  | "batchNo"
  | "keiryoJikoku"
  | "neriRyo"
  | "meisai"
  | "ichiran"
  | "none";

export type DokajuError =
  | { readonly field: Exclude<DokajuField, "meisai">; readonly message: string }
  | {
      readonly field: "meisai";
      readonly message: string;
      readonly row: number | null;
      readonly column: MeisaiColumn | null;
    };

/** 一覧の行のエラー。row は渡した配列の添字(行がないときは null) */
export interface MeisaiError {
  readonly message: string;
  readonly row: number | null;
  readonly column: MeisaiColumn | null;
}

export interface BatchControls {
  readonly denpyoEnabled: boolean;
  readonly batchNoReadOnly: boolean;
  readonly ruikeiBatchNoReadOnly: boolean;
  readonly keiryoJikokuReadOnly: boolean;
  readonly neriRyoReadOnly: boolean;
}

/** 入力欄に出す内容(状態 A/B/C)。値はすべて文字 */
export interface BatchHyoji {
  readonly isShinki: boolean;
  readonly controls: BatchControls;
  readonly denpyoKey: string;
  readonly shukkaJoho: string;
  readonly batchNo: string;
  readonly ruikeiBatchNo: string;
  readonly keiryoJikoku: string;
  readonly neriRyo: string;
  readonly rows: readonly MeisaiRow[];
}

/** バッチ一覧の 1 行。NULL の文字は ""。レガシー: FrmDokaju.Db.cs:41-56 */
export interface IchiranRow {
  readonly keiryoJikoku: string;
  readonly ruikeiBatchNo: number | null;
  readonly denpyoKey: string;
  readonly yoteiBangou: string;
  readonly denpyoNo: number;
  readonly batchNo: number;
  readonly shaBan: string;
  readonly genbaMei: string;
  readonly haigoNo: string;
  readonly neriRyo: string;
}

/** 伝票コンボの 1 項目 */
export interface ShukkaItem {
  readonly denpyoKey: string;
  readonly hyoji: string;
  readonly shukkaJoho: string;
}

export interface ShukkaBiHyoji {
  readonly shukkaBi: string;
  readonly shukkaList: readonly ShukkaItem[];
  readonly ichiran: readonly IchiranRow[];
  readonly batch: BatchHyoji;
}

export interface SakujoSelect {
  readonly shukkaBi: string;
  readonly denpyoKey: string;
  readonly batchNo: string;
}

export type KakuninTorokuResult =
  | { readonly ok: false; readonly error: DokajuError }
  | { readonly ok: true; readonly confirmMessage: string };

export interface SaveResult {
  readonly ok: true;
  readonly denpyoKey: string;
  readonly batchNo: number;
}

export type SakujoCheckResult =
  | { readonly ok: false; readonly error: DokajuError }
  | { readonly ok: true; readonly denpyoKey: string; readonly batchNo: number; readonly confirmMessage: string };

export type ShinkiResult =
  | { readonly ok: false; readonly error: DokajuError }
  | { readonly ok: true; readonly batch: BatchHyoji };

export interface ChangeShinkiResult {
  readonly shukkaJoho: string;
  readonly batchNo: string | null;
}
