# Data Objects — legacy-shukka

## M_KEIYAKU (table)
Source: `src/LegacyShukka/Common/DbInit.cs:45`

| Field | Type | Note |
|---|---|---|
| KEIYAKU_CD | TEXT PK |  |
| SEKOSHA_MEI | TEXT |  |
| GENBA_MEI | TEXT |  |
| GENBA_JUSHO | TEXT |  |
| TEL | TEXT |  |
| BIKO | TEXT |  |

Used by: Contract master field validation, New versus update decided by screen state, with duplicate guard, Contract deletion blocked when in use, Contract combo list definition, Code format validation

## M_HAIGO (table)
Source: `src/LegacyShukka/Common/DbInit.cs:54`

| Field | Type | Note |
|---|---|---|
| HAIGO_NO | TEXT PK |  |
| YOBIKATA | TEXT |  |
| YOBI_KYODO | INTEGER |  |
| SLUMP | INTEGER |  |
| SAIDAI_SUNPO | INTEGER |  |
| CEMENT_SHURUI | TEXT |  |
| YOSEKI_WARIMASHI | TEXT (exact decimal) |  |
| BIKO | TEXT |  |
| SAIKOTSUZAI_RITSU | TEXT (exact decimal) |  |

Used by: Mix header field validation, Default volume surcharge for a new mix, New mix cannot overwrite an existing mix number, Mix deletion guard and cascade, Mix design combo list definition, Concrete symbol and cement symbol from the product name, Volume markup as precondition for ordering-based calculations, Water-cement ratio, Water-binder ratio

## M_BIN (table)
Source: `src/LegacyShukka/Common/DbInit.cs:67`

| Field | Type | Note |
|---|---|---|
| BIN_NO | INTEGER PK (1-13) |  |
| ZAIRYO_KBN | INTEGER (1-6) |  |
| ZAIRYO_MEI | TEXT |  |
| KEIRYO_KETA | INTEGER (0-4) |  |
| SHIYO_FLG | INTEGER |  |
| BIN_KIGO | TEXT |  |

Used by: Material bins: category and measurement decimals, Bin save: new versus edit (upsert), Bin number range 1-13, Bin symbol format and case-insensitive uniqueness, Measurement decimal places 0-4, Maximum bins per material category, Bins in use cannot be deleted, Bin in-use flag (soft retire), Bin list shows only in-use bins; use flag and category labels, Assign bin symbols by material category sequence

## M_HAIGO_TANNI (table)
Source: `src/LegacyShukka/Common/DbInit.cs:77`

| Field | Type | Note |
|---|---|---|
| HAIGO_NO | TEXT |  |
| BIN_NO | INTEGER |  |
| HAIGO_RYO | TEXT (user-entered unit quantity) |  |
| TANNI_RYO | TEXT (computed unit quantity kg/m3) |  |
| KONGO_HIRITSU | TEXT (blend ratio %) |  |

Used by: Unit-quantity rows persisted per in-use bin, Distribute unit quantity by blend ratio per material class, Ratios must total 100 per material class, Legacy per-bin unit amount becomes the mix-design input amount, Blank out a zero mix ratio, Unit-quantity grid row validation (ratio and quantity), Planned mix quantities mapped to columns and printed

## T_YOTEI (table, shipment plan)
Source: `src/LegacyShukka/Common/DbInit.cs:87`

| Field | Type | Note |
|---|---|---|
| SHUKKA_BI | TEXT PK part (yyyy-MM-dd) |  |
| SHUKKA_NO | INTEGER PK part |  |
| EDABAN | INTEGER PK part |  |
| KEIYAKU_CD | TEXT |  |
| HAIGO_NO | TEXT |  |
| YOTEI_SURYO | TEXT (exact decimal) |  |
| KAISHI_JIKOKU | TEXT HH:mm |  |
| BIKO | TEXT |  |

Used by: Shipment plan key auto-assignment (shipment no / branch no), No duplicate plan for same date, contract and mix, Planned quantity validation, Registration input validation set, Registered plan key fields are immutable, Plan with shipment results cannot be deleted, New slip requires a plan on the selected shipping date, Slip inherits contract and mix design from the plan, Attach each slip to a plan (parent) or create one, Merge duplicate old plans with same date/contract/mix

## T_YOTEI_SHIJI (table, instructed mix)
Source: `src/LegacyShukka/Common/DbInit.cs:100`

| Field | Type | Note |
|---|---|---|
| SHUKKA_BI | TEXT |  |
| SHUKKA_NO | INTEGER |  |
| EDABAN | INTEGER |  |
| BIN_NO | INTEGER |  |
| SHIJI_RYO | TEXT (exact decimal) |  |

Used by: Planned and instructed mix values with fallback, Forward calculation: plan value to setting value, Plan with shipment results cannot be deleted

## T_JISSEKI (table, shipment result / delivery slip)
Source: `src/LegacyShukka/Common/DbInit.cs:111`

| Field | Type | Note |
|---|---|---|
| SHUKKA_BI | TEXT PK part |  |
| SHUKKA_NO | INTEGER PK part |  |
| EDABAN | INTEGER PK part |  |
| RUIKEI_DAISU | INTEGER PK part (cumulative vehicle count = slip No) |  |
| KEIYAKU_CD | TEXT |  |
| HAIGO_NO | TEXT |  |
| SHA_BAN | TEXT |  |
| SEIZO_RYO | TEXT (exact decimal) |  |
| HATSU_JIKOKU | TEXT HH:mm |  |
| TOJITSU_RUIKEI_DAISU | INTEGER (daily cumulative ticket number, backfilled) |  |

Used by: Shipment slip input validation, Production volume must be greater than zero, Slip number and cumulative count assignment, Slip inherits contract and mix design from the plan, Slip save mode and confirmation, Slip deletion guard and confirmation, Backfill daily cumulative ticket number, Delivery slip numbering (cumulative vehicles) and daily sequence, Slip number derived from cumulative vehicle count, Shipment record cannot be deleted while dynamic-load batches exist, Editing a shipment record updates only vehicle, production amount, departure ti…, Cumulative delivery volume (Ruikei), Cannot clear a mix-table quantity of a mix with shipment results, Slip must exist in shipment results

## T_DOKAJU (table, dynamic-load batch x bin row)
Source: `src/LegacyShukka/Common/DbInit.cs:128`

| Field | Type | Note |
|---|---|---|
| SHUKKA_BI | TEXT |  |
| SHUKKA_NO | INTEGER |  |
| EDABAN | INTEGER |  |
| RUIKEI_DAISU | INTEGER |  |
| BATCH_NO | INTEGER (per-slip batch number) |  |
| BIN_NO | INTEGER |  |
| RUIKEI_BATCH_NO | INTEGER (daily cumulative batch no) |  |
| KEIRYO_JIKOKU | TEXT HH:mm |  |
| NERI_RYO | TEXT (kneading volume m3) |  |
| SETTEI_CHI | TEXT |  |
| KEIRYO_CHI | TEXT |  |
| HYOMENSUI_RITSU | TEXT (surface water %, aggregates only) |  |

Used by: Batch record for dynamic-load weighing, Batch registration requires existing shipment record and unique batch number, Daily cumulative batch number must be unique within shipment date, Batch save is replace-all of bin rows with batch-level values, Next batch number sequences, Batch kneading amount is taken as the numerically largest value, Renumber legacy batch numbers into per-ticket batch numbers, Migrate dynamic load records only for surviving slips, Detail rows saved only when set value is filled, Batch delete guard, Reverse calculation from measured weights, Batch totals and per-batch rows

## M_SETTEI (table, settings key/value)
Source: `src/LegacyShukka/Common/DbInit.cs:144`

| Field | Type | Note |
|---|---|---|
| SETTEI_KEY | TEXT PK |  |
| SETTEI_CHI | TEXT |  |
| BIKO | TEXT |  |

Used by: Default plant name setting, Maker name composed from company and plant, Settings are saved on preview, Pass/fail judgment threshold must be a non-negative decimal, Difference percentage decimal places limited to 0-2, Pass/fail tolerance per material category

## YoteiKey (record)
Source: `src/LegacyShukka/Common/ShukkaKey.cs:14`

| Field | Type | Note |
|---|---|---|
| ShukkaBi | string yyyy-MM-dd |  |
| ShukkaNo | int 1-999 |  |
| Edaban | int 1-99 |  |

Used by: Shipment key format and parsing (date + No 001 + branch 01), Shipment plan key auto-assignment (shipment no / branch no), Reassign shipment No and branch No, Registered plan key fields are immutable, Voucher selection by shipping date and prefix-matched shipping number, Shipping No range format and prefix comparison

## DenpyoKey (record)
Source: `src/LegacyShukka/Common/ShukkaKey.cs:82`

| Field | Type | Note |
|---|---|---|
| ShukkaBi | string |  |
| ShukkaNo | int |  |
| Edaban | int |  |
| RuikeiDaisu | int |  |

Used by: Shipment key format and parsing (date + No 001 + branch 01), Slip number and cumulative count assignment, Renumber slip cumulative vehicle count within plan, Delivery note printing requires a selected slip, Batch registration requires existing shipment record and unique batch number

## BinData (FrmBin DTO)
Source: `src/LegacyShukka/Master/FrmBin.Db.cs:19`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| ZairyoKbn | int |  |
| ZairyoMei | string |  |
| KeiryoKeta | int |  |
| IsShiyo | bool |  |
| BinKigo | string |  |

Used by: Bin save: new versus edit (upsert), Confirmation when reducing decimal places of a bin in use, Warning when reducing decimal places of a bin in use, New bin must not overwrite an existing bin number, Bin registration mode lifecycle (new vs update), Required fields and field limits

## HaigoData (FrmHaigo DTO)
Source: `src/LegacyShukka/Master/FrmHaigo.cs:48`

| Field | Type | Note |
|---|---|---|
| HaigoNo | string |  |
| Yobikata | string |  |
| YobiKyodo | int? |  |
| Slump | int? |  |
| SaidaiSunpo | int? |  |
| CementShurui | string |  |
| YosekiWarimashi | decimal |  |
| Biko | string |  |
| SaikotsuzaiRitsu | decimal? |  |

Used by: Mix header field validation, Default volume surcharge for a new mix, Recipe save: new versus edit (upsert), Registration requires a consistent 'reflect to unit quantity' result

## TanniGyo (FrmHaigo unit-quantity grid row)
Source: `src/LegacyShukka/Master/FrmHaigo.Db.cs:17`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| ZairyoKbn | int |  |
| Keta | int |  |
| Hiritsu | decimal? (KONGO_HIRITSU) |  |
| HaigoRyo | decimal? (input quantity) |  |
| TanniRyo | decimal? (assumed from HaneiKekka; field after line 30 not… |  |

Used by: Unit-quantity grid row validation (ratio and quantity), Unit-quantity rows persisted per in-use bin, Mix-table column labels packed by material class, Recipe save: new versus edit (upsert), Cannot blank a unit quantity for a recipe with shipment results

## KeiyakuData (FrmKeiyaku DTO)
Source: `src/LegacyShukka/Master/FrmKeiyaku.cs:25`

| Field | Type | Note |
|---|---|---|
| KeiyakuCd | string |  |
| SekoshaMei | string |  |
| GenbaMei | string |  |
| GenbaJusho | string |  |
| Tel | string |  |
| Biko | string |  |

Used by: Contract master field validation, New versus update decided by screen state, with duplicate guard

## YoteiData (FrmYotei DTO)
Source: `src/LegacyShukka/Shukka/FrmYotei.cs:33`

| Field | Type | Note |
|---|---|---|
| Key | YoteiKey? (null = new) |  |
| ShukkaBi | string |  |
| KeiyakuCd | string |  |
| HaigoNo | string |  |
| YoteiSuryo | decimal |  |
| KaishiJikoku | string |  |
| Biko | string |  |

Used by: Registration input validation set, Planned quantity validation, Shipment plan key auto-assignment (shipment no / branch no), No duplicate plan for same date, contract and mix, Default displayed shipping date

## JissekiData (FrmJisseki DTO)
Source: `src/LegacyShukka/Shukka/FrmJisseki.cs:43`

| Field | Type | Note |
|---|---|---|
| Yotei | YoteiKey |  |
| RuikeiDaisu | int |  |
| ShaBan | string |  |
| SeizoRyo | decimal |  |
| HatsuJikoku | string |  |
| Key | DenpyoKey (computed) |  |

Used by: Shipment slip input validation, Production volume must be greater than zero, Slip save mode and confirmation, Slip number and cumulative count assignment

## BatchData (FrmDokaju DTO)
Source: `src/LegacyShukka/Shukka/FrmDokaju.cs:58`

| Field | Type | Note |
|---|---|---|
| Key | DenpyoKey? |  |
| BatchNo | int |  |
| RuikeiBatchNo | int |  |
| KeiryoJikoku | string HH:mm |  |
| NeriRyo | decimal |  |

Used by: Batch header field validation, Batch edit and new-entry lifecycle, Daily cumulative batch number must be unique within shipment date, New batch requires a shipment record

## DokajuGyo (FrmDokaju grid row DTO)
Source: `src/LegacyShukka/Shukka/FrmDokaju.cs:45`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| SetteiChi | decimal |  |
| KeiryoChi | decimal |  |
| HyomensuiRitsu | decimal? |  |

Used by: Per-bin weighing row validation, Surface water rate only for aggregates, Detail rows saved only when set value is filled, Batch save is replace-all of bin rows with batch-level values

## BatchYomikomi (record, private)
Source: `src/LegacyShukka/Shukka/FrmDokaju.cs:364`

| Field | Type | Note |
|---|---|---|
| RuikeiBatchNo | int? |  |
| KeiryoJikoku | string |  |
| NeriRyo | decimal? |  |
| Meisai | DataTable |  |

Used by: Batch bin lines show active bins plus registered bins, Batch kneading amount is taken as the numerically largest value

## HaneiNyuryoku (record)
Source: `src/LegacyShukka/Master/HaigoHanei.cs:18`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| ZairyoKbn | int |  |
| Keta | int |  |
| Hiritsu | decimal? |  |
| HaigoRyo | decimal? |  |

Used by: Distribute unit quantity by blend ratio per material class, Ratios must total 100 per material class, Classes without ratios or quantities pass through or blank, Unit quantity [A]/[B] calculation

## HaneiKekka (record)
Source: `src/LegacyShukka/Master/HaigoHanei.cs:21`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| TanniRyo | decimal? |  |

Used by: Distribute unit quantity by blend ratio per material class, Unit-quantity rows persisted per in-use bin, Registration requires a consistent 'reflect to unit quantity' result

## HaneiHenko (record)
Source: `src/LegacyShukka/Master/HaigoHanei.cs:24`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| Mae | decimal? (displayed before) |  |
| Ato | decimal? (reflected result) |  |

Used by: Confirm before reflecting changes values the user did not type, Confirm rows whose displayed quantity would change to a non-entered value

## BinJoho (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:17`

| Field | Type | Note |
|---|---|---|
| BinNo | int 1-13 |  |
| ZairyoKbn | int 1-6 |  |
| ZairyoMei | string |  |
| KeiryoKeta | int |  |
| Shiyo | bool |  |
| BinKigo | string |  |

Used by: Bin to report column mapping and 15-column layout, Columns included in calculation, Warnings for bins with values not shown on the report, Planned mix quantities mapped to columns and printed, Maker name composed from company and plant

## BinRetsuTaio (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:24`

| Field | Type | Note |
|---|---|---|
| Retsu | IReadOnlyDictionary<int,int> |  |
| AfureBinNo | IReadOnlyList<int> |  |

Used by: Bin to report column mapping and 15-column layout, Warnings for bins with values not shown on the report

## HaigoTanniJoho (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:32`

| Field | Type | Note |
|---|---|---|
| BinNo | int |  |
| TanniRyo | decimal? |  |
| ShijiRyo | decimal? = null |  |

Used by: Planned and instructed mix values with fallback, Forward calculation: plan value to setting value, Planned mix quantities mapped to columns and printed

## DokajuJoho (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:44`

| Field | Type | Note |
|---|---|---|
| BatchNo | int |  |
| BinNo | int |  |
| NeriRyo | decimal? |  |
| SetteiChi | decimal? |  |
| KeiryoChi | decimal? |  |
| HyomensuiRitsu | decimal? |  |
| KeiryoJikoku | string |  |

Used by: Batch totals and per-batch rows, Forward surface-water correction (aggregate and water), Reverse surface-water correction (aggregate and water), Reverse calculation from measured weights, Judgement: average unit quantity B vs A and pass/fail

## TanniryoHeader (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:61`

| Field | Type | Note |
|---|---|---|
| ShukkaBi | string |  |
| ShukkaNo | string |  |
| SekoshaMei | string |  |
| GenbaMei | string |  |
| HaigoNo | string |  |
| Yobikata | string |  |
| ShaBan | string |  |
| SeizoRyo | decimal? |  |
| RuikeiDaisu | int? |  |
| HatsuJikoku | string |  |
| YosekiWarimashi | decimal? |  |

Used by: Header content and numeric precision, Volume markup as precondition for ordering-based calculations, Slip number derived from cumulative vehicle count, Shipment date display format

## TanniryoNyuryoku (record, calc input)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:87`

| Field | Type | Note |
|---|---|---|
| Header | TanniryoHeader |  |
| Bins | IReadOnlyList<BinJoho> |  |
| HaigoTanni | IReadOnlyList<HaigoTanniJoho> |  |
| Dokaju | IReadOnlyList<DokajuJoho> |  |
| HanteiKijun | IReadOnlyDictionary<int,decimal> |  |
| GosaInjiKeta | int |  |

Used by: Forward calculation: plan value to setting value, Reverse calculation from measured weights, Judgement: average unit quantity B vs A and pass/fail, Pass/fail tolerance per material category, Missing shipping record

## TanniryoRetsuJoho (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:106`

| Field | Type | Note |
|---|---|---|
| Index | int 0-14 |  |
| BinNo | int? |  |
| ZairyoKbn | int |  |
| Midashi | string |  |
| IsKei | bool |  |
| Shiyo | bool |  |
| KeiryoKeta | int |  |
| BinKigo | string |  |

Used by: Bin to report column mapping and 15-column layout, Aggregate merging by class and compliance row display, Column width: even split capped at maximum

## TanniryoKetsugo (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:122`

| Field | Type | Note |
|---|---|---|
| Kaishi | int |  |
| Su | int |  |
| KeiRetsu | int |  |

Used by: Aggregate merging by class and compliance row display, Row blocks: grouping of same-kind rows with difference, criteria and verdict me…

## TanniryoBatchGyo (record)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:130`

| Field | Type | Note |
|---|---|---|
| BatchNo | int |  |
| NeriRyo | decimal? |  |
| Atai | IReadOnlyList<decimal?> (15) |  |

Used by: Batch totals and per-batch rows, Reverse mix value as volume-weighted average over batches, Forward surface-water correction (aggregate and water)

## TanniryoGyoShubetsu (enum, 22 row kinds)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:135`

| Field | Type | Note |
|---|---|---|
| HaigoKeikakuChi..SetteiTanni | forward rows (10) |  |
| TanniA..Hantei | judgement rows (7) |  |
| GyakuYoryoHenko..GyakusanHaigoChi | reverse rows (6) |  |

Used by: Heading repetition rule and row separator hierarchy, Row blocks: grouping of same-kind rows with difference, criteria and verdict me…, Judgment criteria row printed only on request, Printed row scaling: digit counts and units

## TanniryoInjiGyo (record, print row)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:202`

| Field | Type | Note |
|---|---|---|
| Shubetsu | TanniryoGyoShubetsu |  |
| Daimidashi | string |  |
| Shomidashi | string |  |
| BatchNo | int? |  |
| Atai | IReadOnlyList<string?> |  |
| Tanni | string |  |
| IsKetsugo | bool |  |

Used by: Difference and pass/fail display format, Fail judgment is highlighted in bold with a box, Printed row scaling: digit counts and units, Heading repetition rule and row separator hierarchy, Percent-difference display decimals

## TanniryoKekka (class, calc result)
Source: `src/LegacyShukka/Report/TanniryoModel.cs:217`

| Field | Type | Note |
|---|---|---|
| Header | TanniryoHeader |  |
| Retsu | IReadOnlyList<TanniryoRetsuJoho> |  |
| BatchJikoku | IReadOnlyList<string> |  |
| HaigoKeikakuChi/ShukkaShijiChi/YosekiHosho/JunsanMarume/TanniA/KeiryoKei/TanniB… | IReadOnlyList<decimal?> (15) |  |
| HyomensuiRitsu/HyomensuiHoseiChi/HyomensuiHosei/YoryoHenko/JunsanSetteiChi/Sett… | IReadOnlyList<TanniryoBatchGyo> |  |
| Gohi | IReadOnlyList<bool?> |  |
| GosaInjiKeta | int |  |
| Keikoku | IReadOnlyList<string> |  |

Used by: Forward calculation: plan value to setting value, Judgement: average unit quantity B vs A and pass/fail, Reverse mix value as volume-weighted average over batches, Warnings for bins with values not shown on the report, Print and PDF only when the note was built, Vertical shrink of row height and font to fit one page

## JunsanKekka / GyakusanKekka (private records)
Source: `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:13`

| Field | Type | Note |
|---|---|---|
| YosekiHosho/Marume | decimal?[] (15) |  |
| HyomensuiHoseiChi/HyomensuiHosei/YoryoHenko/SetteiChi/SetteiTanni | IReadOnlyList<TanniryoBatchGyo> |  |
| GyakusanKekka (line 23): YoryoHenko..Marume2 batch rows, HaigoChi decimal?[] | IReadOnlyList<TanniryoBatchGyo> |  |

Used by: Forward calculation: plan value to setting value, Reverse calculation from measured weights, Forward surface-water correction (aggregate and water), Reverse surface-water correction (aggregate and water)

## TanniryoGyoIchi (record, TanniryoLayout.cs)
Source: `src/LegacyShukka/Report/TanniryoLayout.cs:14`

| Field | Type | Note |
|---|---|---|
| GyoNo | int |  |
| BlockNo | int |  |
| BlockNaiNo | int |  |
| PageNo | int |  |
| Top | float |  |
| Takasa | float |  |

Used by: Pagination: keep blocks together, split oversized blocks, Vertical shrink of row height and font to fit one page, Row blocks: grouping of same-kind rows with difference, criteria and verdict me…

## NonyushoRuikeiGyo (record)
Source: `src/LegacyShukka/Report/NonyushoData.cs:13`

| Field | Type | Note |
|---|---|---|
| RuikeiDaisu | int |  |
| HatsuJikoku | string |  |
| SeizoRyo | decimal? |  |

Used by: Cumulative delivery volume (Ruikei), Volume units appended to delivered and cumulative volume

## NonyushoHaigoRetsu (record)
Source: `src/LegacyShukka/Report/NonyushoData.cs:18`

| Field | Type | Note |
|---|---|---|
| Midashi | string |  |
| Atai | string |  |

Used by: Planned mix quantities mapped to columns and printed, Mix designation split into five proportional columns, Mix table columns divided equally, remarks split by line count

## NonyushoNyuryoku (record, delivery-note input)
Source: `src/LegacyShukka/Report/NonyushoData.cs:24`

| Field | Type | Note |
|---|---|---|
| DenpyoNo | string |  |
| ShukkaBi | string |  |
| SekoshaMei | string |  |
| GenbaMei | string |  |
| ShaBan | string |  |
| HatsuJikoku | string |  |
| SeizoRyo | decimal? |  |
| Ruikei | decimal? |  |
| Yobikata | string |  |
| YobiKyodo | int? |  |
| Slump | int? |  |
| SaidaiSunpo | int? |  |
| SaikotsuzaiRitsu | decimal? |  |
| HaigoBiko | string |  |
| Bins | IReadOnlyList<BinJoho> |  |
| HaigoTanni | IReadOnlyList<HaigoTanniJoho> |  |
| KaishaMei | string |  |
| KojoMei | string |  |

Used by: Delivery slip fixed content and ordering, Delivery slip header, remarks and blank fields, Maker name composed from company and plant, Concrete symbol and cement symbol from the product name, Water-cement ratio, Water-binder ratio, Cumulative delivery volume (Ruikei)

## NonyushoData (class, built slip)
Source: `src/LegacyShukka/Report/NonyushoData.cs:48`

| Field | Type | Note |
|---|---|---|
| (printable string cells; members not read in detail) | string |  |

Used by: Delivery slip fixed content and ordering, Print and PDF only when the note was built, Delivery slip header, remarks and blank fields

## NonyushoSeru (record) and NonyushoMojiShurui (enum)
Source: `src/LegacyShukka/Report/NonyushoLayout.cs:28`

| Field | Type | Note |
|---|---|---|
| Rect | RectangleF (1/100 inch) |  |
| Moji | string |  |
| Shurui | NonyushoMojiShurui {Title, Atesaki, Komoku, Midashi, Atai} |  |
| Yoko | StringAlignment |  |
| IsWaku | bool |  |

Used by: Paper fit: A5 landscape clamp and margins, Text width estimate and font size floor, Shrink-to-fit text with minimum font size, Delivery note paper and page format

## NonyushoPdfKekka (record)
Source: `src/LegacyShukka/Report/NonyushoPrint.cs:12`

| Field | Type | Note |
|---|---|---|
| IsSeiko | bool |  |
| Message | string |  |

Used by: PDF output preconditions and result messages, Safe PDF write via temp file, wait, and replace, PDF completion detection and timeout, PDF export flow and overwrite confirmation

## IkoYotei (private class, migration)
Source: `src/LegacyShukka/Common/DbInitIkoKey.cs:31`

| Field | Type | Note |
|---|---|---|
| YoteiNo | long? |  |
| ShukkaBi | string |  |
| KeiyakuCd | string |  |
| HaigoNo | string |  |
| YoteiSuryo | object? |  |
| KaishiJikoku | string |  |
| Biko | string |  |
| Junban | int |  |
| Denpyo | List<DataRow> |  |
| Key | YoteiKey? |  |

Used by: Detect legacy-key tables requiring migration, Attach each slip to a plan (parent) or create one, Merge duplicate old plans with same date/contract/mix, Reassign shipment No and branch No, Renumber slip cumulative vehicle count within plan, Migrate dynamic load records only for surviving slips

## ZairyoKbn (static code set 1-6)
Source: `src/LegacyShukka/Common/ZairyoKbn.cs:6`

| Field | Type | Note |
|---|---|---|
| 1 cement, 2 admixture (konwazai), 3 water, 4 fine aggregate, 5 coarse aggregate… | int code |  |

Used by: Material category code set (1-6) with names and bin symbols, Surface water rate only for aggregates, Maximum bins per material category, Pass/fail judgment tolerance per material category
