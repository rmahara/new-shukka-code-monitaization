/**
 * テーブル定義。小数の列は TEXT(Dec を文字で入れる)、整数の列(番号・桁・フラグ)は INTEGER。RULE-139。
 * レガシー: Common/DbInit.cs:42-149 (CreateSql)
 * 旧版 DB の移行(列の追加、IkoBatchNo など)は移植しない(ユーザー決定)。現行の定義で作るだけにする。
 */
export const CREATE_TABLE_SQL: readonly string[] = [
  // 契約マスタ(現場情報)
  `CREATE TABLE IF NOT EXISTS M_KEIYAKU (
    KEIYAKU_CD   TEXT NOT NULL PRIMARY KEY,
    SEKOSHA_MEI  TEXT,
    GENBA_MEI    TEXT,
    GENBA_JUSHO  TEXT,
    TEL          TEXT,
    BIKO         TEXT
  )`,
  // 配合情報
  `CREATE TABLE IF NOT EXISTS M_HAIGO (
    HAIGO_NO          TEXT NOT NULL PRIMARY KEY,
    YOBIKATA          TEXT,
    YOBI_KYODO        INTEGER,
    SLUMP             INTEGER,
    SAIDAI_SUNPO      INTEGER,
    CEMENT_SHURUI     TEXT,
    YOSEKI_WARIMASHI  TEXT,
    BIKO              TEXT,
    SAIKOTSUZAI_RITSU TEXT
  )`,
  // 計量ビンマスタ。ZAIRYO_MEI はそのビンに入れている実際の材料名。骨材の比率は配合ごとに持つので、ビンには持たない
  `CREATE TABLE IF NOT EXISTS M_BIN (
    BIN_NO       INTEGER NOT NULL PRIMARY KEY,
    ZAIRYO_KBN   INTEGER NOT NULL,
    ZAIRYO_MEI   TEXT,
    KEIRYO_KETA  INTEGER NOT NULL DEFAULT 0,
    SHIYO_FLG    INTEGER NOT NULL DEFAULT 1,
    BIN_KIGO     TEXT
  )`,
  // 配合表単位量マスタ。HAIGO_RYO は配合情報で入力した単位量、KONGO_HIRITSU は配合ごと・ビンごとの比率(空欄可)、
  // TANNI_RYO は HAIGO_RYO を比率で分けた配合表単位量(帳票・納入書・設定値の計算に使う)
  `CREATE TABLE IF NOT EXISTS M_HAIGO_TANNI (
    HAIGO_NO       TEXT NOT NULL,
    BIN_NO         INTEGER NOT NULL,
    HAIGO_RYO      TEXT,
    TANNI_RYO      TEXT,
    KONGO_HIRITSU  TEXT,
    PRIMARY KEY (HAIGO_NO, BIN_NO)
  )`,
  // 出荷予定(親)。主キーは 出荷日+出荷No+枝番
  `CREATE TABLE IF NOT EXISTS T_YOTEI (
    SHUKKA_BI      TEXT NOT NULL,
    SHUKKA_NO      INTEGER NOT NULL,
    EDABAN         INTEGER NOT NULL,
    KEIYAKU_CD     TEXT,
    HAIGO_NO       TEXT,
    YOTEI_SURYO    TEXT,
    KAISHI_JIKOKU  TEXT,
    BIKO           TEXT,
    PRIMARY KEY (SHUKKA_BI, SHUKKA_NO, EDABAN)
  )`,
  // 出荷指示配合値(予定ごと・ビンごと)。行がないビンは配合計画値(M_HAIGO_TANNI.TANNI_RYO)を出荷指示配合値とする
  `CREATE TABLE IF NOT EXISTS T_YOTEI_SHIJI (
    SHUKKA_BI  TEXT NOT NULL,
    SHUKKA_NO  INTEGER NOT NULL,
    EDABAN     INTEGER NOT NULL,
    BIN_NO     INTEGER NOT NULL,
    SHIJI_RYO  TEXT,
    PRIMARY KEY (SHUKKA_BI, SHUKKA_NO, EDABAN, BIN_NO)
  )`,
  // 出荷実績(伝票。予定の子)。主キーは 予定のキー+累計台数。
  // TOJITSU_RUIKEI_DAISU は当日伝票累計台数(その出荷日の伝票の通し番号。登録時にその日の最大+1)
  `CREATE TABLE IF NOT EXISTS T_JISSEKI (
    SHUKKA_BI     TEXT NOT NULL,
    SHUKKA_NO     INTEGER NOT NULL,
    EDABAN        INTEGER NOT NULL,
    RUIKEI_DAISU  INTEGER NOT NULL,
    KEIYAKU_CD    TEXT,
    HAIGO_NO      TEXT,
    SHA_BAN       TEXT,
    SEIZO_RYO     TEXT,
    HATSU_JIKOKU  TEXT,
    TOJITSU_RUIKEI_DAISU  INTEGER,
    PRIMARY KEY (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU)
  )`,
  // 動荷重(表面水含む。伝票の子)。主キーは 伝票のキー+バッチ数+ビン番号。
  // RUIKEI_BATCH_NO、KEIRYO_JIKOKU、NERI_RYO はバッチ単位の値(同じバッチのビンの行にはすべて同じ値を入れる)
  `CREATE TABLE IF NOT EXISTS T_DOKAJU (
    SHUKKA_BI        TEXT NOT NULL,
    SHUKKA_NO        INTEGER NOT NULL,
    EDABAN           INTEGER NOT NULL,
    RUIKEI_DAISU     INTEGER NOT NULL,
    BATCH_NO         INTEGER NOT NULL,
    BIN_NO           INTEGER NOT NULL,
    RUIKEI_BATCH_NO  INTEGER,
    KEIRYO_JIKOKU    TEXT,
    NERI_RYO         TEXT,
    SETTEI_CHI       TEXT,
    KEIRYO_CHI       TEXT,
    HYOMENSUI_RITSU  TEXT,
    PRIMARY KEY (SHUKKA_BI, SHUKKA_NO, EDABAN, RUIKEI_DAISU, BATCH_NO, BIN_NO)
  )`,
  // 設定
  `CREATE TABLE IF NOT EXISTS M_SETTEI (
    SETTEI_KEY  TEXT NOT NULL PRIMARY KEY,
    SETTEI_CHI  TEXT,
    BIKO        TEXT
  )`,
];
