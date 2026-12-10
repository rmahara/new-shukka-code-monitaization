import type { TanniryoHeader, TanniryoRetsuJoho } from "./types";

/** 伝票No(累計台数の数字。例: 2)。累計台数がなければ空文字。レガシー: TanniryoHeader.DenpyoNo */
export function denpyoNoOf(header: TanniryoHeader): string {
  return header.ruikeiDaisu === null ? "" : String(header.ruikeiDaisu);
}

/** 帳票に出す列(使っている材料の列だけ。計の列は出さない)。並びは入力のまま。レガシー: TanniryoKekka.HyojiRetsu */
export function hyojiRetsu(retsu: readonly TanniryoRetsuJoho[]): readonly TanniryoRetsuJoho[] {
  return retsu.filter((r) => r.shiyo && !r.isKei);
}
