# 納入書(レディーミクストコンクリート納入書)仕様書

- 作成: legacy ソースだけから起こした(読み取り専用)。事実のみ。API 案・推測なし。曖昧な点は「9. 未確定」に集約。.NET は実行していない(値はすべて手計算)。
- 略称(`LegacyShukka/` 相対): `ND` = `Report/NonyushoData.cs`、`NL` = `Report/NonyushoLayout.cs`、`NP` = `Report/NonyushoPrint.cs`、`FP` = `Report/FrmNonyushoPreview.cs`、`FPD` = `Report/FrmNonyushoPreview.Designer.cs`、`CH` = `Report/ChohyoHojo.cs`、`Mar` = `Common/Marume.cs`、`Set` = `Common/Settei.cs`、`DbA` = `Common/DbAccess.cs`、`DbI` = `Common/DbInit.cs`、`Smp` = `Common/DbInitSample.cs`、`SK` = `Common/ShukkaKey.cs`、`GF` = `Common/GamenFont.cs`、`GU` = `Common/GamenUtil.cs`、`TC` = `Report/TanniryoCalc.cs`(`TC.Inji` = `TanniryoCalc.Inji.cs`)、`Jis` = `Shukka/FrmJisseki.cs`。
- 呼ばれていない共通部: `NyuryokuCheck.cs`、`DbHojo.cs` は納入書の経路から呼ばれない(grep で確認。`Nonyusho*`/`FrmNonyusho*` に参照なし)。`TC`(列の詰め・列名・数値書式・ビン/配合単位量の読み込み)は納入書が呼ぶため、必要な部分だけ読んだ。

## 0. 概要
- 1 伝票(`T_JISSEKI` の 1 行)につき A5 横 1 ページの納入書を作る。プレビュー(`FrmNonyushoPreview`)から印刷・PDF 保存ができる(FP:12、NP:14-18)。
- 流れ: `Jis` の「納入書」ボタン → `new FrmNonyushoPreview(key)` を `ShowDialog` → Load で `NonyushoData.Sakusei(key)`(= `Yomikomi` → `Kumitate`)→ `NonyushoPrint` → `PrintPreviewControl` に `Document` を設定(FP:56-70)。
- 計算(組み立て)は DB を使わない `Kumitate`、DB 読込は `Yomikomi`(ND:119-229)。レイアウト座標は `NonyushoLayout.Keisan`、描画は `NonyushoPrint.DrawPage`。

## 1. 入口: 出荷実績画面の「納入書」ボタン(Jis)

| 項目 | 内容 | 根拠 |
|---|---|---|
| ボタン | `btnNonyusho`、Text `納入書`、位置 (338,390)、サイズ 80x28、TabIndex 29、Anchor Bottom\|Right(9pt 基準) | FrmJisseki.Designer.cs:459-468 |
| フォーム Text(MessageBox の題) | `出荷実績` | FrmJisseki.Designer.cs:509 |
| 対象キー | 一覧 `dgvIchiran` の選択行(`SelectedRows[0].DataBoundItem` が `DataRowView`)の列 `SHUKKA_BI`・`SHUKKA_NO`・`EDABAN`・`RUIKEI_DAISU` から `DenpyoKey` を作る(NULL は 0、日付は ToStr) | Jis:293-307 |
| 未選択 | `GamenUtil.ShowNyuryokuError(this, "納入書を出す伝票を一覧から選んでください。", dgvIchiran)`(MessageBox OK・Warning、題は `出荷実績`、一覧にフォーカス)でプレビューを開かない | Jis:153-158、GU:18-30 |
| 開く | `using var frm = new FrmNonyushoPreview(key); frm.ShowDialog(this);` | Jis:159-160 |

- `btnNonyusho_Click` に try/catch はない(Jis:150-161)。

## 2. 入力(伝票キー)

`DenpyoKey(ShukkaBi, ShukkaNo, Edaban, RuikeiDaisu)`(SK:299)

| 要素 | 内容 | 根拠 |
|---|---|---|
| ShukkaBi | 出荷日 `yyyy-MM-dd` の文字 | SK:295 |
| ShukkaNo / Edaban / RuikeiDaisu | 整数(出荷No 1〜999、枝番 1〜99、累計台数=その予定の何台目か) | SK:296-298、SK:234-237 |
| `DenpyoNo`(納入書の No.) | `RuikeiDaisu.ToString(InvariantCulture)`(例 `2`。ゼロ詰めなし) | SK:311 |
| `Hyoji`(メッセージ用) | `"出荷No " + 出荷No(3桁0詰め)-枝番(2桁0詰め) + " の伝票No " + DenpyoNo` 例 `出荷No 001-01 の伝票No 2` | SK:314、SK:246-249 |
| `Yotei` | `(ShukkaBi, ShukkaNo, Edaban)` の `YoteiKey` | SK:305 |
| `Bangou`(予定) | `printf` 相当 `{ShukkaNo:000}-{Edaban:00}` 例 `001-01` | SK:243-249 |

## 3. データの組み立て

### 3.1 SQL(全 5 種。実行は 6 回)

すべて `DbAccess` 経由のパラメータ化 SQL(値は連結しない)。`DenpyoKey.Where("J")` と `YoteiKey.Where("J")` は SK:272-275/SK:339-342 で次のように展開される。

**SQL-1 伝票本体(ND:135-142)** 引数 `@SHUKKA_BI @SHUKKA_NO @EDABAN @RUIKEI_DAISU`(`key.P()`)
```sql
SELECT J.SHUKKA_BI, J.SHA_BAN, J.HATSU_JIKOKU, J.SEIZO_RYO, J.HAIGO_NO,
       K.SEKOSHA_MEI, K.GENBA_MEI, H.YOBIKATA, H.YOBI_KYODO, H.SLUMP, H.SAIDAI_SUNPO, H.SAIKOTSUZAI_RITSU, H.BIKO
FROM T_JISSEKI J
LEFT JOIN M_KEIYAKU K ON K.KEIYAKU_CD = J.KEIYAKU_CD
LEFT JOIN M_HAIGO H ON H.HAIGO_NO = J.HAIGO_NO
WHERE J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN AND J.RUIKEI_DAISU = @RUIKEI_DAISU
```
(実際の文字列は 1 行の連結。ORDER BY なし。`Rows[0]` だけ使う。キーは `T_JISSEKI` の主キー、`M_KEIYAKU`/`M_HAIGO` も主キーなので最大 1 行: DbI:45-52、54-64、111-123。)

**SQL-2 累計用に同じ予定の伝票(ND:177-180)** 引数 `@SHUKKA_BI @SHUKKA_NO @EDABAN`(`yotei.P()`)
```sql
SELECT J.RUIKEI_DAISU, J.HATSU_JIKOKU, J.SEIZO_RYO FROM T_JISSEKI J
WHERE J.SHUKKA_BI = @SHUKKA_BI AND J.SHUKKA_NO = @SHUKKA_NO AND J.EDABAN = @EDABAN
```
(ORDER BY なし。並べ替えは C# 側 `KeisanRuikei`。)

**SQL-3 ビン一覧(TC:270-274)** 引数なし
```sql
SELECT BIN_NO, ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG, BIN_KIGO FROM M_BIN ORDER BY BIN_NO
```
読み替え: `BIN_NO`・`ZAIRYO_KBN` は NULL→0、`KEIRYO_KETA` は NULL→`DEFAULT_KEIRYO_KETA`(0)(TC:38)、`SHIYO_FLG == 1` のとき使用、`BIN_KIGO` は文字(TC:275-281)。

**SQL-4 配合単位量(TC:285-289)** 引数 `@HAIGO_NO`(= SQL-1 の `J.HAIGO_NO` を `ToStr`。NULL は `""`)
```sql
SELECT BIN_NO, TANNI_RYO FROM M_HAIGO_TANNI WHERE HAIGO_NO = @HAIGO_NO ORDER BY BIN_NO
```
`TANNI_RYO` は `ToDecimal`(NULL・空文字は null)。`HAIGO_RYO`・`KONGO_HIRITSU` は使わない(納入書は `TANNI_RYO` = 「配合表単位量に反映」した値。DbI:75-84 のコメント)。

**SQL-5 設定値(Set:67-69)** 引数 `@SETTEI_KEY`。2 回実行(`Settei.KaishaMei`=`KAISHA_MEI`、`Settei.KojoMei`=`KOJO_MEI`)
```sql
SELECT SETTEI_CHI FROM M_SETTEI WHERE SETTEI_KEY = @SETTEI_KEY
```
キーなし・NULL は既定値 `""`(Set:62-75、116・119)。サンプル値は `架空生コンクリート株式会社`/`架空工場`(Smp:51-52)。

`T_YOTEI`・`T_YOTEI_SHIJI`・`T_DOKAJU`・`M_HAIGO.YOSEKI_WARIMASHI`・`M_HAIGO.CEMENT_SHURUI` は納入書では読まない(出荷指示配合値は使わず、配合計画値 `M_HAIGO_TANNI.TANNI_RYO` を使う)。

### 3.2 値の読み取り(`DbAccess`)
- 小数列は TEXT。`ToDecimal`: NULL/空白→null、文字は `decimal.Parse(Trim, Number|AllowExponent, Invariant)`(桁を保持。例 `"3.50"`→3.50m)(DbA:211-224)。`ToInt`: NULL→null(DbA:255-262)。`ToStr`: NULL→`""`(DbA:198-205)。

### 3.3 例外(伝票なし)
`SQL-1` が 0 行のとき `InvalidOperationException`、メッセージ原文: `"出荷日 " + key.ShukkaBi + " の" + key.Hyoji + " の出荷実績がありません。"` 例 `出荷日 2026-12-01 の出荷No 001-01 の伝票No 9 の出荷実績がありません。`(ND:143-146)。`key` が null なら `ArgumentNullException`(ND:134)。

### 3.4 `Kumitate` が作る項目(ND:196-229。初期化子の記述順)

`go` = `Yobikata.Split({' ', '　'(U+3000), '\t'}, RemoveEmptyEntries)`(ND:73、200)。「Moji(decimal?, keta)」= `TC.FormatSuchi(value, keta) ?? ""`(ND:336-339)。「Moji(int?)」= `value?.ToString(Invariant) ?? ""`(ND:341-344)。

| # | 項目(プロパティ) | 導出 | 空欄のとき |
|---|---|---|---|
| 1 | `DenpyoNo` | `n.DenpyoNo` = `key.DenpyoNo` | — |
| 2 | `NonyuBi` | `FormatNonyuBi(ShukkaBi)`: `DateTime.TryParseExact(s,"yyyy-MM-dd",Invariant,None)` 成功→`d.ToString("yyyy年M月d日",Invariant)`(月日はゼロ詰めなし。例 `2026年12月1日`)。失敗→元の文字のまま(ND:327-334) | 元が空なら `""` |
| 3 | `Atesaki` | `SekoshaMei + " " + "殿"`(半角スペース 1 つ。`KEISHO="殿"`)(ND:51、206) | `SekoshaMei` が空でも `" 殿"` になる |
| 4 | `KaishaMei` | `Settei.KaishaMei` | `""` |
| 5 | `KojoMei` | `Settei.KojoMei` | `""` |
| 6 | `NonyuBasho` | `GENBA_MEI` | `""` |
| 7 | `ShaBan` | `SHA_BAN` | `""` |
| 8 | `HatsuJikoku` | `HATSU_JIKOKU`(加工なし。`HH:mm` 文字) | `""` |
| 9 | `ChakuJikoku` | 常に `""`(現場で手書き) | `""` |
| 10 | `NonyuYoseki` | `Moji(SEIZO_RYO, 2)` | null→`""` |
| 11 | `Ruikei` | `Moji(KeisanRuikei(...), 2)`(3.5 参照) | null→`""` |
| 12 | `YobikataKigo` | `go.Length > 0 ? go[0] : ""` | `""` |
| 13 | `YobiKyodo` | `Moji(YOBI_KYODO)`(整数) | null→`""` |
| 14 | `Slump` | `Moji(SLUMP)` | 同上 |
| 15 | `SaidaiSunpo` | `Moji(SAIDAI_SUNPO)` | 同上 |
| 16 | `CementKigo` | `go.Length >= 3 ? go[^1] : ""`(`YOBIKATA_GO_SU_CEMENT_ARI=3`) | `""` |
| 17 | `HaigoRetsu` | 13 列(見出し+値)。3.6 | — |
| 18 | `MizuCementHi` | `Moji(KeisanMizuCementHi(keikaku[3], keikaku[0]), 1)`(3.7) | null→`""` |
| 19 | `MizuKetsugozaiHi` | `Moji(KeisanMizuKetsugozaiHi(keikaku[3], keikaku[0], {keikaku[1], keikaku[2]}), 1)`(3.8) | null→`""` |
| 20 | `SaikotsuzaiRitsu` | `Moji(SAIKOTSUZAI_RITSU, 1)`(TEXT 列から decimal。`KETA_HI=1`) | null→`""` |
| 21 | `SludgeKokeibunRitsu` | 常に `""` | `""` |
| 22 | `Biko` | 2 要素 `{ "配合の種別: 標準配合", M_HAIGO.BIKO }`(1 行目は固定文字 `BIKO_HAIGO_SHUBETSU`。実際の配合種別は見ない)(ND:54、227) | 2 行目は `""`(要素は常に 2 つ) |

`NonyushoData` のプロパティは 22 個(ND:76-113)。値はすべて文字列(`HaigoRetsu`・`Biko` は文字列のリスト)。

### 3.5 累計出荷量(RULE-004)
`KeisanRuikei(gyo, ruikeiDaisu)`(ND:235-248)。入力 `gyo` は SQL-2 の全行(`RuikeiDaisu`: NULL→0、`HatsuJikoku`、`SeizoRyo`: decimal?)。
1. `goukei = 0m`。
2. `gyo.OrderBy(HatsuJikoku, StringComparer.Ordinal).ThenBy(RuikeiDaisu)` の順に走査。
3. 各行で `goukei += g.SeizoRyo ?? 0m`(null は 0 として加算)。
4. その行の `RuikeiDaisu == ruikeiDaisu` なら `goukei` を返す(その伝票自身を含む)。
5. 最後まで一致なしなら `null`。
- 表示: `Moji(…, 2)` → 小数 2 桁(後述 3.9)。null は `""`。
- 発時刻は文字列の序数比較(`HH:mm` ゼロ詰め前提)。NULL の発時刻は `""` となり最初に並ぶ(`ToStr`)。同時刻は累計台数の昇順。
- `RuikeiDaisu` が NULL の行は 0 として扱われ、その伝票キーに 0 は通常ない(主キー列は NOT NULL: DbI:115)。

### 3.6 配合表 13 列(`MakeHaigoRetsu`、ND:311-324)
1. 配合のビン番号 → 列位置 `binRetsu` = `TC.GetBinRetsu(bins, haigoTanni.Where(TanniRyo != null).Select(BinNo)).Retsu`(ND:285-288)。
2. `GetBinRetsu`(TC:122-149): 使用中(`Shiyo`)かつ区分 1〜6 のビンだけ対象(同じ番号は先頭のみ)。配合のビン番号の昇順(重複除去)に、材料区分ごとの列表 `KBN_RETSU` へ詰める: セメント{0}、混和材{1,2}、水{3}、細骨材{4,5,6}、粗骨材{8,9,10}、混和剤{12,13,14}(TC:49-57)。区分の列数を超えたビンは列に入れず捨てる(納入書では `AfureBinNo` を使わない=エラーにも表示にもならない)。使用外のビン・M_BIN にないビン・`TanniRyo` が null のビンは列に入らない。
3. `keikaku` = 15 要素の `decimal?[]`(`RETSU_SU=15`)。`haigoTanni` の各行で `binRetsu` に BinNo があれば `keikaku[idx] = TanniRyo`(ND:293-305)。
4. 表示列 `HAIGO_RETSU = {0,1,2,3,4,5,6,8,9,10,12,13,14}`(13 列。計の列 7・11 は除く)(ND:71)。各列について、その列に入ったビン `bin` があれば値 `Moji(keikaku[retsu], bin.KeiryoKeta)`、なければ `""`。見出しは常に `TC.GetRetsuMei(retsu)`(ND:316-322)。
5. 見出し(TC:60-81): `0 セメント`、`1 混和材①`、`2 混和材②`、`3 水`、`4 細骨材①`、`5 細骨材②`、`6 細骨材③`、`8 粗骨材①`、`9 粗骨材②`、`10 粗骨材③`、`12 混和剤①`、`13 混和剤②`、`14 混和剤③`(列が 1 つの区分は丸数字なし)。ビンの材料名(`ZAIRYO_MEI`)は使わない。
6. 値の小数桁は列に入ったビンの `KEIRYO_KETA`(サンプル: 水 1、混和剤 2、他 0。Smp:76-92)。

### 3.7 水セメント比(RULE-005、`KeisanMizuCementHi`、ND:253-260)
- 入力: 水 = `keikaku[3]`(`TanniryoRetsu.MIZU`)、セメント = `keikaku[0]`(`CEMENT`)。丸める前の生の `TANNI_RYO`(decimal)を使う(表示桁での丸めはしない)。
- 式: `Marume.Round(w / c * 100m, 1)`(`HYAKU=100m`、`KETA_HI=1`)。演算順は `w / c` を先に、次に `* 100m`、その結果を丸める(decimal 演算)。
- null 条件: 水が null、セメントが null、セメントが 0 → null(分母 0 は例外にせず空欄)。それ以外(セメントが負など)は計算する。
- 丸め: `Marume.Round(decimal, keta)` = `Math.Round(value, keta, MidpointRounding.AwayFromZero)`(四捨五入。0.5 は絶対値の大きい方へ)(Mar:15-18)。続けて表示時に `FormatSuchi` が再度 `Marume.Round(v,1)` を行い、`0m`は`0m`にそろえ(-0 を避ける)、`ToString("F1", Invariant)` する(TC.Inji:75-82、TC:611-614)。
- 表示書式: 小数 1 桁固定の文字(桁区切りなし。`%` は付けない。単位は項目名側 `水セメント比(%)`)。

### 3.8 水結合材比(RULE-006、`KeisanMizuKetsugozaiHi`、ND:266-280)
- 入力: 水 = `keikaku[3]`、セメント = `keikaku[0]`、混和材 = `{keikaku[1], keikaku[2]}`(`KONWAZAI_1`、`KONWAZAI_2`。混和材①②のみ。混和剤は含めない)。
- 手順(この順):
  1. `konwazaiKei = Σ(k ?? 0m)`。
  2. `水が null` または `konwazaiKei == 0m` → null(混和材なし=すべて空欄か合計 0 のとき、セメントがあっても空欄。水 null の判定と同じ条件式で、混和材の判定が同居)。
  3. `waru = (cement ?? 0m) + konwazaiKei`(セメント null は 0 とみなす)。
  4. `waru == 0m` → null(分母 0)。
  5. `Marume.Round(w / waru * 100m, 1)`(丸め・書式は 3.7 と同じ)。
- 混和材の和が負でも 0 でなければ計算する(ガードなし)。

### 3.9 数値書式 `TC.FormatSuchi(value, keta)`(TC.Inji:75-82)
`value` null→null(呼び側で `""`)。`Marume.Round(v, keta)`→`-0` 補正→`ToString("F{keta}", Invariant)`。納入容積・累計は keta=2、各比は keta=1、配合表は各ビンの `KEIRYO_KETA`。整数項目(呼び強度・スランプ・最大寸法)は `FormatSuchi` を使わない(`Moji(int?)`)。

### 3.10 `NonyushoNyuryoku` に渡る値(ND:150-168、`Yomikomi`)
`DenpyoNo`=`key.DenpyoNo`、`ShukkaBi`、`SekoshaMei`、`GenbaMei`、`ShaBan`、`HatsuJikoku`(いずれも `ToStr`)、`SeizoRyo`(decimal?)、`Ruikei`=`KeisanRuikei(YomikomiRuikei(key.Yotei), key.RuikeiDaisu)`、`Yobikata`、`YobiKyodo`(int?)、`Slump`(int?)、`SaidaiSunpo`(int?)、`SaikotsuzaiRitsu`(decimal?)、`HaigoBiko`、`Bins`=SQL-3、`HaigoTanni`=SQL-4、`KaishaMei`、`KojoMei`。DB 例外(`SqliteException` など)は握りつぶさず上位へ(5.3 で表示)。

## 4. レイアウト(`NonyushoLayout`、NL)

### 4.1 前提(紙・単位・フォント・線)
| 項目 | 値 | 根拠 |
|---|---|---|
| 用紙 | A5 横、1 伝票 1 ページ。`A5_YOKO_HABA=827`、`A5_YOKO_TAKASA=583`(1/100 インチ。コメントでは 210mm x 148mm) | NL:42-44 |
| 単位 | すべて 1/100 インチ(`PrintDocument` の Graphics 既定。コメント NL:31-32)。文字はポイント。ペン幅も同じ Graphics 単位 | NL:31、NP:299-302 |
| 向き | 横(`Landscape=true`) | NP:55、279 |
| 余白 | 左右 `YOHAKU_YOKO=35`(約 9mm)、上下 `YOHAKU_TATE=30`(約 8mm) | NL:46-48 |
| 枠内の文字の左右余白 | `SERU_YOHAKU=3`(文字矩形 = 枠矩形を左右 3 ずつ縮める。上下は縮めない) | NL:50、NP:319 |
| フォント名 | `MS Gothic`(`NonyushoPrint.FONT_MEI = TanniryoPrint.FONT_MEI`)、`FontStyle.Regular`、`GraphicsUnit.Point` | NP:24、TanniryoPrint.cs:14、NP:342 |
| フォントサイズ(pt) | タイトル 14、宛先 12、項目名(Komoku)8、小見出し(Midashi)7、値(Atai)9。縮小の下限 `FONT_SIZE_MIN=5` | NL:56-62、210-220 |
| 罫線ペン | 黒。罫線 `KEISEN_HABA=0.7`、太線 `FUTOSEN_HABA=1.6`(Graphics 単位=1/100 インチ) | NP:26-29、310-311 |
| 用紙が A5 より大きい | `a5 = (kami.Left, kami.Top, min(kami.Width,827), min(kami.Height,583))`(左上の A5 範囲に収める)。小さい用紙はそのまま | NL:155 |
| 中の領域 `naka` | `FromLTRB(a5.Left+35, a5.Top+30, a5.Right-35, a5.Bottom-30)` | NL:156 |

寸法定数(NL:68-110): `TITLE_TAKASA=36`、`UE_GYO_TAKASA=22`、`TITLE_ATO_SUKIMA=4`、`HYO_MAE_SUKIMA=8`、`GYO_TAKASA=28`、`MIDASHI_GYO_TAKASA=22`、`BIKO_TAKASA=40`、`INKAN_MAE_SUKIMA=10`、`INKAN_MIDASHI_TAKASA=18`、`INKAN_TAKASA=50`、`KOMOKU_HABA=120`、`UE_KOMOKU_HABA=90`、`UE_ATAI_HABA=170`、`ATESAKI_SUKIMA=20`、`ATAI_HABA=150`、`KOMOKU2_HABA=90`、`HATSU_CHAKU_HABA=30`、`HATSU_JIKOKU_HABA=90`、`YOBIKATA_WARIAI={150,100,100,137,150}`、`INKAN_HABA=110`。

`NonyushoSeru(Rect, Moji, Shurui, Yoko, IsWaku)`: `Yoko` は `StringAlignment` の `Near`=左、`Center`=中央、`Far`=右(NL:28)。

### 4.2 座標表(紙が A5 ちょうど `kami=(0,0,827,583)` のとき。`naka=(35,30)-(792,553)`、幅 757、高さ 523)
座標は (x, y, 幅, 高さ)。数値は式どおりに展開した値(丸めなし)。「枠」=IsWaku(0.7 の矩形を描く)。「種」=文字の種類(フォント)。配置の Near/Center/Far はそれぞれ 左/中央/右。縦は常に中央(4.4)。

**(a) タイトルと右上・宛先**(NL:160-169)

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| T1 | 35 | 30 | 757 | 36 | `レディーミクストコンクリート納入書`(固定。`TITLE`) | Title 14pt | Center | なし |
| U1k | 532 | 70 | 90 | 22 | `No.` | Komoku 8pt | Near | あり |
| U1a | 622 | 70 | 170 | 22 | `DenpyoNo` | Atai 9pt | Near | あり |
| U2k | 532 | 92 | 90 | 22 | `納入年月日` | Komoku | Near | あり |
| U2a | 622 | 92 | 170 | 22 | `NonyuBi` | Atai | Near | あり |
| A1 | 35 | 70 | 477 | 44 | `Atesaki` | Atesaki 12pt | Near | なし |

(式: `ueTop = 30+36+4 = 70`。右上 `ueRect = (792-90-170, 70, 90+170, 22*2) = (532,70,260,44)`。`atesakiRect = FromLTRB(35, 70, 532-20, 114) = (35,70,477,44)`。)

**(b) 表(外枠 `hyoRect`)の行**(`hyoTop = ueRect.Bottom 114 + 8 = 122`。NL:172-191)

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| R1k | 35 | 122 | 120 | 28 | `製造会社名・工場名` | Komoku | Near | あり |
| R1a | 155 | 122 | 637 | 28 | `JoinKaisha(KaishaMei, KojoMei)`(全角スペース U+3000 で連結。空は除く。両方空なら `""`)(NL:377-381) | Atai | Near | あり |
| R2k | 35 | 150 | 120 | 28 | `納入場所` | Komoku | Near | あり |
| R2a | 155 | 150 | 637 | 28 | `NonyuBasho` | Atai | Near | あり |
| R3k1 | 35 | 178 | 120 | 28 | `運搬車番号` | Komoku | Near | あり |
| R3a1 | 155 | 178 | 150 | 28 | `ShaBan` | Atai | Near | あり |
| R3k2 | 305 | 178 | 90 | 28 | `納入時刻` | Komoku | Near | あり |
| R3k3 | 395 | 178 | 30 | 28 | `発` | Komoku | Center | あり |
| R3a2 | 425 | 178 | 90 | 28 | `HatsuJikoku` | Atai | Center | あり |
| R3k4 | 515 | 178 | 30 | 28 | `着` | Komoku | Center | あり |
| R3a3 | 545 | 178 | 247 | 28 | `ChakuJikoku`(常に空) | Atai | Center | あり |
| R4k1 | 35 | 206 | 120 | 28 | `納入容積` | Komoku | Near | あり |
| R4a1 | 155 | 206 | 150 | 28 | `TsukeruTanni(NonyuYoseki)` = 空なら `""`、それ以外 `値 + " m³"` | Atai | Near | あり |
| R4k2 | 305 | 206 | 90 | 28 | `累計` | Komoku | Near | あり |
| R4a2 | 395 | 206 | 397 | 28 | `TsukeruTanni(Ruikei)` | Atai | Near | あり |

(R3a3 の右端は `right=792`: `FromLTRB(545,178,792,206)`。R4a2 は `FromLTRB(395,206,792,234)`。`m³` の `³` は U+00B3。)

**(c) 呼び方(2 段。`takasa = 22+28 = 50`、y=234。NL:281-298)**

`haba = 792-35-120 = 637`、`goukei = 150+100+100+137+150 = 637`。列右端 `r = x + haba*WARIAI[i]/goukei`(最後の列だけ `right=792`)。

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| Yk | 35 | 234 | 120 | 50 | `呼び方`(2 段ぶち抜き) | Komoku | Near | あり |
| Ym1 | 155 | 234 | 150 | 22 | `コンクリートの種類による記号` | Midashi 7pt | Center | あり |
| Ya1 | 155 | 256 | 150 | 28 | `YobikataKigo` | Atai | Center | あり |
| Ym2 | 305 | 234 | 100 | 22 | `呼び強度` | Midashi | Center | あり |
| Ya2 | 305 | 256 | 100 | 28 | `YobiKyodo` | Atai | Center | あり |
| Ym3 | 405 | 234 | 100 | 22 | `スランプ(cm)` | Midashi | Center | あり |
| Ya3 | 405 | 256 | 100 | 28 | `Slump` | Atai | Center | あり |
| Ym4 | 505 | 234 | 137 | 22 | `粗骨材の最大寸法(mm)` | Midashi | Center | あり |
| Ya4 | 505 | 256 | 137 | 28 | `SaidaiSunpo` | Atai | Center | あり |
| Ym5 | 642 | 234 | 150 | 22 | `セメントの種類による記号` | Midashi | Center | あり |
| Ya5 | 642 | 256 | 150 | 28 | `CementKigo` | Atai | Center | あり |

**(d) 配合表(2 段。y=284、`takasa=50`。NL:301-315)**

`su = HaigoRetsu.Count`(常に 13)。`haba = (792-35-120)/max(1,su) = 637/13 = 49`。列 i: `x = 155 + 49*i`、`r = 155 + 49*(i+1)`(最後は `right=792`)。見出し (x, 284, 49, 22)、値 (x, 306, 49, 28)。

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| Hk | 35 | 284 | 120 | 50 | `配合表(kg/m³)` | Komoku | Near | あり |
| Hm0 / Ha0 | 155 | 284 / 306 | 49 | 22 / 28 | `セメント` / 配合値(列 0) | Midashi / Atai | Center / Far | あり |
| Hm1 / Ha1 | 204 | 284 / 306 | 49 | 22 / 28 | `混和材①` / 列 1 | 〃 | 〃 | あり |
| Hm2 / Ha2 | 253 | 284 / 306 | 49 | 22 / 28 | `混和材②` / 列 2 | 〃 | 〃 | あり |
| Hm3 / Ha3 | 302 | 284 / 306 | 49 | 22 / 28 | `水` / 列 3 | 〃 | 〃 | あり |
| Hm4 / Ha4 | 351 | 284 / 306 | 49 | 22 / 28 | `細骨材①` / 列 4 | 〃 | 〃 | あり |
| Hm5 / Ha5 | 400 | 284 / 306 | 49 | 22 / 28 | `細骨材②` / 列 5 | 〃 | 〃 | あり |
| Hm6 / Ha6 | 449 | 284 / 306 | 49 | 22 / 28 | `細骨材③` / 列 6 | 〃 | 〃 | あり |
| Hm7 / Ha7 | 498 | 284 / 306 | 49 | 22 / 28 | `粗骨材①` / 列 8 | 〃 | 〃 | あり |
| Hm8 / Ha8 | 547 | 284 / 306 | 49 | 22 / 28 | `粗骨材②` / 列 9 | 〃 | 〃 | あり |
| Hm9 / Ha9 | 596 | 284 / 306 | 49 | 22 / 28 | `粗骨材③` / 列 10 | 〃 | 〃 | あり |
| Hm10 / Ha10 | 645 | 284 / 306 | 49 | 22 / 28 | `混和剤①` / 列 12 | 〃 | 〃 | あり |
| Hm11 / Ha11 | 694 | 284 / 306 | 49 | 22 / 28 | `混和剤②` / 列 13 | 〃 | 〃 | あり |
| Hm12 / Ha12 | 743 | 284 / 306 | 49 | 22 / 28 | `混和剤③` / 列 14 | 〃 | 〃 | あり |

(「列 n」は 3.6 の帳票列位置。Hm12/Ha12 の右端は 792。値は右寄せ。)

**(e) 比の行(y=334、4 組。NL:318-335)**

`haba = 757/4 = 189.25`、組 i: `x = 35 + 189.25*i`(最後の `r` は 792)。項目名 (x, 334, 120, 28)、値 `FromLTRB(x+120, 334, r, 362)`(幅 69.25)。

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| Hik1 | 35 | 334 | 120 | 28 | `水セメント比(%)` | Komoku | Near | あり |
| Hia1 | 155 | 334 | 69.25 | 28 | `MizuCementHi` | Atai | Far | あり |
| Hik2 | 224.25 | 334 | 120 | 28 | `水結合材比(%)` | Komoku | Near | あり |
| Hia2 | 344.25 | 334 | 69.25 | 28 | `MizuKetsugozaiHi` | Atai | Far | あり |
| Hik3 | 413.5 | 334 | 120 | 28 | `細骨材率(%)` | Komoku | Near | あり |
| Hia3 | 533.5 | 334 | 69.25 | 28 | `SaikotsuzaiRitsu` | Atai | Far | あり |
| Hik4 | 602.75 | 334 | 120 | 28 | `スラッジ固形分率(%)` | Komoku | Near | あり |
| Hia4 | 722.75 | 334 | 69.25 | 28 | `SludgeKokeibunRitsu`(常に空) | Atai | Far | あり |

**(f) 備考(y=362、高さ 40。NL:338-349)**

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| Bk | 35 | 362 | 120 | 40 | `備考` | Komoku | Near | あり |
| Bw | 155 | 362 | 637 | 40 | `""`(枠だけ) | Atai | Near | あり |
| B1 | 155 | 362 | 637 | 20 | `Biko[0]` = `配合の種別: 標準配合` | Atai | Near | なし |
| B2 | 155 | 382 | 637 | 20 | `Biko[1]` = `M_HAIGO.BIKO` | Atai | Near | なし |

(`gyoTakasa = 40 / max(1, Biko.Count) = 20`。`Biko` は常に 2 要素。行の矩形 `FromLTRB(155, 362+20*i, 792, 362+20*(i+1))`。)

**(g) 認印の枠(NL:193-196、352-356)** `inkanTop = hyoRect.Bottom 402 + 10 = 412`

| ID | x | y | 幅 | 高 | 文字列/データ項目 | 種 | 配置 | 枠 |
|---|---|---|---|---|---|---|---|---|
| In1k | 572 | 412 | 110 | 18 | `荷受職員認印` | Komoku | Center | あり |
| In1a | 572 | 430 | 110 | 50 | `""` | Atai | Center | あり |
| In2k | 682 | 412 | 110 | 18 | `出荷係` | Komoku | Center | あり |
| In2a | 682 | 430 | 110 | 50 | `""` | Atai | Center | あり |

(`left = right - 110*2 = 572`、`right - 110 = 682`。)

**(h) 別描きの線(`Seru` 一覧の外。NP:323-326)**

| ID | 内容 | 座標 | ペン |
|---|---|---|---|
| X1 | 表の外枠 `HyoRect` = `FromLTRB(35,122,792,402)` | (35, 122, 757, 280) | 太線 1.6 |
| X2 | 右上の外枠 `UeRect` | (532, 70, 260, 44) | 太線 1.6 |
| X3 | 宛先の下線 `AtesakiRect.Bottom` | (35,114) → (512,114) | 罫線 0.7 |

セルの数: `Seru` 75 個(a: 6、b: 15、c: 11、d: 27、e: 8、f: 4、g: 4)。座標を持つ矩形は 75 + 外枠 2 + 下線 1。

### 4.3 描画順(NP:305-327)
1. `layout = NonyushoLayout.Keisan(kami, _data)`。`NonyushoFontSet`(種類ごとに 1 つの Font を作って使い回し)、ペン 2 本を作る。
2. `layout.Seru` を追加順に、各セルで ①`IsWaku` なら `DrawRectangle(keisen, x, y, w, h)`、②文字矩形 `Inflate(Rect, -3, 0)` に `ChohyoHojo.DrawMoji(g, Moji, フォント, 文字矩形, Yoko, 5)`。追加順は 4.2 の (a)→(b)→(c)→(d)→(e)→(f)→(g)(a は T1、U1k、U1a、U2k、U2a、A1 の順。(b) は R1〜R4 の左から右、(c)(d) は 項目名→各列の「見出し→値」を列ごとに、(e) は組ごとに「項目名→値」、(f) は Bk→Bw→B1→B2、(g) は In1k→In1a→In2k→In2a)。
3. その後に太線で `HyoRect`、`UeRect` を矩形描画、宛先の下線を罫線で描く。
- 枠なしの文字(T1、A1、B1、B2)は矩形を描かない。B1/B2 は Bw の枠の上に重ねて文字だけ描く。

### 4.4 文字の描画規則(`ChohyoHojo.DrawMoji`、CH:14-48)
- 文字が空文字/null、または文字矩形の幅 ≤ 0 → 何も描かず `0`。
- `Hakaru` = `g.MeasureString(moji, font, PointF.Empty, StringFormat.GenericTypographic).Width`(余白なし幅)。
- 幅が矩形幅以下: そのフォントで `g.DrawString(moji, font, Brushes.Black, rect, format)`。
- 幅が矩形幅を超える: `size = max(5, font.SizeInPoints * rect.Width / haba)`(比例縮小。下限 5pt)の同一フォントファミリ・スタイル(`GraphicsUnit.Point`)で描く。折り返しはしない。5pt でも入らない場合の挙動は 9 を参照。
- `format`: `StringFormat.GenericTypographic` の複製、`Alignment=yoko`、`LineAlignment=Center`(縦中央)、`FormatFlags |= NoWrap`(1 行、折り返さない)(CH:41-48)。省略記号(Trimming)の設定はない。
- 折り返し・省略の規則: 折り返しなし、省略記号なし、縮小のみ(下限 5pt)。
- `NL.MojiHabaMitsumori`(全角=フォントサイズ×100/72、半角 `c <= '~'` と半角カナ U+FF61〜U+FF9F はその半分)は定義のみで、納入書の印刷経路から呼ばれていない(grep で確認。`TanniryoLayout` 側は読んでいない)。

### 4.5 複数ページ・明細行数
- 1 ページ固定(`e.HasMorePages = false`、NP:285)。明細行は固定: 備考は常に 2 行、配合表は常に 13 列。
- 配合表の列数が 13 に固定のため、ビン数が区分の列数を超えると超過分は表示されない(3.6)。
- 備考の行数は `Biko.Count`(常に 2)に応じて高さ 40 を等分する実装(行数が違えば高さが変わる)が組み込まれているが、`Kumitate` が常に 2 要素を渡す。

### 4.6 A5 以外の用紙のとき(式)
`naka` が `kami` の左上 A5 範囲を基準に再計算され、右寄せ要素(右上枠・認印・各行の右端)は `naka.Right` 基準、`呼び方`・`配合表`・`比`の列幅は `right-left` を基準に比例する。数値は上表のとおり `kami=(0,0,827,583)` 以外では変わる(例: `kami` の幅が 827 未満なら `naka` が狭まる)。`kami=(0,0,827,583)` を超える用紙では 4.2 と同じ値(左上寄せ)。

## 5. 印刷とプレビュー

### 5.1 `PrintDocument` の設定(`NonyushoPrint`、NP:50-65、276-293)
| 項目 | 内容 |
|---|---|
| `DocumentName` | `"レディーミクストコンクリート納入書" + "_" + DenpyoNo`(例 `レディーミクストコンクリート納入書_2`) |
| 既定のページ設定 | `DefaultPageSettings.Landscape = true` |
| `QueryPageSettings` | 毎回 `e.PageSettings.Landscape = true`、`ChohyoHojo.SetYoshi(e.PageSettings, PaperKind.A5)`(プリンターの `PaperSizes` から `Kind == A5` を最初に見つけて `PaperSize` に設定。なければ既定のまま。`InvalidPrinterException` は握りつぶす=プレビューは既定の用紙)(CH:51-68) |
| `PrintPage` | `e.HasMorePages=false`。`e.Graphics == null` なら何もしない。`HoseiGenten`(印刷時のみ `TranslateTransform(-HardMarginX, -HardMarginY)`。プレビュー `PrintController.IsPreview` なら何もしない)後に `DrawPage(e.Graphics, e.PageBounds)`(CH:73-79、NP:283-293) |
| `Dispose` | イベント解除と `Document.Dispose()` |
| PDF プリンター名 | `Microsoft Print to PDF`(`PDF_PRINTER`) |

### 5.2 `FrmNonyushoPreview` のコントロール(FPD。位置は 9pt の設計値)

| コントロール | 種類 | 内容 |
|---|---|---|
| フォーム | `Form` | Text `レディーミクストコンクリート納入書 プレビュー`、`ClientSize` 900x640、`MinimumSize` 460x300、`StartPosition=CenterParent`、`WindowState=Maximized`、`CancelButton=btnClose`、Font `MS UI Gothic` 9pt(文字セット 128)、`AutoScaleDimensions` 6x12・`AutoScaleMode.Font`。コンストラクターで `GamenFont.Tekiyo(this)`(フォント 14pt に変更し、部品を再スケール。`GF:38-64`) |
| `pnlTool` | `Panel` | `Dock=Top`、(0,0) 900x40、TabIndex 0 |
| `lblBairitsu` | `Label` | 位置 (12,14)、AutoSize、Text `拡大率` |
| `cmbBairitsu` | `ComboBox` | (60,10) 100x20、`DropDownList`、TabIndex 1、`SelectedIndexChanged` |
| `btnInsatsu` | `Button` | (180,6) 80x28、TabIndex 2、Text `印刷` |
| `btnPdf` | `Button` | (266,6) 80x28、TabIndex 3、Text `PDF出力` |
| `btnClose` | `Button` | (352,6) 80x28、TabIndex 4、Text `閉じる` |
| `ppcPreview` | `PrintPreviewControl` | `Dock=Fill`、(0,40) 900x600、TabIndex 1、`AutoZoom=true`、`UseAntiAlias=true` |

- ページ送りのボタン・コントロールはコードにない(1 ページ固定。`ppcPreview` の `Columns`/`Rows`/`StartPage` は設定していない)。保存・メール等のボタンもない。
- 拡大率の選択肢(`BAIRITSU_LIST`、FP:15-23。この順で `Items` に追加、初期選択は index 0): `全体表示`(倍率 0)、`50%`(0.5)、`75%`(0.75)、`100%`(1)、`150%`(1.5)、`200%`(2)。
- コンストラクターで `cmbBairitsu.SelectedIndex = 0` と `HyojiButton()`(`_print` null なので `印刷`・`PDF出力` は無効)。

### 5.3 動作
| 契機 | 動作 | 根拠 |
|---|---|---|
| Load | `_print = new NonyushoPrint(NonyushoData.Sakusei(_key))`、`ppcPreview.Document = _print.Document`、`HyojiButton()`(`_print != null` で `印刷`・`PDF出力` が有効)。例外(全 `Exception`)→ `MessageBox.Show("納入書の作成に失敗しました。\n" + ex.Message, Text, OK, Error)` の後 `Close()` | FP:56-70、98-103 |
| FormClosed | `ppcPreview.Document = null`、`_print?.Dispose()`、`_print = null` | FP:72-77 |
| 拡大率の変更 | index が範囲外なら何もしない。倍率 ≤ 0(全体表示)→ `AutoZoom=true`。それ以外 → `AutoZoom=false`、`Zoom=倍率` | FP:79-96 |
| `btnInsatsu` | `_print == null` なら何もしない。`PrintDialog { Document=_print.Document, UseEXDialog=true, AllowSomePages=false, AllowSelection=false }` を `ShowDialog(this)`。`OK` 以外は何もしない。`OK` なら `_print.Document.Print()`(`PrintController` は既定のまま)。`InvalidPrinterException`・`Win32Exception`・`InvalidOperationException` → `MessageBox.Show("印刷できませんでした。\n" + ex.Message, Text, OK, Error)` | FP:109-134 |
| `btnPdf` | `SaveFileDialog { FileName=GetPdfFileMei(_key), Filter="PDF ファイル (*.pdf)\|*.pdf", DefaultExt="pdf", AddExtension=true, OverwritePrompt=true }`。`OK` 以外は何もしない。`Cursor=WaitCursor` で `_print.ShutsuryokuPdf(dlg.FileName)`(終わると `Default`)。`!IsSeiko` → `MessageBox.Show(kekka.Message, Text, OK, Warning)` で終了(PDF は開かない)。成功なら `HirakuPdf(dlg.FileName)` | FP:136-171 |
| `HirakuPdf` | `IsPdfPath` が偽 → `"拡張子が .pdf ではないファイルのため、開きません。\n" + path`(OK・Warning)。真 → `Process.Start(new ProcessStartInfo(path){UseShellExecute=true})`。`Win32Exception`/`InvalidOperationException` → `"PDF は保存しましたが、開けませんでした。\n" + path + "\n" + ex.Message`(OK・Information) | FP:177-194 |
| `btnClose` | `Close()`(確認なし。Esc も `CancelButton` で閉じる) | FP:196-199、FPD:117 |

- MessageBox の題はすべて `Text`(`レディーミクストコンクリート納入書 プレビュー`)。`owner` は渡さない(`MessageBox.Show(text, caption, buttons, icon)`)。
- `FrmNonyushoPreview()`(引数なし)は `DenpyoKey("", 0, 0, 0)` を持つ(デザイナー用)。`key == null` も同じ空キー(FP:31-45)。

### 5.4 PDF 出力(`NonyushoPrint.ShutsuryokuPdf`、NP:103-174)
1. 順に検査(最初の不合格で `IsSeiko=false` を返し、何も書かない・消さない):
   - `string.IsNullOrWhiteSpace(filePath)` → `PDF の保存先を指定してください。`
   - `!IsPdfPath(filePath)` → `"PDF の保存先は、拡張子が " + ".pdf" + " のファイル名にしてください。\n" + filePath`
   - `InstalledPrinters` に `Microsoft Print to PDF` がない(大文字小文字無視)→ `この PC には「Microsoft Print to PDF」プリンターがないため、PDF を作れません。\nWindows の設定（プリンターとスキャナー、または Windows の機能）で「Microsoft Print to PDF」を有効にしてください。`
2. `fullPath = Path.GetFullPath(filePath)`。一時ファイル = 同じフォルダの `~nonyusho_` + `Guid.NewGuid().ToString("N")` + `.pdf`(`ICHIJI_FILE_ATAMA`、NP:39、176-181)。
3. 一時ファイルへ印刷(`InsatsuPdfFile`): `Document.PrinterSettings = new PrinterSettings{PrinterName="Microsoft Print to PDF", PrintToFile=true, PrintFileName=一時パス}`、`Document.PrintController = new StandardPrintController()`(「印刷中」画面を出さない)、`Document.Print()`、finally で元の `PrinterSettings`・`PrintController` に戻す(NP:206-227)。例外 `InvalidPrinterException`/`Win32Exception`/`IOException`/`UnauthorizedAccessException` → `"PDF を作れませんでした。\n" + ex.Message + 一時ファイル削除の結果`。
4. 完了待ち(`MatsuFile`): 0 ms から 10000 ms まで 200 ms 刻みで `IsKakiowari`(存在し、`FileStream(path, Open, Read, FileShare.None)` で開けて `Length > 0`。`IOException`/`UnauthorizedAccessException` は未完了扱い)を確認、未完了なら `Thread.Sleep(200)`。時間切れ → `"PDF を作れませんでした（ファイルができませんでした）。\n" + fullPath + 一時ファイル削除の結果`。
5. `File.Move(一時, fullPath, true)`(上書き)。`IOException`/`UnauthorizedAccessException` → `"PDF を保存できませんでした（同じ名前のファイルをほかのアプリで開いていないか確かめてください）。\n" + fullPath + "\n" + ex.Message + 削除結果`。
6. 成功: `IsSeiko=true`、`"PDF を保存しました。\n" + fullPath`(この Message は成功時には表示されない。FP:165-170)。
- 一時ファイル削除(`DeleteIchiji`): 存在すれば削除。成功は `""`。`IOException`/`UnauthorizedAccessException` なら `"\n作りかけの一時ファイルを消せませんでした。あとで消してください。\n" + 一時パス` を返してメッセージに連結。
- `IsPdfPath(path)`: null/空白 → 偽。`Path.GetFileName(path)` に `Path.GetInvalidFileNameChars()` の文字があれば偽(例 `x.bat:y.pdf`)。拡張子が `.pdf`(`OrdinalIgnoreCase`)なら真(NP:81-94)。

### 5.5 保存ファイル名の規則(NP:67-75)
`"納入書_" + ShukkaBi + "_" + Yotei.Bangou + "_" + DenpyoNo + ".pdf"`(`Yotei.Bangou` は `出荷No(3桁)-枝番(2桁)`、`DenpyoNo` は累計台数の数字)。例 `納入書_2026-12-01_001-01_2.pdf`。保存ダイアログの `FileName` の初期値で、`InitialDirectory` は設定していない。

## 6. 手計算例(サンプルデータ。Smp のリテラルから)

前提(Smp): `KAISHA_MEI`=`架空生コンクリート株式会社`、`KOJO_MEI`=`架空工場`(Smp:51-52、DbI:215)。M_BIN(`ビン番号 区分 桁`): 1 G1 粗骨材 0、2 G2 粗骨材 0、3 G3 粗骨材 0、4 S1 細骨材 0、5 S2 細骨材 0、6 S3 細骨材 0、7 W1 水 1、8 C1 セメント 0、9 F1 混和材 0、10 F2 混和材 0、11 AE1 混和剤 2、12 AE2 混和剤 2、13 AE3 混和剤 2。全ビン `SHIYO_FLG=1`(Smp:78-101)。`M_HAIGO.BIKO` は全配合 `''`(Smp:140)。

### 例 1: 2026-12-01、出荷No 001-01、伝票No 2(`DenpyoKey("2026-12-01",1,1,2)`)
- 入力行: `T_YOTEI(2026-12-01,1,1)` = K001、A04163(Smp:194)。`T_JISSEKI` 001-01-02: 車番 `526`、製造量 3.50、発 08:42(Smp:249)。`M_KEIYAKU K001`: 施工者 `架空開発株式会社`、現場 `架空中央倉庫新築工事`(Smp:108)。`M_HAIGO A04163`: 呼び方 `普通 21-15-20 N`、強度 21、スランプ 15、最大寸法 20、細骨材率 47.0(Smp:130)。
- 累計(RULE-004): 同じ予定 (2026-12-01,1,1) の伝票は 001-01-01(08:20、3.75)と 001-01-02(08:42、3.50)(Smp:248-249)。発時刻順に 3.75 → (台数1≠2) → 3.75+3.50 = 7.25(台数 2 で返す)。`Ruikei` = `7.25`、`R4a2` = `7.25 m³`。
- 配合単位量 A04163(Smp:153-155、`TANNI_RYO`): ビン 8=302、7=172.0、4=337、5=295、6=211、1=541、2=443、11=3.02、12=1.51(いずれも非 null)。ビン番号昇順 1,2,4,5,6,7,8,11,12 を詰める: ビン1(粗骨材)→列8、2→列9、4(細骨材)→列4、5→列5、6→列6、7(水)→列3、8(セメント)→列0、11(混和剤)→列12、12→列13。
- 配合表: セメント `302`、混和材① 空、混和材② 空、水 `172.0`、細骨材① `337`、細骨材② `295`、細骨材③ `211`、粗骨材① `541`、粗骨材② `443`、粗骨材③ 空、混和剤① `3.02`、混和剤② `1.51`、混和剤③ 空。
- 水セメント比(RULE-005): 172.0 / 302 = 0.5695364…、x100 = 56.95364… → 小数 1 桁に四捨五入 → `57.0`。
- 水結合材比(RULE-006): 混和材①(列1)・②(列2)とも null → 合計 0 → null → 空欄。
- 細骨材率 `47.0`。スラッジ固形分率 空。
- 印字値: `No.`=`2`、納入年月日 `2026年12月1日`、宛先 `架空開発株式会社 殿`、製造会社名・工場名 `架空生コンクリート株式会社　架空工場`(U+3000 で連結)、納入場所 `架空中央倉庫新築工事`、運搬車番号 `526`、発 `08:42`、着 空、納入容積 `3.50 m³`、累計 `7.25 m³`、呼び方: 種類記号 `普通`、呼び強度 `21`、スランプ `15`、最大寸法 `20`、セメント記号 `N`(語数 3 ≥ 3)。備考 1 行目 `配合の種別: 標準配合`、2 行目 空。
- 既定 PDF 名: `納入書_2026-12-01_001-01_2.pdf`。

### 例 2: 2026-12-02、出荷No 003-01、伝票No 2(`DenpyoKey("2026-12-02",3,1,2)`)
- 入力行: `T_YOTEI(2026-12-02,3,1)` = K003、B02418(Smp:199)。`T_JISSEKI` 003-01-02: 車番 `263`、製造量 2.00、発 10:35(Smp:261)。`M_KEIYAKU K003`: `試験土木株式会社`、`試験川護岸工事`(Smp:110)。`M_HAIGO B02418`: 呼び方 `早強 24-12-20 H`、強度 24、スランプ 12、最大寸法 20、細骨材率 46.0(Smp:132)。
- 累計: 同じ予定の伝票は 003-01-01(10:05、2.00)と 003-01-02(10:35、2.00)(Smp:260-261)。2.00 → 2.00+2.00 = 4.00。`Ruikei` = `4.00`。
- 配合単位量 B02418(Smp:163-165、`TANNI_RYO`): ビン 8=380、9=30、7=175.0、4=429、5=351、2=960、11=3.80。詰め: ビン2(粗骨材)→列8、4→列4、5→列5、7→列3、8→列0、9(混和材)→列1、11→列12。
- 配合表: セメント `380`、混和材① `30`、混和材② 空、水 `175.0`、細骨材① `429`、細骨材② `351`、細骨材③ 空、粗骨材① `960`、粗骨材② 空、粗骨材③ 空、混和剤① `3.80`、混和剤② 空、混和剤③ 空。
- 水セメント比(RULE-005): 175.0 / 380 = 0.46052631…、x100 = 46.052631… → `46.1`。
- 水結合材比(RULE-006): 混和材の合計 = 30(列1)+0(列2 null)= 30 ≠ 0。割る数 = 380 + 30 = 410。175.0 / 410 = 0.42682926…、x100 = 42.682926… → `42.7`。
- 細骨材率 `46.0`。
- 印字値: `No.`=`2`、納入年月日 `2026年12月2日`、宛先 `試験土木株式会社 殿`、製造会社名・工場名 `架空生コンクリート株式会社　架空工場`、納入場所 `試験川護岸工事`、運搬車番号 `263`、発 `10:35`、着 空、納入容積 `2.00 m³`、累計 `4.00 m³`、呼び方: `早強`/`24`/`12`/`20`/`H`。備考 `配合の種別: 標準配合` と 空。
- 既定 PDF 名: `納入書_2026-12-02_003-01_2.pdf`。

補足(水結合材比と丸めの境界): A01808(12/01 002-01)は水 165.0、セメント 270 → 165.0/270x100 = 61.111… → `61.1`、混和材なし → 水結合材比は空欄。

## 7. 出荷指示配合値との関係
納入書の配合表・水セメント比・水結合材比はいずれも `M_HAIGO_TANNI.TANNI_RYO`(配合計画値)で、`T_YOTEI_SHIJI`(予定ごとの出荷指示配合値)は使わない。サンプルの 12/01 001-01(A04163)は指示値が水 173.0・細骨材① 335 だが、納入書は計画値 172.0・337 を出す(Smp:221-237 と ND:135-168 の比較)。

## 8. BUSINESS_RULES.md との対応と食い違い
- RULE-004、RULE-005、RULE-006、RULE-023〜027、RULE-087、RULE-090〜092、RULE-102、RULE-124、RULE-126、RULE-150、RULE-151、RULE-174、RULE-178〜182 はソースと一致(式・桁・文字列)。
- 食い違い(ソース優先):
  1. RULE-040 の例「Table inner width 622(right-left-120)」: A5 ちょうどの `kami` では `right-left-120 = 792-35-120 = 637`(`YOBIKATA_WARIAI` の合計 637 と一致し、割合は等倍)。622 になる前提(幅 757 でない)はソースに出てこない。
  2. RULE-039 は「縮小の下限は NL 内で未使用・縮小ループは別ファイル」と書くが、縮小処理は `ChohyoHojo.DrawMoji`(CH:28)にあり下限 `FONT_SIZE_MIN`(5)は `NP:320` から渡されて使われる。`MojiHabaMitsumori` は定義のみで納入書の経路から呼ばれていない。
  3. RULE-090 の「複数行なら最初の行」: キーが主キーなので `SQL-1` は最大 1 行(複数行は DB 制約上起きない)。
  4. RULE-124 の「build 失敗時の英訳 `Failed to create delivery note`」の原文は `納入書の作成に失敗しました。\n` + `ex.Message`(5.3)。

## 9. 未確定
1. 実際の `e.PageBounds`(A5 横を選んだときの値)は .NET/プリンターが決める。ソースにあるのは `827x583` の定数だけ。4.2 は `kami=(0,0,827,583)` を仮定した展開値で、他の値のときの座標は 4.6 の式による。
2. プリンターに A5 がない場合(`SetYoshi` が何も変えない)、実際の用紙とページ範囲の挙動(`Naka` は用紙が A5 より小さければその範囲で再計算され、はみ出す可能性)。
3. `PrintDocument.PrinterSettings` が既定プリンターなしのとき(`InvalidPrinterException` を `SetYoshi` が握りつぶす)の `PageBounds`。
4. `DrawMoji` で 5pt に縮小しても入らない文字が、枠の外にはみ出して描かれるか切られるか(`GenericTypographic` の既定 `FormatFlags` に依存し、ソースでは `NoWrap` を足すだけ。省略記号なし)。
5. 値に改行(`\n`)を含む `M_HAIGO.BIKO`・`GENBA_MEI` などの描画(`NoWrap` 指定下の改行の扱いは .NET に依存)。
6. 印刷時の `HoseiGenten` による `TranslateTransform(-HardMargin)` の結果は、プリンターの `HardMargin` に依存し数値はソースにない。PDF(Microsoft Print to PDF)のときの `HardMarginX/Y` の値。
7. `GamenFont.Tekiyo` による実行時のフォーム部品の拡大後の位置・サイズ(14pt/9pt のスケールは `AutoScaleMode.Font` で実行時に決まる。5.2 は設計値のみ)。ウィンドウは最大化なので `OsameruSagyoRyoiki` は何もしない(GF:94-97)。
8. `btnPdf_Click` 内の `SaveFileDialog.ShowDialog`、`ShutsuryokuPdf` の `Path.GetFullPath`(`ArgumentException`/`NotSupportedException`/`PathTooLongException` など)、`btnInsatsu` の `Print()` が送出するその他の例外は、catch 対象外で未処理(WinForms 既定のハンドラー処理。`Program.cs` の全体ハンドラーの有無は未確認)。
9. `NonyushoData.Kumitate` の `Atesaki` は `SekoshaMei` が空でも `" 殿"`(先頭スペース付き)になる。仕様として意図されたものか不明(ソースにコメントなし)。
10. 累計(`KeisanRuikei`)のコメントは「同じ契約・同じ配合」と書く(ND:93、172-174)が、実装は「同じ予定(出荷日・出荷No・枝番)」の全伝票で、契約・配合の比較はしない(予定が契約・配合を決める設計。SK:222-224、Smp:241-243)。
11. `NonyushoData.Biko` の 1 行目 `配合の種別: 標準配合` は固定。配合に標準以外の種別があるかはソース上不明(RULE-178 も同じ指摘)。
12. `HAIGO_RETSU` から除いた計の列(7・11)は `keikaku` に値が入らないはずだが、使用ビンの区分が不正なデータが入ったときの挙動は `GetBinRetsu` が除外するのみ(納入書では表示されない)。
13. `FormatNonyuBi` の `d.ToString("yyyy年M月d日", Invariant)`: 書式文字列中の `年`・`月`・`日` がリテラルとして出力される前提(.NET の書式規則による。ソースに期待値なし。例 `2026年12月1日` は手計算)。
