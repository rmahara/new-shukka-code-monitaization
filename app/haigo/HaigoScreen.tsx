"use client";

// 配合情報。レガシー: Master/FrmHaigo.cs / FrmHaigo.Designer.cs
// 検査・反映・確認・削除ガードはサーバー(API)が返す。ここは入力欄・ボタン・2 つの一覧と、ダイアログの既定ボタンを持つ。
import { CloseButton } from "../../src/ui/CloseButton";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import {
  HAIGO_MAX_LENGTH,
  MEISAI_MAX_LENGTH,
} from "../../modernized/legacy-shukka/Master/FrmHaigo/src/main/constants";
import type {
  HaigoError,
  HaigoInput,
  MeisaiRow,
} from "../../modernized/legacy-shukka/Master/FrmHaigo/src/main/types";

const TITLE = "配合情報";
const IME_OFF = { imeMode: "disabled" } as CSSProperties;

type Failure = { ok: false; error: HaigoError };
type Confirmed = { ok: true; confirmMessage: string };
type Hanei = Failure | { ok: true; rows: MeisaiRow[]; confirmMessage: string | null };

const EMPTY: HaigoInput = {
  haigoNo: "",
  yosekiWarimashi: "1.015",
  yobikata: "",
  yobiKyodo: "",
  slump: "",
  saidaiSunpo: "",
  saikotsuzaiRitsu: "",
  cementShurui: "",
  biko: "",
};

/** 入力欄(Designer の並び・ラベル・幅・右寄せ・IME) */
const FIELDS: readonly { key: keyof HaigoInput; label: string; width: string; num: boolean; imeOff: boolean }[] = [
  { key: "haigoNo", label: "配合番号（*）", width: "8em", num: false, imeOff: true },
  { key: "yosekiWarimashi", label: "容積割増（*）", width: "5em", num: true, imeOff: true },
  { key: "yobikata", label: "呼び方（*）", width: "16em", num: false, imeOff: false },
  { key: "yobiKyodo", label: "呼び強度（N/mm²）", width: "4em", num: true, imeOff: true },
  { key: "slump", label: "スランプ（cm）", width: "4em", num: true, imeOff: true },
  { key: "saidaiSunpo", label: "粗骨材の最大寸法（mm）", width: "4em", num: true, imeOff: true },
  { key: "saikotsuzaiRitsu", label: "細骨材率（%）", width: "5em", num: true, imeOff: true },
  { key: "cementShurui", label: "セメントの種類", width: "16em", num: false, imeOff: false },
  { key: "biko", label: "備考", width: "30em", num: false, imeOff: false },
];

const ICHIRAN_COLUMNS: readonly { key: keyof HaigoInput; header: string; num: boolean }[] = [
  { key: "haigoNo", header: "配合番号", num: false },
  { key: "yobikata", header: "呼び方", num: false },
  { key: "yobiKyodo", header: "呼び強度", num: true },
  { key: "slump", header: "スランプ", num: true },
  { key: "saidaiSunpo", header: "最大寸法", num: true },
  { key: "cementShurui", header: "セメントの種類", num: false },
  { key: "yosekiWarimashi", header: "容積割増", num: true },
  { key: "biko", header: "備考", num: false },
];

function Screen() {
  const box = useMessageBox();
  const [rows, setRows] = useState<readonly HaigoInput[]>([]);
  const [input, setInput] = useState<HaigoInput>(EMPTY);
  const [meisai, setMeisai] = useState<readonly MeisaiRow[]>([]);
  const [isShinki, setIsShinki] = useState(true);
  const [selectedNo, setSelectedNo] = useState("");
  const refs = useRef<Partial<Record<keyof HaigoInput, HTMLInputElement | null>>>({});
  const haneiRef = useRef<HTMLButtonElement>(null);
  const meisaiRef = useRef<HTMLDivElement>(null);
  const ichiranRef = useRef<HTMLDivElement>(null);

  const report = useCallback((error: unknown) => box.showError(error instanceof Error ? error.message : String(error)), [box]);

  const focusField = useCallback((field: HaigoError["field"]) => {
    if (field === "none") return;
    if (field === "hanei") haneiRef.current?.focus();
    else if (field === "meisai") meisaiRef.current?.querySelector("input")?.focus();
    else if (field === "ichiran") ichiranRef.current?.focus();
    else {
      const el = refs.current[field];
      el?.focus();
      el?.select();
    }
  }, []);

  const loadMeisai = useCallback(
    async (haigoNo: string) => {
      try {
        setMeisai((await getJson<{ rows: MeisaiRow[] }>(`/api/haigo/meisai?no=${encodeURIComponent(haigoNo)}`)).rows);
      } catch (error) {
        await report(error);
      }
    },
    [report],
  );

  const loadIchiran = useCallback(async () => {
    try {
      setRows((await getJson<{ rows: HaigoInput[] }>("/api/haigo")).rows);
    } catch (error) {
      await report(error);
    }
  }, [report]);

  const clearInput = useCallback(async () => {
    setIsShinki(true);
    setInput(EMPTY);
    setSelectedNo("");
    await loadMeisai("");
  }, [loadMeisai]);

  useEffect(() => {
    void loadIchiran().then(() => clearInput()).then(() => focusField("haigoNo"));
  }, [loadIchiran, clearInput, focusField]);

  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error.field);
  };

  const selectRow = async (row: HaigoInput) => {
    setIsShinki(false);
    setInput(row);
    setSelectedNo(row.haigoNo);
    await loadMeisai(row.haigoNo);
  };

  const setCell = (index: number, key: "hiritsu" | "haigoRyo", value: string) =>
    setMeisai(meisai.map((m, i) => (i === index ? { ...m, [key]: value } : m)));

  const onHanei = async () => {
    try {
      const r = await sendJson<Hanei>("/api/haigo/hanei", "POST", { rows: meisai });
      if (!r.ok) return fail(r);
      if (r.confirmMessage !== null && !(await box.confirm(r.confirmMessage))) return;
      setMeisai(r.rows);
    } catch (error) {
      await report(error);
    }
  };

  const onToroku = async () => {
    try {
      const body = { input, rows: meisai, isShinki };
      const kakunin = await sendJson<Failure | Confirmed>("/api/haigo/kakunin", "POST", body);
      if (!kakunin.ok) return fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage))) return;
      const saved = await sendJson<Failure | { ok: true; haigoNo: string }>("/api/haigo", "POST", body);
      if (!saved.ok) return fail(saved);
      await loadIchiran();
      const row = (await getJson<{ rows: HaigoInput[] }>("/api/haigo")).rows.find((r) => r.haigoNo === saved.haigoNo);
      if (row !== undefined) await selectRow(row);
      await box.showInfo("登録しました。");
    } catch (error) {
      await report(error);
    }
  };

  const onSakujo = async () => {
    try {
      const no = encodeURIComponent(input.haigoNo);
      const check = await getJson<Failure | Confirmed>(`/api/haigo/sakujo-check?no=${no}`);
      if (!check.ok) return fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`/api/haigo?no=${no}`, "DELETE");
      if (!done.ok) return fail(done);
      await loadIchiran();
      await clearInput();
      await box.showInfo("削除しました。");
    } catch (error) {
      await report(error);
    }
  };

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div className="haigo-layout">
        <div className="grid-wrap" ref={ichiranRef} tabIndex={-1}>
          <table className="grid" aria-label="配合一覧">
            <thead>
              <tr>
                {ICHIRAN_COLUMNS.map((c) => (
                  <th key={c.key} className={c.num ? "num" : ""}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.haigoNo} className={r.haigoNo === selectedNo ? "selected" : ""} onClick={() => void selectRow(r)}>
                  {ICHIRAN_COLUMNS.map((c) => (
                    <td key={c.key} className={c.num ? "num" : ""}>
                      {r[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="screen">
          <div className="form-grid">
            {FIELDS.map((f) => (
              <div key={f.key} style={{ display: "contents" }}>
                <label htmlFor={f.key}>{f.label}</label>
                <input
                  id={f.key}
                  type="text"
                  ref={(el) => void (refs.current[f.key] = el)}
                  value={input[f.key]}
                  maxLength={HAIGO_MAX_LENGTH[f.key]}
                  readOnly={f.key === "haigoNo" && !isShinki}
                  autoComplete="off"
                  className={f.num ? "num-input" : ""}
                  style={{ width: f.width, ...(f.imeOff ? IME_OFF : {}) }}
                  onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="grid-wrap" ref={meisaiRef}>
            <table className="grid" aria-label="単位量">
              <thead>
                <tr>
                  <th className="num">ビン番号</th>
                  <th>記号</th>
                  <th>材料名</th>
                  <th className="num">比率</th>
                  <th className="num">単位量</th>
                  <th>配合表の列</th>
                  <th className="num">配合表単位量</th>
                </tr>
              </thead>
              <tbody>
                {meisai.map((m, i) => (
                  <tr key={m.binNo}>
                    <td className="num ro">{m.binNo}</td>
                    <td className="ro">{m.binKigo}</td>
                    <td className="ro">{m.zairyoMei}</td>
                    <td className="num">
                      <input type="text" className="num-input cell" style={{ width: "4em", ...IME_OFF }} maxLength={MEISAI_MAX_LENGTH.hiritsu} value={m.hiritsu} aria-label={`${m.zairyoMei}の比率`} onChange={(e) => setCell(i, "hiritsu", e.target.value)} />
                    </td>
                    <td className="num">
                      <input type="text" className="num-input cell" style={{ width: "6em", ...IME_OFF }} maxLength={MEISAI_MAX_LENGTH.haigoRyo} value={m.haigoRyo} aria-label={`${m.zairyoMei}の単位量`} onChange={(e) => setCell(i, "haigoRyo", e.target.value)} />
                    </td>
                    <td className="ro">{m.haigoRetsuMei}</td>
                    <td className="num ro">{m.tanniRyo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="button-row">
            <button ref={haneiRef} onClick={() => void onHanei()}>
              配合表単位量に反映
            </button>
            <button onClick={() => void clearInput().then(() => focusField("haigoNo"))}>新規</button>
            <button onClick={() => void onToroku()}>登録</button>
            <button onClick={() => void onSakujo()}>削除</button>
            <CloseButton />
          </div>
        </div>
      </div>
    </main>
  );
}

export function HaigoScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
