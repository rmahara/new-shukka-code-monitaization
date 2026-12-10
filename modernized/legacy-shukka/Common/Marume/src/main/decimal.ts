import Decimal from "decimal.js";

/**
 * 10進数の共有クローン。他のコードが Decimal.set で設定を変えても影響を受けない。
 *
 * 確認済みなのは「丸め(round)」だけ: round は丸めモードを引数で明示するので、
 * このクローンの precision / rounding には依存しない(RULE-002)。
 *
 * 未確認: precision と rounding は加減乗除にだけ効く。.NET の decimal
 * (96bit 整数 + スケール 0〜28、算術の丸めは最近接偶数と理解している)と
 * 同じ結果になるかは、実行して確かめていない。乗除を使う後続モジュール
 * (TanniryoCalc など)で、手計算の期待値を使ったテストで確かめること。
 */
export const Dec = Decimal.clone({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export type Dec = InstanceType<typeof Dec>;

/** Math.Round(decimal, int) が受け付ける小数部の最大桁数(.NET の仕様の理解にもとづく。レガシーのコードには記述なし) */
export const MAX_SCALE = 28;

/** C# decimal の絶対値の上限(Dec は桁あふれしないので、DB や設定から読む値は自分で守る) */
export const DECIMAL_MAX = new Dec("79228162514264337593543950335");
