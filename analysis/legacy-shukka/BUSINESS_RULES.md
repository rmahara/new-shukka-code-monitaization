# Business Rules — legacy-shukka

At extraction: 188 confirmed rules (17 P0); later steps may add or correct rules below. Each citation was checked by a second agent that read the cited lines; 3 candidate rules were refuted and left out. Extraction depth: standard; 340 agents. Estimated before the run: Standard 170 to 1180 agents (about 2.7M to 18.9M tokens); Thorough 230 to 2470 agents (about 3.7M to 39.5M tokens), from mostly plumbing to very dense business logic.

| ID | Name | Category | Priority | Source | Confidence |
|---|---|---|---|---|---|
| RULE-001 | Slip number and cumulative count assignment | Calculation | P0 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:337-355` | Medium |
| RULE-002 | Half-up (away from zero) rounding | Calculation | P0 | `legacy/legacy-shukka/src/LegacyShukka/Common/Marume.cs:15-33` | High |
| RULE-003 | Distribute unit quantity by blend ratio per material class | Calculation | P0 | `src/LegacyShukka/Master/HaigoHanei.cs:101-128` | Medium |
| RULE-004 | Cumulative delivery volume (Ruikei) | Calculation | P0 | `src/LegacyShukka/Report/NonyushoData.cs:231-248` | High |
| RULE-005 | Water-cement ratio | Calculation | P0 | `src/LegacyShukka/Report/NonyushoData.cs:250-260` | High |
| RULE-006 | Water-binder ratio | Calculation | P0 | `src/LegacyShukka/Report/NonyushoData.cs:262-280` | High |
| RULE-007 | Forward surface-water correction (aggregate and water) | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:114-135` | Medium |
| RULE-008 | Reverse calculation from measured weights | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:149-187` | Medium |
| RULE-009 | Reverse mix value as volume-weighted average over batches | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:219-232` | High |
| RULE-010 | Forward calculation: plan value to setting value | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:56-107` | Medium |
| RULE-011 | Unit quantity [A]/[B] calculation | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.cs:507-548` | High |
| RULE-012 | Judgement: average unit quantity B vs A and pass/fail | Calculation | P0 | `src/LegacyShukka/Report/TanniryoCalc.cs:565-588` | Medium |
| RULE-013 | Shipment plan key auto-assignment (shipment no / branch no) | Calculation | P1 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:448-479` | Medium |
| RULE-014 | Code lookup: exact match first, then case-insensitive, trimmed | Calculation | P1 | `src/LegacyShukka/Common/CodeComboRendo.cs:94-175` | High |
| RULE-015 | Reading decimals from DB tolerates text, blank and legacy numerics | Calculation | P1 | `src/LegacyShukka/Common/DbAccess.cs:207-224` | High |
| RULE-016 | Legacy per-bin unit amount becomes the mix-design input amount | Calculation | P1 | `src/LegacyShukka/Common/DbInit.cs:169-173` | High |
| RULE-017 | Backfill daily cumulative ticket number | Calculation | P1 | `src/LegacyShukka/Common/DbInit.cs:192-212` | Medium |
| RULE-018 | Renumber legacy batch numbers into per-ticket batch numbers | Calculation | P1 | `src/LegacyShukka/Common/DbInit.cs:233-239` | Medium |
| RULE-019 | Merge duplicate old plans with same date/contract/mix | Calculation | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:145-161` | Medium |
| RULE-020 | Reassign shipment No and branch No | Calculation | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:163-182` | Medium |
| RULE-021 | Renumber slip cumulative vehicle count within plan | Calculation | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:184-217` | Medium |
| RULE-022 | Display decimal places never round stored values | Calculation | P1 | `src/LegacyShukka/Common/NyuryokuCheck.cs:103-143` | Medium |
| RULE-023 | Concrete symbol and cement symbol from the product name | Calculation | P1 | `src/LegacyShukka/Report/NonyushoData.cs:196-219` | High |
| RULE-024 | Planned mix quantities mapped to columns and printed | Calculation | P1 | `src/LegacyShukka/Report/NonyushoData.cs:282-324` | Medium |
| RULE-025 | Maker name composed from company and plant | Calculation | P1 | `src/LegacyShukka/Report/NonyushoLayout.cs:177-380` | High |
| RULE-026 | Volume units appended to delivered and cumulative volume | Calculation | P1 | `src/LegacyShukka/Report/NonyushoLayout.cs:268-387` | High |
| RULE-027 | Mix table columns divided equally, remarks split by line count | Calculation | P1 | `src/LegacyShukka/Report/NonyushoLayout.cs:301-349` | Medium |
| RULE-028 | Reverse surface-water correction (aggregate and water) | Calculation | P1 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:193-214` | High |
| RULE-029 | Batch totals and per-batch rows | Calculation | P1 | `src/LegacyShukka/Report/TanniryoCalc.cs:339-345` | High |
| RULE-030 | Column width: even split capped at maximum | Calculation | P1 | `src/LegacyShukka/Report/TanniryoLayout.cs:183-191` | High |
| RULE-031 | Vertical shrink of row height and font to fit one page | Calculation | P1 | `src/LegacyShukka/Report/TanniryoLayout.cs:193-198` | High |
| RULE-032 | Header content and numeric precision | Calculation | P1 | `src/LegacyShukka/Report/TanniryoPrint.cs:213-231` | Medium |
| RULE-033 | Next batch number sequences | Calculation | P1 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:103-117` | Medium |
| RULE-034 | Batch kneading amount is taken as the numerically largest value | Calculation | P1 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:79-85` | Medium |
| RULE-035 | Mix-table column labels packed by material class | Calculation | P2 | `Master/FrmHaigo.cs:470-490` | Medium |
| RULE-036 | Display helper: decimal text columns converted to decimal columns | Calculation | P2 | `src/LegacyShukka/Common/DbAccess.cs:230-252` | High |
| RULE-037 | Assign bin symbols by material category sequence | Calculation | P2 | `src/LegacyShukka/Common/DbInit.cs:245-257` | Medium |
| RULE-038 | Screen font scaling and grid sizing | Calculation | P2 | `src/LegacyShukka/Common/GamenFont.cs:11-87` | High |
| RULE-039 | Text width estimate and font size floor | Calculation | P2 | `src/LegacyShukka/Report/NonyushoLayout.cs:225-235` | Medium |
| RULE-040 | Mix designation split into five proportional columns | Calculation | P2 | `src/LegacyShukka/Report/NonyushoLayout.cs:281-298` | High |
| RULE-041 | Plan with shipment results cannot be deleted | Validation | P0 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:543-579` | High |
| RULE-042 | Recipe deletion guard and cascade | Validation | P0 | `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:201-232` | High |
| RULE-043 | Registration requires a consistent 'reflect to unit quantity' result | Validation | P0 | `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:74-103` | Medium |
| RULE-044 | Contract deletion blocked when in use | Validation | P0 | `src/LegacyShukka/Master/FrmKeiyaku.cs:120-149` | High |
| RULE-045 | Registration input validation set | Validation | P1 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:329-338` | Medium |
| RULE-046 | No duplicate plan for same date, contract and mix | Validation | P1 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:343-357` | Medium |
| RULE-047 | Planned quantity validation | Validation | P1 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:359-371` | High |
| RULE-048 | Cannot clear a mix-table quantity of a mix with shipment results | Validation | P1 | `Master/FrmHaigo.Db.cs:176-193` | Medium |
| RULE-049 | Mix header field validation | Validation | P1 | `Master/FrmHaigo.cs:315-387` | High |
| RULE-050 | New mix cannot overwrite an existing mix number | Validation | P1 | `Master/FrmHaigo.cs:328-341` | High |
| RULE-051 | Unit-quantity grid row validation (ratio and quantity) | Validation | P1 | `Master/FrmHaigo.cs:533-577` | High |
| RULE-052 | Confirm before reflecting changes values the user did not type | Validation | P1 | `Master/FrmHaigo.cs:650-679` | High |
| RULE-053 | Confirmation when reducing decimal places of a bin in use | Validation | P1 | `legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:110-127` | High |
| RULE-054 | Cannot blank a unit quantity for a recipe with shipment results | Validation | P1 | `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:171-199` | Medium |
| RULE-055 | New batch requires a shipment record | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:143-159` | High |
| RULE-056 | Batch header field validation | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:484-517` | High |
| RULE-057 | Per-bin weighing row validation | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:567-650` | High |
| RULE-058 | Slip deletion guard and confirmation | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:192-220` | Medium |
| RULE-059 | Shipment slip input validation | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:389-395` | Medium |
| RULE-060 | New slip requires a plan on the selected shipping date | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:397-410` | High |
| RULE-061 | Production volume must be greater than zero | Validation | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:412-424` | High |
| RULE-062 | Pass/fail judgment tolerance per material category | Validation | P1 | `legacy/legacy-shukka/src/LegacyShukka/Common/Settei.cs:90-122` | Medium |
| RULE-063 | Shipment key format and parsing (date + No 001 + branch 01) | Validation | P1 | `legacy/legacy-shukka/src/LegacyShukka/Common/ShukkaKey.cs:146-170` | High |
| RULE-064 | Surface water rate only for aggregates | Validation | P1 | `legacy/legacy-shukka/src/LegacyShukka/Common/ZairyoKbn.cs:47-51` | Medium |
| RULE-065 | Required and registered code check on save | Validation | P1 | `src/LegacyShukka/Common/CodeComboRendo.cs:125-150` | High |
| RULE-066 | Decimals stored as exact text; floating point rejected | Validation | P1 | `src/LegacyShukka/Common/DbAccess.cs:58-69` | Medium |
| RULE-067 | Count and existence checks treat no-row/NULL as zero | Validation | P1 | `src/LegacyShukka/Common/DbHojo.cs:15-51` | High |
| RULE-068 | Blank out a zero mix ratio | Validation | P1 | `src/LegacyShukka/Common/DbInitIko.cs:48-58` | High |
| RULE-069 | Migrate dynamic load records only for surviving slips | Validation | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:219-240` | High |
| RULE-070 | Combo selection required | Validation | P1 | `src/LegacyShukka/Common/GamenUtil.cs:132-140` | High |
| RULE-071 | Edit-grid numeric cell tolerance for unchanged values | Validation | P1 | `src/LegacyShukka/Common/GamenUtil.cs:210-236` | High |
| RULE-072 | Text length limit | Validation | P1 | `src/LegacyShukka/Common/GamenUtil.cs:61-73` | High |
| RULE-073 | Code format validation | Validation | P1 | `src/LegacyShukka/Common/GamenUtil.cs:75-87` | High |
| RULE-074 | Time validation | Validation | P1 | `src/LegacyShukka/Common/NyuryokuCheck.cs:18-19` | High |
| RULE-075 | Required-field check treats whitespace as empty | Validation | P1 | `src/LegacyShukka/Common/NyuryokuCheck.cs:24-28` | High |
| RULE-076 | Non-negative decimal digit limits | Validation | P1 | `src/LegacyShukka/Common/NyuryokuCheck.cs:36-52` | Medium |
| RULE-077 | Date validation with year range | Validation | P1 | `src/LegacyShukka/Common/NyuryokuCheck.cs:54-65` | High |
| RULE-078 | Bins in use cannot be deleted | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:127-156` | Medium |
| RULE-079 | Bin symbol format and case-insensitive uniqueness | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:245-258` | High |
| RULE-080 | Bin number range 1-13 | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:260-274` | High |
| RULE-081 | New bin must not overwrite an existing bin number | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:277-290` | Medium |
| RULE-082 | Measurement decimal places 0-4 | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:292-304` | High |
| RULE-083 | Maximum bins per material category | Validation | P1 | `src/LegacyShukka/Master/FrmBin.cs:93-99` | Medium |
| RULE-084 | Contract master field validation | Validation | P1 | `src/LegacyShukka/Master/FrmKeiyaku.cs:215-255` | Medium |
| RULE-085 | Ratios must total 100 per material class | Validation | P1 | `src/LegacyShukka/Master/HaigoHanei.cs:101-106` | Medium |
| RULE-086 | Confirm rows whose displayed quantity would change to a non-entered value | Validation | P1 | `src/LegacyShukka/Master/HaigoHanei.cs:34-48` | High |
| RULE-087 | PDF open guard: only .pdf files are opened after export | Validation | P1 | `src/LegacyShukka/Report/FrmNonyushoPreview.cs:173-194` | High |
| RULE-088 | Output condition validation order | Validation | P1 | `src/LegacyShukka/Report/FrmTanniryoJoken.cs:140-168` | High |
| RULE-089 | Shipping date range ordering | Validation | P1 | `src/LegacyShukka/Report/FrmTanniryoJoken.cs:145-149` | High |
| RULE-090 | Slip must exist in shipment results | Validation | P1 | `src/LegacyShukka/Report/NonyushoData.cs:132-169` | High |
| RULE-091 | PDF output preconditions and result messages | Validation | P1 | `src/LegacyShukka/Report/NonyushoPrint.cs:125-144` | High |
| RULE-092 | PDF save path must be a .pdf file | Validation | P1 | `src/LegacyShukka/Report/NonyushoPrint.cs:77-94` | High |
| RULE-093 | Columns included in calculation | Validation | P1 | `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:33-50` | High |
| RULE-094 | Volume markup as precondition for ordering-based calculations | Validation | P1 | `src/LegacyShukka/Report/TanniryoCalc.cs:352-354` | Medium |
| RULE-095 | Warnings for bins with values not shown on the report | Validation | P1 | `src/LegacyShukka/Report/TanniryoCalc.cs:398-443` | Medium |
| RULE-096 | Difference percentage decimal places limited to 0-2 | Validation | P1 | `src/LegacyShukka/Report/TanniryoJokenCheck.cs:10-53` | High |
| RULE-097 | Pass/fail judgment threshold must be a non-negative decimal | Validation | P1 | `src/LegacyShukka/Report/TanniryoJokenCheck.cs:16-36` | High |
| RULE-098 | Shipping No range format and prefix comparison | Validation | P1 | `src/LegacyShukka/Report/TanniryoJokenCheck.cs:74-101` | Medium |
| RULE-099 | Batch registration requires existing shipment record and unique batch number | Validation | P1 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:188-213` | Medium |
| RULE-100 | Daily cumulative batch number must be unique within shipment date | Validation | P1 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:202-212` | Medium |
| RULE-101 | Shipment record cannot be deleted while dynamic-load batches exist | Validation | P1 | `src/LegacyShukka/Shukka/FrmJisseki.Db.cs:132-169` | Medium |
| RULE-102 | Delivery note printing requires a selected slip | Validation | P2 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:150-161` | High |
| RULE-103 | Keep window inside the working area | Validation | P2 | `src/LegacyShukka/Common/GamenFont.cs:89-104` | High |
| RULE-104 | Required fields and field limits | Validation | P2 | `src/LegacyShukka/Master/FrmBin.cs:232-239` | High |
| RULE-105 | Missing shipping record | Validation | P2 | `src/LegacyShukka/Report/TanniryoCalc.cs:234-237` | High |
| RULE-106 | Shipment date display format | Validation | P2 | `src/LegacyShukka/Report/TanniryoPrint.cs:252-259` | High |
| RULE-107 | Mix deletion guard and cascade | Lifecycle | P0 | `Master/FrmHaigo.cs:190-219` | High |
| RULE-108 | Registered plan key fields are immutable | Lifecycle | P1 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:493-541` | High |
| RULE-109 | Unit-quantity rows persisted per in-use bin | Lifecycle | P1 | `Master/FrmHaigo.Db.cs:104-166` | Medium |
| RULE-110 | Bin save: new versus edit (upsert) | Lifecycle | P1 | `legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:80-108` | High |
| RULE-111 | Recipe save: new versus edit (upsert) | Lifecycle | P1 | `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:105-142` | High |
| RULE-112 | Batch edit and new-entry lifecycle | Lifecycle | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:197-222` | High |
| RULE-113 | Batch delete guard | Lifecycle | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:227-243` | High |
| RULE-114 | Slip save mode and confirmation | Lifecycle | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:163-190` | High |
| RULE-115 | Unregistered code keeps input but clears selection | Lifecycle | P1 | `src/LegacyShukka/Common/CodeComboRendo.cs:42-46` | High |
| RULE-116 | Atomic transaction with rollback on any failure | Lifecycle | P1 | `src/LegacyShukka/Common/DbAccess.cs:167-181` | Medium |
| RULE-117 | Database bootstrap with sample data only for a brand-new DB, all-or-nothing | Lifecycle | P1 | `src/LegacyShukka/Common/DbInit.cs:13-36` | High |
| RULE-118 | Convert REAL decimal columns to exact TEXT decimals | Lifecycle | P1 | `src/LegacyShukka/Common/DbInitIko.cs:19-118` | Medium |
| RULE-119 | Detect legacy-key tables requiring migration | Lifecycle | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:53-89` | High |
| RULE-120 | Bin in-use flag (soft retire) | Lifecycle | P1 | `src/LegacyShukka/Master/FrmBin.cs:198-227` | Medium |
| RULE-121 | Bin registration mode lifecycle (new vs update) | Lifecycle | P1 | `src/LegacyShukka/Master/FrmBin.cs:84-125` | High |
| RULE-122 | New versus update decided by screen state, with duplicate guard | Lifecycle | P1 | `src/LegacyShukka/Master/FrmKeiyaku.cs:90-118` | Medium |
| RULE-123 | Database auto-initialization at startup; abort on failure | Lifecycle | P1 | `src/LegacyShukka/Program.cs:23-33` | High |
| RULE-124 | Print and PDF only when the note was built | Lifecycle | P1 | `src/LegacyShukka/Report/FrmNonyushoPreview.cs:56-103` | High |
| RULE-125 | Calculate all slips up front; abort on failure | Lifecycle | P1 | `src/LegacyShukka/Report/FrmTanniryoPreview.cs:65-82` | High |
| RULE-126 | Safe PDF write via temp file, wait, and replace | Lifecycle | P1 | `src/LegacyShukka/Report/NonyushoPrint.cs:146-173` | High |
| RULE-127 | One slip per page set, continuation pages and page numbering | Lifecycle | P1 | `src/LegacyShukka/Report/TanniryoPrint.cs:95-134` | High |
| RULE-128 | Batch save is replace-all of bin rows with batch-level values | Lifecycle | P1 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:156-186` | High |
| RULE-129 | Editing a shipment record updates only vehicle, production amount, departure ti… | Lifecycle | P1 | `src/LegacyShukka/Shukka/FrmJisseki.Db.cs:80-109` | High |
| RULE-130 | Code field and combo stay in sync with a re-entrancy guard | Lifecycle | P2 | `src/LegacyShukka/Common/CodeComboRendo.cs:52-123` | High |
| RULE-131 | Add missing columns to older databases | Lifecycle | P2 | `src/LegacyShukka/Common/DbInit.cs:157-173` | High |
| RULE-132 | Default volume surcharge for a new mix | Policy | P1 | `Master/FrmHaigo.cs:260-274` | High |
| RULE-133 | Percent-difference display decimals | Policy | P1 | `legacy-shukka/src/LegacyShukka/Common/Settei.cs:88` | Medium |
| RULE-134 | Surface water rate only for aggregates | Policy | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:449-477` | High |
| RULE-135 | Slip inherits contract and mix design from the plan | Policy | P1 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:36-74` | High |
| RULE-136 | Material category code set (1-6) with names and bin symbols | Policy | P1 | `legacy/legacy-shukka/src/LegacyShukka/Common/ZairyoKbn.cs:9-45` | High |
| RULE-137 | Foreign keys not enforced, connection mode and no pooling | Policy | P1 | `src/LegacyShukka/Common/DbAccess.cs:24-37` | High |
| RULE-138 | Query results keep all rows (no implicit primary key merging) | Policy | P1 | `src/LegacyShukka/Common/DbAccess.cs:82-119` | High |
| RULE-139 | Schema keys and storage conventions for shipping data | Policy | P1 | `src/LegacyShukka/Common/DbInit.cs:42-149` | Medium |
| RULE-140 | Attach each slip to a plan (parent) or create one | Policy | P1 | `src/LegacyShukka/Common/DbInitIkoKey.cs:101-143` | Medium |
| RULE-141 | Delivery slip numbering (cumulative vehicles) and daily sequence | Policy | P1 | `src/LegacyShukka/Common/DbInitSample.cs:240-295` | High |
| RULE-142 | Pass/fail tolerance per material category | Policy | P1 | `src/LegacyShukka/Common/DbInitSample.cs:49-60` | Medium |
| RULE-143 | Batch record for dynamic-load weighing | Policy | P1 | `src/LegacyShukka/Common/DbInitSample.cs:621-639` | Medium |
| RULE-144 | Material bins: category and measurement decimals | Policy | P1 | `src/LegacyShukka/Common/DbInitSample.cs:70-101` | High |
| RULE-145 | Warning when reducing decimal places of a bin in use | Policy | P1 | `src/LegacyShukka/Master/FrmBin.cs:104-113` | High |
| RULE-146 | Classes without ratios or quantities pass through or blank | Policy | P1 | `src/LegacyShukka/Master/HaigoHanei.cs:55-99` | High |
| RULE-147 | Shrink-to-fit text with minimum font size | Policy | P1 | `src/LegacyShukka/Report/ChohyoHojo.cs:14-32` | High |
| RULE-148 | Settings are saved on preview | Policy | P1 | `src/LegacyShukka/Report/FrmTanniryoJoken.cs:105-108` | High |
| RULE-149 | Preview only when slips match | Policy | P1 | `src/LegacyShukka/Report/FrmTanniryoJoken.cs:108-117` | High |
| RULE-150 | Delivery slip fixed content and ordering | Policy | P1 | `src/LegacyShukka/Report/NonyushoLayout.cs:159-196` | High |
| RULE-151 | Four ratio items per row | Policy | P1 | `src/LegacyShukka/Report/NonyushoLayout.cs:318-335` | High |
| RULE-152 | Aggregate merging by class and compliance row display | Policy | P1 | `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:252-260` | Medium |
| RULE-153 | Difference and pass/fail display format | Policy | P1 | `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:87-119` | Medium |
| RULE-154 | Planned and instructed mix values with fallback | Policy | P1 | `src/LegacyShukka/Report/TanniryoCalc.cs:254-268` | High |
| RULE-155 | Bin to report column mapping and 15-column layout | Policy | P1 | `src/LegacyShukka/Report/TanniryoCalc.cs:49-57` | Medium |
| RULE-156 | Row blocks: grouping of same-kind rows with difference, criteria and verdict me… | Policy | P1 | `src/LegacyShukka/Report/TanniryoLayout.cs:255-280` | High |
| RULE-157 | Pagination: keep blocks together, split oversized blocks | Policy | P1 | `src/LegacyShukka/Report/TanniryoLayout.cs:287-320` | High |
| RULE-158 | Formula explanation page and table suppression | Policy | P1 | `src/LegacyShukka/Report/TanniryoPrint.cs:160-193` | Medium |
| RULE-159 | Judgment criteria row printed only on request | Policy | P1 | `src/LegacyShukka/Report/TanniryoPrint.cs:83-89` | High |
| RULE-160 | Default displayed shipping date | Policy | P2 | `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:187-232` | High |
| RULE-161 | Bin list shows only in-use bins; use flag and category labels | Policy | P2 | `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:52-66` | High |
| RULE-162 | Detail rows saved only when set value is filled | Policy | P2 | `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:682-701` | High |
| RULE-163 | Default shipping date on open | Policy | P2 | `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:231-239` | Medium |
| RULE-164 | Contract combo list definition | Policy | P2 | `src/LegacyShukka/Common/ComboList.cs:10-17` | High |
| RULE-165 | Mix design combo list definition | Policy | P2 | `src/LegacyShukka/Common/ComboList.cs:19-27` | High |
| RULE-166 | Default plant name setting | Policy | P2 | `src/LegacyShukka/Common/DbInit.cs:174-226` | High |
| RULE-167 | Validation failure feedback and delete confirmation default | Policy | P2 | `src/LegacyShukka/Common/GamenUtil.cs:14-47` | High |
| RULE-168 | Date clamping for date pickers | Policy | P2 | `src/LegacyShukka/Common/GamenUtil.cs:242-274` | High |
| RULE-169 | Menu offers fixed set of functions as modal screens | Policy | P2 | `src/LegacyShukka/FrmMenu.cs:20-64` | Medium |
| RULE-170 | Screen open failure is reported without ending the app | Policy | P2 | `src/LegacyShukka/FrmMenu.cs:69-80` | High |
| RULE-171 | Unhandled UI exceptions are reported and the session continues | Policy | P2 | `src/LegacyShukka/Program.cs:15-21` | High |
| RULE-172 | Paper size selection with printer-default fallback | Policy | P2 | `src/LegacyShukka/Report/ChohyoHojo.cs:50-68` | High |
| RULE-173 | Print origin correction for physical printers | Policy | P2 | `src/LegacyShukka/Report/ChohyoHojo.cs:70-79` | High |
| RULE-174 | PDF export flow and overwrite confirmation | Policy | P2 | `src/LegacyShukka/Report/FrmNonyushoPreview.cs:136-171` | High |
| RULE-175 | Default shipping date range from actual data | Policy | P2 | `src/LegacyShukka/Report/FrmTanniryoJoken.cs:68-81` | High |
| RULE-176 | Page navigation and print enablement | Policy | P2 | `src/LegacyShukka/Report/FrmTanniryoPreview.cs:141-171` | High |
| RULE-177 | Print only when pages exist and the user confirms | Policy | P2 | `src/LegacyShukka/Report/FrmTanniryoPreview.cs:177-202` | High |
| RULE-178 | Delivery slip header, remarks and blank fields | Policy | P2 | `src/LegacyShukka/Report/NonyushoData.cs:196-229` | High |
| RULE-179 | Paper fit: A5 landscape clamp and margins | Policy | P2 | `src/LegacyShukka/Report/NonyushoLayout.cs:152-157` | High |
| RULE-180 | PDF completion detection and timeout | Policy | P2 | `src/LegacyShukka/Report/NonyushoPrint.cs:229-270` | High |
| RULE-181 | Delivery note paper and page format | Policy | P2 | `src/LegacyShukka/Report/NonyushoPrint.cs:276-293` | High |
| RULE-182 | Default PDF file name | Policy | P2 | `src/LegacyShukka/Report/NonyushoPrint.cs:67-75` | High |
| RULE-183 | Printed row scaling: digit counts and units | Policy | P2 | `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:165-244` | Medium |
| RULE-184 | Voucher selection by shipping date and prefix-matched shipping number | Policy | P2 | `src/LegacyShukka/Report/TanniryoCalc.cs:155-180` | High |
| RULE-185 | Slip number derived from cumulative vehicle count | Policy | P2 | `src/LegacyShukka/Report/TanniryoModel.cs:74-75` | High |
| RULE-186 | Heading repetition rule and row separator hierarchy | Policy | P2 | `src/LegacyShukka/Report/TanniryoPrint.Hyo.cs:18-128` | Medium |
| RULE-187 | Fail judgment is highlighted in bold with a box | Policy | P2 | `src/LegacyShukka/Report/TanniryoPrint.Hyo.cs:43-79` | High |
| RULE-188 | Batch bin lines show active bins plus registered bins | Policy | P2 | `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:58-71` | High |

## Calculation

### RULE-001: Slip number and cumulative count assignment
**Category:** Calculation
**Priority:** P0
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:337-355`
**Also cited:** src/LegacyShukka/Shukka/FrmJisseki.Db.cs:111-130
**Plain English:** A slip is keyed by its plan key (date, shipping no, branch no) plus a cumulative count (which unit of that plan it is). The screen previews slip no = the plan's maximum count + 1, and daily cumulative count = the day's maximum + 1. The real numbers are assigned at registration.
**Specification:**
  Given Plan 2026-12-08/001-01 already has slips 1 and 2, and the day has 7 slips
  When  The user selects that plan for a new slip
  Then  The preview shows slip no 3 and daily cumulative count 8. If another PC adds a slip before registration, the number actually assigned changes.
**Parameters:** Slip no = MAX(RUIKEI_DAISU) per plan + 1; daily count = MAX per date + 1; the daily count is read-only
**Edge cases handled:** The preview is only advisory; the final assignment happens in SaveJisseki and GetNextRuikeiDaisu, which were not read here.; The code does not show whether the assignment is made atomically.
**Confidence:** Medium — Is the registration-time numbering atomic, for example inside a transaction, so concurrent PCs cannot get duplicate numbers? Does the daily count restart at 1 each date?

### RULE-002: Half-up (away from zero) rounding
**Category:** Calculation
**Priority:** P0
**Source:** `legacy/legacy-shukka/src/LegacyShukka/Common/Marume.cs:15-33`
**Plain English:** All business rounding is shijo-gonyu: midpoints round away from zero, to a given number of decimal places. Null stays null.
**Specification:**
  Given value 2.25 and keta 1
  When  Marume.Round is called
  Then  Result is 2.3. Round(-0.5, 0) is -1. Round(null, n) is null. Banker's rounding is not used (2.25 would give 2.2).
**Parameters:** Rounding mode = MidpointRounding.AwayFromZero; keta >= 0 (documented, not enforced)
**Edge cases handled:** Negative midpoints round away from zero; Null input returns null; A negative keta is not guarded; the behavior is that of Math.Round
**Confidence:** High

### RULE-003: Distribute unit quantity by blend ratio per material class
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Master/HaigoHanei.cs:101-128`
**Also cited:** src/LegacyShukka/Master/HaigoHanei.cs:79-129; Master/HaigoHanei.cs:79-129 (constant at line 13; the caller is Master/FrmHaigo.cs:604-645)
**Plain English:** Within a material class, the entered unit quantities are totaled and redistributed to bins by the blend ratios. Each bin except the last is rounded to the bin's decimal places, and the last ratio bin takes the remainder so the sum equals the total.
**Specification:**
  Given A material class with bins 1 (1 decimal place, ratio 50) and 2 (integer, ratio 50), entered quantities total 100.3
  When  The reflection to blend-table unit quantity runs
  Then  Bin 1 = round(100.3 x 50 / 100, 1 decimal) = 50.2 and bin 2 = 100.3 - 50.2 = 50.1. Bins with no ratio get a blank unit quantity.
**Parameters:** HIRITSU_GOKEI = 100 (percent). Rounding uses Marume.Round with the bin's Keta (decimal places). Rounding mode is defined in Marume, which was not read.
**Edge cases handled:** The total includes quantities typed into bins that have no ratio, and those bins are then blanked.; The last ratio bin is not rounded, so it can have more decimal places than its own Keta.; Bins are processed in bin-number order within the class, and classes in ascending class order.; Results are returned in the original input order.
**Suspected defect:** The last bin is not rounded, so it can exceed its own decimal places. The code comment says this is intentional.
**Confidence:** Medium — Is the remainder-to-last-bin rule and rounding of each split share (half-up to 0 decimals?) implemented in the input screen logic, and what happens if the ratios do not total 100? / Citation was corrected by referee (The behavior is real, but the cited lines do not contain the split. FrmHaigo.cs:600-645 is only the button handler. HaneiMeisai (604-613) validates the rows, calls HaigoHanei.Hanei (…

### RULE-004: Cumulative delivery volume (Ruikei)
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:231-248`
**Plain English:** The cumulative volume on a delivery slip is the sum of production volumes of all slips of the same schedule, ordered by departure time, up to and including this slip.
**Specification:**
  Given A schedule (same ship date, ship no, branch) with slips: no.1 depart 08:00 2.00 m3, no.2 depart 09:00 3.50 m3, no.3 depart 10:00 null
  When  Slip no.2 is printed
  Then  Cumulative = 5.50 (2.00 + 3.50), printed with 2 decimals
**Parameters:** Sort: HatsuJikoku ordinal string compare, then RuikeiDaisu ascending; null SeizoRyo counted as 0; 2 decimals
**Edge cases handled:** If no row has RuikeiDaisu equal to the requested number, result is null and printed blank; Slips with same departure time are ordered by slip no; Departure time is compared as a string, so it relies on the HH:mm zero-padded format; Null production volume counts as 0 but the slip still counts as a step
**Confidence:** High

### RULE-005: Water-cement ratio
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:250-260`
**Plain English:** Water-cement ratio (%) = water / cement x 100, rounded to 1 decimal; blank if not computable.
**Specification:**
  Given Planned water 165 kg and cement 330 kg
  When  The slip is assembled
  Then  Water-cement ratio = 50.0 %
**Parameters:** x100; 1 decimal via Marume.Round (rounding mode defined in Marume, not read)
**Edge cases handled:** Water null gives null (blank); Cement null or 0 gives null (no divide-by-zero)
**Confidence:** High

### RULE-006: Water-binder ratio
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:262-280`
**Plain English:** Water-binder ratio (%) = water / (cement + sum of admixtures 1 and 2) x 100, rounded to 1 decimal; blank when there is no admixture.
**Specification:**
  Given Water 165, cement 300, admixture1 30, admixture2 blank
  When  The slip is assembled
  Then  Ratio = 165 / 330 x 100 = 50.0 %
**Parameters:** Admixtures are column slots KONWAZAI_1 (1) and KONWAZAI_2 (2); x100; 1 decimal
**Edge cases handled:** Admixture total 0 or all blank gives null even if cement exists; Water null gives null; Cement null treated as 0 in the divisor; Divisor 0 gives null
**Confidence:** High

### RULE-007: Forward surface-water correction (aggregate and water)
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:114-135`
**Also cited:** src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:114-135
**Plain English:** Aggregates are increased by their surface-water rate, and the water quantity is reduced by the total surface water contained in the aggregates.
**Specification:**
  Given Fine aggregate rounded 800 kg with surface water 5%, coarse aggregate 900 kg with blank rate, water 170 kg
  When  Forward surface-water correction runs for a batch
  Then  Fine = 800x1.05=840; coarse = 900x1.00=900 (blank rate treated as 0%); water = 170-(800x5/100 + 0) = 130
**Parameters:** Divisor 100; blank rate defaults to 0%
**Edge cases handled:** Cement, admixtures and additives get no correction (blank), and their capacity change uses the rounded value; Water is corrected only if its rounded value exists; The correction value h = corrected - pre-correction value (water's h is therefore negative)
**Confidence:** Medium — Does the water correction sum include both fine and coarse aggregates across all columns? Please confirm in TanniryoCalc.

### RULE-008: Reverse calculation from measured weights
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:149-187`
**Also cited:** src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:149-232
**Plain English:** From the actually measured weights, divide by batch volume, remove surface water, round, divide by the volume markup, and round again to get the mix value actually produced.
**Specification:**
  Given Measured fine aggregate 1680 kg, batch volume 2.0 m3, surface water 5%, markup 1.015, KEIRYO_KETA 0
  When  The reverse calculation runs
  Then  q=1680/2.0=840; s=840/1.05=800; t=800; u=800/1.015=788.177...; v=788 (rounded half-up)
**Parameters:** Rounding to column KEIRYO_KETA at t and v steps
**Edge cases handled:** Batch volume null or <=0: capacity change q is blank for that batch; Blank surface-water rate treated as 0%; Rounding step uses the corrected value, falling back to q for uncorrected materials; Volume markup null: u and v are blank (division of null)
**Confidence:** Medium — When the markup is missing, the reverse code still performs t rounding; confirm that blank u/v output is intended rather than defaulting markup to 1. / Please confirm the weighted-average formula and handling of batches with zero or null volume.

### RULE-009: Reverse mix value as volume-weighted average over batches
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:219-232`
**Plain English:** The reverse-calculated mix value is the batch-volume-weighted average of each batch's second rounded value, rounded to the scale digits.
**Specification:**
  Given Batch 1 v=788 at 2.0 m3 and batch 2 v=790 at 1.0 m3
  When  Reverse mix value is calculated
  Then  (788x2.0 + 790x1.0)/(3.0) = 788.667, rounded to 789
**Parameters:** Rounded to column KEIRYO_KETA
**Edge cases handled:** Only batches with a value and a positive batch volume are included; No qualifying batches: result is blank
**Confidence:** High

### RULE-010: Forward calculation: plan value to setting value
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:56-107`
**Also cited:** src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:65-107
**Plain English:** Per bin, the instructed mix value (or the plan value if none) is multiplied by the volume surcharge, rounded, surface-water corrected, multiplied by batch volume and rounded again to give the setting value.
**Specification:**
  Given A bin with KeiryoKeta 0, plan 300 kg/m3, no instruction, volume surcharge 1.018, batch volume 2.00 m3, no surface water
  When  The forward calculation runs
  Then  Volume guarantee 305.4, rounded 305, volume change 610.0, setting value 610, setting unit quantity = 610 / 2.00 / 1.018 (shown to KeiryoKeta+1 digits)
**Parameters:** Volume surcharge from header (example 1.018); rounding digits = bin KeiryoKeta; intermediate values shown to 4 decimals
**Edge cases handled:** Missing instructed value falls back to plan value (ShijiRyo null means TanniRyo); Null inputs yield null cells, which are distinct from 0; Rounding mode is not visible in this file
**Confidence:** Medium — What rounding mode (half-up, banker's, truncate) is used at each rounding step? The formulas here come only from doc comments; the code is in TanniryoCalc.

### RULE-011: Unit quantity [A]/[B] calculation
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:507-548`
**Plain English:** Unit quantity per m3 = total of batch values / production volume / volume markup, rounded half-up to the bin's weighing decimals plus one; [A] uses set values, [B] uses measured values.
**Specification:**
  Given Cement set-value total 1,200 kg, production volume 2.0 m3, volume markup 1.0, KEIRYO_KETA 0
  When  Unit quantity [A] is computed
  Then  A = round(1200 / (2.0*1.0), 1 decimal) = 600.0. Aggregate subtotal columns equal the sum of the already-rounded individual aggregate values.
**Parameters:** TANNI_KETA_TSUIKA = 1 extra digit; divisor = SEIZO_RYO x YOSEKI_WARIMASHI; rounding = Marume.Round (half-up)
**Edge cases handled:** Divisor is null if production volume or markup is null or <= 0, so no unit quantity is computed; Column with no values in any batch gives null; Subtotal is null if no individual aggregate has a value
**Confidence:** High

### RULE-012: Judgement: average unit quantity B vs A and pass/fail
**Category:** Calculation
**Priority:** P0
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:565-588`
**Also cited:** src/LegacyShukka/Report/TanniryoCalc.cs:550-588
**Plain English:** The difference percentage is (B-A)/A x 100. It is rounded to GosaInjiKeta digits and compared with the per-material tolerance of plus or minus x%. Within tolerance is pass.
**Specification:**
  Given A = 300.0, B = 303.0, criterion for the material ±1%
  When  Judgement runs
  Then  Difference +1% and, if the criterion is ±1%, pass (boundary inclusion unconfirmed)
**Parameters:** HanteiKijun keyed by material class 1-6 (percent); GosaInjiKeta decimals; A and B at KeiryoKeta+1 digits
**Edge cases handled:** Gohi is true for pass, false for fail, null for no judgement; Only columns where a difference was calculated get a criterion; Difference is compared after rounding; Aggregate total columns use the sum of rounded values
**Confidence:** Medium — Is the tolerance boundary inclusive (<=) or exclusive? Is the comparison done on the rounded or unrounded difference? What if A is 0?

### RULE-013: Shipment plan key auto-assignment (shipment no / branch no)
**Category:** Calculation
**Priority:** P1
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:448-479`
**Plain English:** New plans get a shipment number and branch number automatically: same date and contract reuses the shipment number with next branch; otherwise next shipment number with branch 1.
**Specification:**
  Given Plans on 2026-12-01: No 1 branch 1 and 2 (contract A), No 2 branch 1 (contract B)
  When  A new plan for contract A is registered on that date, or for new contract C
  Then  Contract A gets No 1 branch 3 (max branch + 1); contract C gets No 3 branch 1 (max shipment no + 1)
**Parameters:** YoteiKey.SHUKKA_NO_MAX and EDABAN_MAX defined in YoteiKey (not read)
**Edge cases handled:** Existing shipment no for the contract is taken with MIN(SHUKKA_NO); Numbers restart from 1 per shipping date; If next shipment no exceeds SHUKKA_NO_MAX, registration fails with an error; If next branch exceeds EDABAN_MAX, registration fails with an error
**Confidence:** Medium — Where is the next shipment No and branch assigned, and is it checked against the 999 and 99 limits?

### RULE-014: Code lookup: exact match first, then case-insensitive, trimmed
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/CodeComboRendo.cs:94-175`
**Plain English:** A typed code is matched to a master item ignoring surrounding spaces. An exact-case match wins. Otherwise the first case-insensitive match is used. The field is then rewritten in the master's spelling.
**Specification:**
  Given Combo items K001 and k001 (in that order), or only K001
  When  The user types ' k001 ' and leaves the field or presses Enter
  Then  With K001 and k001 both present, k001 is selected (exact match). With only K001, K001 is selected and the text becomes 'K001'. An empty input matches nothing (index -1).
**Parameters:** Trim on input; ordinal exact comparison, then OrdinalIgnoreCase
**Edge cases handled:** Empty input returns -1; Several case-insensitive candidates: the first in list order is used; A null item has code ''
**Confidence:** High

### RULE-015: Reading decimals from DB tolerates text, blank and legacy numerics
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbAccess.cs:207-224`
**Plain English:** A decimal read back from the DB is parsed exactly from its text. Blank or NULL means no value. Numeric values written by the earlier version are also accepted.
**Specification:**
  Given A DB cell holding "3.30", "  ", NULL, a REAL 2.5, or an INTEGER 7
  When  DbAccess.ToDecimal is called
  Then  "3.30" gives 3.30m with its scale kept. Blank or NULL gives null. REAL 2.5 gives 2.5m and INTEGER 7 gives 7m. Text is trimmed and may use exponent notation.
**Parameters:** NumberStyles.Number | AllowExponent; InvariantCulture
**Edge cases handled:** Non-numeric text throws FormatException (not handled); Text is trimmed before parsing
**Confidence:** High

### RULE-016: Legacy per-bin unit amount becomes the mix-design input amount
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInit.cs:169-173`
**Plain English:** When HAIGO_RYO is first added to M_HAIGO_TANNI, every existing row takes its old directly-entered TANNI_RYO as its HAIGO_RYO.
**Specification:**
  Given Old row with TANNI_RYO 800 and no HAIGO_RYO column
  When  The column is added
  Then  HAIGO_RYO = 800, because the old version entered the unit amount directly.
**Parameters:** UPDATE M_HAIGO_TANNI SET HAIGO_RYO = TANNI_RYO
**Edge cases handled:** Runs once, only when the column is newly added
**Confidence:** High

### RULE-017: Backfill daily cumulative ticket number
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInit.cs:192-212`
**Plain English:** Tickets with a blank per-day cumulative count are numbered per ship date, continuing from that day's current maximum + 1. The order is departure time, ship no, branch no, then cumulative unit count. Numbers already assigned never change.
**Specification:**
  Given Ship date 2026-01-05 has tickets numbered 1 and 2, plus two blank tickets with departure times 09:00 and 08:00
  When  Startup runs
  Then  The 08:00 ticket gets 3 and the 09:00 ticket gets 4. In an old DB with all blanks, numbering starts at 1 for each date.
**Parameters:** Start = IFNULL(MAX(TOJITSU_RUIKEI_DAISU),0)+1; ORDER BY SHUKKA_BI, HATSU_JIKOKU, SHUKKA_NO, EDABAN, RUIKEI_DAISU
**Edge cases handled:** Runs on every startup but does nothing when no blanks exist; Registration time is unknown, so departure time is the proxy for order; A blank HATSU_JIKOKU sorts first in SQLite
**Confidence:** Medium — Is departure time an acceptable stand-in for registration order when historical tickets are renumbered, given that gaps and duplicate times fall back to ship no and branch no?

### RULE-018: Renumber legacy batch numbers into per-ticket batch numbers
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInit.cs:233-239`
**Plain English:** In the old version BATCH_NO was a day-wide running number. The migration moves it to RUIKEI_BATCH_NO and renumbers BATCH_NO as 1, 2, ... within each ticket by ascending old number.
**Specification:**
  Given Old T_DOKAJU rows for one ticket with BATCH_NO 7 and 8
  When  The RUIKEI_BATCH_NO column is first added
  Then  RUIKEI_BATCH_NO is 7 and 8, and BATCH_NO is 1 and 2. BATCH_NO = count of distinct RUIKEI_BATCH_NO values ≤ the row's own value within the same SHUKKA_NO. BATCH_NO is first set negative to avoid primary key collisions.
**Parameters:** Grouping is by SHUKKA_NO only, which is the old ticket key
**Edge cases handled:** Rows sharing a batch value get the same number; The old key had only SHUKKA_NO, so grouping by it is correct only before the key migration
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInit.cs:233-239, and the Given/When/Then matches it. The first UPDATE copies BATCH_NO into RUIKEI_BATCH_NO and negates BATCH_NO. The second UPDATE sets BATCH_NO to the count of distinct RUIKEI_BATCH_NO values at or below the row's own value within the same SHUKKA_NO. The cited lines do not…

### RULE-019: Merge duplicate old plans with same date/contract/mix
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:145-161`
**Plain English:** Because the new key allows one plan per date+contract+mix, old duplicates are merged: quantities summed, earliest non-blank start time, remarks joined with 、, first plan's number and order.
**Specification:**
  Given Two plans for 2026-01-05/C1/H1 with quantities 10 and 5.5, start times 09:00 and blank, remarks A and blank
  When  Old plans are loaded
  Then  One plan: quantity 15.5, start 09:00, remark A, YOTEI_NO and order of the lower-numbered plan
**Parameters:** remark separator 、; blank-time exclusion; ordinal string min
**Edge cases handled:** All quantities null gives null; otherwise nulls count as 0; Duplicate remarks de-duplicated, blanks dropped; All start times blank gives blank; Single plans pass through unchanged
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIkoKey.cs:145-161. The code does what the rule says. MatomeruYotei groups plans by (ShukkaBi, KeiyakuCd, HaigoNo). Any group with more than one plan becomes a single plan. Its quantity is the sum, or null if every quantity is null. Its start time is the ordinal minimum of the non-empty…

### RULE-020: Reassign shipment No and branch No
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:163-182`
**Plain English:** Per ship date, contracts are numbered 001.. by earliest dispatch time (ties by old plan order); plans within a contract get branch 01.. by earliest dispatch time.
**Specification:**
  Given Date 2026-01-05 with contract A earliest 08:30 and contract B earliest 07:45, A having two plans
  When  Keys are reassigned
  Then  B gets shipment No 1, A gets 2; A's plans get branch 1 and 2 ordered by time then old order
**Parameters:** start numbers 1/1 (formatted 001/01 by YoteiKey); blank time sorts last as 99:99; string ordinal comparison
**Edge cases handled:** Plan's time is earliest slip HATSU_JIKOKU, else start time, else 99:99; Ties resolved by original sequence order
**Confidence:** Medium — Is ordinal string comparison of HH:mm sufficient, e.g. for times crossing midnight or in non-padded format?

### RULE-021: Renumber slip cumulative vehicle count within plan
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:184-217`
**Plain English:** Within each plan, slips get new cumulative counts 1..n ordered by old cumulative count, then dispatch time, then old shipment No; old shipment No is mapped to the new slip key.
**Specification:**
  Given Plan with slips 901-02 (count 2), 901-01 (count 1), and one with null count
  When  Plan and slips are inserted
  Then  901-01 becomes 1, 901-02 becomes 2, null-count slip becomes 3; the plan's contract and mix are applied to each slip
**Parameters:** null count sorts last (int.MaxValue); ordinal text tie-breaks
**Edge cases handled:** The map is keyed by old SHUKKA_NO so duplicate old numbers overwrite each other; Quantities and times copied via IkoAtai
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Faithful: at DbInitIkoKey.cs:199-214, each plan's slips are sorted by RUIKEI_DAISU (null becomes int.MaxValue, so last), then HATSU_JIKOKU, then SHUKKA_NO, all with ordinal string comparison. They are numbered 1..n through DenpyoKey.Of(key, i+1). Each slip is inserted into T_JISSEKI with the plan's…

### RULE-022: Display decimal places never round stored values
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/NyuryokuCheck.cs:103-143`
**Plain English:** Numbers display with the larger of the bin's configured decimal places and the value's actual decimal places, so stored precision is never rounded away.
**Specification:**
  Given Stored value 3.074 and bin decimal places 2
  When  The value is displayed
  Then  The text is '3.074' (3 places). Value 6.150 with 3 places gives '6.150'. Value 615 with 0 places gives '615'. Null gives ''.
**Parameters:** Actual decimals count ignores trailing zeros (6.150 -> 2); sign ignored
**Edge cases handled:** Null counts as 0 places and displays as an empty string; Output is culture-invariant with a '.' separator
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The cited code matches the rule. GetShosuKeta (lines 114-128) counts decimals with the sign ignored and trailing zeros not counted, because decimal 6.150 normalizes to 2 in the loop. GetHyojiKeta (134-137) returns Math.Max(binKeta, actualKeta). FormatSuchi (140-143) returns "" for null. The examples…

### RULE-023: Concrete symbol and cement symbol from the product name
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:196-219`
**Plain English:** The concrete type symbol is the first word of the Yobikata (product designation). The cement type symbol is the last word, and only when there are at least 3 words.
**Specification:**
  Given Yobikata '普通 21-15-20 N'
  When  The slip is assembled
  Then  Concrete symbol = '普通'; cement symbol = 'N'
**Parameters:** Separators: half-width space, full-width space, tab; minimum word count for cement symbol = 3
**Edge cases handled:** Empty designation gives both blank; 1 or 2 words gives only the concrete symbol; cement symbol blank
**Confidence:** High

### RULE-024: Planned mix quantities mapped to columns and printed
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:282-324`
**Plain English:** Mix design unit quantities are placed in report columns by packing only the bins used by the mix, as in the weighing print record. Thirteen columns are shown, each formatted to the bin's weighing decimals and blank when no bin or quantity.
**Specification:**
  Given A mix where only some bins have a unit quantity
  When  The slip is assembled
  Then  Only bins with non-null unit quantity are packed into columns. The 13 printed columns are positions 0-6, 8-10 and 12-14 (the total columns are skipped). Unused columns keep their heading with a blank value.
**Parameters:** HAIGO_RETSU = {0,1,2,3,4,5,6,8,9,10,12,13,14}; decimals = bin.KeiryoKeta
**Edge cases handled:** Bins with null unit quantity are excluded from packing; Bins whose use is switched off are excluded (as stated in comments; logic is in TanniryoCalc, not read); Heading comes from TanniryoCalc.GetRetsuMei, not from the bin's material name
**Confidence:** Medium — Please confirm the packing rule in TanniryoCalc.GetBinRetsu (ordering by bin number within each category, handling of switched-off bins).

### RULE-025: Maker name composed from company and plant
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:177-380`
**Plain English:** The manufacturer field shows company name and plant name joined by a full-width space; if one is empty only the other appears.
**Specification:**
  Given Company 'A生コン' and plant '第一工場'
  When  The slip is built
  Then  Printed value is 'A生コン　第一工場'. With empty plant it is 'A生コン'; both empty gives ''.
**Parameters:** Separator: full-width space U+3000
**Confidence:** High

### RULE-026: Volume units appended to delivered and cumulative volume
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:268-387`
**Plain English:** Delivered volume and cumulative volume are printed with ' m³' suffix unless blank.
**Specification:**
  Given Delivered volume '4.5' and cumulative ''
  When  The slip is built
  Then  Volume prints '4.5 m³'; cumulative prints blank (no unit).
**Parameters:** Unit ' m³'
**Edge cases handled:** Only exact empty string is blank; whitespace or null is not handled (null would print ' m³' or throw)
**Confidence:** High

### RULE-027: Mix table columns divided equally, remarks split by line count
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:301-349`
**Plain English:** The mix proportion table (kg/m³) has one column per material supplied, sharing width equally. Remarks share a fixed 40-unit box equally by number of lines supplied.
**Specification:**
  Given 13 mix columns and 2 remark lines
  When  Layout is calculated
  Then  Each mix column is (right-left-120)/13 wide. Each remark line is 20 high. With 0 lines the divisor is 1 and nothing is drawn but the box. Zero mix columns uses divisor 1.
**Parameters:** BIKO_TAKASA=40; remark box 2 lines nominal
**Edge cases handled:** More than 2 remark lines shrink line height rather than overflow or be truncated; Remark capacity of two lines is only in a comment, not enforced
**Confidence:** Medium — Should remarks beyond two lines be truncated or rejected upstream?

### RULE-028: Reverse surface-water correction (aggregate and water)
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:193-214`
**Plain English:** Aggregates are divided by (1 + surface-water rate/100) to remove the water they carry, and that removed water is added back to the water quantity.
**Specification:**
  Given Fine aggregate q=840 with 5% surface water, water q=130
  When  Reverse correction runs
  Then  Aggregate = 840/1.05 = 800; removed = 40; water = 130+40 = 170
**Parameters:** Divisor 100; blank rate treated as 0%
**Edge cases handled:** Only materials with a computed q are corrected; Cement and admixtures are not corrected
**Confidence:** High

### RULE-029: Batch totals and per-batch rows
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:339-345`
**Plain English:** Set and measured values are summed per column over all batches, only for bins that have a column; surface water rate is shown only for aggregates.
**Specification:**
  Given Two batches with cement measured 300.0 and 302.0
  When  Totals are made
  Then  Cement measured total is 602.0; a column with no value in any batch is blank (null), not 0.
**Parameters:** Surface-water rate kept only for fine and coarse aggregate categories; kneading amount per batch is the first non-null value in the batch
**Edge cases handled:** Dynamic-load rows for bins without a column are excluded; Batch time is the first non-empty measurement time, otherwise empty string
**Confidence:** High

### RULE-030: Column width: even split capped at maximum
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoLayout.cs:183-191`
**Plain English:** Each material column gets an equal share of the space right of the fixed columns, but never more than 72 units wide.
**Specification:**
  Given A4 portrait (827 wide), 40 margins, 5 material columns
  When  Layout is computed
  Then  Printable width 747; columns start at 40+160+34+18=252; available 495; 495/5=99 capped to 72; table right edge = 252+72*5=612. With 10 columns: 49.5 each.
**Parameters:** A4 827x1169; side margin 40; top/bottom margin 35; material col 160; unit col 34; batch col 18; max col width 72 (1/100 inch)
**Edge cases handled:** Zero columns uses width 72; Many columns shrink widths, which triggers font shrink
**Confidence:** High

### RULE-031: Vertical shrink of row height and font to fit one page
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoLayout.cs:193-198`
**Plain English:** If all rows do not fit on the page below the column header, row height and font are scaled down, but not below 80%.
**Specification:**
  Given Free height below header and a number of rows at standard height 13.5
  When  rows*13.5 exceeds free height
  Then  Scale = max(0.8, free/needed). E.g. needed 1000 and free 900 gives 0.9 (row height 12.15); needed 1200 and free 800 gives 0.8, and the rest flows to the next page.
**Parameters:** GYO_TAKASA 13.5; TATE_BAIRITSU_MIN 0.8
**Edge cases handled:** If it fits, scale is 1.0
**Confidence:** High

### RULE-032: Header content and numeric precision
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoPrint.cs:213-231`
**Plain English:** The header prints shipment date, contractor, mix number, shipment No, site name, call name, slip No, vehicle number, production quantity, volume surcharge, departure time and the batch times. Quantity and surcharge use fixed decimals.
**Specification:**
  Given A header with SeizoRyo 4.5, YosekiWarimashi 1.05 and batch times 08:10 and 08:15
  When  The header is drawn
  Then  製造量 is formatted with 2 decimals (4.50). 容積割増 is formatted with 3 decimals (1.050). The 時刻 field is the batch times joined by two spaces (08:10  08:15). 伝票No is the cumulative unit count for the schedule, and no separate cumulative field is printed.
**Parameters:** Production quantity decimals = 2; volume surcharge decimals = 3
**Edge cases handled:** The exact formatting of FormatSuchi (rounding mode) is defined elsewhere and was not read
**Confidence:** Medium — Does TanniryoCalc.FormatSuchi round half-up or half-even, and what does it print for a null or zero value?

### RULE-033: Next batch number sequences
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:103-117`
**Also cited:** legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:397-426
**Plain English:** Next daily cumulative batch number = max for the shipment date + 1 (1 if none); next batch number = max within the slip + 1 (1 if none).
**Specification:**
  Given Date 2026-12-01 has max daily cumulative 7; slip has max batch 2
  When  A new batch is started
  Then  Daily cumulative batch no. defaults to 8 and batch no. to 3; on an empty date/slip both are 1
**Parameters:** increment +1
**Edge cases handled:** Gaps are not reused; deleting the max number lets it be reissued
**Confidence:** Medium

### RULE-034: Batch kneading amount is taken as the numerically largest value
**Category:** Calculation
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:79-85`
**Plain English:** Kneading amount is batch-level but stored per bin row as text; when read, the numerically largest value among rows is used.
**Specification:**
  Given Rows of one batch with NERI_RYO '9.5' and '10.0'
  When  The batch kneading amount is read
  Then  10.0 is returned (ordered by CAST AS NUMERIC descending, not string order)
**Parameters:** none
**Edge cases handled:** Missing batch returns null; the list view uses the same logic and groups by batch; Measurement time uses MAX; empty shown as empty string and sorts first
**Confidence:** Medium

### RULE-035: Mix-table column labels packed by material class
**Category:** Calculation
**Priority:** P2
**Source:** `Master/FrmHaigo.cs:470-490`
**Plain English:** Bins that have a mix-table quantity are numbered ①②③ within their material class in bin-number order, matching the report's column packing. Bins with no mix-table quantity get a blank label.
**Specification:**
  Given Coarse aggregate bins 2 and 5, with bin 2 blank and bin 5 having a quantity
  When  The grid is shown or reflected
  Then  Bin 5 is labelled 粗骨材①, and bin 2 is blank.
**Parameters:** The logic is in TanniryoCalc.GetBinRetsuMei, which is called from here.
**Confidence:** Medium — Please confirm the packing order and the label format used by the report (TanniryoCalc.GetBinRetsuMei).

### RULE-036: Display helper: decimal text columns converted to decimal columns
**Category:** Calculation
**Priority:** P2
**Source:** `src/LegacyShukka/Common/DbAccess.cs:230-252`
**Plain English:** For grid display, named TEXT decimal columns are converted to true decimal columns, so number formats such as 0.00 apply. The column position and name are kept.
**Specification:**
  Given A DataTable with a text column "3.30"
  When  ToSuchiRetsu is called for that column
  Then  The column becomes decimal 3.30 in the same position. A blank cell becomes NULL. A missing column throws ArgumentException.
**Parameters:** none
**Edge cases handled:** A column that is already decimal is skipped
**Confidence:** High

### RULE-037: Assign bin symbols by material category sequence
**Category:** Calculation
**Priority:** P2
**Source:** `src/LegacyShukka/Common/DbInit.cs:245-257`
**Plain English:** For legacy bins with no symbol, the symbol is the material category's letter plus its sequence within that category, ordered by bin number.
**Specification:**
  Given Three coarse-aggregate bins with bin numbers 1, 2 and 3
  When  The BIN_KIGO column is first added
  Then  They become G1, G2 and G3. The letter comes from ZairyoKbn.GetKigo, which was not read.
**Parameters:** ORDER BY ZAIRYO_KBN, BIN_NO; sequence restarts at 1 per category
**Edge cases handled:** A NULL category is treated as 0
**Confidence:** Medium — Confirm the symbol letters per material category in ZairyoKbn.GetKigo.

### RULE-038: Screen font scaling and grid sizing
**Category:** Calculation
**Priority:** P2
**Source:** `src/LegacyShukka/Common/GamenFont.cs:11-87`
**Plain English:** All screens use MS UI Gothic at 14pt. Individually-set fonts are scaled by 14 divided by the form's current size. Grid minimum widths and non-Fill column widths are scaled by the horizontal ratio and rounded. Row height is the measured text height plus 8px.
**Specification:**
  Given A form designed at 9pt, with a custom-font label of 12pt
  When  Tekiyo is applied
  Then  The scale ratio is 14/9, so the label becomes about 18.7pt. Grid widths are multiplied by the AutoScale width ratio and rounded. Row height is MeasureText('あ').Height + 8.
**Parameters:** FONT_SIZE=14pt, FONT_NAME=MS UI Gothic, GYO_YOHAKU=8px, charset 128
**Edge cases handled:** If the original AutoScale width is 0 or less, the font ratio is used as the horizontal ratio; Fill columns do not have their width scaled; Math.Round uses banker's rounding by default
**Confidence:** High

### RULE-039: Text width estimate and font size floor
**Category:** Calculation
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:225-235`
**Also cited:** (width estimate), with constants at 56-62 and the shrink-to-fit floor in src/LegacyShukka/Report/ChohyoHojo.cs:28; src/LegacyShukka/Report/TanniryoLayout.cs:395-408
**Plain English:** Text width is estimated assuming a monospaced font: full-width characters equal the font size and half-width (ASCII to '~' and half-width kana) are half. Shrinking to fit is bounded by a 5 pt minimum.
**Specification:**
  Given 'ABC漢' at 9 pt
  When  Width is estimated
  Then  Full-width = 9*100/72 = 12.5; width = 3*6.25 + 12.5 = 31.25. Fonts: title 14, addressee 12, item 8, heading 7, value 9, min 5.
**Parameters:** FONT_SIZE_MIN=5; sizes 14/12/8/7/9
**Edge cases handled:** The shrink loop is not in this file; only the floor constant is defined and unused here
**Confidence:** Medium — Where is the shrink-to-fit applied, and is the 5 pt floor enforced?

### RULE-040: Mix designation split into five proportional columns
**Category:** Calculation
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:281-298`
**Plain English:** The mix designation (type symbol, nominal strength, slump, max aggregate size, cement symbol) is laid out in five columns whose widths are proportional to 150:100:100:137:150.
**Specification:**
  Given Table inner width 622 (right-left-120)
  When  Layout is calculated
  Then  Column widths are 622*w/637 each; last column is forced to the right edge to absorb rounding.
**Parameters:** YOBIKATA_WARIAI={150,100,100,137,150}
**Confidence:** High

## Validation

### RULE-041: Plan with shipment results cannot be deleted
**Category:** Validation
**Priority:** P0
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:543-579`
**Plain English:** A plan that already has shipment results (delivery slips) cannot be deleted; deleting a plan also removes its mix instruction values.
**Specification:**
  Given A plan with 2 rows in T_JISSEKI
  When  Delete is requested
  Then  Refused with 'has 2 shipment results, cannot delete'; with 0 results, rows in T_YOTEI_SHIJI and T_YOTEI are deleted in one transaction; the check is repeated inside the transaction
**Parameters:** none
**Edge cases handled:** A delete needs a selected, existing plan; A confirmation is shown first; Concurrent slip creation is caught by the in-transaction recheck
**Confidence:** High

### RULE-042: Recipe deletion guard and cascade
**Category:** Validation
**Priority:** P0
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:201-232`
**Plain English:** A recipe used by shipment results or shipment plans cannot be deleted. Otherwise its unit quantities are deleted with it.
**Specification:**
  Given Recipe '100' has 2 results (T_JISSEKI) or 1 plan (T_YOTEI)
  When  Deletion is requested
  Then  It is refused with a message giving the count. Results are checked first, then plans. If neither exists, M_HAIGO_TANNI and M_HAIGO rows are deleted in one transaction.
**Parameters:** Tables: T_JISSEKI, T_YOTEI.
**Edge cases handled:** The delete does not re-check the guard
**Confidence:** High

### RULE-043: Registration requires a consistent 'reflect to unit quantity' result
**Category:** Validation
**Priority:** P0
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:74-103`
**Also cited:** Master/FrmHaigo.cs:408-425
**Plain English:** The unit quantities on the grid must match what the reflect calculation gives from the entered ratios and quantities. If the user changed inputs without reflecting, registration is blocked.
**Specification:**
  Given A grid where the entered quantity or ratio gives a different result from the stored TanniRyo
  When  The consistency check runs before registration
  Then  It returns '配合表単位量に反映してから登録してください。', or the error from HaigoHanei.Hanei if that fails. If every row has both HaigoRyo and TanniRyo empty, it passes and the recipe is saved with no unit quantities.
**Parameters:** Reflect calculation: HaigoHanei.Hanei(binNo, category, decimal places, ratio, quantity). It was not opened. TanniRyo is compared to the recomputed value by exact equality, row by row.
**Edge cases handled:** Ratio-only rows with no HaigoRyo or TanniRyo are not treated as empty and still go through Hanei; Uses decimal equality, with null equal to null
**Confidence:** Medium — What is the formula in HaigoHanei.Hanei? It rounds to the bin's decimal places per the comments. What are its error conditions?

### RULE-044: Contract deletion blocked when in use
**Category:** Validation
**Priority:** P0
**Source:** `src/LegacyShukka/Master/FrmKeiyaku.cs:120-149`
**Plain English:** A contract can be deleted only if it exists and is not referenced by any shipment result or shipment plan. Results are checked first, then plans. The user must confirm the deletion.
**Specification:**
  Given Contract 'K001' is used by 3 rows in T_JISSEKI
  When  Delete is pressed
  Then  The message 'This contract is used by shipment results (3 rows) and cannot be deleted' is shown and nothing is deleted. If results are 0 but T_YOTEI has 2 rows, the message 'used by shipment plans (2 rows)' is shown. If neither table references it, a confirmation is shown, then the contract is deleted, the list is refreshed and the input is cleared.
**Parameters:** Referencing tables: T_JISSEKI, then T_YOTEI, both matched on KEIYAKU_CD
**Edge cases handled:** An empty code or a code not in the table gives 'select the contract to delete from the list'; Only the first blocking reason is reported; The check and the delete are not in one transaction, so a reference could be added in between; The confirm dialog uses a flag (true), presumably default No; No database foreign key is visible here
**Confidence:** High

### RULE-045: Registration input validation set
**Category:** Validation
**Priority:** P1
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:329-338`
**Plain English:** Registration checks, in order and stopping at the first error: shipping date (required), contract, mix, duplicate, quantity, start time (required), and remarks (optional, max 200 characters).
**Specification:**
  Given Entered plan values
  When  Register is pressed
  Then  The first failing check shows a message and blocks registration; otherwise a confirmation is asked
**Parameters:** KETA_BIKO=200
**Edge cases handled:** Contract and mix code validity is delegated to CodeComboRendo.Check (not read); Date and time formats are delegated to GamenUtil (not read)
**Confidence:** Medium — What exact date and time formats and which contract and mix codes are valid? Does start time have to be a valid HH:mm?

### RULE-046: No duplicate plan for same date, contract and mix
**Category:** Validation
**Priority:** P1
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:343-357`
**Plain English:** A new plan cannot repeat an existing plan with the same shipping date, contract and mix; the existing one must be edited instead.
**Specification:**
  Given A plan exists for 2026-12-01, contract A, mix 100 as No 1
  When  A user adds a new plan with the same three values
  Then  It is rejected with a message naming No 1 and focus goes to the mix field; the same check is repeated inside the save transaction (lines 510-514) to catch concurrent adds
**Parameters:** none
**Edge cases handled:** Skipped when editing an existing plan; Different mix under the same contract is allowed and becomes a new branch
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Faithful to the code. FrmYotei.cs:343-357 (CheckJufuku) skips the check when editing (_sentakuKey != null). Otherwise it looks up an existing plan with the same shipping date, contract and mix. If one exists, it shows an error naming the shipping No (Bangou) and puts focus on txtHaigoNo, the mix fie…

### RULE-047: Planned quantity validation
**Category:** Validation
**Priority:** P1
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:359-371`
**Plain English:** Planned quantity is required, at most 3 integer and 2 decimal digits (m3), and greater than 0.
**Specification:**
  Given Planned quantity input
  When  Registering
  Then  12.50 passes; 0, 0.00, 1000 or 1.234 is rejected and focus returns to the field
**Parameters:** KETA_SURYO_SEISU=3, KETA_SURYO_SHOSU=2
**Edge cases handled:** Required field; Exact digit rules are inside GamenUtil.CheckSuchi (not read)
**Confidence:** High

### RULE-048: Cannot clear a mix-table quantity of a mix with shipment results
**Category:** Validation
**Priority:** P1
**Source:** `Master/FrmHaigo.Db.cs:176-193`
**Plain English:** A registered mix-table quantity cannot be blanked on a mix that has shipment results, because the report uses it as the planned mix value.
**Specification:**
  Given Mix H001 has 3 rows in T_JISSEKI and a stored mix-table quantity for bin 2
  When  The user blanks that bin's quantity and registers
  Then  Registration is refused with a message citing '3 件' of shipment results.
**Parameters:** Guard implemented in GetTorokuFukaRiyu (FrmHaigo.Db.cs:176-193), counting T_JISSEKI rows by HAIGO_NO.
**Edge cases handled:** Only applies when a stored non-null quantity becomes blank.; A mix with no results can clear it.
**Confidence:** Medium — Citation was corrected by referee (The behavior exists, but the guard logic is not in the cited lines. Master/FrmHaigo.cs:408-419 is the wrapper GetTorokuMeisaiRiyu. It returns GetHaneiMachigaiRiyu(meisai) first if the grid was edited and the reflected values disagree. Otherwise it delegates to GetTorokuFukaRiyu (line 418). The actual rule is in Master/FrmHaigo.Db.cs:176-193. It checks whether an…

### RULE-049: Mix header field validation
**Category:** Validation
**Priority:** P1
**Source:** `Master/FrmHaigo.cs:315-387`
**Plain English:** A mix needs a code and a call name. Strength, slump and max aggregate size are optional 3-digit integers. Volume surcharge is required, positive and has at most 3 decimals. Fine aggregate ratio is optional and must be 0 to 100 with at most 1 decimal.
**Specification:**
  Given A mix with volume surcharge 0, or fine aggregate ratio 100.5
  When  The user presses Register
  Then  Registration is rejected with a message and focus moves to the field. A surcharge of 0 is rejected because it is used as a divisor. A fine aggregate ratio of 100.5 is rejected. A blank ratio and a ratio of 100.0 are accepted.
**Parameters:** Mix No max 10 chars. Call name required, max 30. Strength, slump and max size max 3 digits, 0 decimals. Cement type max 30. Note max 200. Surcharge: 1 integer digit and 3 decimals, > 0. Fine aggregate ratio: 3 integer digits and 1 decimal, 0 to 100 inclusive (SAIKOTSUZAI_RITSU_MAX = 100).
**Edge cases handled:** Checks run in order and stop at the first failure.
**Confidence:** High

### RULE-050: New mix cannot overwrite an existing mix number
**Category:** Validation
**Priority:** P1
**Source:** `Master/FrmHaigo.cs:328-341`
**Plain English:** In new-entry mode a mix number that already exists is rejected. Insert versus update is decided by screen state, not by whether the key exists.
**Specification:**
  Given Screen in new mode and mix No 'H001' already registered
  When  The user presses Register
  Then  The error 'already registered, select it from the list to edit' is shown and nothing is saved. In edit mode (a list row selected) the mix No is read-only and the save is an update.
**Parameters:** _isShinki flag (set true by ClearInput, false when a list row is shown). The save re-checks inside the transaction (FrmHaigo.Db.cs:111-120).
**Confidence:** High

### RULE-051: Unit-quantity grid row validation (ratio and quantity)
**Category:** Validation
**Priority:** P1
**Source:** `Master/FrmHaigo.cs:533-577`
**Plain English:** Each bin's ratio is optional but must be greater than 0 and at most 100 with 1 decimal. The entered quantity is optional, has at most 5 integer digits and its decimals are limited to the bin's measurement precision.
**Specification:**
  Given A bin with KEIRYO_KETA 1 and an entered ratio of 0, or a quantity of 12.34
  When  The user presses Reflect or Register
  Then  The row is rejected with a message naming the material and focus moves to the cell. Ratio 0 and ratio 100.1 are rejected. A ratio of 100 is accepted. A quantity of 12.34 is rejected for a bin with 1 decimal.
**Parameters:** Ratio: 3 integer digits and 1 decimal, > 0 and <= 100 (HIRITSU_MAX). Quantity: 5 integer digits (KETA_TANNI_SEISU) and bin KEIRYO_KETA decimals.
**Edge cases handled:** An unchanged stored value is allowed up to the decimals it was displayed with, so shrinking the bin precision does not invalidate old data (GamenUtil.GetKyoyoShosuKeta).
**Confidence:** High

### RULE-052: Confirm before reflecting changes values the user did not type
**Category:** Validation
**Priority:** P1
**Source:** `Master/FrmHaigo.cs:650-679`
**Plain English:** If reflecting would change a stored mix-table quantity to a value that differs from both the displayed value and the entered quantity, the user must confirm. Only the first 3 rows are listed in the message.
**Specification:**
  Given A mix migrated from the older system with displayed mix-table quantity 50.0, entered quantity 50.0 and a ratio split that yields 49.8
  When  The user presses Reflect
  Then  A confirmation 'mix-table quantity will change (name before→after ...)' is shown. The user must accept before the grid is updated. Rows where the result equals the displayed value or the entered quantity are not flagged.
**Parameters:** HANEI_KAKUNIN_GYO_MAX = 3, and ' など' is appended when there are more than 3 rows. The comparison rule is in HaigoHanei.GetKakuninGyo.
**Edge cases handled:** Blank displayed quantity (new mix) is not flagged.; Classes without ratios are never flagged.
**Confidence:** High

### RULE-053: Confirmation when reducing decimal places of a bin in use
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:110-127`
**Plain English:** If an existing bin's decimal places are reduced while it is in use, the user must confirm. Existing data is not changed, but the report display precision changes.
**Specification:**
  Given Bin 2 has KEIRYO_KETA=2 and is referenced in M_HAIGO_TANNI or T_DOKAJU
  When  It is saved with KEIRYO_KETA=1
  Then  A confirmation message is returned. For an unused bin, an increase or no change, or a bin that does not exist yet, no confirmation is needed.
**Parameters:** In use = a row exists in M_HAIGO_TANNI or T_DOKAJU with that BIN_NO.
**Edge cases handled:** A new bin returns null; An equal or larger number of digits returns null
**Confidence:** High

### RULE-054: Cannot blank a unit quantity for a recipe with shipment results
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:171-199`
**Plain English:** If a recipe has shipment results, a unit quantity that is already registered cannot be left blank, because the quantity is the report's planned recipe value.
**Specification:**
  Given Recipe '100' has 5 rows in T_JISSEKI and bin 2 already has a non-null TANNI_RYO
  When  The grid is saved with bin 2's TanniRyo blank
  Then  Registration is refused with a message that includes the count (5). With no shipment results, or no registered value being blanked, it is allowed.
**Parameters:** Tables: M_HAIGO_TANNI (TANNI_RYO IS NOT NULL), T_JISSEKI.
**Edge cases handled:** Only rows where a stored non-null value would be removed trigger the block; Bins without a stored value can stay blank
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read the cited code at FrmHaigo.Db.cs:171-199, and the Given/When/Then matches it. GetTorokuFukaRiyu looks for any grid row whose TanniRyo is null while M_HAIGO_TANNI already holds a non-null TANNI_RYO for that recipe and bin. If one exists and T_JISSEKI has at least one row for the recipe, it ret…

### RULE-055: New batch requires a shipment record
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:143-159`
**Plain English:** A batch can only be added when the shipping date has shipment records (vouchers). A voucher must be selected before registering.
**Specification:**
  Given A shipping date with no vouchers in the combo box
  When  New is pressed
  Then  It is refused with 'no shipment results for this date, register a voucher in the Shipment Results screen first'. Registering also requires a selected voucher (CheckCombo).
**Parameters:** none
**Confidence:** High

### RULE-056: Batch header field validation
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:484-517`
**Plain English:** Cumulative daily batch number, batch number, weighing time and mix volume are required. The batch numbers must be integers of at least 1. The mix volume must be greater than 0.
**Specification:**
  Given A batch entry form
  When  Register is pressed
  Then  Cumulative batch no. must be an integer of 1 to 999 and batch no. an integer of 1 to 99. Weighing time is required and must be a valid HH:mm. Mix volume is required, with at most 2 integer and 2 decimal digits, and must be above 0. Example: mix volume 0.00 is rejected with 'must be greater than 0'. Mix volume 1.50 passes.
**Parameters:** ruikei digits=3; batch digits=2; neri integer=2, decimal=2 (m3); minimum number=1
**Edge cases handled:** Mix volume 0 or negative is rejected; Number 0 is rejected with 'must be 1 or more'; Non-integer batch numbers are rejected
**Confidence:** High

### RULE-057: Per-bin weighing row validation
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:567-650`
**Plain English:** For each bin, the set value and measured value must be entered together or both left empty. At least one bin must have values. Surface water rate is optional, but it needs set and measured values.
**Specification:**
  Given Bin rows for a batch
  When  Register is pressed
  Then  If either set or measured value is filled, both are required. Each has at most 5 integer digits and up to the bin's KEIRYO_KETA decimals. A surface water rate may be entered only with set and measured values, with at most 2 integer and 1 decimal digit. If no row has values, registration is refused with 'enter set and measured values for at least 1 bin'. Example: set 100.5 with an empty measured value is an error. Surface water rate 12.5 on a row with no set or measured value is an error.
**Parameters:** integer digits=5; decimals=bin KEIRYO_KETA; surface water integer=2, decimal=1 (%); minimum bins=1
**Edge cases handled:** A row with set and measured values both empty is skipped and not saved; Already-registered values keep the decimal digits they were displayed with (GetKyoyoShosuKeta), so they are not rounded or rejected
**Confidence:** High

### RULE-058: Slip deletion guard and confirmation
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:192-220`
**Plain English:** Only a saved slip selected from the list can be deleted. A delete-forbidden reason is checked first, then the user confirms. After deletion the screen returns to new-entry mode.
**Specification:**
  Given A saved slip is selected, or the screen is in new-entry mode
  When  The user presses Delete
  Then  In new-entry mode, or if the slip no longer exists, the message 'select an actual record from the list' is shown. If GetSakujoFukaRiyu returns a reason, that reason is shown and nothing is deleted. Otherwise a confirmation is shown and the slip is deleted.
**Edge cases handled:** The actual delete-forbidden conditions are in GetSakujoFukaRiyu, which is outside this file and was not read.
**Confidence:** Medium — Under what conditions is slip deletion forbidden? Examples are a printed delivery note, a billed slip, or a later slip in the same plan.

### RULE-059: Shipment slip input validation
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:389-395`
**Plain English:** Before saving a slip, vehicle number, production volume and departure time are all required and must be valid. The first failing check stops the save.
**Specification:**
  Given A slip being registered with vehicle number '', volume 1.50 and departure time 09:30
  When  The user presses Register
  Then  Save is blocked with a required-field error on the vehicle number. Checks run in this order: plan, vehicle number (required, max 10 characters), volume, departure time (required, time format).
**Parameters:** KETA_SHA_BAN=10; volume digits 2 integer + 2 decimal (m3)
**Edge cases handled:** The exact time format and the character rule are in GamenUtil.CheckTime and CheckMojiretsu, which were not read.; The vehicle number is trimmed when saved.
**Confidence:** Medium — What time format does CheckTime accept (HH:mm only, or 24h or later)? Are there character-set limits on the vehicle number?

### RULE-060: New slip requires a plan on the selected shipping date
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:397-410`
**Plain English:** A new slip must belong to a shipping plan (予定) for the selected date. If the date has no plans, the user is told to register a plan first. Otherwise a plan must be chosen from the list.
**Specification:**
  Given New-entry mode and a shipping date with 0 plans
  When  The user registers
  Then  Registration is blocked with 'この出荷日の出荷予定がありません。先に「出荷予定」の画面で予定を登録してください。' If plans exist but none is selected, the plan-required check fails. In edit mode the check is skipped.
**Edge cases handled:** The plan cannot be changed when editing an existing slip because the combo box is disabled.
**Confidence:** High

### RULE-061: Production volume must be greater than zero
**Category:** Validation
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:412-424`
**Plain English:** Production volume is required, limited to 2 integer and 2 decimal digits, and must be greater than 0. The code comment says it is used as a divisor in unit-quantity calculations.
**Specification:**
  Given Production volume entered as 0.00, or as 12.50
  When  The user registers the slip
  Then  0.00 is rejected with the message that volume must be greater than 0. 12.50 passes. A value over 99.99 or with more than 2 decimals is rejected by the numeric check.
**Parameters:** Max 99.99 m3; decimal places 2; lower bound > 0
**Edge cases handled:** Negative values are rejected by the same check.; The numeric check itself is in GamenUtil.CheckSuchi, which was not read.
**Confidence:** High

### RULE-062: Pass/fail judgment tolerance per material category
**Category:** Validation
**Priority:** P1
**Source:** `legacy/legacy-shukka/src/LegacyShukka/Common/Settei.cs:90-122`
**Plain English:** Each material category has its own pass/fail tolerance (plus or minus %) stored in settings as HANTEI_KIJUN_n. The default is 0 when it is unset or not numeric. Categories outside 1 to 6 are rejected.
**Specification:**
  Given M_SETTEI has HANTEI_KIJUN_3 = '1.5' and no HANTEI_KIJUN_1
  When  GetHanteiKijun(3) and GetHanteiKijun(1) are called
  Then  3 returns 1.5 and 1 returns 0. GetHanteiKijun(7) throws ArgumentOutOfRangeException ('材料区分は 1〜6 です。'). SetHanteiKijun saves using the invariant culture string.
**Parameters:** Key prefix 'HANTEI_KIJUN_' + 1..6; default 0; category range 1-6
**Edge cases handled:** A non-numeric stored value falls back to 0, which means zero tolerance; GetHanteiKijunAll returns all six; The decimal parse uses NumberStyles.Number and the invariant culture
**Confidence:** Medium — Is a default tolerance of 0% for an unconfigured category intended (strict judgment), or should it be treated as an error?

### RULE-063: Shipment key format and parsing (date + No 001 + branch 01)
**Category:** Validation
**Priority:** P1
**Source:** `legacy/legacy-shukka/src/LegacyShukka/Common/ShukkaKey.cs:146-170`
**Plain English:** A shipment plan is identified by date, shipment No and branch No, shown as 001-01. A voucher adds a cumulative vehicle count, shown as 001-01-02. Input is accepted only if it has the right number of hyphen-separated parts, each an ASCII digit string with a value of at least 1.
**Specification:**
  Given the text '001-01'
  When  YoteiKey.Parse is called
  Then  No 1 and branch 1 are returned. '001-00', '1-', '001-01-02' (for a 2-part key), '０１-01' (full-width digits) and '-1' all return null. FormatBangou(1,2) gives '001-02'.
**Parameters:** Shukka No 1-999 (3 digits); branch 1-99 (2 digits); voucher count shown with 2 digits; each part >= 1
**Edge cases handled:** Surrounding whitespace is trimmed; Upper bounds (999/99) are declared as constants but ToSuji does not enforce them. A value such as 1000-01 parses; Voucher No (DenpyoNo) is the plain cumulative count, for example '2'
**Confidence:** High

### RULE-064: Surface water rate only for aggregates
**Category:** Validation
**Priority:** P1
**Source:** `legacy/legacy-shukka/src/LegacyShukka/Common/ZairyoKbn.cs:47-51`
**Plain English:** Only fine aggregate and coarse aggregate may have a surface water rate entered. The mixing ratio can be entered for every material.
**Specification:**
  Given category 4 (細骨材) or 5 (粗骨材)
  When  IsKotsuzai is evaluated
  Then  True, so surface water rate entry is allowed. For categories 1, 2, 3 and 6 it is false.
**Parameters:** Aggregate codes = 4, 5
**Edge cases handled:** This helper only reports eligibility. Enforcement is in the UI or other files, which I did not read.
**Confidence:** Medium — Is the rule that surface water rate is enforced as read-only for non-aggregates on the server side, or only in the screen?

### RULE-065: Required and registered code check on save
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/CodeComboRendo.cs:125-150`
**Plain English:** Before registration the field is confirmed, then it must be non-empty and exist in the master. On failure an error message is shown and focus returns to the field.
**Specification:**
  Given Item label '契約コード'
  When  Check runs
  Then  Empty text gives '契約コードを入力するか、一覧から選んでください。'. Text that is not in the master gives '未登録の契約コードです（ZZZ）。'. Otherwise there is no error and Check returns true.
**Parameters:** Messages are built from the item label
**Edge cases handled:** The check confirms the input first, so a value typed just before saving is validated
**Confidence:** High

### RULE-066: Decimals stored as exact text; floating point rejected
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbAccess.cs:58-69`
**Plain English:** Decimal amounts are written to the DB as invariant-culture text that keeps the trailing zeros. Double and float values are refused so that floating-point error never reaches stored data.
**Specification:**
  Given A decimal parameter 3.30m, or a double parameter 3.3
  When  DbAccess.P is called to build a SQL parameter
  Then  3.30m is stored as the text "3.30", using '.' as the separator whatever the locale. The double 3.3 throws ArgumentException. null becomes DBNull.
**Parameters:** Culture = InvariantCulture; rejected types = double, float
**Edge cases handled:** Other types (string, int, long) pass through unchanged; Null becomes DBNull.Value
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Cited code at DbAccess.cs:58-69 matches the rule. null maps to DBNull.Value. A decimal is written with ToString(CultureInfo.InvariantCulture), so 3.30m becomes "3.30". A double or float throws ArgumentException. Other types pass through unchanged. The card's Given/When/Then is faithful. Compliance l…

### RULE-067: Count and existence checks treat no-row/NULL as zero
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbHojo.cs:15-51`
**Plain English:** A count query that returns no row or NULL counts as 0. A record exists if its count is 1 or more. This underlies duplicate and existence guards.
**Specification:**
  Given A COUNT(*) query that returns NULL or no row, or one that returns 3
  When  DbHojo.Count or DbHojo.Exists is called
  Then  The first gives Count=0 and Exists=false. The second gives Count=3 and Exists=true.
**Parameters:** Exists threshold: count > 0
**Edge cases handled:** A transaction-aware overload sees uncommitted rows within the same transaction
**Confidence:** High

### RULE-068: Blank out a zero mix ratio
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIko.cs:48-58`
**Plain English:** A ratio of 0 is meaningless, and the current input check requires a ratio greater than 0. Existing 0 ratios are therefore blanked so the mix can still be saved.
**Specification:**
  Given M_HAIGO_TANNI.KONGO_HIRITSU holds '0' or '0.0'
  When  Startup runs
  Then  The value is set to NULL. Other values, NULL and blank are untouched.
**Parameters:** Condition: non-null, trimmed not empty, CAST AS NUMERIC = 0
**Edge cases handled:** Runs on every startup; Non-numeric text casts to 0 in SQLite and would also be blanked
**Confidence:** High

### RULE-069: Migrate dynamic load records only for surviving slips
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:219-240`
**Plain English:** Dynamic-load rows are re-keyed to the new slip key; rows whose old shipment No has no slip are skipped and remain only in T_DOKAJU_KYU.
**Specification:**
  Given Dokaju rows for old shipment No 901-02 (mapped) and 999-01 (unmapped)
  When  Dokaju migration runs
  Then  First row inserted under new key with batch/bin; second is not migrated
**Parameters:** columns copied: BATCH_NO, BIN_NO, RUIKEI_BATCH_NO, KEIRYO_JIKOKU, NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU
**Edge cases handled:** Orphan rows are preserved in backup table, not deleted
**Confidence:** High

### RULE-070: Combo selection required
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:132-140`
**Plain English:** A dropdown must have a selection with a non-empty value.
**Specification:**
  Given A combo with no selection, a null value or an empty-string value
  When  CheckCombo runs
  Then  '<item>を選んでください。' is shown and it returns false.
**Parameters:** none
**Edge cases handled:** Combos are always bound with no initial selection (GamenUtil.cs:154-164), so a choice is forced; SelectCombo clears the selection when the value is empty or not found (GamenUtil.cs:166-181)
**Confidence:** High

### RULE-071: Edit-grid numeric cell tolerance for unchanged values
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:210-236`
**Plain English:** A displayed number that the user has not changed may keep its extra decimal places on validation. A newly typed value is limited to the bin's decimal places.
**Specification:**
  Given Cell shows '3.074' (bin 2 places) and Tag is '3.074'
  When  The user leaves it unchanged and validation runs
  Then  The allowed decimal places are max(2,3)=3, so it passes. If the user types '3.075' it is limited to 2 places and fails.
**Parameters:** Cell Tag holds the displayed text
**Edge cases handled:** Empty Tag, or text different from Tag, gives the bin's places; The Tag is set by SetSuchiCell
**Confidence:** High

### RULE-072: Text length limit
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:61-73`
**Plain English:** Text must be entered if required, and at most maxLength characters after trimming.
**Specification:**
  Given A required item with maxLength 10 and text of 11 characters
  When  CheckMojiretsu runs
  Then  The warning '<item> は 10 文字以内で入力してください。' is shown, focus moves to the field, and it returns false.
**Parameters:** maxLength passed by caller
**Edge cases handled:** Length is measured after trim (NyuryokuCheck.cs:31-34); Blank required gives the 'を入力してください' message
**Confidence:** High

### RULE-073: Code format validation
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:75-87`
**Plain English:** A code is always required, ASCII alphanumeric and hyphen only, within the length limit.
**Specification:**
  Given Code 'AB_01'
  When  CheckCode runs
  Then  It fails with '半角英数字とハイフンで入力してください。'. 'AB-01' passes.
**Parameters:** Pattern ^[0-9A-Za-z\-]+$ (NyuryokuCheck.cs:22,74-77)
**Edge cases handled:** Full-width characters rejected; Length is checked first
**Confidence:** High

### RULE-074: Time validation
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/NyuryokuCheck.cs:18-19`
**Also cited:** 67-71
**Plain English:** A time must be zero-padded HH:mm from 00:00 to 23:59.
**Specification:**
  Given Inputs '08:30', '24:00', '8:30', '12:60'
  When  IsTime runs
  Then  Only '08:30' passes.
**Parameters:** Pattern ^([01][0-9]|2[0-3]):[0-5][0-9]$
**Edge cases handled:** No seconds allowed; Optional blank skips the check (GamenUtil.cs:118-130)
**Confidence:** High

### RULE-075: Required-field check treats whitespace as empty
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/NyuryokuCheck.cs:24-28`
**Plain English:** An input that is empty or only whitespace counts as not entered.
**Specification:**
  Given A required text field containing '   '
  When  The required check runs
  Then  It fails (not entered). A non-required field that is blank passes and later checks are skipped.
**Parameters:** none
**Edge cases handled:** Optional blank skips format checks (GamenUtil.cs:62-73, 90-130)
**Confidence:** High

### RULE-076: Non-negative decimal digit limits
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/NyuryokuCheck.cs:36-52`
**Plain English:** A number must be non-negative, ASCII digits only, with integer and fraction digits within limits.
**Specification:**
  Given Limits integer 3, decimal 2
  When  '123.45' is checked, then '1234', '-1', '1.234' and '１２'
  Then  '123.45' passes, the others fail. With decimal digits 0 only integers are accepted and '.' is rejected.
**Parameters:** seisuKeta, shosuKeta supplied by caller
**Edge cases handled:** No sign, no thousands separators; A decimal point needs at least 1 digit after it ('5.' fails); Text trimmed first; The error message wording is built by SuchiKetaSetsumei (GamenUtil.cs:142-148)
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (NyuryokuCheck.cs:36-52 is a generic UI input-format check (non-negative, ASCII digits, integer/fraction digit limits) that shows no message and does no calculation. The spec matches the code: with 3 integer and 2 decimal digits, '123.45' passes, and '1234', '-1', '1.234' and full-width '１２' fail; wi…

### RULE-077: Date validation with year range
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Common/NyuryokuCheck.cs:54-65`
**Plain English:** A date must be a real yyyy-MM-dd date with year 2000 to 2099.
**Specification:**
  Given Inputs '2026-12-01', '1999-12-31', '2026-02-30'
  When  IsDate runs
  Then  The first passes. The other two fail, one for year range and one for being an impossible date.
**Parameters:** DATE_NEN_MIN=2000, DATE_NEN_MAX=2099, format yyyy-MM-dd
**Edge cases handled:** Reason for the lower bound: DateTimePicker cannot handle years before 1753; The error message includes an example date (GamenUtil.cs:103-116)
**Confidence:** High

### RULE-078: Bins in use cannot be deleted
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:127-156`
**Also cited:** legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:154-179
**Plain English:** Only an existing bin can be deleted, and only if no mix table unit quantity or dynamic load record references it. Otherwise the user must clear the in-use flag.
**Specification:**
  Given Bin 7 is referenced by 3 mix table unit quantity rows
  When  The user presses Delete
  Then  Deletion is blocked with a message naming the 3 references and advising to untick 'in use'. If there are no references, a confirmation (default No) is shown and the row is then deleted. A bin number that is not registered gives 'select a bin from the list'.
**Parameters:** Reference tables: M_HAIGO_TANNI first, then T_DOKAJU (FrmBin.Db.cs:158-173)
**Edge cases handled:** The message reports the count from only the first table that has references; The check is made at the screen and again nowhere in DeleteBin, so a reference added in between could slip through
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The rule matches the code. btnSakujo_Click (FrmBin.cs:127-156) checks that the bin number is a valid integer and the bin exists. If not, it shows "削除するビンを一覧から選んでください。" (select the bin to delete from the list). It then calls GetSakujoFukaRiyu. That function (FrmBin.Db.cs:158-173) counts M_HAIGO_TANNI…

### RULE-079: Bin symbol format and case-insensitive uniqueness
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:245-258`
**Also cited:** legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:13-36; legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:73-78
**Plain English:** The bin symbol is required, 1 to 5 half-width alphanumeric characters, and must not duplicate another bin's symbol, ignoring case.
**Specification:**
  Given Bin 3 is being registered with symbol 'g1' and bin 2 already has 'G1'
  When  The user registers
  Then  Registration is rejected because 'g1' equals 'G1' case-insensitively on a different bin. Symbols like 'G1' are accepted if unique. Symbols such as 'ABCDEF' (6 characters) or 'G-1' are rejected.
**Parameters:** KETA_BIN_KIGO=5; regex ^[0-9A-Za-z]{1,5}$ applied after trimming; uniqueness uses UPPER() and excludes the bin's own number (defined in FrmBin.Db.cs:14, 33-35, 74-78)
**Edge cases handled:** Input is trimmed before the check; A bin can keep its own symbol on update
**Confidence:** High

### RULE-080: Bin number range 1-13
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:260-274`
**Plain English:** A weighing bin number must be a required whole number from 1 to 13, because the report has 13 bin columns.
**Specification:**
  Given A bin registration form
  When  The user registers with a bin number of 0, 14, blank, or non-numeric (more than 2 digits)
  Then  Registration is rejected with an error and focus returns to the bin number field. 1 to 13 is accepted.
**Parameters:** BIN_NO_MIN=1, BIN_NO_MAX=13, KETA_BIN_NO=2 digits
**Edge cases handled:** Blank or non-integer input is rejected by the numeric check; Limit is tied to the 13-column report layout
**Confidence:** High

### RULE-081: New bin must not overwrite an existing bin number
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:277-290`
**Plain English:** When entering a new bin, the bin number must not already be registered. Existing bins are changed only by selecting them from the list.
**Specification:**
  Given Bin 5 already exists and the form is in new-entry mode
  When  The user enters bin number 5 and registers
  Then  Registration is rejected with 'already registered, select from the list'. The database save also throws if a new entry finds an existing row (FrmBin.Db.cs:85-94), so the check holds even if another PC added it first.
**Parameters:** _isShinki flag set by the New button or by clearing the form
**Edge cases handled:** In update mode (bin selected from the list) the bin number is read-only and the save runs as an update; In update mode, if the row has vanished the save inserts instead
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The rule matches the code. FrmBin.cs:280-290 rejects registration when _isShinki is true and IsSonzai(binNo) is true, and shows the message "already registered, select from the list". FrmBin.Db.cs:85-94 repeats the check inside a transaction and throws InvalidOperationException if a new entry finds…

### RULE-082: Measurement decimal places 0-4
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:292-304`
**Plain English:** A bin's measurement decimal places must be a single-digit whole number from 0 to 4.
**Specification:**
  Given A bin form
  When  The user enters decimal places of 5 or non-numeric
  Then  Registration is rejected. 0 through 4 is accepted. The value drives set value, measured value, mix table unit quantity, and report return amount digits. The report's A and B columns use one more digit (see FrmBin.Db.cs:24).
**Parameters:** KETA_MAX=4
**Edge cases handled:** Entry is limited to 1 digit, so 10 or more cannot be entered
**Confidence:** High

### RULE-083: Maximum bins per material category
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:93-99`
**Also cited:** legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:129-145
**Plain English:** The number of bins in one material category cannot exceed the number of report columns for that category. Unused bins are counted too.
**Specification:**
  Given A material category whose report column count is N, with N other bins already registered in it
  When  Another bin is saved into that category, either new or moved from another category
  Then  Registration is rejected with a message that the category allows only N bins. If the other bins number fewer than N, it passes.
**Parameters:** Limit comes from TanniryoCalc.GetBinSuMax(category), not read here; count is of other bins (BIN_NO <> this one) in the category (FrmBin.Db.cs:133-145)
**Edge cases handled:** Bins with the in-use flag off still count so that re-enabling them still fits the report; Editing an existing bin in a full category passes because it is excluded from its own count
**Confidence:** Medium — What is the maximum bin count for each material category (GetBinSuMax)? Please confirm that the counts add up to 13. / What is the bin limit for each material category (GetBinSuMax values)?

### RULE-084: Contract master field validation
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmKeiyaku.cs:215-255`
**Plain English:** Before saving a contract, the code and name fields must be valid. Contract code, contractor name and site name are required. Address, phone and remarks are optional. Every field has a maximum length. Phone may contain only half-width digits and hyphens.
**Specification:**
  Given A contract entry form
  When  Register is pressed
  Then  Checks run in order and stop at the first failure: code (max 10), contractor name (required, max 50), site name (required, max 50), address (optional, max 100), phone (max 20, regex ^[0-9\-]+$ if non-empty), remarks (optional, max 200). For example, phone '03-1234-5678' passes and '03(1234)5678' is rejected with 'phone must be half-width digits and hyphens'.
**Parameters:** KETA_KEIYAKU_CD=10, KETA_SEKOSHA_MEI=50, KETA_GENBA_MEI=50, KETA_GENBA_JUSHO=100, KETA_TEL=20, KETA_BIKO=200; phone regex ^[0-9\-]+$
**Edge cases handled:** Empty phone skips the regex check; Check order decides which message the user sees first; Code format rules are delegated to GamenUtil.CheckCode, which was not read; Length is probably measured in characters, not bytes (GamenUtil.CheckMojiretsu was not read); Input is trimmed when read into the data object
**Confidence:** Medium — What format does GamenUtil.CheckCode enforce for contract code (allowed characters, case)? Is length measured in characters or bytes?

### RULE-085: Ratios must total 100 per material class
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/HaigoHanei.cs:101-106`
**Plain English:** When a class has ratios and at least one entered quantity, the ratios must add up to exactly 100, or reflection is rejected with an error message.
**Specification:**
  Given A material class with ratios 60 and 30 and at least one entered quantity
  When  Reflection is run
  Then  An error '<class name>の比率の合計が 100 になっていません（合計 90）。比率を直してください。' is returned and no results are produced.
**Parameters:** Required total = 100, an exact decimal comparison with no tolerance. Missing ratios count as 0.
**Edge cases handled:** The check is skipped when no bin in the class has a ratio.; The check is skipped when every quantity in the class is blank.; The total is shown with the format 0.#.; An error in any class aborts the whole reflection and returns empty results.
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The cited code (HaigoHanei.cs:101-106) matches the rule. It sums the ratios (a missing ratio counts as 0). If the sum is not exactly 100 (HIRITSU_GOKEI, a decimal compare with no tolerance), it returns the message "<class name>の比率の合計が 100 になっていません（合計 N）。比率を直してください。". The total is formatted with "0.#…

### RULE-086: Confirm rows whose displayed quantity would change to a non-entered value
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Master/HaigoHanei.cs:34-48`
**Plain English:** Before applying reflection, the user is asked to confirm any bin whose displayed unit quantity exists and differs from the computed result, where the result also differs from what the user entered. This happens when ratios re-split a blend carried over from a previous version.
**Specification:**
  Given A bin displaying 50.0, an entered quantity of 51.0, and a computed result of 50.2
  When  The confirmation list is built
  Then  The bin is listed with before 50.0 and after 50.2. A bin is not listed when the displayed value is blank, the result equals the displayed value, or the result equals the entered quantity.
**Parameters:** None.
**Edge cases handled:** A blank displayed quantity (a new blend) is never listed.; Classes without ratios copy the input, so they are never listed.
**Confidence:** High

### RULE-087: PDF open guard: only .pdf files are opened after export
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmNonyushoPreview.cs:173-194`
**Plain English:** After a delivery-note PDF is saved, it is opened in the default app only if the path has a .pdf extension, so scripts such as .bat files are never run by shell-execute.
**Specification:**
  Given A PDF export succeeded and the user-chosen path is C:\out\nonyusho.bat
  When  HirakuPdf is invoked
  Then  The file is not opened. A warning says the extension is not .pdf. For C:\out\nonyusho.pdf the file is opened, and if opening fails an information message says the PDF was saved but could not be opened.
**Parameters:** extension check delegated to NonyushoPrint.IsPdfPath / PDF_KAKUCHOSHI (not in the listed file)
**Edge cases handled:** The SaveFileDialog uses AddExtension and DefaultExt=pdf, but the user can still type another extension, so the guard is needed; Open failure (Win32Exception or InvalidOperationException) does not undo the saved PDF
**Confidence:** High

### RULE-088: Output condition validation order
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmTanniryoJoken.cs:140-168`
**Plain English:** Before a preview, the form checks the shipping date range, the shipping No range, six judgment criteria and the difference digits, in that order. It stops at the first error, shows a warning and moves focus to that field.
**Specification:**
  Given A user pressing Preview with output conditions entered
  When  Validation runs
  Then  The first failing check shows a warning and focuses its field. Nothing is saved and no preview opens. Example: date from 2026-05-02 and to 2026-05-01 gives 'shipping date start is later than end' and focuses the From date.
**Parameters:** Order: date range, shipping No range, kijun x6, gosa digits. Checks are delegated to TanniryoJokenCheck (Report/TanniryoJokenCheck.cs).
**Edge cases handled:** Date error focuses dtpShukkaBiFrom; No error focuses txtShukkaNoFrom; Blank or invalid criterion names the material in the message
**Confidence:** High

### RULE-089: Shipping date range ordering
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmTanniryoJoken.cs:145-149`
**Also cited:** src/LegacyShukka/Report/TanniryoJokenCheck.cs:55-65
**Plain English:** The shipping date From must not be later than To. The comparison uses dates only.
**Specification:**
  Given From and To shipping dates
  When  The user previews
  Then  If From.Date > To.Date, the error 'shipping date start is later than end' is shown. Equal dates pass.
**Parameters:** Delegates to TanniryoJokenCheck.CheckShukkaBi (TanniryoJokenCheck.cs:58-65)
**Edge cases handled:** Time of day is ignored
**Confidence:** High

### RULE-090: Slip must exist in shipment results
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:132-169`
**Plain English:** A delivery slip can only be produced if the shipment record exists. Contract and mix master data are optional (left join), so missing masters give blanks.
**Specification:**
  Given A slip key with no T_JISSEKI row
  When  The slip is created
  Then  An error is raised: 'no shipment result for ship date X'. If the row exists but the contract or mix master is missing, the corresponding fields are blank.
**Parameters:** Lookup by DenpyoKey; LEFT JOIN M_KEIYAKU and M_HAIGO
**Edge cases handled:** If several rows match, only the first row is used; Cumulative is computed over the same schedule (ship date, contract, mix), so it is per mix per day per site
**Confidence:** High

### RULE-091: PDF output preconditions and result messages
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:125-144`
**Plain English:** PDF output is refused, with nothing deleted or printed, if the destination is blank, the extension is not .pdf, or the 'Microsoft Print to PDF' printer is not installed.
**Specification:**
  Given A PDF export request
  When  ShutsuryokuPdf is called
  Then  The checks run in order: blank path, non-.pdf extension, PDF printer missing (name compared ignoring case). The first failure returns IsSeiko=false with a message and nothing is written
**Parameters:** PDF_PRINTER='Microsoft Print to PDF'
**Edge cases handled:** Printer name matching is case-insensitive
**Confidence:** High

### RULE-092: PDF save path must be a .pdf file
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:77-94`
**Plain English:** A delivery-note PDF may only be saved to a file whose extension is .pdf (case-insensitive) and whose name has no invalid characters, so that nothing else such as .bat or shukka.db gets overwritten or later executed.
**Specification:**
  Given A requested PDF save path
  When  The path is validated before output
  Then  It is accepted only if it is non-blank, the file name has no invalid filename characters (e.g. alternate data stream 'x.bat:y.pdf'), and the extension equals .pdf ignoring case
**Parameters:** PDF_KAKUCHOSHI='.pdf'
**Edge cases handled:** blank or null path rejected; 'report.PDF' accepted; 'x.bat' and 'shukka.db' rejected; 'x.bat:y.pdf' rejected
**Confidence:** High

### RULE-093: Columns included in calculation
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:33-50`
**Plain English:** Only columns that are in use and are not total columns are calculated, and batch volume is usable only if positive.
**Specification:**
  Given A column flagged unused or a total column, or batch volume 0 or negative
  When  Forward or reverse calculation runs
  Then  Unused and total columns are skipped; batch volume <=0 is treated as missing so dependent values are blank
**Parameters:** Batch volume must be > 0
**Edge cases handled:** Surface-water correction value is correction minus pre-correction value; blank when no correction exists
**Confidence:** High

### RULE-094: Volume markup as precondition for ordering-based calculations
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:352-354`
**Plain English:** The forward and reverse calculations use the volume markup only when it is positive; otherwise it is treated as absent.
**Specification:**
  Given Mix YOSEKI_WARIMASHI of 0 or null
  When  Forward and reverse calculations are called
  Then  Markup is passed as null (not 0) to those calculations.
**Parameters:** threshold > 0
**Edge cases handled:** Same guard in unit quantity divisor with seizo > 0
**Confidence:** Medium — Confirm how forward/reverse calculation (in TanniryoCalc.Junsan.cs) behaves when markup is null.

### RULE-095: Warnings for bins with values not shown on the report
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:398-443`
**Also cited:** src/LegacyShukka/Report/TanniryoCalc.cs:411-443; src/LegacyShukka/Report/FrmTanniryoPreview.cs:97-109
**Plain English:** A warning is issued, one per bin, when a bin has dynamic-load set or measured value but is omitted (column overflow, inactive in master, or not in master).
**Specification:**
  Given Bin 9 has measured value but is inactive in M_BIN
  When  Preview opens
  Then  Warning: bin 9 is unused in the weighing bin master, not shown on the report.
**Parameters:** A value means set or measured value; surface water rate alone does not count
**Edge cases handled:** Omitted bins are excluded from totals, [A], [B], judgement
**Confidence:** Medium — Is it acceptable that totals silently omit these bins? / The exclusion of unprinted bins from totals and judgement is only stated in the message text. Please confirm it is enforced in TanniryoCalc.

### RULE-096: Difference percentage decimal places limited to 0-2
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoJokenCheck.cs:10-53`
**Also cited:** src/LegacyShukka/Report/FrmTanniryoJoken.cs:162-166
**Plain English:** The number of decimal places shown for the difference (%) must be an integer from 0 to 2.
**Specification:**
  Given An operator enters the number of decimal places for the difference
  When  The input is validated
  Then  '0', '1', ' 2 ' are accepted; '3', '-1', '1.5' and blank are rejected
**Parameters:** GOSA_KETA_MIN=0; GOSA_KETA_MAX=2
**Confidence:** High

### RULE-097: Pass/fail judgment threshold must be a non-negative decimal
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoJokenCheck.cs:16-36`
**Also cited:** src/LegacyShukka/Report/FrmTanniryoJoken.cs:155-161
**Plain English:** The acceptance criterion (plus/minus percent) for the unit-quantity weighing record must be a non-negative decimal number.
**Specification:**
  Given An operator enters the criterion on the print-condition screen
  When  The input is validated
  Then  '1.5' and ' 0 ' are accepted (1.5 / 0); '-1', '', '1e2', '1,000' and 'abc' are rejected
**Parameters:** Minimum 0 (inclusive); invariant culture; decimal point allowed only; leading and trailing whitespace allowed
**Edge cases handled:** Blank or whitespace is rejected; Sign, thousands separator and exponent are rejected; 0 is accepted
**Confidence:** High

### RULE-098: Shipping No range format and prefix comparison
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoJokenCheck.cs:74-101`
**Also cited:** src/LegacyShukka/Report/TanniryoJokenCheck.cs:67-101
**Plain English:** Each shipping No entered must look like 001, 001-01 or 001-01-02. If both are entered, the start must not be after the end, comparing only the shorter length as character codes. This matches how the report SQL compares key prefixes.
**Specification:**
  Given Shipping No From and To, either of which may be blank
  When  The user previews
  Then  A bad format is rejected. A start greater than the end over the shorter length is rejected. Example: start '002-01' and end '002' is allowed. Start '003' and end '002-01' is rejected. A blank on either side skips the range check.
**Parameters:** Regex ^[0-9]{3}(-[0-9]{2,3}){0,2}$ (TanniryoJokenCheck.cs:100)
**Edge cases handled:** The branch and slip parts may have 3 digits; Values are trimmed
**Confidence:** Medium — Citation was corrected by referee (The rule's behavior is real, but the cited lines only call it. FrmTanniryoJoken.cs:150-154 calls TanniryoJokenCheck.CheckShukkaNo(txtShukkaNoFrom.Text, txtShukkaNoTo.Text). If it returns a message, the code shows the warning and puts focus back on the From box. The checking logic is in TanniryoJokenCheck.cs:74-95, and the format check is at line 100. I did not o…

### RULE-099: Batch registration requires existing shipment record and unique batch number
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:188-213`
**Also cited:** legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:522-538
**Plain English:** A dynamic-load batch can only be saved against an existing shipment slip, and a new batch cannot reuse a batch number already on that slip.
**Specification:**
  Given Slip key 2026-12-01 / 001-01 / cumulative units 2 has no T_JISSEKI row, or already has batch 3
  When  SaveBatch is called (new) for that slip with batch number 3
  Then  Save is rejected with an exception: 'no shipment record' if the slip is missing, or 'batch number 3 already used' if isShinki and the batch exists; nothing is written
**Parameters:** isShinki flag; key = SHUKKA_BI + SHUKKA_NO + EDABAN + RUIKEI_DAISU
**Edge cases handled:** Edits (isShinki=false) skip the duplicate-batch check and replace the batch
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read both cited locations. The rule is faithful to the code. CheckBatchBangou (FrmDokaju.Db.cs:194-201) runs inside the save transaction. It throws if no T_JISSEKI row exists for the slip key. It also throws if isShinki is true and the batch number already exists on that slip. The UI check CheckBa…

### RULE-100: Daily cumulative batch number must be unique within shipment date
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:202-212`
**Also cited:** legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:544-562
**Plain English:** The daily cumulative batch number (RUIKEI_BATCH_NO) may not be used by any other batch on the same shipment date.
**Specification:**
  Given Shipment date 2026-12-01 where slip 001-01 no.2 already uses daily cumulative batch no. 5
  When  A different batch is saved with daily cumulative batch no. 5
  Then  Save is rejected: 'daily cumulative batch no. 5 is used by 001-01 slip no. 2'. The batch being edited is excluded from the check
**Parameters:** Scope: SHUKKA_BI; excludes own key+batch
**Edge cases handled:** When editing an existing batch whose stored number is unchanged, the check is skipped so legacy duplicated data can still be fixed; Only the first conflicting slip (ordered by shukka no, edaban, daisu) is reported
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmDokaju.Db.cs:191-213 and FrmDokaju.cs:544-562. The code rejects a save when the daily cumulative batch number (当日累計バッチ数) is already used by another batch on the same shipment date. The check runs in the save transaction and again at the screen. The batch being saved is excluded through its…

### RULE-101: Shipment record cannot be deleted while dynamic-load batches exist
**Category:** Validation
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmJisseki.Db.cs:132-169`
**Plain English:** A slip with any registered dynamic-load batch cannot be deleted; batches must be deleted first. The check is repeated inside the delete transaction.
**Specification:**
  Given Slip with 2 distinct batches in T_DOKAJU
  When  Delete is attempted
  Then  Refused with message citing 2 batches; with none, the slip is deleted and remaining slip numbers are not renumbered
**Parameters:** count = COUNT(DISTINCT BATCH_NO)
**Edge cases handled:** Another PC adding a batch after the UI check still blocks via recheck; Deleted numbers remain gaps unless it was the max
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmJisseki.Db.cs:132-169. The Given/When/Then matches the code. GetSakujoFukaRiyu counts COUNT(DISTINCT BATCH_NO) in T_DOKAJU for the slip key. If the count is above 0, it returns a refusal message that includes the batch count. DeleteJisseki runs the same check again inside the transaction a…

### RULE-102: Delivery note printing requires a selected slip
**Category:** Validation
**Priority:** P2
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:150-161`
**Plain English:** The delivery note (納入書) can only be previewed for a slip selected in the list.
**Specification:**
  Given No slip selected
  When  The user presses the delivery note button
  Then  The message 'select a slip from the list' is shown and no preview opens. If a slip is selected, the preview opens for that slip key.
**Edge cases handled:** A slip that has not been saved cannot be previewed because it is not in the list.
**Confidence:** High

### RULE-103: Keep window inside the working area
**Category:** Validation
**Priority:** P2
**Source:** `src/LegacyShukka/Common/GamenFont.cs:89-104`
**Plain English:** On load, a Normal-state window is shrunk to fit the working area (screen minus taskbar) and moved so it is fully inside.
**Specification:**
  Given A 1600x1000 window on a 1366x728 working area at left 500
  When  The form loads
  Then  The width becomes 1366 and the height 728. X is clamped to 0 and Y to the area top.
**Edge cases handled:** Minimized or maximized windows are not adjusted; The screen is chosen from the owner form if there is one
**Confidence:** High

### RULE-104: Required fields and field limits
**Category:** Validation
**Priority:** P2
**Source:** `src/LegacyShukka/Master/FrmBin.cs:232-239`
**Plain English:** Material category must be selected, material name is required (max 20 chars), and measurement decimal places are required.
**Specification:**
  Given A bin form with a blank material category or material name
  When  The user registers
  Then  Registration is rejected at the first failing field, checked in order: bin no, material category, material name, bin symbol, decimal places.
**Parameters:** KETA_ZAIRYO_MEI=20
**Edge cases handled:** Checks are short-circuited, so only the first error is reported
**Confidence:** High

### RULE-105: Missing shipping record
**Category:** Validation
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:234-237`
**Plain English:** A report cannot be built for a voucher that has no shipping result record.
**Specification:**
  Given A voucher key not in T_JISSEKI
  When  Reading the input
  Then  An InvalidOperationException stating there is no shipping result for that date and voucher is raised.
**Parameters:** none
**Confidence:** High

### RULE-106: Shipment date display format
**Category:** Validation
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoPrint.cs:252-259`
**Plain English:** A shipment date stored as yyyy-MM-dd is shown as yyyy/MM/dd. Any other text is printed unchanged.
**Specification:**
  Given Shipment date text 2026-12-08, or the text 'N/A'
  When  The header is drawn
  Then  2026-12-08 prints as 2026/12/08, and 'N/A' prints as 'N/A'.
**Parameters:** Input format yyyy-MM-dd; output format yyyy/MM/dd
**Edge cases handled:** Invalid dates such as 2026-02-30 print as-is
**Confidence:** High

## Lifecycle

### RULE-107: Mix deletion guard and cascade
**Category:** Lifecycle
**Priority:** P0
**Source:** `Master/FrmHaigo.cs:190-219`
**Plain English:** Only an existing, selected mix can be deleted. It is blocked if any shipment result or shipment plan uses it. Deleting it also deletes its unit-quantity rows after confirmation.
**Specification:**
  Given Mix H001 with 2 unit-quantity rows, 0 results and 0 plans
  When  The user presses Delete and confirms
  Then  The message says the 2 unit-quantity rows are deleted too. Both M_HAIGO_TANNI and M_HAIGO rows are removed in one transaction, the list is refreshed and the form is cleared. If the mix has 1 or more T_JISSEKI rows (checked first) or T_YOTEI rows, deletion is refused with the count.
**Parameters:** The checks are in FrmHaigo.Db.cs:205-219, results before plans. The confirmation is the dangerous type (third argument true).
**Edge cases handled:** A blank or non-existent mix No gives 'select a mix from the list'.
**Confidence:** High

### RULE-108: Registered plan key fields are immutable
**Category:** Lifecycle
**Priority:** P1
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:493-541`
**Plain English:** An existing plan can only have its quantity, start time and remarks changed; shipping date, contract and mix are locked because they form the key.
**Specification:**
  Given A plan selected from the list
  When  It is updated
  Then  Only YOTEI_SURYO, KAISHI_JIKOKU and BIKO change; if the plan no longer exists (deleted on another PC) the update fails with an error
**Parameters:** none
**Edge cases handled:** Key input fields are read-only (lines 317-324); Zero rows updated raises an error
**Confidence:** High

### RULE-109: Unit-quantity rows persisted per in-use bin
**Category:** Lifecycle
**Priority:** P1
**Source:** `Master/FrmHaigo.Db.cs:104-166`
**Also cited:** (SaveHaigo and SaveTanni), with the caller at Master/FrmHaigo.cs:430-436 (TorokuJikko). Line numbers in the Db.cs range are approximate.; legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:144-169
**Plain English:** Registering saves the mix and its unit-quantity grid in one transaction. Only in-use bins appear. A row with no ratio, no quantity and no mix-table quantity is not stored, and rows for bins no longer in use are removed.
**Specification:**
  Given A grid with bin 3 fully blank and a bin that was later set to unused
  When  The user confirms registration
  Then  No M_HAIGO_TANNI row is stored for bin 3. Rows for unused bins are deleted. The mix is saved as an insert (new mode) or update (edit mode), and then re-displayed in edit mode.
**Parameters:** The persistence is in FrmHaigo.Db.cs:111-169, with M_BIN.SHIYO_FLG = 1 meaning in use.
**Edge cases handled:** A ratio-only row is stored.
**Confidence:** Medium — Is deleting unit-quantity rows of unused bins on every save intended, with the loss of historical values if a bin is later re-enabled?

### RULE-110: Bin save: new versus edit (upsert)
**Category:** Lifecycle
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:80-108`
**Plain English:** A new registration never overwrites an existing bin number. Editing updates the bin if it exists and inserts it if it does not.
**Specification:**
  Given Bin number 3 already exists
  When  SaveBin is called with isShinki=true
  Then  It fails with 'ビン番号 3 はすでに登録されています。' and the transaction is rolled back. With isShinki=false, bin 3 is updated. If bin 3 did not exist, it would be inserted.
**Parameters:** Fields saved: ZAIRYO_KBN, ZAIRYO_MEI, KEIRYO_KETA, SHIYO_FLG (1 = in use, 0 = not in use), BIN_KIGO (trimmed).
**Edge cases handled:** The edit path inserts when the bin number is missing; Runs in a single transaction
**Confidence:** High

### RULE-111: Recipe save: new versus edit (upsert)
**Category:** Lifecycle
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:105-142`
**Plain English:** A new recipe cannot overwrite an existing recipe number. Editing updates if the number exists and inserts if it does not.
**Specification:**
  Given Recipe '100' exists
  When  SaveHaigo is called with isShinki=true
  Then  It throws 'already registered' and nothing is saved. With isShinki=false, it updates the recipe header and then the unit quantities.
**Parameters:** Header fields: YOBIKATA, YOBI_KYODO, SLUMP, SAIDAI_SUNPO, CEMENT_SHURUI, YOSEKI_WARIMASHI, BIKO, SAIKOTSUZAI_RITSU.
**Edge cases handled:** Duplicate check and write share one transaction
**Confidence:** High

### RULE-112: Batch edit and new-entry lifecycle
**Category:** Lifecycle
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:197-222`
**Plain English:** A batch is either new (insert) or registered (update). Registering shows a confirmation, saves in one transaction, and reloads the list. Voucher and batch no. are fixed for registered batches.
**Specification:**
  Given The form is in new mode (_isShinki true) or showing a registered batch
  When  Register is confirmed
  Then  New mode inserts the batch and its bin details. Edit mode updates them. Afterwards the list is refreshed and the batch reselected, and the mode becomes registered. When showing a registered batch, voucher and batch no. are locked (cumulative no. is still editable). In new mode the voucher and batch no. are editable. Opening a date with no batches clears and disables the inputs.
**Parameters:** state flag=_isShinki
**Edge cases handled:** Declining the confirmation changes nothing; On DB errors the screen state is not changed
**Confidence:** High

### RULE-113: Batch delete guard
**Category:** Lifecycle
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:227-243`
**Plain English:** Only an existing, registered batch selected from the list can be deleted, after a warning confirmation.
**Specification:**
  Given The form is in new mode, or no voucher is selected, or the batch no. is invalid, or the batch does not exist in the DB
  When  Delete is pressed
  Then  It is refused with 'choose a batch from the list'. Otherwise, after confirmation, the batch is deleted and the list for that shipping date is reloaded.
**Parameters:** none
**Edge cases handled:** Batch no. must be a valid integer of at most 2 digits
**Confidence:** High

### RULE-114: Slip save mode and confirmation
**Category:** Lifecycle
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:163-190`
**Plain English:** The screen is in new-entry or edit mode. The mode decides whether Register inserts or updates, and the user must confirm first. After saving, the slip is shown in edit mode.
**Specification:**
  Given New-entry mode, plan 001-01 selected, valid inputs
  When  The user presses Register and confirms
  Then  A new slip is inserted. The screen reloads the list, selects the new slip and switches to edit mode (_isShinki=false). A declined confirmation saves nothing. In edit mode the existing key is updated.
**Edge cases handled:** On open, after a date change, after a delete, or after the New button, the screen goes to new-entry mode.; Selecting a list row switches to edit mode and disables the plan selector.
**Confidence:** High

### RULE-115: Unregistered code keeps input but clears selection
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Common/CodeComboRendo.cs:42-46`
**Plain English:** A code that is not in the master leaves the combo unselected, and the typed text is kept in trimmed form. The field counts as unregistered while it has text and nothing is selected. The effective code is empty when nothing is selected.
**Specification:**
  Given Code field text 'ZZZ' that is not in the master
  When  The input is confirmed
  Then  The combo selection is -1, the text becomes 'ZZZ' (trimmed), Code returns '' and IsMitoroku is true
**Edge cases handled:** Blank or whitespace-only text is not counted as unregistered
**Confidence:** High

### RULE-116: Atomic transaction with rollback on any failure
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbAccess.cs:167-181`
**Plain English:** A multi-statement update either commits completely or is rolled back completely. Any exception rolls everything back and is then re-thrown.
**Specification:**
  Given A multi-statement shipment update run inside RunInTransaction
  When  A statement throws partway through
  Then  The whole transaction is rolled back, so no partial changes persist, and the original exception is re-thrown. If no exception occurs, the transaction commits.
**Parameters:** none
**Edge cases handled:** Statements run without a transaction (the plain overloads) auto-commit individually; Each call opens its own connection (Pooling=false), so separate calls are not atomic with each other
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The Given/When/Then matches the code at DbAccess.cs:167-181. It opens a transaction and runs the body. It commits if the body succeeds. On any exception it rolls back and rethrows with 'throw;'. This is a generic technical wrapper, so it is infrastructure and not a domain rule. It contains no shipme…

### RULE-117: Database bootstrap with sample data only for a brand-new DB, all-or-nothing
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInit.cs:13-36`
**Also cited:** src/LegacyShukka/Common/DbInitSample.cs:34-45
**Plain English:** On startup, tables are created if missing; sample data is loaded only when the DB file did not exist. If initialization fails on a new DB, the half-built file is deleted so the next start retries with sample data.
**Specification:**
  Given No DB file exists at startup
  When  Init runs and CreateTables or InsertSampleData throws
  Then  The transaction rolls back, the new DB file is deleted and the error is rethrown. If the file already existed, no sample data is inserted and the file is not deleted.
**Parameters:** isNew = file does not exist at DbAccess.DbPath
**Edge cases handled:** Existing DB: only CreateTables and migrations run; Failure on an existing DB: file kept, error rethrown
**Confidence:** High

### RULE-118: Convert REAL decimal columns to exact TEXT decimals
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIko.cs:19-118`
**Plain English:** If any decimal column of a table is not TEXT (the old REAL type), the table is rebuilt to the current definition. The values are read as decimals and stored as text, so REAL 3.3 becomes "3.3". Columns that exist only in the old table are kept, and the old table is dropped and replaced.
**Specification:**
  Given Old T_YOTEI with YOTEI_SURYO stored as REAL 3.3
  When  Startup runs
  Then  A new table is created, rows are copied with the value converted to decimal 3.3 and stored as "3.3", the old table is dropped and the new one renamed. If all decimal columns are already TEXT, nothing happens. It all runs in the init transaction and rolls back on failure.
**Parameters:** Decimal columns: M_HAIGO (YOSEKI_WARIMASHI, SAIKOTSUZAI_RITSU); M_HAIGO_TANNI (HAIGO_RYO, TANNI_RYO, KONGO_HIRITSU); T_YOTEI.YOTEI_SURYO; T_JISSEKI.SEIZO_RYO; T_DOKAJU (NERI_RYO, SETTEI_CHI, KEIRYO_CHI, HYOMENSUI_RITSU)
**Edge cases handled:** NULL stays NULL; Any double or float value in a non-decimal column is also converted to decimal; Old-only columns are re-added with their original type
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIko.cs lines 19-118. The Given/When/Then matches the code. SUCHI_RETSU lists the decimal columns. IkoSuchiText, HasTextIgaiRetsu and TsukuriNaosu rebuild any table that has a non-TEXT decimal column. TsukuriNaosu creates the new table, keeps legacy-only columns with ALTER TABLE ADD COLU…

### RULE-119: Detect legacy-key tables requiring migration
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:53-89`
**Plain English:** A table is treated as old-version only if T_YOTEI has YOTEI_NO, or T_JISSEKI/T_DOKAJU lack EDABAN; current-version or missing tables are left alone.
**Specification:**
  Given A DB where T_YOTEI has YOTEI_NO, T_JISSEKI has no EDABAN, and T_DOKAJU already has EDABAN
  When  Startup DbInit runs the key migration
  Then  T_YOTEI and T_JISSEKI are renamed to *_KYU (any older *_KYU dropped) and recreated with the current definition; T_DOKAJU is untouched. If none qualify, nothing happens.
**Parameters:** suffix _KYU; tables T_YOTEI, T_JISSEKI, T_DOKAJU in that order; marker columns YOTEI_NO / EDABAN
**Edge cases handled:** Table with zero columns (nonexistent) is not migrated; Old _KYU table is dropped before rename, so repeated migration loses the earlier backup; Runs inside the DbInit transaction; failure rolls back everything; Dokaju is migrated only if T_DOKAJU is old, but denpyo map is built from whatever was loaded
**Confidence:** High

### RULE-120: Bin in-use flag (soft retire)
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:198-227`
**Plain English:** Each bin has an in-use flag (1 in use, 0 not in use). New bins default to in use, and it is how bins that are no longer needed are retired instead of deleted.
**Specification:**
  Given A bin with SHIYO_FLG=1
  When  The user unticks 'in use' and registers
  Then  The bin is stored with SHIYO_FLG=0 and is listed as 'not in use'. It still counts toward the category bin limit and still blocks deletion if it is referenced.
**Parameters:** SHIYO_FLG 1 or 0; list shows 使用 or 未使用 (FrmBin.Db.cs:62)
**Edge cases handled:** The flag only governs display and later mix bin assignment, which is outside this file
**Confidence:** Medium — How do mix and report logic treat bins whose in-use flag is 0? Are they skipped when assigning bin columns?

### RULE-121: Bin registration mode lifecycle (new vs update)
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:84-125`
**Plain English:** The form is in new mode when blank and update mode when a list row is selected. Whether a save adds or updates follows the screen mode, not just whether the row exists. After saving, the form moves to update mode on the saved bin.
**Specification:**
  Given A user who enters a new bin and confirms
  When  Registration succeeds
  Then  The bin is inserted, the form becomes update mode with the bin number read-only, and the saved bin is reselected in the list. Delete or the New button returns the form to new mode with the 'in use' checkbox ticked by default.
**Parameters:** Confirmation message differs for add and update; default for a new bin is in use (SHIYO_FLG=1)
**Edge cases handled:** Selecting a list row switches to update mode; Delete clears the input and returns to new mode
**Confidence:** High

### RULE-122: New versus update decided by screen state, with duplicate guard
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmKeiyaku.cs:90-118`
**Also cited:** src/LegacyShukka/Master/FrmKeiyaku.cs:296-319
**Plain English:** Whether a save adds or updates a contract depends on whether the user chose New or picked an existing row. It does not depend on whether the code happens to exist. A New entry whose code already exists is rejected, so an existing contract cannot be overwritten by mistake.
**Specification:**
  Given The screen is in new-entry state (_isShinki=true) and contract code 'K001' already exists
  When  Register is pressed
  Then  The pre-check shows 'Contract code K001 is already registered. To edit it, select it from the list' and nothing is saved. If the code is new, the user is asked to confirm 'add'. After saving, the screen switches to update state (_isShinki=false) with the code field read-only and the saved row selected.
**Parameters:** none
**Edge cases handled:** In update state, an existing code gives UPDATE; In update state, a code that no longer exists (for example deleted by another user) gives INSERT; The confirmation text differs between add and update; Any exception shows 'could not register'
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmKeiyaku.cs lines 83-118 and 285-319. The rule card matches the code. btnToroku_Click (90-118) runs InputCheck and CheckShinkiJufuku, then confirms with an "add" or "update" message chosen by _isShinki. It then calls SaveKeiyaku, sets _isShinki=false, makes the code field read-only, and res…

### RULE-123: Database auto-initialization at startup; abort on failure
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Program.cs:23-33`
**Plain English:** At startup the system creates the SQLite database (shukka.db beside the exe) if missing; if preparation fails the user is told and the application exits without showing the menu.
**Specification:**
  Given The application is launched and shukka.db does not exist next to the exe
  When  Main runs DbInit.Init()
  Then  The DB is created and the menu opens. If Init throws (e.g. read-only folder), an error dialog with the DB path and message appears and the app terminates without opening FrmMenu.
**Parameters:** DB file name shukka.db, located in exe folder (per comment; actual path from DbAccess.DbPath)
**Edge cases handled:** Existing DB: Init is invoked every start; whether it is idempotent or migrates schema is in DbInit, not visible here
**Confidence:** High

### RULE-124: Print and PDF only when the note was built
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmNonyushoPreview.cs:56-103`
**Plain English:** The delivery note data is built from the selected slip key when the preview opens. The print and PDF buttons are enabled only if that build succeeded. If it fails, the user sees an error and the window closes.
**Specification:**
  Given A preview opened for a slip key (shipment No.)
  When  The form loads
  Then  On success the document is shown and the Print and PDF buttons are enabled. On any exception an error message 'Failed to create delivery note' appears and the form closes, so the buttons never become enabled.
**Parameters:** none
**Edge cases handled:** Data is built before rendering so DB errors do not occur during preview drawing; The default constructor uses an empty key DenpyoKey('',0,0,0); a null key is replaced by the same empty key
**Confidence:** High

### RULE-125: Calculate all slips up front; abort on failure
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmTanniryoPreview.cs:65-82`
**Plain English:** All slip results are calculated before the preview is drawn. The first calculation error stops report creation.
**Specification:**
  Given A list of slip keys and a flag for printing the pass/fail criteria
  When  The preview form loads
  Then  TanniryoCalc.Sakusei runs for every slip, and the pages are built with the company name and the criteria flag. If any step throws, an error dialog '帳票の作成に失敗しました' is shown and the form closes.
**Parameters:** None
**Edge cases handled:** An empty list gives 0 pages and a disabled print button
**Confidence:** High

### RULE-126: Safe PDF write via temp file, wait, and replace
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:146-173`
**Plain English:** The PDF is printed to a temporary file in the destination folder, then replaces the destination only after it is confirmed complete, so a failed export keeps the old PDF. The temp file is deleted on failure.
**Specification:**
  Given A valid .pdf destination and the PDF printer installed
  When  The export runs
  Then  Print to '~nonyusho_<guid>.pdf' in the same folder. If printing throws, the file never completes, or the move fails, return failure and delete the temp file (warning if it cannot be deleted). Otherwise move over the destination (overwrite) and return success 'PDF を保存しました。'
**Parameters:** ICHIJI_FILE_ATAMA='~nonyusho_'
**Edge cases handled:** Destination open in another app causes a move failure with a specific message; Temp file that cannot be deleted adds a warning with its path
**Confidence:** High

### RULE-127: One slip per page set, continuation pages and page numbering
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoPrint.cs:95-134`
**Plain English:** Each shipment prints on its own page(s), in the order supplied (shipment No order). A slip that does not fit goes on extra pages. Page numbers run continuously across the whole print job.
**Specification:**
  Given 3 slips taking 1, 2 and 1 pages
  When  The print job runs
  Then  4 pages are printed, numbered P. 1 to P. 4. Slip 2's second page has the title 単位量計量印字記録（つづき）. Total PageSu = 4. The job restarts at slip 0, page 1 on every preview or print. An empty slip list cancels the print.
**Parameters:** TSUZUKI text = （つづき）; A4 portrait forced
**Edge cases handled:** Empty list cancels printing (101-104); The paper size is forced to A4 portrait even if the printer is changed (107-112); The formula explanation may occupy a page without a table (see the formula rule)
**Confidence:** High

### RULE-128: Batch save is replace-all of bin rows with batch-level values
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:156-186`
**Plain English:** Saving a batch atomically deletes its existing bin rows and inserts the new ones; batch-level values are repeated on every bin row. At least one bin is required.
**Specification:**
  Given A batch with 3 bin rows, edited to 2 bins
  When  SaveBatch runs
  Then  In one transaction all old rows for the key+batch are deleted and 2 rows inserted, each carrying the same daily cumulative batch no., measurement time and kneading amount
**Parameters:** Row keys: slip key + BATCH_NO + BIN_NO
**Edge cases handled:** Empty bin list throws 'no bins to register' before any DB change; Any validation failure rolls back so the old batch is kept
**Confidence:** High

### RULE-129: Editing a shipment record updates only vehicle, production amount, departure time
**Category:** Lifecycle
**Priority:** P1
**Source:** `src/LegacyShukka/Shukka/FrmJisseki.Db.cs:80-109`
**Plain English:** Editing an existing slip changes only SHA_BAN, SEIZO_RYO and HATSU_JIKOKU; numbering is unchanged and a missing slip is an error.
**Specification:**
  Given Existing slip 001-01 no. 2 with daily count 4
  When  Saved as edit with a new vehicle number
  Then  Vehicle, amount and departure time updated; daily count stays 4; zero rows updated raises 'slip not found'
**Parameters:** none
**Confidence:** High

### RULE-130: Code field and combo stay in sync with a re-entrancy guard
**Category:** Lifecycle
**Priority:** P2
**Source:** `src/LegacyShukka/Common/CodeComboRendo.cs:52-123`
**Plain English:** Choosing from the combo, or changing it in code, fills the code field with that code. SetCode confirms a code programmatically and Clear is SetCode(''). An internal flag stops the two controls from triggering each other.
**Specification:**
  Given A bound code field and combo
  When  The combo selection changes, or Leave or Enter fires on the field, or SetCode or Clear is called
  Then  The combo selection changes, or the text is set to the selected code (or '' when nothing is selected). Enter is consumed so no beep sounds.
**Edge cases handled:** The combo handler does nothing while the sync flag is set
**Confidence:** High

### RULE-131: Add missing columns to older databases
**Category:** Lifecycle
**Priority:** P2
**Source:** `src/LegacyShukka/Common/DbInit.cs:157-173`
**Plain English:** Columns added in later versions are added when absent, with blank values. Adding RUIKEI_BATCH_NO or BIN_KIGO triggers a data migration. Obsolete columns are left in place and ignored.
**Specification:**
  Given An old DB lacking a newer column
  When  Startup runs
  Then  ALTER TABLE ADD COLUMN is run only if the column is absent. A true result triggers the matching migration.
**Parameters:** Checked columns: T_DOKAJU.KEIRYO_JIKOKU and RUIKEI_BATCH_NO, M_HAIGO.SAIKOTSUZAI_RITSU, M_BIN.BIN_KIGO, M_HAIGO_TANNI.HAIGO_RYO, T_JISSEKI.TOJITSU_RUIKEI_DAISU
**Edge cases handled:** Old HIRITSU and SHIYO_ZAIRYO_MEI columns are left and not read
**Confidence:** High

## Policy

### RULE-132: Default volume surcharge for a new mix
**Category:** Policy
**Priority:** P1
**Source:** `Master/FrmHaigo.cs:260-274`
**Also cited:** src/LegacyShukka/Common/DbInitSample.cs:16-17
**Plain English:** A new mix starts with volume surcharge 1.015, and every other field and every unit-quantity cell is blank.
**Specification:**
  Given The user clicks New or opens the form
  When  The input is cleared
  Then  The surcharge field shows 1.015, the mix No is editable, and the grid lists in-use bins with blank values.
**Parameters:** DbInit.YOSEKI_WARIMASHI_SHOKICHI = 1.015 (Common/DbInitSample.cs:17)
**Confidence:** High

### RULE-133: Percent-difference display decimals
**Category:** Policy
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Common/Settei.cs:88`
**Also cited:** (with GetInt at lines 59-67)
**Plain English:** The number of decimal places shown for the difference (%) comes from the setting GOSA_INJI_KETA, with a default of 0 decimals.
**Specification:**
  Given GOSA_INJI_KETA is missing or non-integer
  When  GosaInjiKeta is read
  Then  0 is returned, so the difference is rounded to whole percent. If it is '1', one decimal place is used.
**Parameters:** Key GOSA_INJI_KETA; default 0
**Edge cases handled:** A value such as '1.5' fails the integer parse and falls back to 0; No range check on the value (a negative value is accepted)
**Confidence:** Medium — Citation was corrected by referee (Lines 19-20 only hold a doc comment and the constant KEY_GOSA_INJI_KETA = "GOSA_INJI_KETA". They contain no default or parsing logic. The behavior is implemented at Settei.cs:88, 'GosaInjiKeta => GetInt(KEY_GOSA_INJI_KETA, 0)'. GetInt (lines 59-67) returns the default 0 when the key is missing or the value is not an integer, and returns the parsed integer otherw…

### RULE-134: Surface water rate only for aggregates
**Category:** Policy
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:449-477`
**Plain English:** Only aggregate (kotsuzai) bins accept a surface water rate. For other materials the cell is read-only. Set and measured values display with the bin's measuring digits.
**Specification:**
  Given A bin row whose material category is not aggregate
  When  The detail grid is displayed
  Then  The surface water cell is locked. Aggregate bins can be edited and the value may be left empty (null). Example: a cement bin cannot get a surface water rate.
**Parameters:** ZairyoKbn.IsKotsuzai(kbn); display decimals=KEIRYO_KETA
**Edge cases handled:** The saved value is not rounded if the stored decimals exceed the bin's digits
**Confidence:** High

### RULE-135: Slip inherits contract and mix design from the plan
**Category:** Policy
**Priority:** P1
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:36-74`
**Plain English:** A slip's contract code and mix design number always come from its parent plan. The slip screen shows them but cannot change them. The slip number, shipping date and daily cumulative count are also read-only.
**Specification:**
  Given A plan with contract K001 and mix design 24-18-20
  When  A slip is created for that plan
  Then  The slip displays K001 and 24-18-20 and the fields cannot be edited. Only vehicle number, volume and departure time are user-editable.
**Confidence:** High

### RULE-136: Material category code set (1-6) with names and bin symbols
**Category:** Policy
**Priority:** P1
**Source:** `legacy/legacy-shukka/src/LegacyShukka/Common/ZairyoKbn.cs:9-45`
**Plain English:** There are six material categories, each with a name and a bin symbol prefix. Out-of-range codes give an empty name and symbol.
**Specification:**
  Given category code 6
  When  The name or symbol is requested
  Then  Name is 混和剤 and symbol is AE. Code 0 or 7 returns an empty string. Others: 1 セメント/C, 2 混和材/F, 3 水/W, 4 細骨材/S, 5 粗骨材/G.
**Parameters:** Max = 6; names and symbols as listed
**Edge cases handled:** Codes below 1 or above 6 return an empty string rather than failing
**Confidence:** High

### RULE-137: Foreign keys not enforced, connection mode and no pooling
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbAccess.cs:24-37`
**Plain English:** The SQLite connection does not enforce foreign keys, so referential integrity is not checked by the database. It opens the file in read-write-create mode, which creates the DB file if it is missing. Pooling is off.
**Specification:**
  Given A delete or insert that would violate a foreign key
  When  It runs through DbAccess
  Then  The DB does not reject it. Any referential check must be done by application code.
**Parameters:** ForeignKeys=false; Mode=ReadWriteCreate; Pooling=false; file=shukka.db beside the exe
**Edge cases handled:** A missing DB file is silently created empty
**Confidence:** High

### RULE-138: Query results keep all rows (no implicit primary key merging)
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbAccess.cs:82-119`
**Plain English:** A SELECT returns every row. It must not collapse rows that share the same partial key, such as shipment date plus shipment number plus branch number. Duplicate column names get a numeric suffix.
**Specification:**
  Given A SELECT of only part of a composite key, returning two rows with the same shipment date
  When  DbAccess.Query runs
  Then  Both rows are returned. DataTable.Load is not used because it would apply a primary key and merge them. Duplicate column names are renamed SHUKKA_BI, SHUKKA_BI1, and so on.
**Parameters:** Suffix = increasing integer from 1
**Edge cases handled:** Column type is taken from the schema table, falling back to the reader's field type
**Confidence:** High

### RULE-139: Schema keys and storage conventions for shipping data
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInit.cs:42-149`
**Plain English:** Shipping plan, ticket and dynamic-load records are keyed by ship date + ship no + branch no (+ cumulative unit count for tickets, + batch no + bin no for dynamic load). Decimal quantities are stored as TEXT; numbers, digits and flags as INTEGER. Each bin has a use flag (default 1) and a metering digit count (default 0).
**Specification:**
  Given A fresh database
  When  Tables are created
  Then  T_YOTEI PK=(SHUKKA_BI,SHUKKA_NO,EDABAN). T_JISSEKI PK adds RUIKEI_DAISU. T_DOKAJU PK adds BATCH_NO and BIN_NO. M_HAIGO_TANNI PK=(HAIGO_NO,BIN_NO). Bins without a T_YOTEI_SHIJI row use the planned unit amount M_HAIGO_TANNI.TANNI_RYO. TANNI_RYO is HAIGO_RYO split by KONGO_HIRITSU.
**Parameters:** M_BIN.SHIYO_FLG default 1; KEIRYO_KETA default 0
**Edge cases handled:** RUIKEI_BATCH_NO, KEIRYO_JIKOKU and NERI_RYO are batch-level values repeated on every bin row of the batch; TOJITSU_RUIKEI_DAISU is the per-day ticket sequence across ship nos and branches, max of the day + 1
**Confidence:** Medium — Confirm the numbering and split rules are enforced elsewhere (ShukkaKey.cs, registration code), because this file only documents them in comments.

### RULE-140: Attach each slip to a plan (parent) or create one
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitIkoKey.cs:101-143`
**Plain English:** Every old shipment slip must become a child of a plan: first the plan with its old YOTEI_NO if date/contract/mix match, else any plan with same date/contract/mix, else a new plan is created with remark 移行で作成.
**Specification:**
  Given Old slip 901-02 with YOTEI_NO 5 whose plan has a different mix, and another plan with the same date, contract and mix
  When  Migration reads T_JISSEKI_KYU ordered by SHUKKA_NO
  Then  The slip is attached to the matching plan; if none exists a plan is created with start time = slip dispatch time, remark 移行で作成, and next sequence order
**Parameters:** IKO_YOTEI_BIKO = 移行で作成
**Edge cases handled:** Slip without YOTEI_NO goes by date/contract/mix match; Missing columns treated as empty strings; Created plan has null quantity
**Confidence:** Medium — P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIkoKey.cs:85-159. The code does what the card says in outline. A slip joins the plan whose YOTEI_NO matches and whose date, contract and mix match (129). Otherwise it joins any plan with the same date, contract and mix. If neither exists, a new plan is created with remark 移行で作成, start t…

### RULE-141: Delivery slip numbering (cumulative vehicles) and daily sequence
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitSample.cs:240-295`
**Plain English:** A delivery slip is identified by shipment number, branch and cumulative vehicle number within that schedule. A separate daily cumulative count numbers all slips of the day by departure time. Contract and mix are copied from the schedule.
**Specification:**
  Given 12/01, schedule 001-01, second vehicle, daily sequence 2, departure 08:42, 3.50 m3
  When  A slip is created in T_JISSEKI
  Then  The slip No is 001-01-02, TOJITSU_RUIKEI_DAISU=2, and contract and mix come from T_YOTEI via INSERT...SELECT. If the slip key cannot be parsed, an ArgumentException is raised.
**Parameters:** Production quantities per slip 2.00 to 4.00 m3
**Edge cases handled:** Key not matching a schedule inserts nothing, because the SELECT returns no row; The same vehicle number (SHA_BAN) may serve several slips in a day
**Confidence:** High

### RULE-142: Pass/fail tolerance per material category
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitSample.cs:49-60`
**Plain English:** Weighing pass/fail is judged by a percentage tolerance per material category, and the displayed difference is shown with 0 decimal places.
**Specification:**
  Given Seeded M_SETTEI settings
  When  A measured value is compared with the set value
  Then  Allowed deviation (plus or minus %): cement 1, admixture (混和材) 2, water 1, fine aggregate 3, coarse aggregate 3, chemical admixture (混和剤) 3. Difference display digits = 0.
**Parameters:** HANTEI_KIJUN_1=1, _2=2, _3=1, _4=3, _5=3, _6=3 (%); GOSA_INJI_KETA=0
**Edge cases handled:** Seed comments: cement measured 625 vs set 614 (+2%) fails; 12/03 admixture F1 shows +3% fail against a plus or minus 2% tolerance; 12/02 water +3% fails; 12/04 AE2 -4% fails; cement at exactly +1% is a boundary pass; Pass/fail is not computed here, so it is inferred from the comments and the settings
**Confidence:** Medium — Is the judgement inclusive (difference <= tolerance passes), and is it applied to the rounded 0-decimal difference or the raw percentage?

### RULE-143: Batch record for dynamic-load weighing
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitSample.cs:621-639`
**Plain English:** Each batch records, for every bin used by the mix, the set value, the measured value and the surface-water rate, with in-slip batch number and daily cumulative batch number. Weighing happens before the slip's departure time.
**Specification:**
  Given 12/01 slip 001-01-01 batch 1 (daily no. 1, 08:12, 2.00 m3, mix A04163)
  When  The batch is stored
  Then  One T_DOKAJU row per bin in the A04163 bin order (8,7,4,5,6,1,2,11,12): cement 614 set / 614 measured, water 273.1 / 269.7, and so on. Surface water applies only to aggregates (S1 2.6, S2 3.4, S3 5.1, G1 0.6, G2 1.3); it is NULL for cement, water and admixtures.
**Parameters:** Bin orders per mix: A04163, A05301, B02418, A02418 and A01808 (see BINS_* constants); batch sizes 1.50, 1.75, 2.00 m3
**Edge cases handled:** Only the bins used by the mix get rows; Measured values deviate slightly from set values on purpose to demo pass/fail; Arrays of different lengths from the bin list would cause an index error
**Confidence:** Medium

### RULE-144: Material bins: category and measurement decimals
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Common/DbInitSample.cs:70-101`
**Plain English:** Thirteen storage bins are each tied to a material category, and the category sets the decimal places for set and measured values.
**Specification:**
  Given The bin master M_BIN
  When  Values are stored or displayed
  Then  Category codes: 1 cement, 2 admixture, 3 water, 4 fine aggregate, 5 coarse aggregate, 6 chemical admixture. Decimals: water 1, chemical admixture 2, all others 0. Every bin is in use (SHIYO_FLG=1). Mix-table column names (e.g. 粗骨材①) are assigned per mix by packing the bins in use within a category in bin-number order (TanniryoCalc.GetBinRetsu).
**Parameters:** Bins 1-3 coarse (G1-G3), 4-6 fine (S1-S3), 7 water, 8 cement, 9-10 admixture (F1, F2), 11-13 chemical admixture (AE1-AE3)
**Edge cases handled:** Report subtotals A and B use one more decimal place than this
**Confidence:** High

### RULE-145: Warning when reducing decimal places of a bin in use
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Master/FrmBin.cs:104-113`
**Plain English:** Lowering a bin's decimal places when the bin is used by a mix table unit quantity or dynamic load record shows a warning. It is not an error, and the confirmation defaults to No.
**Specification:**
  Given Bin 4 has decimal places 3 and is referenced in the mix unit quantity or dynamic load tables
  When  The user changes decimal places to 2 and registers
  Then  A warning is prepended to the confirmation, saying existing data is unchanged but the report digits will change, with No as the default. The user may still proceed. No warning is shown if decimals stay equal or increase, the bin is not in use, or the bin is new.
**Parameters:** Compares the new value against the stored KEIRYO_KETA; in use means a row in M_HAIGO_TANNI or T_DOKAJU (FrmBin.Db.cs:113-152)
**Edge cases handled:** A new bin has no stored row, so there is no warning
**Confidence:** High

### RULE-146: Classes without ratios or quantities pass through or blank
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Master/HaigoHanei.cs:55-99`
**Plain English:** Ratios are optional. A class with no ratios copies entered quantities unchanged. A class with ratios but all quantities blank, or an input with all quantities blank, results in blank unit quantities with no error.
**Specification:**
  Given A class where no bin has a ratio and the entered quantities are 10 and 20
  When  Reflection is run
  Then  The unit quantities are 10 and 20 unchanged. If every bin's quantity is blank, all unit quantities are blank (the blend returns to having no unit quantity) and the ratio total is not checked.
**Parameters:** None.
**Edge cases handled:** The all-blank check on the whole input runs first and short-circuits every class.; The no-ratio check runs before the blank-quantity check in a class.
**Confidence:** High

### RULE-147: Shrink-to-fit text with minimum font size
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/ChohyoHojo.cs:14-32`
**Also cited:** src/LegacyShukka/Report/TanniryoLayout.cs:322-328
**Plain English:** Text printed on a form is shrunk in proportion so it fits its box, but never below a caller-supplied minimum point size.
**Specification:**
  Given A cell 100 units wide, text measuring 200 units at 10pt, minSize 6pt
  When  The text is drawn
  Then  Font size = max(6, 10*100/200 = 5) = 6pt. The text is drawn at 6pt and may still overflow the cell, since NoWrap is set. The return value is min(cell width, measured width).
**Parameters:** minSize is a caller argument. Scaling is linear: size * rectWidth / textWidth.
**Edge cases handled:** Empty or null text, or rect width <= 0, draws nothing and returns 0; Text that fits is drawn at the original size; Text is single-line, never wrapped, and vertically centered
**Confidence:** High

### RULE-148: Settings are saved on preview
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmTanniryoJoken.cs:105-108`
**Plain English:** After validation passes, the six judgment criteria and the difference digits are saved to the settings table (M_SETTEI) before the slip search. Users do not save them separately. They become the defaults for the next display.
**Specification:**
  Given Valid inputs
  When  Preview is clicked
  Then  Criteria 1 to 6 (material classes 1 to 6) and the difference digits setting are persisted, even if no slips are found afterwards.
**Parameters:** Settei.SetHanteiKijun(class), Settei.KEY_GOSA_INJI_KETA
**Edge cases handled:** The save runs before the search, so it persists even when there are zero results; Array index 0 maps to material class 1 through Settei.ZAIRYO_KBN_MIN
**Confidence:** High

### RULE-149: Preview only when slips match
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/FrmTanniryoJoken.cs:108-117`
**Plain English:** The slip list is selected by date range and shipping No range. If it is empty, an information message is shown and no preview opens. Otherwise the preview opens with the option to print the criteria.
**Specification:**
  Given Valid conditions
  When  The slip search returns 0 rows
  Then  Show '条件に合う出荷実績がありません。' and stop. If rows exist, open the preview with the criteria-print checkbox state.
**Parameters:** TanniryoCalc.GetDenpyoList(from, to, noFrom, noTo)
**Edge cases handled:** Any exception shows a preparation-failure message
**Confidence:** High

### RULE-150: Delivery slip fixed content and ordering
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:159-196`
**Plain English:** One slip per page with a fixed title and section order: title, addressee plus No. and delivery date, table (maker, place, vehicle and times, volume and cumulative, mix designation, mix table, ratios, remarks), then two blank stamp boxes (receiver seal, shipping clerk).
**Specification:**
  Given A slip's data
  When  Layout is calculated
  Then  Title is the fixed text レディーミクストコンクリート納入書. Rows are stacked by fixed heights (row 28, remarks 40). The seal boxes 荷受職員認印 and 出荷係 are blank, right-aligned, 110 wide each, 10 below the table.
**Parameters:** TITLE_TAKASA=36; UE_GYO_TAKASA=22; GYO_TAKASA=28; BIKO_TAKASA=40; INKAN_HABA=110; INKAN_MAE_SUKIMA=10
**Confidence:** High

### RULE-151: Four ratio items per row
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:318-335`
**Plain English:** Water-cement ratio, water-binder ratio, fine aggregate ratio and sludge solids ratio are printed (all in %) as four equal-width label/value pairs.
**Specification:**
  Given Row width 757
  When  Layout is calculated
  Then  Each pair gets 757/4 of width; label width is 120; value is right-aligned.
**Parameters:** Labels fixed; 4 pairs
**Confidence:** High

### RULE-152: Aggregate merging by class and compliance row display
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:252-260`
**Also cited:** (applied at 192-198; ranges from 53-66)
**Plain English:** Fine and coarse aggregates are merged per class: A, B, difference, criterion and pass/fail rows show the class total column in the first column of each class.
**Specification:**
  Given Printed columns containing two fine aggregates and one coarse aggregate
  When  Judgment rows are printed
  Then  Each class's first column shows the total column's value; other aggregate columns are blank; non-aggregates show their own value
**Parameters:** Classes: fine aggregate, coarse aggregate; judgment rows A, B, 差, 基準, 合否
**Edge cases handled:** A class with no printed columns is not merged
**Confidence:** Medium — Citation was corrected by referee (Lines 53-66 (MakeKetsugoHani) only build a list of TanniryoKetsugo(start index, count, total column) for fine aggregate (SAIKOTSUZAI) and coarse aggregate (SOKOTSUZAI). They choose no values to print. The rule behavior is in the private Ketsugo() helper at lines 252-260. That helper sets every aggregate column to null (blank). It then puts the total column's val…

### RULE-153: Difference and pass/fail display format
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:87-119`
**Plain English:** The difference is printed as percent with a plus sign when positive, the criterion as ±N%, and the result as 合格/不合格. The compliance calculation itself is done elsewhere.
**Specification:**
  Given Difference +1.0, criterion 1, pass true
  When  Judgment rows are formatted
  Then  '+1.0%' (digits per GosaInjiKeta), '±1%', '合格'; false gives '不合格'; zero prints without sign; null stays blank
**Parameters:** Sign '+' for positive only; criterion without trailing zeros
**Edge cases handled:** The formula (B-A)/A x 100 appears only in the description text; the pass decision is computed outside these files
**Confidence:** Medium — Where is the pass/fail decision (tolerance comparison) computed, and is it inclusive of the limit?

### RULE-154: Planned and instructed mix values with fallback
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:254-268`
**Plain English:** The shipping instruction mix value comes from the parent order's instruction rows; a bin with no instruction uses the planned mix value.
**Specification:**
  Given Mix plan cement 320 and no instruction row for the bin
  When  Instructed value is determined
  Then  Instructed value = 320; if an instruction of 315 exists, instructed value = 315 and the plan stays 320.
**Parameters:** Only T_YOTEI_SHIJI rows with SHIJI_RYO not null are read
**Edge cases handled:** No parent order gives an empty instruction set; Only bins that have a column and are active are shown
**Confidence:** High

### RULE-155: Bin to report column mapping and 15-column layout
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:49-57`
**Also cited:** 122-149 (KBN_RETSU class-to-column table and GetBinRetsu); RETSU_SU and the totals columns at lines 26-31; src/LegacyShukka/Report/TanniryoCalc.cs:49-149
**Plain English:** Columns are determined by material class (1 cement, 2 admixture material, 3 water, 4 fine aggregate, 5 coarse aggregate, 6 chemical admixture), and used bins are packed in bin-number order within each class. The report has 15 columns plus fine and coarse aggregate total columns.
**Specification:**
  Given A mix that uses several coarse aggregate bins
  When  Columns are assigned
  Then  Used bins fill their class columns in bin-number order; bins that do not fit go into overflow and a warning
**Parameters:** Bin numbers 1-13; column positions 0-14; material classes 1-6
**Edge cases handled:** Unused bins (Shiyo=false) get no column; Columns for unused materials are blank; Total columns carry no bin
**Confidence:** Medium — What is the column quota per material class, and which columns are reserved for the totals?

### RULE-156: Row blocks: grouping of same-kind rows with difference, criteria and verdict merged
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoLayout.cs:255-280`
**Plain English:** Consecutive rows of the same kind form a block. The difference, pass/fail criteria and pass/fail verdict rows are treated as one block.
**Specification:**
  Given Rows in the order Batch, Batch, Sa, HanteiKijun, Hantei, Batch
  When  Block numbers are assigned
  Then  Block numbers are 0,0,1,1,1,2
**Parameters:** HanteiKijun and Hantei map to the Sa key
**Edge cases handled:** Same kind that is not consecutive starts a new block; Empty row list gives block count 0
**Confidence:** High

### RULE-157: Pagination: keep blocks together, split oversized blocks
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoLayout.cs:287-320`
**Plain English:** A block that does not fit in the rest of the page moves to the top of the next page. A block larger than a page is split mid-block at the page bottom. Rounding tolerance is 0.01.
**Specification:**
  Given Page has space for 10 rows, and 6 rows are already used
  When  A block of 6 rows arrives
  Then  It starts a new page. A 25-row block starting at the top of the page splits row by row at each page bottom.
**Parameters:** Tolerance 0.01
**Edge cases handled:** A block is never moved if already at page top; Page count equals the number of bottoms recorded
**Confidence:** High

### RULE-158: Formula explanation page and table suppression
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoPrint.cs:160-193`
**Also cited:** src/LegacyShukka/Report/TanniryoLayout.cs:239-253
**Plain English:** The table is drawn only on pages that hold table rows. The 計算式 formula explanation is printed once, on the layout's designated page, split into 2 columns. A page that holds only the formula explanation has no table.
**Specification:**
  Given A slip where the table needs HyoPageSu pages and the formula page is ShikiPageNo
  When  A page with kekkaPage >= HyoPageSu is drawn
  Then  Only the title, header and formula text are drawn. The formula text is drawn when kekkaPage == ShikiPageNo. The formula lines are split over 2 columns, with ceil(count/2) lines per column.
**Parameters:** SHIKI_RETSU_SU (formula columns, defined in TanniryoLayout); KEISAN_SHIKI list from TanniryoCalc
**Edge cases handled:** The formula text itself is not in this file and was not verified
**Confidence:** Medium — Where is the formula explanation page placed (ShikiPageNo), and is it always the last page of the slip?

### RULE-159: Judgment criteria row printed only on request
**Category:** Policy
**Priority:** P1
**Source:** `src/LegacyShukka/Report/TanniryoPrint.cs:83-89`
**Plain English:** The 合否判定基準 (pass/fail judgment criteria) row appears on the unit-quantity record only when the caller asks for it. It is removed from the printed rows otherwise.
**Specification:**
  Given A slip result whose rows include a HanteiKijun row
  When  The slip is printed with isKijunInji = false
  Then  The HanteiKijun row is dropped. The remaining rows keep their order. With isKijunInji = true all rows are printed. The page count is computed from the same filtered rows.
**Parameters:** isKijunInji flag (bool, chosen by caller)
**Edge cases handled:** The page count is computed in the constructor with the same filter, so the criteria row changes pagination (lines 61-63)
**Confidence:** High

### RULE-160: Default displayed shipping date
**Category:** Policy
**Priority:** P2
**Source:** `../legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:187-232`
**Plain English:** The date list shows dates with plans, newest first; on opening, today is selected if it has plans, otherwise the newest date, otherwise empty.
**Specification:**
  Given Plan dates 2026-12-05 and 2026-12-01, today 2026-12-08
  When  The screen opens
  Then  2026-12-05 is selected; if today were 2026-12-01, that date would be selected
**Parameters:** none
**Edge cases handled:** After delete, reselects the same date if still present, otherwise the default; After register, selects the registered date
**Confidence:** High

### RULE-161: Bin list shows only in-use bins; use flag and category labels
**Category:** Policy
**Priority:** P2
**Source:** `legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:52-66`
**Plain English:** The recipe grid lists only in-use bins (SHIYO_FLG=1), ordered by bin number, with each recipe's unit quantities left-joined.
**Specification:**
  Given Bins 1 to 5, of which bin 4 is not in use
  When  The detail for recipe '100' is loaded
  Then  Bins 1, 2, 3 and 5 are returned, with NULL quantities where nothing is registered.
**Parameters:** SHIYO_FLG = 1
**Edge cases handled:** The bin master list maps SHIYO_FLG 1 to 使用 and anything else to 未使用 (FrmBin.Db.cs:62)
**Confidence:** High

### RULE-162: Detail rows saved only when set value is filled
**Category:** Policy
**Priority:** P2
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:682-701`
**Plain English:** Only bins with a set value are saved. A blank surface water rate is saved as null.
**Specification:**
  Given Bin rows, some of them blank
  When  The data is collected for saving
  Then  Rows with an empty set value are omitted. Others are saved with set value, measured value and surface water rate (null if blank).
**Parameters:** none
**Confidence:** High

### RULE-163: Default shipping date on open
**Category:** Policy
**Priority:** P2
**Source:** `legacy-shukka/src/LegacyShukka/Shukka/FrmJisseki.cs:231-239`
**Plain English:** When the screen opens, it shows the latest shipping date that has results. If no results exist, it shows today.
**Specification:**
  Given The latest slip date is 2026-12-05
  When  The screen opens
  Then  The list for 2026-12-05 is shown in new-entry mode. With no slips, today's date is used.
**Edge cases handled:** GetSaishinShukkaBi is outside this file.
**Confidence:** Medium — Does GetSaishinShukkaBi take the latest date from slips only, or from plans too?

### RULE-164: Contract combo list definition
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Common/ComboList.cs:10-17`
**Plain English:** The contract list shows 'code + full-width space + site name', ordered by contract code. A null site name is shown as empty.
**Specification:**
  Given Contract K001 with site name 架空中央倉庫新築工事
  When  The list is fetched
  Then  HYOJI is 'K001　架空中央倉庫新築工事' and rows are sorted by KEIYAKU_CD
**Parameters:** Separator: full-width space
**Edge cases handled:** A null GENBA_MEI becomes ''
**Confidence:** High

### RULE-165: Mix design combo list definition
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Common/ComboList.cs:19-27`
**Plain English:** The mix design list shows 'mix number + full-width space + name', ordered by mix number. It also carries the name and the volume surcharge ratio for the screens.
**Specification:**
  Given Mix A04163 with name '普通 21-15-20 N'
  When  The list is fetched
  Then  HYOJI is 'A04163　普通 21-15-20 N' and rows are sorted by HAIGO_NO. YOBIKATA and YOSEKI_WARIMASHI are returned as columns.
**Edge cases handled:** A null YOBIKATA becomes ''
**Confidence:** High

### RULE-166: Default plant name setting
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Common/DbInit.cs:174-226`
**Plain English:** The plant name setting (printed on delivery slips) is added with default 架空工場 if the key is missing. An existing value, including a blank one, is never overwritten.
**Specification:**
  Given M_SETTEI lacks the KOJO_MEI key
  When  Startup runs
  Then  A row is inserted with value 架空工場. If the key exists with a blank value, it stays blank (INSERT OR IGNORE).
**Parameters:** KOJO_MEI_SHOKICHI = 架空工場
**Edge cases handled:** Blank existing value is preserved
**Confidence:** High

### RULE-167: Validation failure feedback and delete confirmation default
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:14-47`
**Plain English:** A failed check shows a warning, focuses the field (selecting all text) and returns false. Destructive confirmations default to No.
**Specification:**
  Given A failed input check, or Confirm with isDefaultNo=true
  When  The check or dialog runs
  Then  The field is focused only if it can take focus. The Yes/No dialog has No as the default button, and only Yes returns true.
**Parameters:** none
**Edge cases handled:** A null or unfocusable control still shows the message
**Confidence:** High

### RULE-168: Date clamping for date pickers
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Common/GamenUtil.cs:242-274`
**Plain English:** Stored dates are parsed as yyyy-MM-dd. Dates outside the picker range are clamped to its MinDate or MaxDate instead of failing.
**Specification:**
  Given A stored date earlier than the picker MinDate
  When  SetHizuke runs
  Then  The picker is set to MinDate. A later date is set to MaxDate. The time part is dropped. Unparseable text gives null.
**Parameters:** Format yyyy-MM-dd, invariant culture
**Edge cases handled:** A mistyped past year does not throw an exception
**Confidence:** High

### RULE-169: Menu offers fixed set of functions as modal screens
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/FrmMenu.cs:20-64`
**Plain English:** The menu provides three master screens (contract, mix design, vehicle/bin), three shipping screens (schedule, actual, 動荷重), one report (unit quantity conditions) and exit; there is no role-based restriction.
**Specification:**
  Given The menu is displayed
  When  A button is clicked
  Then  Corresponding screen opens modally (FrmKeiyaku, FrmHaigo, FrmBin, FrmYotei, FrmJisseki, FrmDokaju, FrmTanniryoJoken); 終了 closes the menu and ends the app. No permission check precedes any function.
**Parameters:** Groups: マスタ, 出荷, 帳票
**Edge cases handled:** Modal: user cannot use the menu until the opened screen is closed
**Confidence:** Medium — Is it intended that all users can access all masters, shipping and report functions without authorization?

### RULE-170: Screen open failure is reported without ending the app
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/FrmMenu.cs:69-80`
**Plain English:** If a screen fails to open, the user sees an error message and returns to the menu.
**Specification:**
  Given Opening a screen throws an exception
  When  OpenForm runs
  Then  Dialog 画面を開けませんでした plus the exception message is shown; menu remains.
**Parameters:** none
**Edge cases handled:** Exceptions after the dialog is shown fall to the global handler
**Confidence:** High

### RULE-171: Unhandled UI exceptions are reported and the session continues
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Program.cs:15-21`
**Plain English:** Any exception not caught by screen logic shows an error message and the application keeps running rather than crashing.
**Specification:**
  Given An unhandled exception occurs on the UI thread
  When  ThreadException fires
  Then  An error dialog titled 生コン出荷管理 with the message is shown and the app continues.
**Parameters:** UnhandledExceptionMode.CatchException
**Confidence:** High

### RULE-172: Paper size selection with printer-default fallback
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/ChohyoHojo.cs:50-68`
**Plain English:** The form uses the first printer paper size matching the required paper kind. If none matches, or no printer is installed, the printer default stays in effect.
**Specification:**
  Given A printer that offers the required paper kind (e.g. A4)
  When  SetYoshi is called
  Then  The first matching paper size is applied. If none matches, or InvalidPrinterException is raised, the paper size is unchanged.
**Parameters:** kind is passed in by the caller
**Edge cases handled:** No printer installed: the preview uses the default paper
**Confidence:** High

### RULE-173: Print origin correction for physical printers
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/ChohyoHojo.cs:70-79`
**Plain English:** On a real printer the origin is moved back to the top-left corner of the paper by offsetting the printer's hard margins. Preview output is not adjusted.
**Specification:**
  Given A real print job with hard margins X=0.2in and Y=0.17in
  When  The page is drawn
  Then  The graphics origin is translated by (-HardMarginX, -HardMarginY). In preview mode, or if Graphics is null, nothing is applied.
**Parameters:** Hard margins come from the printer
**Edge cases handled:** Preview mode: no translation
**Confidence:** High

### RULE-174: PDF export flow and overwrite confirmation
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/FrmNonyushoPreview.cs:136-171`
**Plain English:** A PDF is saved only after the user picks a destination. The default file name comes from the slip key, and an existing file requires overwrite confirmation. If export reports failure, a warning is shown and the PDF is not opened.
**Specification:**
  Given A built delivery note and the user confirms a save path
  When  ShutsuryokuPdf returns a result
  Then  If IsSeiko is true the PDF is opened. Otherwise the result message is shown as a warning and nothing is opened. If the user cancels the dialog nothing happens.
**Parameters:** Default file name from NonyushoPrint.GetPdfFileMei(key); filter *.pdf; OverwritePrompt=true
**Edge cases handled:** Print dialog disallows page-range and selection printing (AllowSomePages=false, AllowSelection=false), so the whole note is always printed; Print errors (InvalidPrinterException, Win32Exception, InvalidOperationException) show an error message
**Confidence:** High

### RULE-175: Default shipping date range from actual data
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/FrmTanniryoJoken.cs:68-81`
**Plain English:** The initial date range is the earliest to latest shipping date in the results table. If there are no results or the dates are invalid, it is today to today. Values are clamped into the date picker's allowed range.
**Specification:**
  Given T_JISSEKI with MIN date 2026-01-05 and MAX date 2026-03-20
  When  The form loads
  Then  From=2026-01-05 and To=2026-03-20. With an empty table, both are today.
**Parameters:** Clamping via GamenUtil.GetHaniNaiHizuke
**Edge cases handled:** A date-entry typo in the year is clamped instead of raising an exception; A failure here still lets the criteria and digits display
**Confidence:** High

### RULE-176: Page navigation and print enablement
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/FrmTanniryoPreview.cs:141-171`
**Plain English:** Previous and next stay within the page range, and Print is enabled only when there is at least one page.
**Specification:**
  Given A report with 3 pages, currently on page 1
  When  The user clicks previous or next
  Then  The display reads '1 / 3', previous is disabled, and next advances up to page 3. With 0 pages the display reads '0 / 0' and Print is disabled.
**Parameters:** Zoom choices: 全体表示 (auto-fit), 50%, 75%, 100%, 150%, 200%
**Edge cases handled:** A current page beyond the last page is clamped to the last page
**Confidence:** High

### RULE-177: Print only when pages exist and the user confirms
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/FrmTanniryoPreview.cs:177-202`
**Plain English:** Printing needs a built report with at least one page and an OK from the print dialog. It does not allow partial-page or selection printing.
**Specification:**
  Given A report with pages
  When  The user clicks Print
  Then  The print dialog appears with page-range and selection printing disabled. Printing happens only on OK, and a printer failure shows an error message.
**Parameters:** AllowSomePages=false, AllowSelection=false
**Edge cases handled:** Cancel prints nothing; The report is disposed when the form closes
**Confidence:** High

### RULE-178: Delivery slip header, remarks and blank fields
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoData.cs:196-229`
**Plain English:** Addressee is the contractor name plus the honorific 殿. The arrival time and sludge solids ratio are always blank. Remarks are fixed line 1 '配合の種別: 標準配合' and line 2 the mix remarks. Delivery volume and cumulative are printed with 2 decimals, and the fine-aggregate ratio with 1 decimal. The date is shown as yyyy年M月d日.
**Specification:**
  Given Contractor 'ABC建設', ship date 2026-03-05
  When  The slip is assembled
  Then  Addressee 'ABC建設 殿'; delivery date '2026年3月5日'; arrival time blank; sludge ratio blank
**Parameters:** KEISHO=殿; BIKO_HAIGO_SHUBETSU='配合の種別: 標準配合'; KETA_YOSEKI=2; KETA_HI=1
**Edge cases handled:** A non-yyyy-MM-dd date is printed unchanged; The mix type is hardcoded as standard mix regardless of the actual mix
**Confidence:** High

### RULE-179: Paper fit: A5 landscape clamp and margins
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoLayout.cs:152-157`
**Plain English:** The delivery slip is printed on A5 landscape; if the paper is larger the slip is confined to the top-left A5 area, inside fixed margins.
**Specification:**
  Given A paper rectangle 1100 x 850 (1/100 inch) at (0,0)
  When  Layout is calculated
  Then  A5 area is 827 x 583; printable area is left 35, top 30, right 792, bottom 553 (margins 35 horizontal, 30 vertical). Smaller paper is used as is.
**Parameters:** A5 827x583; YOHAKU_YOKO=35; YOHAKU_TATE=30
**Confidence:** High

### RULE-180: PDF completion detection and timeout
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:229-270`
**Plain English:** The PDF counts as written when it can be opened exclusively and is larger than 0 bytes. The system polls and gives up after a time limit.
**Specification:**
  Given A print job submitted to the spooler
  When  Waiting for the output file
  Then  Poll every 200 ms up to 10,000 ms. The file is complete only if it exists, opens with FileShare.None, and has length greater than 0. Otherwise the export fails
**Parameters:** PDF_MATSU_MS=10000; PDF_KAKUNIN_MS=200
**Edge cases handled:** Sharing violation or access denied counts as not finished yet; Zero-byte file counts as not finished
**Confidence:** High

### RULE-181: Delivery note paper and page format
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:276-293`
**Plain English:** A delivery note is always printed on A5 landscape, one slip per page, whatever printer is chosen.
**Specification:**
  Given Any print or preview of a delivery note
  When  Page settings are queried and the page is printed
  Then  Paper is forced to A5 landscape and exactly one page is printed (HasMorePages=false)
**Parameters:** PaperKind.A5; Landscape=true; border widths 1.6 (thick) and 0.7 (ruled)
**Edge cases handled:** Nothing is drawn if the Graphics object is null
**Confidence:** High

### RULE-182: Default PDF file name
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/NonyushoPrint.cs:67-75`
**Plain English:** The suggested PDF name combines shipping date, shipping No-branch and slip No, because slip No restarts per schedule and shipping No restarts daily.
**Specification:**
  Given A slip key with ship date 2026-12-01, shipping No-branch 001-01 and slip No 2
  When  The default file name is generated
  Then  The name is '納入書_2026-12-01_001-01_2.pdf'
**Parameters:** Prefix '納入書_'; separator '_'; extension '.pdf'
**Confidence:** High

### RULE-183: Printed row scaling: digit counts and units
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoCalc.Inji.cs:165-244`
**Also cited:** (constants at 12-17; TANNI_KETA_TSUIKA at TanniryoCalc.cs:44)
**Plain English:** Intermediate values print with 4 decimals; rounded rows print at the column's measuring digits; set unit quantity adds extra digits; markup prints with 3 decimals; batch volume prints with 2 decimals.
**Specification:**
  Given Markup 1.015 and batch volume 2.0
  When  Print rows are built
  Then  Row e is titled 'e 容積保証（1.015）', intermediate rows show 4 decimals, j and q rows show '(2.00m3)'
**Parameters:** TOCHU_KETA=4; markup 3 decimals; batch volume 2 decimals; unit quantity digits = KeiryoKeta + TANNI_KETA_TSUIKA; units kg/m3 or kg
**Edge cases handled:** Null values print as blank
**Confidence:** Medium — Citation was corrected by referee (The rule is real, but the cited lines 12-47 do not implement it. Lines 12-47 of TanniryoCalc.Inji.cs hold only the TOCHU_KETA=4 constant (line 12), the unit constants (15, 17) and the KEISAN_SHIKI formula-description strings. The rest of the behavior is in the print-row builder in the same file, and I read it by grep rather than reading the whole range. Markup p…

### RULE-184: Voucher selection by shipping date and prefix-matched shipping number
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoCalc.cs:155-180`
**Plain English:** Vouchers are listed by shipping date range and an optional shipping-number range compared by prefix of the voucher key, ordered by date, number, branch, cumulative count.
**Specification:**
  Given From = 002 and To = 002
  When  Listing
  Then  All vouchers whose key starts 002-xx-xx are returned, e.g. 002-01-03; blank or null bounds are ignored.
**Parameters:** Key format: shipping no - branch - cumulative count; bounds are trimmed
**Edge cases handled:** Comparison is on the key string prefix of the bound's length
**Confidence:** High

### RULE-185: Slip number derived from cumulative vehicle count
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoModel.cs:74-75`
**Plain English:** The slip number is the cumulative vehicle count (which vehicle for the reservation), or empty if missing. It is separate from the shipping number-branch.
**Specification:**
  Given RuikeiDaisu = 2
  When  The header is printed
  Then  Slip No is 2; empty string if RuikeiDaisu is null
**Parameters:** None
**Edge cases handled:** Culture-invariant integer formatting
**Confidence:** High

### RULE-186: Heading repetition rule and row separator hierarchy
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoPrint.Hyo.cs:18-128`
**Plain English:** A major heading is printed only when it differs from the previous row, or on the first row of a page or of a block. Thick lines separate forward-calculation, judgment and reverse-calculation sections, thin lines separate blocks, and dotted lines separate rows within a block.
**Specification:**
  Given Consecutive rows with the same major heading in the same block
  When  The page is drawn
  Then  The heading is printed once. A thick line is drawn above the first TanniA or GyakuYoryoHenko row when the previous row has a different type
**Parameters:** Row separators: thick for a section change, thin for a block change, dotted otherwise
**Edge cases handled:** Cell dividers are not drawn inside merged aggregate ranges
**Confidence:** Medium — Is the heading-repetition and line-weight scheme a mandated form layout, or only a rendering convenience?

### RULE-187: Fail judgment is highlighted in bold with a box
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Report/TanniryoPrint.Hyo.cs:43-79`
**Plain English:** On a judgment row, a cell whose text is exactly '不合格' is printed in bold with a box around it so it stands out in black-and-white printing. Other values print normally.
**Specification:**
  Given A judgment-type row whose material cell reads '不合格'
  When  The record is drawn
  Then  The text is bold and a 1pt box with 1.5pt padding is drawn around it. A '合格' cell, or a '不合格' cell on a non-judgment row, is printed plainly
**Parameters:** FUGOKAKU='不合格'; box padding 1.5; box line width 1; applies only to rows of type Hantei
**Edge cases handled:** Merged aggregate cells are centered, otherwise right-aligned; The box height is limited to the cell height
**Confidence:** High

### RULE-188: Batch bin lines show active bins plus registered bins
**Category:** Policy
**Priority:** P2
**Source:** `src/LegacyShukka/Shukka/FrmDokaju.Db.cs:58-71`
**Plain English:** The bin detail lists all bins flagged in use plus any bin already registered for the batch, even if now disabled; new batches show active bins blank.
**Specification:**
  Given Bin 5 has SHIYO_FLG=0 but is registered for the batch
  When  The batch detail is loaded
  Then  Bin 5 appears with its stored values along with all SHIYO_FLG=1 bins
**Parameters:** SHIYO_FLG = 1
**Edge cases handled:** Null key uses a non-matching key so all active bins appear with NULL values
**Confidence:** High

## Rules requiring SME confirmation

- **RULE-001** (Medium): Is the registration-time numbering atomic, for example inside a transaction, so concurrent PCs cannot get duplicate numbers? Does the daily count restart at 1 each date?
- **RULE-003** (Medium): Is the remainder-to-last-bin rule and rounding of each split share (half-up to 0 decimals?) implemented in the input screen logic, and what happens if the ratios do not total 100? / Citation was corrected by referee (The behavior is real, but the cited lines do not contain the split. FrmHaigo.cs:600-645 is only the button handler. HaneiMeisai (604-613) validates the rows, calls HaigoHanei.Hanei (…
- **RULE-007** (Medium): Does the water correction sum include both fine and coarse aggregates across all columns? Please confirm in TanniryoCalc.
- **RULE-008** (Medium): When the markup is missing, the reverse code still performs t rounding; confirm that blank u/v output is intended rather than defaulting markup to 1. / Please confirm the weighted-average formula and handling of batches with zero or null volume.
- **RULE-010** (Medium): What rounding mode (half-up, banker's, truncate) is used at each rounding step? The formulas here come only from doc comments; the code is in TanniryoCalc.
- **RULE-012** (Medium): Is the tolerance boundary inclusive (<=) or exclusive? Is the comparison done on the rounded or unrounded difference? What if A is 0?
- **RULE-013** (Medium): Where is the next shipment No and branch assigned, and is it checked against the 999 and 99 limits?
- **RULE-017** (Medium): Is departure time an acceptable stand-in for registration order when historical tickets are renumbered, given that gaps and duplicate times fall back to ship no and branch no?
- **RULE-018** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInit.cs:233-239, and the Given/When/Then matches it. The first UPDATE copies BATCH_NO into RUIKEI_BATCH_NO and negates BATCH_NO. The second UPDATE sets BATCH_NO to the count of distinct RUIKEI_BATCH_NO values at or below the row's own value within the same SHUKKA_NO. The cited lines do not…
- **RULE-019** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIkoKey.cs:145-161. The code does what the rule says. MatomeruYotei groups plans by (ShukkaBi, KeiyakuCd, HaigoNo). Any group with more than one plan becomes a single plan. Its quantity is the sum, or null if every quantity is null. Its start time is the ordinal minimum of the non-empty…
- **RULE-020** (Medium): Is ordinal string comparison of HH:mm sufficient, e.g. for times crossing midnight or in non-padded format?
- **RULE-021** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Faithful: at DbInitIkoKey.cs:199-214, each plan's slips are sorted by RUIKEI_DAISU (null becomes int.MaxValue, so last), then HATSU_JIKOKU, then SHUKKA_NO, all with ordinal string comparison. They are numbered 1..n through DenpyoKey.Of(key, i+1). Each slip is inserted into T_JISSEKI with the plan's…
- **RULE-022** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The cited code matches the rule. GetShosuKeta (lines 114-128) counts decimals with the sign ignored and trailing zeros not counted, because decimal 6.150 normalizes to 2 in the loop. GetHyojiKeta (134-137) returns Math.Max(binKeta, actualKeta). FormatSuchi (140-143) returns "" for null. The examples…
- **RULE-024** (Medium): Please confirm the packing rule in TanniryoCalc.GetBinRetsu (ordering by bin number within each category, handling of switched-off bins).
- **RULE-027** (Medium): Should remarks beyond two lines be truncated or rejected upstream?
- **RULE-032** (Medium): Does TanniryoCalc.FormatSuchi round half-up or half-even, and what does it print for a null or zero value?
- **RULE-033** (Medium): Confirm this rule with someone who knows the system.
- **RULE-034** (Medium): Confirm this rule with someone who knows the system.
- **RULE-035** (Medium): Please confirm the packing order and the label format used by the report (TanniryoCalc.GetBinRetsuMei).
- **RULE-037** (Medium): Confirm the symbol letters per material category in ZairyoKbn.GetKigo.
- **RULE-039** (Medium): Where is the shrink-to-fit applied, and is the 5 pt floor enforced?
- **RULE-043** (Medium): What is the formula in HaigoHanei.Hanei? It rounds to the bin's decimal places per the comments. What are its error conditions?
- **RULE-045** (Medium): What exact date and time formats and which contract and mix codes are valid? Does start time have to be a valid HH:mm?
- **RULE-046** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Faithful to the code. FrmYotei.cs:343-357 (CheckJufuku) skips the check when editing (_sentakuKey != null). Otherwise it looks up an existing plan with the same shipping date, contract and mix. If one exists, it shows an error naming the shipping No (Bangou) and puts focus on txtHaigoNo, the mix fie…
- **RULE-048** (Medium): Citation was corrected by referee (The behavior exists, but the guard logic is not in the cited lines. Master/FrmHaigo.cs:408-419 is the wrapper GetTorokuMeisaiRiyu. It returns GetHaneiMachigaiRiyu(meisai) first if the grid was edited and the reflected values disagree. Otherwise it delegates to GetTorokuFukaRiyu (line 418). The actual rule is in Master/FrmHaigo.Db.cs:176-193. It checks whether an…
- **RULE-054** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read the cited code at FrmHaigo.Db.cs:171-199, and the Given/When/Then matches it. GetTorokuFukaRiyu looks for any grid row whose TanniRyo is null while M_HAIGO_TANNI already holds a non-null TANNI_RYO for that recipe and bin. If one exists and T_JISSEKI has at least one row for the recipe, it ret…
- **RULE-058** (Medium): Under what conditions is slip deletion forbidden? Examples are a printed delivery note, a billed slip, or a later slip in the same plan.
- **RULE-059** (Medium): What time format does CheckTime accept (HH:mm only, or 24h or later)? Are there character-set limits on the vehicle number?
- **RULE-062** (Medium): Is a default tolerance of 0% for an unconfigured category intended (strict judgment), or should it be treated as an error?
- **RULE-064** (Medium): Is the rule that surface water rate is enforced as read-only for non-aggregates on the server side, or only in the screen?
- **RULE-066** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (Cited code at DbAccess.cs:58-69 matches the rule. null maps to DBNull.Value. A decimal is written with ToString(CultureInfo.InvariantCulture), so 3.30m becomes "3.30". A double or float throws ArgumentException. Other types pass through unchanged. The card's Given/When/Then is faithful. Compliance l…
- **RULE-076** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (NyuryokuCheck.cs:36-52 is a generic UI input-format check (non-negative, ASCII digits, integer/fraction digit limits) that shows no message and does no calculation. The spec matches the code: with 3 integer and 2 decimal digits, '123.45' passes, and '1234', '-1', '1.234' and full-width '１２' fail; wi…
- **RULE-078** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The rule matches the code. btnSakujo_Click (FrmBin.cs:127-156) checks that the bin number is a valid integer and the bin exists. If not, it shows "削除するビンを一覧から選んでください。" (select the bin to delete from the list). It then calls GetSakujoFukaRiyu. That function (FrmBin.Db.cs:158-173) counts M_HAIGO_TANNI…
- **RULE-081** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The rule matches the code. FrmBin.cs:280-290 rejects registration when _isShinki is true and IsSonzai(binNo) is true, and shows the message "already registered, select from the list". FrmBin.Db.cs:85-94 repeats the check inside a transaction and throws InvalidOperationException if a new entry finds…
- **RULE-083** (Medium): What is the maximum bin count for each material category (GetBinSuMax)? Please confirm that the counts add up to 13. / What is the bin limit for each material category (GetBinSuMax values)?
- **RULE-084** (Medium): What format does GamenUtil.CheckCode enforce for contract code (allowed characters, case)? Is length measured in characters or bytes?
- **RULE-085** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The cited code (HaigoHanei.cs:101-106) matches the rule. It sums the ratios (a missing ratio counts as 0). If the sum is not exactly 100 (HIRITSU_GOKEI, a decimal compare with no tolerance), it returns the message "<class name>の比率の合計が 100 になっていません（合計 N）。比率を直してください。". The total is formatted with "0.#…
- **RULE-094** (Medium): Confirm how forward/reverse calculation (in TanniryoCalc.Junsan.cs) behaves when markup is null.
- **RULE-095** (Medium): Is it acceptable that totals silently omit these bins? / The exclusion of unprinted bins from totals and judgement is only stated in the message text. Please confirm it is enforced in TanniryoCalc.
- **RULE-098** (Medium): Citation was corrected by referee (The rule's behavior is real, but the cited lines only call it. FrmTanniryoJoken.cs:150-154 calls TanniryoJokenCheck.CheckShukkaNo(txtShukkaNoFrom.Text, txtShukkaNoTo.Text). If it returns a message, the code shows the warning and puts focus back on the From box. The checking logic is in TanniryoJokenCheck.cs:74-95, and the format check is at line 100. I did not o…
- **RULE-099** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read both cited locations. The rule is faithful to the code. CheckBatchBangou (FrmDokaju.Db.cs:194-201) runs inside the save transaction. It throws if no T_JISSEKI row exists for the slip key. It also throws if isShinki is true and the batch number already exists on that slip. The UI check CheckBa…
- **RULE-100** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmDokaju.Db.cs:191-213 and FrmDokaju.cs:544-562. The code rejects a save when the daily cumulative batch number (当日累計バッチ数) is already used by another batch on the same shipment date. The check runs in the save transaction and again at the screen. The batch being saved is excluded through its…
- **RULE-101** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmJisseki.Db.cs:132-169. The Given/When/Then matches the code. GetSakujoFukaRiyu counts COUNT(DISTINCT BATCH_NO) in T_DOKAJU for the slip key. If the count is above 0, it returns a refusal message that includes the batch count. DeleteJisseki runs the same check again inside the transaction a…
- **RULE-109** (Medium): Is deleting unit-quantity rows of unused bins on every save intended, with the loss of historical values if a bin is later re-enabled?
- **RULE-116** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (The Given/When/Then matches the code at DbAccess.cs:167-181. It opens a transaction and runs the body. It commits if the body succeeds. On any exception it rolls back and rethrows with 'throw;'. This is a generic technical wrapper, so it is infrastructure and not a domain rule. It contains no shipme…
- **RULE-118** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIko.cs lines 19-118. The Given/When/Then matches the code. SUCHI_RETSU lists the decimal columns. IkoSuchiText, HasTextIgaiRetsu and TsukuriNaosu rebuild any table that has a non-TEXT decimal column. TsukuriNaosu creates the new table, keeps legacy-only columns with ALTER TABLE ADD COLU…
- **RULE-120** (Medium): How do mix and report logic treat bins whose in-use flag is 0? Are they skipped when assigning bin columns?
- **RULE-122** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read FrmKeiyaku.cs lines 83-118 and 285-319. The rule card matches the code. btnToroku_Click (90-118) runs InputCheck and CheckShinkiJufuku, then confirms with an "add" or "update" message chosen by _isShinki. It then calls SaveKeiyaku, sets _isShinki=false, makes the code field read-only, and res…
- **RULE-133** (Medium): Citation was corrected by referee (Lines 19-20 only hold a doc comment and the constant KEY_GOSA_INJI_KETA = "GOSA_INJI_KETA". They contain no default or parsing logic. The behavior is implemented at Settei.cs:88, 'GosaInjiKeta => GetInt(KEY_GOSA_INJI_KETA, 0)'. GetInt (lines 59-67) returns the default 0 when the key is missing or the value is not an integer, and returns the parsed integer otherw…
- **RULE-139** (Medium): Confirm the numbering and split rules are enforced elsewhere (ShukkaKey.cs, registration code), because this file only documents them in comments.
- **RULE-140** (Medium): P0 panel split on whether this is critical to the system's core purpose or a costly-if-wrong rule (I read DbInitIkoKey.cs:85-159. The code does what the card says in outline. A slip joins the plan whose YOTEI_NO matches and whose date, contract and mix match (129). Otherwise it joins any plan with the same date, contract and mix. If neither exists, a new plan is created with remark 移行で作成, start t…
- **RULE-142** (Medium): Is the judgement inclusive (difference <= tolerance passes), and is it applied to the rounded 0-decimal difference or the raw percentage?
- **RULE-143** (Medium): Confirm this rule with someone who knows the system.
- **RULE-152** (Medium): Citation was corrected by referee (Lines 53-66 (MakeKetsugoHani) only build a list of TanniryoKetsugo(start index, count, total column) for fine aggregate (SAIKOTSUZAI) and coarse aggregate (SOKOTSUZAI). They choose no values to print. The rule behavior is in the private Ketsugo() helper at lines 252-260. That helper sets every aggregate column to null (blank). It then puts the total column's val…
- **RULE-153** (Medium): Where is the pass/fail decision (tolerance comparison) computed, and is it inclusive of the limit?
- **RULE-155** (Medium): What is the column quota per material class, and which columns are reserved for the totals?
- **RULE-158** (Medium): Where is the formula explanation page placed (ShikiPageNo), and is it always the last page of the slip?
- **RULE-163** (Medium): Does GetSaishinShukkaBi take the latest date from slips only, or from plans too?
- **RULE-169** (Medium): Is it intended that all users can access all masters, shipping and report functions without authorization?
- **RULE-183** (Medium): Citation was corrected by referee (The rule is real, but the cited lines 12-47 do not implement it. Lines 12-47 of TanniryoCalc.Inji.cs hold only the TOCHU_KETA=4 constant (line 12), the unit constants (15, 17) and the KEISAN_SHIKI formula-description strings. The rest of the behavior is in the print-row builder in the same file, and I read it by grep rather than reading the whole range. Markup p…
- **RULE-186** (Medium): Is the heading-repetition and line-weight scheme a mandated form layout, or only a rendering convenience?

## Rules folded into another

These rules described the same behavior as another rule in a different place, so they were merged into it (the kept rule lists their locations under "Also cited"):

- Aggregate split by ratio within a mix (src/LegacyShukka/Master/HaigoHanei.cs:79-129) into Distribute unit quantity by blend ratio per material class
- Unit-quantity reflection splits input by mix ratio (Master/HaigoHanei.cs:79-129 (constant at line 13; the caller is Master/FrmHaigo.cs:604-645)) into Distribute unit quantity by blend ratio per material class
- Forward calculation: volume-guarantee, rounding and setpoint per batch (src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:65-107) into Forward calculation: plan value to setting value
- Surface water correction for aggregates and water (src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:114-135) into Forward surface-water correction (aggregate and water)
- Reverse calculation of mix value from measured values (src/LegacyShukka/Report/TanniryoCalc.Junsan.cs:149-232) into Reverse calculation from measured weights
- Tolerance difference percentage and pass/fail judgement (src/LegacyShukka/Report/TanniryoCalc.cs:550-588) into Judgement: average unit quantity B vs A and pass/fail
- Bin symbol format (legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:13-36) into Bin symbol format and case-insensitive uniqueness
- Bin symbol uniqueness, case-insensitive (legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:73-78) into Bin symbol format and case-insensitive uniqueness
- Bin deletion guard (legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:154-179) into Bins in use cannot be deleted
- Batch number unique within a voucher (legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:522-538) into Batch registration requires existing shipment record and unique batch number
- Material-category to report column mapping and packing (src/LegacyShukka/Report/TanniryoCalc.cs:49-149) into Bin to report column mapping and 15-column layout
- Text width estimate: half-width counts 0.5 char (src/LegacyShukka/Report/TanniryoLayout.cs:395-408) into Text width estimate and font size floor
- Default volumetric surcharge factor 1.015 (src/LegacyShukka/Common/DbInitSample.cs:16-17) into Default volume surcharge for a new mix
- Sample data seeded only for a new DB file (src/LegacyShukka/Common/DbInitSample.cs:34-45) into Database bootstrap with sample data only for a brand-new DB, all-or-nothing
- Recipe save: unit quantity row persistence (legacy-shukka/src/LegacyShukka/Master/FrmHaigo.Db.cs:144-169) into Unit-quantity rows persisted per in-use bin
- Atomic save with race-safe duplicate check (src/LegacyShukka/Master/FrmKeiyaku.cs:296-319) into New versus update decided by screen state, with duplicate guard
- Shipment numbering and voucher identity rules (legacy-shukka/src/LegacyShukka/Shukka/FrmYotei.cs:455-480 (shipment No and branch assignment); lega…) into Shipment plan key auto-assignment (shipment no / branch no)
- Formula explanation placement (src/LegacyShukka/Report/TanniryoLayout.cs:239-253) into Formula explanation page and table suppression
- Default numbering for a new batch (legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:397-426) into Next batch number sequences
- New shipment record takes sequence numbers and copies contract/mix from plan (src/LegacyShukka/Shukka/FrmJisseki.Db.cs:111-130) into Slip number and cumulative count assignment
- Horizontal font shrink to fit text in column (src/LegacyShukka/Report/TanniryoLayout.cs:322-328) into Shrink-to-fit text with minimum font size
- Cumulative daily batch number unique within shipping date (legacy-shukka/src/LegacyShukka/Shukka/FrmDokaju.cs:544-562) into Daily cumulative batch number must be unique within shipment date
- Difference decimal digits limited to 0-2 (src/LegacyShukka/Report/FrmTanniryoJoken.cs:162-166) into Difference percentage decimal places limited to 0-2
- Pass/fail judgment criteria must be non-negative numbers (src/LegacyShukka/Report/FrmTanniryoJoken.cs:155-161) into Pass/fail judgment threshold must be a non-negative decimal
- Shipping No range format and ordering check (src/LegacyShukka/Report/TanniryoJokenCheck.cs:67-101) into Shipping No range format and prefix comparison
- Shipping date range must not be reversed (src/LegacyShukka/Report/TanniryoJokenCheck.cs:55-65) into Shipping date range ordering
- Per-material-category bin count limit (legacy-shukka/src/LegacyShukka/Master/FrmBin.Db.cs:129-145) into Maximum bins per material category
- Registration blocked if re-reflecting would change the grid (Master/FrmHaigo.cs:408-425) into Registration requires a consistent 'reflect to unit quantity' result
- Warning for unreported bins with load data (src/LegacyShukka/Report/TanniryoCalc.cs:411-443) into Warnings for bins with values not shown on the report
- Unprinted-bin warning aggregation (src/LegacyShukka/Report/FrmTanniryoPreview.cs:97-109) into Warnings for bins with values not shown on the report
