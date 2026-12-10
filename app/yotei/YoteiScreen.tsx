"use client";

// 出荷予定。レガシー: Shukka/FrmYotei.cs / FrmYotei.Designer.cs
// 検査・採番・確認・削除ガードはサーバー(API)が返す。ここは入力欄・コンボ・日付のプルダウン・一覧・ボタンと、ダイアログの既定ボタンを持つ。
import { CloseButton } from "../../src/ui/CloseButton";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import { YOTEI_MAX_LENGTH } from "../../modernized/legacy-shukka/Shukka/FrmYotei/src/main/constants";
import type {
  YoteiError,
  YoteiInput,
  YoteiRow,
} from "../../modernized/legacy-shukka/Shukka/FrmYotei/src/main/types";
import {
  findComboIndex,
  kakuteiCode,
  type ComboItem,
} from "../../modernized/legacy-shukka/Common/GamenUtil/src/main/codeCombo";

const TITLE = "出荷予定";
const IME_OFF = { imeMode: "disabled" } as CSSProperties;
const IME_HIRAGANA = { imeMode: "active" } as CSSProperties;
const IDEOGRAPHIC_SPACE = "　";

interface Key {
  readonly shukkaBi: string;
  readonly shukkaNo: number;
  readonly edaban: number;
}
interface ListData {
  readonly hizukeList: readonly string[];
  readonly hyojiBi: string;
  readonly rows: readonly YoteiRow[];
  readonly keiyakuList: readonly ComboItem[];
  readonly haigoList: readonly ComboItem[];
}
type Failure = { ok: false; error: YoteiError };
type Confirmed = { ok: true; confirmMessage: string };
type Saved = { ok: true; key: Key; infoMessage: string };

const EMPTY_LIST: ListData = { hizukeList: [], hyojiBi: "", rows: [], keiyakuList: [], haigoList: [] };

/** 新規入力の状態の入力欄(出荷日は表示中の出荷日)。レガシー: FrmYotei.cs:281-291 (ClearInput) */
const blankInput = (hyojiBi: string): YoteiInput => ({
  shukkaBi: hyojiBi, keiyakuCd: "", haigoNo: "", yoteiSuryo: "", kaishiJikoku: "", biko: "",
});

const keyOf = (r: YoteiRow): Key => ({ shukkaBi: r.shukkaBi, shukkaNo: r.shukkaNo, edaban: r.edaban });
const sameKey = (a: Key, b: Key) => a.shukkaBi === b.shukkaBi && a.shukkaNo === b.shukkaNo && a.edaban === b.edaban;
const keyQuery = (k: Key) => `bi=${encodeURIComponent(k.shukkaBi)}&no=${k.shukkaNo}&eda=${k.edaban}`;

/** 入力欄の並び(Designer の並び・ラベル・幅・右寄せ・IME) */
const FIELDS: readonly { key: keyof YoteiInput; label: string; width: string; num: boolean; ime: CSSProperties }[] = [
  { key: "shukkaBi", label: "出荷日（*）", width: "8em", num: false, ime: IME_OFF },
  { key: "keiyakuCd", label: "契約コード（*）", width: "7em", num: false, ime: IME_OFF },
  { key: "haigoNo", label: "配合番号（*）", width: "7em", num: false, ime: IME_OFF },
  { key: "yoteiSuryo", label: "予定数量（*）m³", width: "5em", num: true, ime: IME_OFF },
  { key: "kaishiJikoku", label: "開始時刻（*）", width: "4em", num: false, ime: IME_OFF },
  { key: "biko", label: "備考", width: "30em", num: false, ime: IME_HIRAGANA },
];

const ICHIRAN_COLUMNS: readonly { header: string; num: boolean; value: (r: YoteiRow) => string }[] = [
  { header: "出荷日", num: false, value: (r) => r.shukkaBi },
  { header: "出荷No", num: true, value: (r) => r.yoteiBangou },
  { header: "開始時刻", num: false, value: (r) => r.kaishiJikoku },
  { header: "契約コード", num: false, value: (r) => r.keiyakuCd },
  { header: "現場名", num: false, value: (r) => r.genbaMei },
  { header: "配合番号", num: false, value: (r) => r.haigoNo },
  { header: "呼び方", num: false, value: (r) => r.yobikata },
  { header: "予定数量", num: true, value: (r) => r.yoteiSuryo },
  { header: "備考", num: false, value: (r) => r.biko },
];

function Screen() {
  const box = useMessageBox();
  const [data, setData] = useState<ListData>(EMPTY_LIST);
  const [input, setInput] = useState<YoteiInput>(blankInput(""));
  const [sentakuKey, setSentakuKey] = useState<Key | null>(null);
  const refs = useRef<Partial<Record<keyof YoteiInput, HTMLInputElement | null>>>({});
  const ichiranRef = useRef<HTMLDivElement>(null);
  const isShinki = sentakuKey === null;

  const report = useCallback((error: unknown) => box.showError(error instanceof Error ? error.message : String(error)), [box]);

  const focusField = useCallback((field: YoteiError["field"]) => {
    if (field === "none") return;
    if (field === "ichiran") {
      ichiranRef.current?.focus();
      return;
    }
    const el = refs.current[field];
    el?.focus();
    el?.select();
  }, []);

  /** 日付のプルダウンと一覧を読み直す。wanted が null か予定がない日ならサーバーが初めの日を選ぶ */
  const load = useCallback(async (wanted: string | null): Promise<ListData> => {
    const url = wanted === null ? "/api/yotei" : `/api/yotei?bi=${encodeURIComponent(wanted)}`;
    const next = await getJson<ListData>(url);
    setData(next);
    return next;
  }, []);

  const clearInput = useCallback((hyojiBi: string) => {
    setSentakuKey(null);
    setInput(blankInput(hyojiBi));
  }, []);

  useEffect(() => {
    load(null)
      .then((d) => {
        clearInput(d.hyojiBi);
        focusField("shukkaBi");
      })
      .catch((error: unknown) => void report(error));
  }, [load, clearInput, focusField, report]);

  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error.field);
  };

  const selectRow = (row: YoteiRow) => {
    setSentakuKey(keyOf(row));
    setInput({
      shukkaBi: row.shukkaBi, keiyakuCd: row.keiyakuCd, haigoNo: row.haigoNo,
      yoteiSuryo: row.yoteiSuryo, kaishiJikoku: row.kaishiJikoku, biko: row.biko,
    });
  };

  /** 日付を選んだとき。入力は確認なしで捨てる */
  const onHyojiBi = async (bi: string) => {
    try {
      const d = await load(bi);
      clearInput(d.hyojiBi);
    } catch (error) {
      await report(error);
    }
  };

  /** コード欄を離れたとき、マスタの表記に直す(CodeComboRendo の Kakutei) */
  const kakutei = (field: "keiyakuCd" | "haigoNo", items: readonly ComboItem[]) =>
    setInput((cur) => ({ ...cur, [field]: kakuteiCode(items, cur[field]).text }));

  const onToroku = async () => {
    try {
      const body = { input, sentakuKey };
      const kakunin = await sendJson<Failure | Confirmed>("/api/yotei/kakunin", "POST", body);
      if (!kakunin.ok) return fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage))) return;
      const saved = await sendJson<Failure | Saved>("/api/yotei", "POST", body);
      if (!saved.ok) return fail(saved);
      const next = await load(saved.key.shukkaBi);
      const row = next.rows.find((r) => sameKey(keyOf(r), saved.key));
      if (row !== undefined) selectRow(row);
      await box.showInfo(saved.infoMessage);
    } catch (error) {
      await report(error);
    }
  };

  const onSakujo = async () => {
    try {
      const q = sentakuKey === null ? "" : `?${keyQuery(sentakuKey)}`;
      const check = await getJson<Failure | (Confirmed & { key: Key })>(`/api/yotei/sakujo-check${q}`);
      if (!check.ok) return fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`/api/yotei?${keyQuery(check.key)}`, "DELETE");
      if (!done.ok) return fail(done);
      const next = await load(data.hyojiBi);
      clearInput(next.hyojiBi);
      await box.showInfo("削除しました。");
    } catch (error) {
      await report(error);
    }
  };

  const onShinki = () => {
    clearInput(data.hyojiBi);
    focusField("shukkaBi");
  };

  const codeCombo = (field: "keiyakuCd" | "haigoNo", items: readonly ComboItem[], label: string) => (
    <select
      aria-label={`${label}の一覧`}
      style={{ width: "24em" }}
      disabled={!isShinki}
      value={items[findComboIndex(items, input[field])]?.code ?? ""}
      onChange={(e) => setInput({ ...input, [field]: e.target.value })}
    >
      <option value="" />
      {items.map((i) => (
        <option key={i.code} value={i.code}>
          {i.hyoji}
        </option>
      ))}
    </select>
  );

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div className="form-grid">
        <label htmlFor="shukkaNo">出荷No</label>
        <div>
          <input
            id="shukkaNo"
            type="text"
            readOnly
            tabIndex={-1}
            className="num-input"
            style={{ width: "5em" }}
            value={sentakuKey === null ? "" : `${String(sentakuKey.shukkaNo).padStart(3, "0")}-${String(sentakuKey.edaban).padStart(2, "0")}`}
          />
          <span style={{ marginLeft: "0.8em" }}>（出荷No-枝番。新規のときは出荷日・契約・配合から登録時に自動で振ります）</span>
        </div>
        {FIELDS.map((f) => (
          <div key={f.key} style={{ display: "contents" }}>
            <label htmlFor={f.key}>{f.label}</label>
            <div>
              <input
                id={f.key}
                type="text"
                ref={(el) => void (refs.current[f.key] = el)}
                value={input[f.key]}
                maxLength={YOTEI_MAX_LENGTH[f.key]}
                readOnly={!isShinki && (f.key === "shukkaBi" || f.key === "keiyakuCd" || f.key === "haigoNo")}
                autoComplete="off"
                className={f.num ? "num-input" : ""}
                style={{ width: f.width, ...f.ime }}
                onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
                onBlur={() => {
                  if (f.key === "keiyakuCd") kakutei("keiyakuCd", data.keiyakuList);
                  if (f.key === "haigoNo") kakutei("haigoNo", data.haigoList);
                }}
              />
              {f.key === "keiyakuCd" && <> {codeCombo("keiyakuCd", data.keiyakuList, "契約")}</>}
              {f.key === "haigoNo" && <> {codeCombo("haigoNo", data.haigoList, "配合")}</>}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <label htmlFor="hyojiBi">表示する出荷日</label>
          {IDEOGRAPHIC_SPACE}
          <select id="hyojiBi" style={{ width: "9em" }} value={data.hyojiBi} onChange={(e) => void onHyojiBi(e.target.value)}>
            {data.hizukeList.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="button-row">
          <button onClick={onShinki}>新規</button>
          <button onClick={() => void onToroku()}>登録</button>
          <button onClick={() => void onSakujo()}>削除</button>
          <CloseButton />
        </div>
      </div>
      <div className="grid-wrap" ref={ichiranRef} tabIndex={-1}>
        <table className="grid" aria-label="出荷予定一覧">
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
            {data.rows.map((r) => (
              <tr
                key={`${r.shukkaBi}-${r.yoteiBangou}`}
                className={sentakuKey !== null && sameKey(sentakuKey, keyOf(r)) ? "selected" : ""}
                onClick={() => selectRow(r)}
              >
                {ICHIRAN_COLUMNS.map((c) => (
                  <td key={c.header} className={c.num ? "num" : ""}>
                    {c.value(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

export function YoteiScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
