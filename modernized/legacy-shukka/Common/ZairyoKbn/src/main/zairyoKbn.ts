/**
 * 材料区分(M_BIN.ZAIRYO_KBN)。RULE-136(区分の名前と記号)、RULE-064(骨材判定)。
 * レガシー: Common/ZairyoKbn.cs:6-52
 */
export const ZAIRYO_KBN = {
  CEMENT: 1,
  KONWAZAI: 2,
  MIZU: 3,
  SAIKOTSUZAI: 4,
  SOKOTSUZAI: 5,
  KONWAZAI_EKI: 6,
} as const;

export type ZairyoKbn = (typeof ZAIRYO_KBN)[keyof typeof ZAIRYO_KBN];

/** 区分の最小値(1 セメント)。レガシーでは Settei.ZAIRYO_KBN_MIN として使われていた */
export const ZAIRYO_KBN_MIN: ZairyoKbn = ZAIRYO_KBN.CEMENT;

/** 区分の最大値 */
export const ZAIRYO_KBN_MAX: ZairyoKbn = ZAIRYO_KBN.KONWAZAI_EKI;

/** 区分の名前 */
const MEI: Readonly<Record<ZairyoKbn, string>> = {
  1: "セメント",
  2: "混和材",
  3: "水",
  4: "細骨材",
  5: "粗骨材",
  6: "混和剤",
};

/** 区分のビン記号の頭の文字 */
const KIGO: Readonly<Record<ZairyoKbn, string>> = {
  1: "C",
  2: "F",
  3: "W",
  4: "S",
  5: "G",
  6: "AE",
};

/**
 * 1〜6 の整数だけを区分とみなす。それ以外(整数でない値、文字列、null、bigint を含む)は区分ではない。
 * DB や API から来た値は、これで確かめてから使う(差異 D1。C# は int なので起きない)。
 */
export function isZairyoKbn(value: unknown): value is ZairyoKbn {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= ZAIRYO_KBN_MIN &&
    value <= ZAIRYO_KBN_MAX
  );
}

/** 区分の名前を返す(範囲外は空文字。不明な区分を黙って空文字にするのはレガシーと同じ) */
export function getMei(kbn: number): string {
  return isZairyoKbn(kbn) ? MEI[kbn] : "";
}

/** 区分のビン記号の頭の文字を返す(範囲外は空文字)。前の版の DB にビン記号を入れるときに使う */
export function getKigo(kbn: number): string {
  return isZairyoKbn(kbn) ? KIGO[kbn] : "";
}

/** 骨材(細骨材・粗骨材)か。表面水率は骨材だけ入力できる(混合比率は全部の材料で入力できる) */
export function isKotsuzai(kbn: number): boolean {
  return kbn === ZAIRYO_KBN.SAIKOTSUZAI || kbn === ZAIRYO_KBN.SOKOTSUZAI;
}
