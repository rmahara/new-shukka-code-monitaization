"use client";

// 動荷重(表面水含む)。レガシー: Shukka/FrmDokaju.cs / FrmDokaju.Db.cs / FrmDokaju.Designer.cs
// 検査・確認・削除ガード・状態(A/B/C)ごとの入力欄の値はサーバー(API)が返す。ここは入力欄・ボタン・2 つの一覧と、ダイアログの既定ボタンを持つ。
import { CloseButton } from "../../src/ui/CloseButton";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import { DOKAJU_MAX_LENGTH } from "../../modernized/legacy-shukka/Shukka/FrmDokaju/src/main/constants";
import type {
  BatchControls,
  BatchHyoji,
  BatchInput,
  DokajuError,
  IchiranRow,
  MeisaiColumn,
  MeisaiRow,
  ShinkiResult,
  ShukkaBiHyoji,
  ShukkaItem,
} from "../../modernized/legacy-shukka/Shukka/FrmDokaju/src/main/types";

const TITLE = "動荷重（表面水含む）";
const IME_OFF = { imeMode: "disabled" } as CSSProperties;
const API = "/api/dokaju";

type Failure = { ok: false; error: DokajuError };
type Confirmed = { ok: true; confirmMessage: string };

interface Selected {
  readonly denpyoKey: string;
  readonly batchNo: number;
}

const NO_CONTROLS: BatchControls = {
  denpyoEnabled: false,
  batchNoReadOnly: true,
  ruikeiBatchNoReadOnly: true,
  keiryoJikokuReadOnly: false,
  neriRyoReadOnly: false,
};

const ICHIRAN_COLUMNS: readonly { header: string; num: boolean; pick: (r: IchiranRow) => string | number }[] = [
  { header: "計量時刻", num: false, pick: (r) => r.keiryoJikoku },
  { header: "当日累計", num: true, pick: (r) => r.ruikeiBatchNo ?? "" },
  { header: "出荷No", num: false, pick: (r) => r.yoteiBangou },
  { header: "伝票No", num: true, pick: (r) => r.denpyoNo },
  { header: "バッチ数", num: true, pick: (r) => r.batchNo },
  { header: "車番", num: false, pick: (r) => r.shaBan },
  { header: "現場名", num: false, pick: (r) => r.genbaMei },
  { header: "配合", num: false, pick: (r) => r.haigoNo },
  { header: "練量", num: true, pick: (r) => r.neriRyo },
];

const CELLS: readonly { key: MeisaiColumn; width: string; max: number }[] = [
  { key: "setteiChi", width: "5em", max: DOKAJU_MAX_LENGTH.setteiChi },
  { key: "keiryoChi", width: "5em", max: DOKAJU_MAX_LENGTH.keiryoChi },
  { key: "hyomensuiRitsu", width: "4em", max: DOKAJU_MAX_LENGTH.hyomensuiRitsu },
];

const query = (params: Record<string, string>) => new URLSearchParams(params).toString();

function Screen() {
  const box = useMessageBox();
  const [shukkaBi, setShukkaBi] = useState("");
  const [shukkaList, setShukkaList] = useState<readonly ShukkaItem[]>([]);
  const [ichiran, setIchiran] = useState<readonly IchiranRow[]>([]);
  const [isShinki, setIsShinki] = useState(false);
  const [controls, setControls] = useState<BatchControls>(NO_CONTROLS);
  const [denpyoKey, setDenpyoKey] = useState("");
  const [shukkaJoho, setShukkaJoho] = useState("");
  const [ruikeiBatchNo, setRuikeiBatchNo] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [keiryoJikoku, setKeiryoJikoku] = useState("");
  const [neriRyo, setNeriRyo] = useState("");
  const [rows, setRows] = useState<readonly MeisaiRow[]>([]);
  const [selected, setSelected] = useState<Selected | null>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const comboRef = useRef<HTMLSelectElement>(null);
  const ichiranRef = useRef<HTMLDivElement>(null);
  const textRefs = useRef<Partial<Record<"ruikeiBatchNo" | "batchNo" | "keiryoJikoku" | "neriRyo", HTMLInputElement | null>>>({});
  const cellRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const report = useCallback((error: unknown) => box.showError(error instanceof Error ? error.message : String(error)), [box]);

  const focusCell = (row: number | null, column: MeisaiColumn | null) => {
    if (row === null || column === null) return;
    const el = cellRefs.current.get(`${row}:${column}`);
    el?.focus();
    el?.select();
  };

  const focusField = (error: DokajuError) => {
    switch (error.field) {
      case "none":
        return;
      case "shukkaBi":
        return dateRef.current?.focus();
      case "denpyoKey":
        return comboRef.current?.focus();
      case "ichiran":
        return ichiranRef.current?.focus();
      case "meisai":
        return focusCell(error.row, error.column);
      default: {
        const el = textRefs.current[error.field];
        el?.focus();
        el?.select();
      }
    }
  };

  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error);
  };

  /** サーバーが返した入力欄の内容(状態 A/B/C)を画面に写す。保存前に打った値は捨てる(確認しない。レガシーと同じ) */
  const applyBatch = useCallback((b: BatchHyoji) => {
    setIsShinki(b.isShinki);
    setControls(b.controls);
    setDenpyoKey(b.denpyoKey);
    setShukkaJoho(b.shukkaJoho);
    setBatchNo(b.batchNo);
    setRuikeiBatchNo(b.ruikeiBatchNo);
    setKeiryoJikoku(b.keiryoJikoku);
    setNeriRyo(b.neriRyo);
    setRows(b.rows);
    setSelected(!b.isShinki && b.denpyoKey !== "" ? { denpyoKey: b.denpyoKey, batchNo: Number(b.batchNo) } : null);
  }, []);

  const applyShukkaBi = useCallback(
    (v: ShukkaBiHyoji) => {
      setShukkaBi(v.shukkaBi);
      setShukkaList(v.shukkaList);
      setIchiran(v.ichiran);
      applyBatch(v.batch);
    },
    [applyBatch],
  );

  const load = useCallback(
    async (date?: string) => {
      try {
        const q = date === undefined ? "" : `?${query({ shukkaBi: date })}`;
        applyShukkaBi(await getJson<ShukkaBiHyoji>(`${API}${q}`));
      } catch (error) {
        await report(error);
      }
    },
    [applyShukkaBi, report],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const selectRow = async (r: IchiranRow) => {
    try {
      applyBatch(await getJson<BatchHyoji>(`${API}/batch?${query({ shukkaBi, denpyoKey: r.denpyoKey, batchNo: String(r.batchNo) })}`));
    } catch (error) {
      await box.showError(`バッチを読み込めませんでした。\n\n詳細: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const onShinki = async () => {
    try {
      const r = await getJson<ShinkiResult>(`${API}/shinki?${query({ shukkaBi, denpyoKey })}`);
      if (!r.ok) return await fail(r);
      applyBatch(r.batch);
      comboRef.current?.focus();
    } catch (error) {
      await report(error);
    }
  };

  const onChangeDenpyo = async (value: string) => {
    setDenpyoKey(value);
    try {
      const r = await getJson<{ shukkaJoho: string; batchNo: string | null }>(
        `${API}/denpyo?${query({ shukkaBi, denpyoKey: value, isShinki: isShinki ? "1" : "0" })}`,
      );
      setShukkaJoho(r.shukkaJoho);
      if (r.batchNo !== null) setBatchNo(r.batchNo);
    } catch (error) {
      await report(error);
    }
  };

  const currentInput = (): BatchInput => ({ shukkaBi, denpyoKey, ruikeiBatchNo, batchNo, keiryoJikoku, neriRyo });

  const afterSave = async (saved: { denpyoKey: string; batchNo: number }) => {
    try {
      const v = await getJson<ShukkaBiHyoji>(`${API}?${query({ shukkaBi })}`);
      setShukkaList(v.shukkaList);
      setIchiran(v.ichiran);
      applyBatch(await getJson<BatchHyoji>(`${API}/batch?${query({ shukkaBi, denpyoKey: saved.denpyoKey, batchNo: String(saved.batchNo) })}`));
    } catch (error) {
      // 保存は済んでいるが、読み直しに失敗した。レガシーと同じく「登録できませんでした。」で知らせる(U-3)
      await box.showError(`登録できませんでした。\n\n詳細: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    await box.showInfo("登録しました。");
  };

  const onToroku = async () => {
    try {
      const body = { input: currentInput(), rows, isShinki };
      const kakunin = await sendJson<Failure | Confirmed>(`${API}/kakunin`, "POST", body);
      if (!kakunin.ok) return await fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage))) return;
      const saved = await sendJson<Failure | { ok: true; denpyoKey: string; batchNo: number }>(API, "POST", body);
      if (!saved.ok) return await fail(saved);
      await afterSave(saved);
    } catch (error) {
      await report(error);
    }
  };

  const onSakujo = async () => {
    try {
      const q = query({ shukkaBi, denpyoKey, batchNo, isShinki: isShinki ? "1" : "0" });
      const check = await getJson<Failure | Confirmed>(`${API}/sakujo-check?${q}`);
      if (!check.ok) return await fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`${API}?${q}`, "DELETE");
      if (!done.ok) return await fail(done);
      await load(shukkaBi);
      await box.showInfo("削除しました。");
    } catch (error) {
      await report(error);
    }
  };

  const setCell = (index: number, key: MeisaiColumn, value: string) =>
    setRows(rows.map((m, i) => (i === index ? { ...m, [key]: value } : m)));

  const textBox = (
    key: "ruikeiBatchNo" | "batchNo" | "keiryoJikoku" | "neriRyo",
    label: string,
    value: string,
    set: (v: string) => void,
    readOnly: boolean,
    width: string,
    num: boolean,
  ) => (
    <div key={key} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      <label htmlFor={key}>{label}</label>
      <input
        id={key}
        type="text"
        ref={(el) => void (textRefs.current[key] = el)}
        value={value}
        maxLength={DOKAJU_MAX_LENGTH[key]}
        readOnly={readOnly}
        autoComplete="off"
        className={num ? "num-input" : ""}
        style={{ width, ...IME_OFF }}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <label htmlFor="shukkaBi">出荷日</label>
        <input
          id="shukkaBi"
          type="date"
          ref={dateRef}
          value={shukkaBi}
          onChange={(e) => e.target.value !== "" && void load(e.target.value)}
        />
        <span>その日に製造したバッチを計量時刻順に出します。行を選ぶと右で直せます。</span>
      </div>
      <div className="haigo-layout" style={{ gridTemplateColumns: "minmax(30em, 1.1fr) minmax(28em, 1fr)" }}>
        <div className="grid-wrap" ref={ichiranRef} tabIndex={-1}>
          <table className="grid" aria-label="バッチ一覧">
            <thead>
              <tr>
                {ICHIRAN_COLUMNS.map((c) => (
                  <th key={c.header} className={c.num ? "num" : ""}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ichiran.map((r) => (
                <tr
                  key={`${r.denpyoKey}#${r.batchNo}`}
                  className={selected?.denpyoKey === r.denpyoKey && selected.batchNo === r.batchNo ? "selected" : ""}
                  onClick={() => void selectRow(r)}
                >
                  {ICHIRAN_COLUMNS.map((c) => (
                    <td key={c.header} className={c.num ? "num" : ""}>
                      {c.pick(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="screen">
          <div className="form-grid">
            <label htmlFor="denpyoKey">伝票No（*）</label>
            <select
              id="denpyoKey"
              ref={comboRef}
              value={denpyoKey}
              disabled={!controls.denpyoEnabled}
              onChange={(e) => void onChangeDenpyo(e.target.value)}
            >
              <option value="" />
              {shukkaList.map((s) => (
                <option key={s.denpyoKey} value={s.denpyoKey}>
                  {s.hyoji}
                </option>
              ))}
            </select>
            <span />
            <span>{shukkaJoho}</span>
          </div>
          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
            {textBox("ruikeiBatchNo", "当日累計バッチ数（*）", ruikeiBatchNo, setRuikeiBatchNo, controls.ruikeiBatchNoReadOnly, "3.5em", true)}
            {textBox("batchNo", "バッチ数（*）", batchNo, setBatchNo, controls.batchNoReadOnly, "3em", true)}
          </div>
          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
            {textBox("keiryoJikoku", "計量時刻（*）", keiryoJikoku, setKeiryoJikoku, controls.keiryoJikokuReadOnly, "4.5em", false)}
            {textBox("neriRyo", "練量（*）m³", neriRyo, setNeriRyo, controls.neriRyoReadOnly, "4.5em", true)}
          </div>
          <div>表面水率は骨材だけ。空欄のビンは登録しません。</div>
          <div className="grid-wrap">
            <table className="grid" aria-label="ビン明細">
              <thead>
                <tr>
                  <th className="num">ビン</th>
                  <th>記号</th>
                  <th>材料名</th>
                  <th className="num">設定値</th>
                  <th className="num">計量値</th>
                  <th className="num">表面水率(%)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m, i) => (
                  <tr key={m.binNo}>
                    <td className="num ro">{m.binNo}</td>
                    <td className="ro">{m.binKigo}</td>
                    <td className="ro">{m.zairyoMei}</td>
                    {CELLS.map((c) => {
                      const readOnly = c.key === "hyomensuiRitsu" && m.hyomensuiReadOnly;
                      return (
                        <td key={c.key} className={readOnly ? "num ro" : "num"}>
                          <input
                            type="text"
                            className="num-input cell"
                            ref={(el) => {
                              if (el === null) cellRefs.current.delete(`${i}:${c.key}`);
                              else cellRefs.current.set(`${i}:${c.key}`, el);
                            }}
                            style={{ width: c.width }}
                            maxLength={c.max}
                            readOnly={readOnly}
                            value={m[c.key]}
                            aria-label={`${m.zairyoMei}の${c.key === "setteiChi" ? "設定値" : c.key === "keiryoChi" ? "計量値" : "表面水率"}`}
                            onChange={(e) => setCell(i, c.key, e.target.value)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="button-row">
            <button onClick={() => void onShinki()}>新規</button>
            <button onClick={() => void onToroku()}>登録</button>
            <button onClick={() => void onSakujo()}>削除</button>
            <CloseButton />
          </div>
        </div>
      </div>
    </main>
  );
}

export function DokajuScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
