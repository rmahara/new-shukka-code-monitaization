"use client";

// 出荷実績。レガシー: Shukka/FrmJisseki.cs / FrmJisseki.Designer.cs
// 検査・確認文・採番・削除ガードはサーバー(API)が返す。ここは入力欄・ボタン・一覧と、ダイアログの既定ボタン(登録 = はい、削除 = いいえ)を持つ。
import { CloseButton } from "../../src/ui/CloseButton";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MessageBoxProvider, useMessageBox } from "../../src/ui/MessageBox";
import { getJson, sendJson } from "../../src/ui/apiClient";
import { JISSEKI_MAX_LENGTH } from "../../modernized/legacy-shukka/Shukka/FrmJisseki/src/main/constants";
import type {
  JissekiError,
  JissekiRow,
  YoteiItem,
  YoteiPreview,
} from "../../modernized/legacy-shukka/Shukka/FrmJisseki/src/main/types";
import { denpyoBangou, type DenpyoKey } from "../../modernized/legacy-shukka/Common/ShukkaKey/src/main/index";

const TITLE = "出荷実績";
const IME_OFF = { imeMode: "disabled" } as CSSProperties;
const MSG_SELECT_NONYUSHO = "納入書を出す伝票を一覧から選んでください。";

interface ComboItem {
  readonly code: string;
  readonly hyoji: string;
}
interface Listing {
  shukkaBi: string;
  rows: JissekiRow[];
  yotei: YoteiItem[];
  keiyaku: ComboItem[];
  haigo: ComboItem[];
}
type Failure = { ok: false; error: JissekiError };
type Confirmed = { ok: true; confirmMessage: string };

interface Form {
  readonly yoteiBangou: string;
  readonly denpyoNo: string;
  readonly keiyakuCd: string;
  readonly haigoNo: string;
  readonly shaBan: string;
  readonly seizoRyo: string;
  readonly tojitsu: string;
  readonly hatsuJikoku: string;
}
const EMPTY_FORM: Form = { yoteiBangou: "", denpyoNo: "", keiyakuCd: "", haigoNo: "", shaBan: "", seizoRyo: "", tojitsu: "", hatsuJikoku: "" };

const ICHIRAN_COLUMNS: readonly { header: string; num: boolean; value: (r: JissekiRow) => string }[] = [
  { header: "発時刻", num: false, value: (r) => r.hatsuJikoku },
  { header: "出荷No", num: false, value: (r) => r.yoteiBangou },
  { header: "伝票No", num: true, value: (r) => r.denpyoNo },
  { header: "車番", num: false, value: (r) => r.shaBan },
  { header: "施工者名", num: false, value: (r) => r.sekoshaMei },
  { header: "現場名", num: false, value: (r) => r.genbaMei },
  { header: "配合番号", num: false, value: (r) => r.haigoNo },
  { header: "製造量", num: true, value: (r) => r.seizoRyoHyoji },
  { header: "当日伝票累計台数", num: true, value: (r) => r.tojitsuRuikeiDaisu },
];

const sameKey = (a: DenpyoKey | null, b: DenpyoKey) =>
  a !== null && a.shukkaBi === b.shukkaBi && a.shukkaNo === b.shukkaNo && a.edaban === b.edaban && a.ruikeiDaisu === b.ruikeiDaisu;
const keyQuery = (shukkaBi: string, key: DenpyoKey | null) =>
  `date=${encodeURIComponent(shukkaBi)}${key === null ? "" : `&no=${encodeURIComponent(denpyoBangou(key))}`}`;
const hyojiOf = (list: readonly ComboItem[], code: string) => list.find((i) => i.code === code)?.hyoji ?? "";

function Screen() {
  const box = useMessageBox();
  const router = useRouter();
  const [data, setData] = useState<Listing>({ shukkaBi: "", rows: [], yotei: [], keiyaku: [], haigo: [] });
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [isShinki, setIsShinki] = useState(true);
  const [selectedKey, setSelectedKey] = useState<DenpyoKey | null>(null);
  const refs = useRef<Partial<Record<JissekiError["field"], HTMLElement | null>>>({});

  const report = useCallback((error: unknown) => box.showError(error instanceof Error ? error.message : String(error)), [box]);

  const focusField = useCallback((field: JissekiError["field"]) => {
    const el = refs.current[field];
    el?.focus();
    if (el instanceof HTMLInputElement) el.select();
  }, []);

  const toShinki = () => {
    setIsShinki(true);
    setSelectedKey(null);
    setForm(EMPTY_FORM);
  };

  const selectRow = (r: JissekiRow) => {
    setIsShinki(false);
    setSelectedKey(r.key);
    setForm({
      yoteiBangou: r.yoteiBangou, denpyoNo: r.denpyoNo, keiyakuCd: r.keiyakuCd, haigoNo: r.haigoNo,
      shaBan: r.shaBan, seizoRyo: r.seizoRyoHyoji, tojitsu: r.tojitsuRuikeiDaisu, hatsuJikoku: r.hatsuJikoku,
    });
  };

  /** 出荷日の一覧・予定を読み込む(date なし = 実績のある最新日)。sentaku があればその行を選ぶ、なければ新規の状態にする */
  const load = useCallback(
    async (date: string | null, sentaku: DenpyoKey | null) => {
      try {
        const next = await getJson<Listing>(date === null ? "/api/jisseki" : `/api/jisseki?date=${encodeURIComponent(date)}`);
        setData(next);
        const row = next.rows.find((r) => sameKey(sentaku, r.key));
        if (row === undefined) toShinki();
        else selectRow(row);
        return true;
      } catch (error) {
        await report(error);
        return false;
      }
    },
    [report],
  );

  // 開いたときの 1 回だけ読む。MessageBox の api は開閉のたびに作り直されるので、load を依存に入れると、ダイアログを開くたびに入力が消える
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    void loadRef.current(null, null).then(() => focusField("yoteiBangou"));
  }, [focusField]);

  const fail = async (f: Failure) => {
    await box.showWarning(f.error.message);
    focusField(f.error.field);
  };

  const onYotei = async (yoteiBangou: string) => {
    setForm({ ...form, yoteiBangou });
    if (yoteiBangou === "") return;
    try {
      const p = await getJson<YoteiPreview>(`/api/jisseki/yotei/preview?date=${encodeURIComponent(data.shukkaBi)}&no=${encodeURIComponent(yoteiBangou)}`);
      setForm((f) => ({ ...f, yoteiBangou, keiyakuCd: p.keiyakuCd, haigoNo: p.haigoNo, denpyoNo: p.denpyoNo, tojitsu: p.tojitsuRuikeiDaisu }));
    } catch (error) {
      await report(error);
    }
  };

  const onToroku = async () => {
    try {
      const target = isShinki || selectedKey === null
        ? { isShinki: true, shukkaBi: data.shukkaBi, yoteiBangou: form.yoteiBangou === "" ? null : form.yoteiBangou }
        : { isShinki: false, key: selectedKey };
      const body = { target, input: { shaBan: form.shaBan, seizoRyo: form.seizoRyo, hatsuJikoku: form.hatsuJikoku } };
      const kakunin = await sendJson<Failure | Confirmed>("/api/jisseki/kakunin", "POST", body);
      if (!kakunin.ok) return fail(kakunin);
      if (!(await box.confirm(kakunin.confirmMessage))) return;
      const saved = await sendJson<Failure | { ok: true; key: DenpyoKey; infoMessage: string }>("/api/jisseki", "POST", body);
      if (!saved.ok) return fail(saved);
      await load(data.shukkaBi, saved.key);
      await box.showInfo(saved.infoMessage);
    } catch (error) {
      await report(error);
    }
  };

  const onSakujo = async () => {
    try {
      const q = keyQuery(data.shukkaBi, isShinki ? null : selectedKey);
      const check = await getJson<Failure | Confirmed>(`/api/jisseki/sakujo-check?${q}`);
      if (!check.ok) return fail(check);
      if (!(await box.confirm(check.confirmMessage, true))) return;
      const done = await sendJson<Failure | Confirmed>(`/api/jisseki?${q}`, "DELETE");
      if (!done.ok) return fail(done);
      if (await load(data.shukkaBi, null)) await box.showInfo("削除しました。");
    } catch (error) {
      await report(error);
    }
  };

  /** 納入書(帳票は Phase 5)。一覧で選んでいる伝票の入口だけ。 */
  const onNonyusho = async () => {
    if (selectedKey === null) {
      await box.showWarning(MSG_SELECT_NONYUSHO);
      focusField("ichiran");
      return;
    }
    router.push(`/nonyusho?denpyo=${encodeURIComponent(`${selectedKey.shukkaBi}_${denpyoBangou(selectedKey)}`)}`);
  };

  const ro = (id: string, value: string, width: string, num = false) => (
    <input id={id} type="text" readOnly tabIndex={-1} value={value} className={num ? "num-input" : ""} style={{ width, ...IME_OFF }} />
  );
  const edit = (key: "shaBan" | "seizoRyo" | "hatsuJikoku", width: string, num = false) => (
    <input
      id={key}
      type="text"
      ref={(el) => void (refs.current[key] = el)}
      value={form[key]}
      maxLength={JISSEKI_MAX_LENGTH[key]}
      autoComplete="off"
      className={num ? "num-input" : ""}
      style={{ width, ...IME_OFF }}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  );

  return (
    <main className="screen">
      <h1>{TITLE}</h1>
      <div>
        <label htmlFor="shukkaBi">出荷日</label>{" "}
        <input
          id="shukkaBi"
          type="date"
          ref={(el) => void (refs.current["shukkaBi"] = el)}
          value={data.shukkaBi}
          onChange={(e) => e.target.value !== "" && void load(e.target.value, null)}
        />{" "}
        その日の伝票を発時刻順に出します。行を選ぶと下の入力欄で直せます。
      </div>
      <div className="grid-wrap" ref={(el) => void (refs.current["ichiran"] = el)} tabIndex={-1}>
        <table className="grid" aria-label="出荷実績一覧">
          <thead>
            <tr>{ICHIRAN_COLUMNS.map((c) => <th key={c.header} className={c.num ? "num" : ""}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr
                key={`${r.yoteiBangou}-${r.denpyoNo}`}
                className={sameKey(selectedKey, r.key) ? "selected" : ""}
                onClick={() => selectRow(r)}
              >
                {ICHIRAN_COLUMNS.map((c) => <td key={c.header} className={c.num ? "num" : ""}>{c.value(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="form-grid">
        <label htmlFor="shukkaNo">伝票No</label>
        {ro("shukkaNo", form.denpyoNo, "8em")}
        <label htmlFor="shukkaBiRo">出荷日</label>
        {ro("shukkaBiRo", data.shukkaBi, "7em")}
        <label htmlFor="shaBan">車番（*）</label>
        {edit("shaBan", "8em")}
        <label htmlFor="seizoRyo">製造量（*）m³</label>
        {edit("seizoRyo", "5em", true)}
        <label htmlFor="tojitsu">当日伝票累計台数</label>
        {ro("tojitsu", form.tojitsu, "4em", true)}
        <label htmlFor="hatsuJikoku">発時刻（*）</label>
        {edit("hatsuJikoku", "4em")}
        <label htmlFor="yoteiBangou">予定（*）</label>
        <span>
          <select
            id="yoteiBangou"
            ref={(el) => void (refs.current["yoteiBangou"] = el)}
            value={form.yoteiBangou}
            disabled={!isShinki}
            style={{ width: "26em" }}
            onChange={(e) => void onYotei(e.target.value)}
          >
            <option value="" />
            {data.yotei.map((y) => <option key={y.yoteiBangou} value={y.yoteiBangou}>{y.hyoji}</option>)}
          </select>{" "}
          （出荷日の予定から選び、契約・配合も予定のもの）
        </span>
        <label htmlFor="keiyakuCd">契約コード</label>
        <span>{ro("keiyakuCd", form.keiyakuCd, "7em")} {ro("keiyakuMei", hyojiOf(data.keiyaku, form.keiyakuCd), "20em")}</span>
        <label htmlFor="haigoNo">配合番号</label>
        <span>{ro("haigoNo", form.haigoNo, "7em")} {ro("haigoMei", hyojiOf(data.haigo, form.haigoNo), "20em")}</span>
      </div>
      <div className="button-row">
        <button onClick={() => void onNonyusho()}>納入書</button>
        <button onClick={() => { toShinki(); focusField("yoteiBangou"); }}>新規</button>
        <button onClick={() => void onToroku()}>登録</button>
        <button onClick={() => void onSakujo()}>削除</button>
        <CloseButton />
      </div>
    </main>
  );
}

export function JissekiScreen() {
  return (
    <MessageBoxProvider title={TITLE}>
      <Screen />
    </MessageBoxProvider>
  );
}
