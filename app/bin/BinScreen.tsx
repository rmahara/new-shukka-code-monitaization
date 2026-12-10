"use client";

// 計量ビンマスタ。レガシー: Master/FrmBin.cs / FrmBin.Designer.cs
// 検査・確認・削除ガードはサーバー(API)が返す。ここは入力欄・ボタン・一覧と、ダイアログの既定ボタンだけを持つ。
import { CloseButton } from "../../src/ui/CloseButton";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import {
  BIN_MAX_LENGTH,
  ZAIRYO_KBN_OPTIONS,
} from "../../modernized/legacy-shukka/Master/FrmBin/src/main/constants";

const TITLE = "計量ビンマスタ";

interface Row {
  binNo: number;
  binKigo: string;
  zairyoKbn: number;
  zairyoKbnMei: string;
  zairyoMei: string;
  keiryoKeta: number;
  shiyoFlg: number;
  shiyoMei: string;
}
interface Input {
  binNo: string;
  zairyoKbn: string;
  zairyoMei: string;
  keiryoKeta: string;
  binKigo: string;
  isShiyo: boolean;
}
type Field = "binNo" | "zairyoKbn" | "zairyoMei" | "keiryoKeta" | "binKigo" | "ichiran" | "none";
type Failure = { ok: false; error: { field: Field; message: string } };
type Confirmed = { ok: true; confirmMessage: string; isDefaultNo?: boolean };
type Saved = { ok: true; binNo: number };

const EMPTY: Input = { binNo: "", zairyoKbn: "", zairyoMei: "", keiryoKeta: "", binKigo: "", isShiyo: true };
const IME_OFF = { imeMode: "disabled" } as CSSProperties;

const toInput = (r: Row): Input => ({
  binNo: String(r.binNo),
  zairyoKbn: r.zairyoKbn >= 1 && r.zairyoKbn <= 6 ? String(r.zairyoKbn) : "",
  zairyoMei: r.zairyoMei,
  keiryoKeta: String(r.keiryoKeta),
  binKigo: r.binKigo,
  isShiyo: r.shiyoFlg === 1,
});

function Screen() {
  const box = useMessageBox();
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [input, setInput] = useState<Input>(EMPTY);
  const [isShinki, setIsShinki] = useState(true);
  const [selectedNo, setSelectedNo] = useState<number | null>(null);
  const refs = useRef<Partial<Record<Exclude<Field, "ichiran" | "none">, HTMLInputElement | HTMLSelectElement | null>>>({});
  const gridRef = useRef<HTMLDivElement>(null);

  const focusField = useCallback((field: Field) => {
    if (field === "none") return;
    if (field === "ichiran") {
      gridRef.current?.focus();
      return;
    }
    const el = refs.current[field];
    el?.focus();
    if (el instanceof HTMLInputElement) el.select();
  }, []);

  const clearInput = useCallback(() => {
    setIsShinki(true);
    setInput(EMPTY);
    setSelectedNo(null);
  }, []);

  const loadRows = useCallback(async () => {
    try {
      setRows((await getJson<{ rows: Row[] }>("/api/bin")).rows);
    } catch (error) {
      await box.showError(error instanceof Error ? error.message : String(error));
    }
  }, [box]);

  useEffect(() => {
    void loadRows().then(() => focusField("binNo"));
  }, [loadRows, focusField]);

  const set = <K extends keyof Input>(key: K, value: Input[K]) => setInput({ ...input, [key]: value });
  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error.field);
  };
  const report = (error: unknown) => box.showError(error instanceof Error ? error.message : String(error));

  const onToroku = async () => {
    try {
      const body = { input, isShinki };
      const kakunin = await sendJson<Failure | Confirmed>("/api/bin/kakunin", "POST", body);
      if (!kakunin.ok) return fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage, kakunin.isDefaultNo === true))) return;
      const saved = await sendJson<Failure | Saved>("/api/bin", "POST", body);
      if (!saved.ok) return fail(saved);
      setIsShinki(false);
      setSelectedNo(saved.binNo);
      await loadRows();
      await box.showInfo("登録しました。");
    } catch (error) {
      await report(error);
    }
  };

  const onSakujo = async () => {
    try {
      const no = encodeURIComponent(input.binNo);
      const check = await getJson<Failure | (Confirmed & { binNo: number })>(`/api/bin/sakujo-check?no=${no}`);
      if (!check.ok) return fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`/api/bin?no=${no}`, "DELETE");
      if (!done.ok) return fail(done);
      await loadRows();
      clearInput();
      await box.showInfo("削除しました。");
    } catch (error) {
      await report(error);
    }
  };

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div className="form-grid">
        <label htmlFor="binNo">ビン番号（*）</label>
        <span>
          <input
            id="binNo"
            type="text"
            ref={(el) => void (refs.current.binNo = el)}
            value={input.binNo}
            maxLength={BIN_MAX_LENGTH.binNo}
            readOnly={!isShinki}
            autoComplete="off"
            className="num-input"
            style={{ width: "3em", ...IME_OFF }}
            onChange={(e) => set("binNo", e.target.value)}
          />{" "}
          （1～13）
        </span>
        <label htmlFor="zairyoKbn">材料区分（*）</label>
        <select
          id="zairyoKbn"
          ref={(el) => void (refs.current.zairyoKbn = el)}
          value={input.zairyoKbn}
          style={{ width: "10em" }}
          onChange={(e) => set("zairyoKbn", e.target.value)}
        >
          <option value="" />
          {ZAIRYO_KBN_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.hyoji}
            </option>
          ))}
        </select>
        <label htmlFor="zairyoMei">材料名（*）</label>
        <input
          id="zairyoMei"
          type="text"
          ref={(el) => void (refs.current.zairyoMei = el)}
          value={input.zairyoMei}
          maxLength={BIN_MAX_LENGTH.zairyoMei}
          autoComplete="off"
          style={{ width: "14em" }}
          onChange={(e) => set("zairyoMei", e.target.value)}
        />
        <label htmlFor="keiryoKeta">計量値の小数桁（*）</label>
        <input
          id="keiryoKeta"
          type="text"
          ref={(el) => void (refs.current.keiryoKeta = el)}
          value={input.keiryoKeta}
          maxLength={BIN_MAX_LENGTH.keiryoKeta}
          autoComplete="off"
          className="num-input"
          style={{ width: "2em", ...IME_OFF }}
          onChange={(e) => set("keiryoKeta", e.target.value)}
        />
        <label htmlFor="isShiyo">使用</label>
        <label>
          <input id="isShiyo" type="checkbox" checked={input.isShiyo} onChange={(e) => set("isShiyo", e.target.checked)} />{" "}
          使用する
        </label>
        <label htmlFor="binKigo">ビン記号（*）</label>
        <input
          id="binKigo"
          type="text"
          ref={(el) => void (refs.current.binKigo = el)}
          value={input.binKigo}
          maxLength={BIN_MAX_LENGTH.binKigo}
          autoComplete="off"
          style={{ width: "5em", ...IME_OFF }}
          onChange={(e) => set("binKigo", e.target.value)}
        />
      </div>
      <div className="button-row">
        <button onClick={clearInput}>新規</button>
        <button onClick={() => void onToroku()}>登録</button>
        <button onClick={() => void onSakujo()}>削除</button>
        <CloseButton />
      </div>
      <div className="grid-wrap" ref={gridRef} tabIndex={-1}>
        <table className="grid" aria-label="ビン一覧">
          <thead>
            <tr>
              <th className="num">ビン番号</th>
              <th>ビン記号</th>
              <th>材料区分</th>
              <th>材料名</th>
              <th className="num">計量値の小数桁</th>
              <th style={{ textAlign: "center" }}>使用</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.binNo}
                className={r.binNo === selectedNo ? "selected" : ""}
                onClick={() => {
                  setIsShinki(false);
                  setInput(toInput(r));
                  setSelectedNo(r.binNo);
                }}
              >
                <td className="num">{r.binNo}</td>
                <td>{r.binKigo}</td>
                <td>{r.zairyoKbnMei}</td>
                <td>{r.zairyoMei}</td>
                <td className="num">{r.keiryoKeta}</td>
                <td style={{ textAlign: "center" }}>{r.shiyoMei}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

export function BinScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
