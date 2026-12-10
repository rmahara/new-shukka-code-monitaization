"use client";

// 契約マスタ(現場情報)。レガシー: Master/FrmKeiyaku.cs / FrmKeiyaku.Designer.cs
// 項目・ラベル・桁・ボタン・一覧の列は Designer.cs のとおり。検査・確認・削除ガードはサーバー(API)が返す。
import { CloseButton } from "../../src/ui/CloseButton";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import { KEIYAKU_MAX_LENGTH } from "../../modernized/legacy-shukka/Master/FrmKeiyaku/src/main/constants";

const TITLE = "契約マスタ（現場情報）";

interface Row {
  keiyakuCd: string;
  sekoshaMei: string;
  genbaMei: string;
  genbaJusho: string;
  tel: string;
  biko: string;
}
type Field = keyof Row;
type Failure = { ok: false; error: { field: Field | "ichiran" | "none"; message: string } };
type Confirmed = { ok: true; confirmMessage: string; keiyakuCd?: string };
type Saved = { ok: true; keiyakuCd: string };

const EMPTY: Row = { keiyakuCd: "", sekoshaMei: "", genbaMei: "", genbaJusho: "", tel: "", biko: "" };

/** 入力欄(Designer の並び・ラベル・IME の順)。imeOff = 半角入力の欄 */
const FIELDS: readonly { key: Field; label: string; width: string; imeOff: boolean }[] = [
  { key: "keiyakuCd", label: "契約コード（*）", width: "8em", imeOff: true },
  { key: "sekoshaMei", label: "施工者名（*）", width: "26em", imeOff: false },
  { key: "genbaMei", label: "現場名（*）", width: "26em", imeOff: false },
  { key: "genbaJusho", label: "現場住所", width: "40em", imeOff: false },
  { key: "tel", label: "電話", width: "12em", imeOff: true },
  { key: "biko", label: "備考", width: "40em", imeOff: false },
];

const COLUMNS: readonly { key: Field; header: string }[] = [
  { key: "keiyakuCd", header: "契約コード" },
  { key: "sekoshaMei", header: "施工者名" },
  { key: "genbaMei", header: "現場名" },
  { key: "genbaJusho", header: "現場住所" },
  { key: "tel", header: "電話" },
  { key: "biko", header: "備考" },
];

function Screen() {
  const box = useMessageBox();
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [input, setInput] = useState<Row>(EMPTY);
  const [isShinki, setIsShinki] = useState(true);
  const [selectedCd, setSelectedCd] = useState("");
  const refs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});
  const gridRef = useRef<HTMLDivElement>(null);

  const focusField = useCallback((field: Field | "ichiran" | "none") => {
    if (field === "none") return;
    if (field === "ichiran") {
      gridRef.current?.focus();
      return;
    }
    const el = refs.current[field];
    el?.focus();
    el?.select();
  }, []);

  const clearInput = useCallback(() => {
    setIsShinki(true);
    setInput(EMPTY);
    setSelectedCd("");
  }, []);

  const loadRows = useCallback(async (): Promise<boolean> => {
    try {
      const data = await getJson<{ rows: Row[] }>("/api/keiyaku");
      setRows(data.rows);
      return true;
    } catch (error) {
      await box.showError(error instanceof Error ? error.message : String(error));
      return false;
    }
  }, [box]);

  useEffect(() => {
    void loadRows().then(() => focusField("keiyakuCd"));
  }, [loadRows, focusField]);

  const selectRow = (row: Row) => {
    setIsShinki(false);
    setInput(row);
    setSelectedCd(row.keiyakuCd);
  };

  const onShinki = () => {
    clearInput();
    focusField("keiyakuCd");
  };

  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error.field);
  };

  const onToroku = async () => {
    try {
      const body = { input, isShinki };
      const kakunin = await sendJson<Failure | Confirmed>("/api/keiyaku/kakunin", "POST", body);
      if (!kakunin.ok) return fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage))) return;
      const saved = await sendJson<Failure | Saved>("/api/keiyaku", "POST", body);
      if (!saved.ok) return fail(saved);
      setIsShinki(false);
      setSelectedCd(saved.keiyakuCd);
      await loadRows();
      await box.showInfo("登録しました。");
    } catch (error) {
      await box.showError(error instanceof Error ? error.message : String(error));
    }
  };

  const onSakujo = async () => {
    try {
      const cd = encodeURIComponent(input.keiyakuCd);
      const check = await getJson<Failure | Confirmed>(`/api/keiyaku/sakujo-check?cd=${cd}`);
      if (!check.ok) return fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`/api/keiyaku?cd=${cd}`, "DELETE");
      if (!done.ok) return fail(done);
      await loadRows();
      clearInput();
      await box.showInfo("削除しました。");
    } catch (error) {
      await box.showError(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div className="form-grid">
        {FIELDS.map((f) => (
          <div key={f.key} style={{ display: "contents" }}>
            <label htmlFor={f.key}>{f.label}</label>
            <input
              id={f.key}
              type="text"
              ref={(el) => {
                refs.current[f.key] = el;
              }}
              value={input[f.key]}
              maxLength={KEIYAKU_MAX_LENGTH[f.key]}
              readOnly={f.key === "keiyakuCd" && !isShinki}
              style={{ width: f.width, ...(f.imeOff ? { imeMode: "disabled" } : {}) } as CSSProperties}
              autoComplete="off"
              onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <div className="button-row">
        <button onClick={onShinki}>新規</button>
        <button onClick={() => void onToroku()}>登録</button>
        <button onClick={() => void onSakujo()}>削除</button>
        <CloseButton />
      </div>
      <div className="grid-wrap" ref={gridRef} tabIndex={-1}>
        <table className="grid" aria-label="契約一覧">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.keiyakuCd} className={r.keiyakuCd === selectedCd ? "selected" : ""} onClick={() => selectRow(r)}>
                {COLUMNS.map((c) => (
                  <td key={c.key}>{r[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

export function KeiyakuScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
