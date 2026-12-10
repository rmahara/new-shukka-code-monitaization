// 画面とサーバーの両方が使う定数(DB を import しない。ブラウザの画面からも読める)

/** 入力欄・一覧セルの桁数(= Designer の MaxLength / MaxInputLength。サービスは強制しない)。レガシー: FrmDokaju.Designer.cs:255,276,297,317,399,409,421 */
export const DOKAJU_MAX_LENGTH = {
  ruikeiBatchNo: 3,
  batchNo: 2,
  keiryoJikoku: 5,
  neriRyo: 5,
  setteiChi: 10,
  keiryoChi: 10,
  hyomensuiRitsu: 4,
} as const;

/** 桁。レガシー: FrmDokaju.cs:17-33 */
export const KETA_RUIKEI_BATCH_NO = 3;
export const KETA_BATCH_NO = 2;
export const KETA_NERI_SEISU = 2;
export const KETA_NERI_SHOSU = 2;
export const KETA_CHI_SEISU = 5;
export const KETA_HYOMENSUI_SEISU = 2;
export const KETA_HYOMENSUI_SHOSU = 1;

/** メッセージ(原文どおり)。レガシー: FrmDokaju.cs:149,233,581、FrmDokaju.Db.cs:168 */
export const MSG_NO_SHUKKA = "この出荷日の出荷実績がありません。先に「出荷実績」の画面で伝票を登録してください。";
export const MSG_SAKUJO_SELECT = "削除するバッチを一覧から選んでください。";
export const MSG_NO_INPUT = "設定値と計量値を1ビン以上入力してください。";
export const MSG_NO_BINS = "登録するビンがありません。";
export const MSG_DENPYO_LABEL = "伝票No";

/** 状態ごとの入力欄のロック。レガシー: FrmDokaju.cs:380-388(状態 C)、397-413(状態 B)、429-442(状態 A) */
export const CONTROLS_A = {
  denpyoEnabled: false,
  batchNoReadOnly: true,
  ruikeiBatchNoReadOnly: true,
  keiryoJikokuReadOnly: false,
  neriRyoReadOnly: false,
} as const;
export const CONTROLS_B = {
  denpyoEnabled: true,
  batchNoReadOnly: false,
  ruikeiBatchNoReadOnly: false,
  keiryoJikokuReadOnly: false,
  neriRyoReadOnly: false,
} as const;
export const CONTROLS_C = {
  denpyoEnabled: false,
  batchNoReadOnly: true,
  ruikeiBatchNoReadOnly: false,
  keiryoJikokuReadOnly: false,
  neriRyoReadOnly: false,
} as const;
