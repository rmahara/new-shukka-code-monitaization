# ルールレビューの記録

業務ルールのうち、判断が要る P0 の 7 件(判断が必要なフラグ付きルール)と、Phase 2 の入口条件で追加した 2 件(RULE-009、RULE-011)を人が確認した記録です。すべて「正しい」と確認されました。`BUSINESS_RULES.md` は編集していません。

| Rule | Verdict | When | Title | Note |
|---|---|---|---|---|
| RULE-001 | Right | 2026-12-08 14:27 | Slip number and cumulative count assignment | 排他されていないが、複数人で登録する想定ではないので許容 |
| RULE-003 | Right | 2026-12-08 14:27 | Distribute unit quantity by blend ratio per material class |  |
| RULE-007 | Right | 2026-12-08 14:27 | Forward surface-water correction (aggregate and water) |  |
| RULE-008 | Right | 2026-12-08 14:27 | Reverse calculation from measured weights |  |
| RULE-009 | Right | 2026-12-08 18:39 | Reverse mix value as volume-weighted average over batches |  |
| RULE-010 | Right | 2026-12-08 14:27 | Forward calculation: plan value to setting value | 丸めは四捨五入(AwayFromZero)をソースで確認済み |
| RULE-011 | Right | 2026-12-08 18:39 | Unit quantity [A]/[B] calculation |  |
| RULE-012 | Right | 2026-12-08 14:27 | Judgement: average unit quantity B vs A and pass/fail | 境界は両端を含む(−k ≦ 差 ≦ k)をソースで確認済み |
| RULE-043 | Right | 2026-12-08 14:27 | Registration requires a consistent 'reflect to unit quantity' result |  |
